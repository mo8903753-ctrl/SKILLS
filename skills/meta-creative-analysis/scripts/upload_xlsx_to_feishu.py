from __future__ import annotations

import json
import mimetypes
import os
import re
import time
import uuid
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen


def folder_token_from_value(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    match = re.search(r"/drive/folder/([^/?#]+)", value)
    if match:
        return match.group(1)
    parsed = urlparse(value)
    if parsed.path:
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) >= 3 and parts[-2] == "folder":
            return parts[-1]
    return value


def request_json(method: str, url: str, *, headers: dict | None = None, data: bytes | None = None) -> dict:
    req = Request(url, data=data, method=method, headers=headers or {})
    try:
        with urlopen(req, timeout=90) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return json.loads(raw)
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {exc.code}") from exc


def tenant_token(app_id: str, app_secret: str) -> str:
    body = json.dumps({"app_id": app_id, "app_secret": app_secret}).encode("utf-8")
    data = request_json(
        "POST",
        "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
        headers={"Content-Type": "application/json; charset=utf-8"},
        data=body,
    )
    if data.get("code") != 0:
        raise RuntimeError(f"tenant token failed: {data}")
    return data["tenant_access_token"]


def multipart_body(fields: dict[str, str], file_field: str, file_path: Path) -> tuple[bytes, str]:
    boundary = "----CodexFeishuBoundary" + uuid.uuid4().hex
    chunks: list[bytes] = []
    for name, value in fields.items():
        chunks.append(f"--{boundary}\r\n".encode())
        chunks.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
        chunks.append(str(value).encode("utf-8"))
        chunks.append(b"\r\n")
    content_type = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
    chunks.append(f"--{boundary}\r\n".encode())
    chunks.append(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'.encode("utf-8")
    )
    chunks.append(f"Content-Type: {content_type}\r\n\r\n".encode())
    chunks.append(file_path.read_bytes())
    chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode())
    return b"".join(chunks), boundary


def upload_file(token: str, folder_token: str, xlsx_path: Path) -> str:
    body, boundary = multipart_body(
        {
            "file_name": xlsx_path.name,
            "parent_type": "explorer",
            "parent_node": folder_token,
            "size": str(xlsx_path.stat().st_size),
        },
        "file",
        xlsx_path,
    )
    data = request_json(
        "POST",
        "https://open.feishu.cn/open-apis/drive/v1/files/upload_all",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        data=body,
    )
    if data.get("code") != 0:
        raise RuntimeError(f"upload failed: {data}")
    return data["data"]["file_token"]


def create_import_task(token: str, folder_token: str, file_token: str, import_name: str) -> str:
    body = json.dumps(
        {
            "file_extension": "xlsx",
            "file_token": file_token,
            "type": "sheet",
            "file_name": import_name,
            "point": {"mount_type": 1, "mount_key": folder_token},
        },
        ensure_ascii=False,
    ).encode("utf-8")
    data = request_json(
        "POST",
        "https://open.feishu.cn/open-apis/drive/v1/import_tasks",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=utf-8"},
        data=body,
    )
    if data.get("code") != 0:
        raise RuntimeError(f"import task failed: {data}")
    return data["data"]["ticket"]


def poll_import_task(token: str, ticket: str) -> dict:
    url = f"https://open.feishu.cn/open-apis/drive/v1/import_tasks/{ticket}"
    last = {}
    for _ in range(45):
        data = request_json("GET", url, headers={"Authorization": f"Bearer {token}"})
        if data.get("code") != 0:
            raise RuntimeError(f"poll failed: {data}")
        last = data.get("data") or {}
        result = last.get("result") or {}
        status = result.get("job_status", last.get("job_status"))
        if status in (0, 2, "0", "2", "success", "failed"):
            return last
        time.sleep(2)
    return last


def delete_file(token: str, file_token: str) -> dict:
    data = request_json(
        "DELETE",
        f"https://open.feishu.cn/open-apis/drive/v1/files/{file_token}?type=file",
        headers={"Authorization": f"Bearer {token}"},
    )
    if data.get("code") != 0:
        raise RuntimeError(f"delete raw uploaded file failed: {data}")
    return data


def list_folder(token: str, folder_token: str) -> list[dict]:
    url = "https://open.feishu.cn/open-apis/drive/v1/files?" + urlencode(
        {"folder_token": folder_token, "page_size": "50"}
    )
    data = request_json("GET", url, headers={"Authorization": f"Bearer {token}"})
    if data.get("code") != 0:
        raise RuntimeError(f"list folder failed: {data}")
    return (data.get("data") or {}).get("files") or []


def main() -> None:
    workspace = Path(os.environ.get("FEISHU_WORKSPACE") or os.environ.get("META_WORKSPACE") or os.environ.get("ADS_WORKSPACE") or os.getcwd()).resolve()

    app_id = os.environ.get("FEISHU_APP_ID", "").strip()
    app_secret = os.environ.get("FEISHU_APP_SECRET", "").strip()
    folder_token = folder_token_from_value(
        os.environ.get("FEISHU_FOLDER_TOKEN")
        or os.environ.get("FEISHU_DRIVE_FOLDER_TOKEN")
        or os.environ.get("FEISHU_DRIVE_FOLDER_URL")
        or ""
    )
    xlsx_path = Path(os.environ["FEISHU_XLSX_PATH"])
    import_name = os.environ.get("FEISHU_IMPORT_NAME") or xlsx_path.stem

    missing = [
        name
        for name, value in [
            ("FEISHU_APP_ID", app_id),
            ("FEISHU_APP_SECRET", app_secret),
            ("FEISHU_DRIVE_FOLDER_TOKEN", folder_token),
        ]
        if not value
    ]
    if missing:
        raise RuntimeError(f"missing Feishu config: {', '.join(missing)}")
    if not xlsx_path.exists():
        raise FileNotFoundError(str(xlsx_path))

    token = tenant_token(app_id, app_secret)
    file_token = upload_file(token, folder_token, xlsx_path)
    ticket = create_import_task(token, folder_token, file_token, import_name)
    result = poll_import_task(token, ticket)
    files = list_folder(token, folder_token)
    sheet = next((item for item in files if item.get("type") == "sheet" and item.get("name") == import_name), None)
    raw_file = next((item for item in files if item.get("token") == file_token), None)
    keep_raw = os.environ.get("FEISHU_KEEP_RAW_XLSX", "").strip().lower() in {"1", "true", "yes", "y"}
    delete_result = {}
    raw_file_deleted = False
    if not keep_raw and raw_file:
        delete_result = delete_file(token, file_token)
        raw_file_deleted = True

    print(
        json.dumps(
            {
                "import_name": import_name,
                "file_token": file_token,
                "ticket": ticket,
                "result": result,
                "sheet_url": (sheet or {}).get("url", ""),
                "raw_file_url": (raw_file or {}).get("url", "") if keep_raw else "",
                "raw_file_deleted": raw_file_deleted,
                "delete_result": delete_result,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
