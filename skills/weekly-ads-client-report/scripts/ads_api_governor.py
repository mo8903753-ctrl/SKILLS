from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Iterable, Iterator, Mapping


META_RATE_LIMIT_CODES = {4, 17, 32, 613, 80004}
META_RATE_LIMIT_SUBCODES = {2446079}
USAGE_HEADERS = {
    "x-app-usage",
    "x-ad-account-usage",
    "x-business-use-case-usage",
    "x-fb-ads-insights-throttle",
}


class AccountLockBusy(RuntimeError):
    pass


def _codex_root() -> Path:
    configured = os.environ.get("CODEX_HOME", "").strip()
    return Path(configured).expanduser() if configured else Path.home() / ".codex"


def state_root() -> Path:
    root = _codex_root() / "state" / "ads-api-governor"
    root.mkdir(parents=True, exist_ok=True)
    return root


def normalize_lock_key(platform: str, account_id: str) -> str:
    platform = re.sub(r"[^a-z0-9_-]+", "_", platform.strip().lower()) or "ads"
    account_id = str(account_id or "").removeprefix("act_")
    account_id = re.sub(r"[^A-Za-z0-9_-]+", "_", account_id).strip("_")
    if not account_id:
        raise ValueError("account_id is required for an advertising API lock")
    return f"{platform}_{account_id}"


class _FileLock:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.handle: Any = None

    def __enter__(self) -> "_FileLock":
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.handle = self.path.open("a+b")
        self.handle.seek(0, os.SEEK_END)
        if self.handle.tell() == 0:
            self.handle.write(b"0")
            self.handle.flush()
        self.handle.seek(0)
        try:
            if os.name == "nt":
                import msvcrt

                msvcrt.locking(self.handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(self.handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            self.handle.close()
            self.handle = None
            raise AccountLockBusy(f"advertising API account lock is already held: {self.path.name}") from exc
        return self

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        if self.handle is None:
            return
        try:
            self.handle.seek(0)
            if os.name == "nt":
                import msvcrt

                msvcrt.locking(self.handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl

                fcntl.flock(self.handle.fileno(), fcntl.LOCK_UN)
        finally:
            self.handle.close()
            self.handle = None


def _append_ledger(event: Mapping[str, Any]) -> None:
    record = {"recorded_at": dt.datetime.now(dt.timezone.utc).isoformat(), **dict(event)}
    path = state_root() / "ledger.jsonl"
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n")


@contextlib.contextmanager
def account_locks(lock_keys: Iterable[tuple[str, str]], *, job: str) -> Iterator[list[str]]:
    normalized = sorted({normalize_lock_key(platform, account) for platform, account in lock_keys})
    with contextlib.ExitStack() as stack:
        for key in normalized:
            stack.enter_context(_FileLock(state_root() / f"{key}.lock"))
        # Only Pongbot opts into cross-host exclusion. Other accounts retain
        # their existing local locks and acquire no GitHub dependency.
        for key in normalized:
            if key not in {"meta_1233463558282638", "google_4953511909"}:
                continue
            from ads_remote_account_lock import remote_account_lock, RemoteLockBusy
            try:
                stack.enter_context(remote_account_lock(key, job=job))
            except RemoteLockBusy as exc:
                raise AccountLockBusy(str(exc)) from None
        _append_ledger({"event": "locks_acquired", "job": job, "locks": normalized})
        try:
            yield normalized
        finally:
            _append_ledger({"event": "locks_released", "job": job, "locks": normalized})


def _json_or_text(value: Any) -> Any:
    if value is None:
        return None
    if not isinstance(value, str):
        return value
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return value[:1000]


def _usage_percentages(value: Any) -> list[float]:
    output: list[float] = []
    if isinstance(value, dict):
        for key, nested in value.items():
            if key in {"call_count", "total_cputime", "total_time", "app_id_util_pct", "acc_id_util_pct"}:
                try:
                    output.append(float(nested))
                except (TypeError, ValueError):
                    pass
            output.extend(_usage_percentages(nested))
    elif isinstance(value, list):
        for nested in value:
            output.extend(_usage_percentages(nested))
    return output


def record_usage_headers(
    *,
    platform: str,
    account_id: str,
    operation: str,
    headers: Mapping[str, Any],
) -> dict[str, Any]:
    safe_headers = {
        str(key).lower(): _json_or_text(value)
        for key, value in headers.items()
        if str(key).lower() in USAGE_HEADERS
    }
    percentages = _usage_percentages(safe_headers)
    result = {
        "event": "usage_headers",
        "platform": platform,
        "account_id": str(account_id).removeprefix("act_"),
        "operation": operation,
        "headers": safe_headers,
        "max_usage_percent": max(percentages) if percentages else None,
    }
    _append_ledger(result)
    return result


def is_meta_rate_limit(*, http_status: int | None = None, payload: Any = None, text: str = "") -> bool:
    error: dict[str, Any] = {}
    if isinstance(payload, dict):
        candidate = payload.get("error")
        error = candidate if isinstance(candidate, dict) else payload
    try:
        code = int(error.get("code"))
    except (TypeError, ValueError):
        code = -1
    try:
        subcode = int(error.get("error_subcode"))
    except (TypeError, ValueError):
        subcode = -1
    combined = f"{text} {error.get('message', '')}".lower()
    return (
        http_status == 429
        or code in META_RATE_LIMIT_CODES
        or subcode in META_RATE_LIMIT_SUBCODES
        or "rate limit" in combined
        or "user request limit reached" in combined
        or "too many calls" in combined
    )


def _parse_lock(value: str) -> tuple[str, str]:
    if ":" not in value:
        raise argparse.ArgumentTypeError("lock must be PLATFORM:ACCOUNT_ID")
    platform, account = value.split(":", 1)
    return platform, account


def main() -> int:
    parser = argparse.ArgumentParser(description="Run one command under shared advertising-account API locks.")
    parser.add_argument("--lock", action="append", type=_parse_lock, required=True, help="PLATFORM:ACCOUNT_ID")
    parser.add_argument("--job", required=True)
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = list(args.command)
    if command and command[0] == "--":
        command = command[1:]
    if not command:
        parser.error("a command is required after --")
    try:
        with account_locks(args.lock, job=args.job):
            return subprocess.run(command, check=False).returncode
    except AccountLockBusy as exc:
        print(json.dumps({"status": "deferred", "reason": str(exc)}, ensure_ascii=False))
        return 75


if __name__ == "__main__":
    raise SystemExit(main())
