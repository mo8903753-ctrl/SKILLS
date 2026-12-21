#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path


ALLOWED_DECISIONS = {
    "Keep",
    "Hold",
    "Refresh",
    "Test",
    "Pause",
    "Cut",
    "Stop",
    "Scale",
    "Enable core",
    "Enable challenger",
    "Keep disabled",
    "Inconclusive",
    "Untested",
    "Limited",
}
ALLOWED_EVIDENCE = {"Untested", "Limited", "Inconclusive", "Sufficient"}
COMMON_REQUIRED = {
    "object_name",
    "object_level",
    "decision",
    "evidence_status",
    "confidence_score",
    "spend",
    "results",
    "reason",
    "counterevidence",
    "alternative_action",
    "next_review_time",
}
LIVE_REQUIRED = {
    "full_cycle_cpl",
    "recent_7d_cpl",
    "recent_5d_cpl",
    "recent_3d_cpl",
    "frequency",
    "cpm",
    "cpc",
    "ctr",
    "lpv_rate",
    "conversion_rate",
    "creative_status",
    "downstream_quality",
    "stop_loss",
    "rollback_condition",
}
LIVE_DECISIONS = {"Pause", "Cut", "Stop", "Scale", "Enable core", "Enable challenger"}


def read_csv(path: Path) -> tuple[list[dict[str, str]], list[str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        return list(reader), list(reader.fieldnames or [])


def explicit(value: object) -> bool:
    return str(value or "").strip() != ""


def number(value: object) -> float | None:
    text = str(value or "").strip()
    if not text or text.upper() in {"NA", "N/A", "UNKNOWN"}:
        return None
    try:
        return float(text.replace(",", "").replace("$", "").replace("%", ""))
    except ValueError:
        return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate complete Meta decision-ledger coverage and live-action evidence.")
    parser.add_argument("ledger", type=Path)
    parser.add_argument("--source", type=Path, help="Optional source CSV containing the full delivered-object universe.")
    parser.add_argument("--source-name-col", default="object_name")
    parser.add_argument("--source-spend-col", default="spend")
    parser.add_argument("--source-results-col", default="results")
    args = parser.parse_args()

    rows, headers = read_csv(args.ledger)
    errors: list[str] = []
    missing_headers = sorted(COMMON_REQUIRED - set(headers))
    if missing_headers:
        errors.append(f"Missing ledger columns: {', '.join(missing_headers)}")

    ledger_names: set[str] = set()
    for index, row in enumerate(rows, start=2):
        name = str(row.get("object_name", "")).strip()
        if name:
            ledger_names.add(name)
        missing_common = sorted(key for key in COMMON_REQUIRED if not explicit(row.get(key)))
        if missing_common:
            errors.append(f"Row {index} ({name or 'unnamed'}): missing {', '.join(missing_common)}")

        decision = str(row.get("decision", "")).strip()
        evidence = str(row.get("evidence_status", "")).strip()
        confidence = number(row.get("confidence_score"))
        if decision and decision not in ALLOWED_DECISIONS:
            errors.append(f"Row {index} ({name}): invalid decision {decision}")
        if evidence and evidence not in ALLOWED_EVIDENCE:
            errors.append(f"Row {index} ({name}): invalid evidence_status {evidence}")
        if confidence is not None and not 0 <= confidence <= 10:
            errors.append(f"Row {index} ({name}): confidence_score must be 0-10")

        if decision in LIVE_DECISIONS:
            missing_live = sorted(key for key in LIVE_REQUIRED if not explicit(row.get(key)))
            if missing_live:
                errors.append(f"Row {index} ({name}): live decision missing {', '.join(missing_live)}")
            minimum = 8 if decision in {"Stop", "Scale", "Enable core"} else 7
            if confidence is None or confidence < minimum:
                errors.append(f"Row {index} ({name}): {decision} requires confidence >= {minimum}")
            allowed_live_evidence = {"Limited", "Sufficient"} if decision == "Enable challenger" else {"Sufficient"}
            if evidence not in allowed_live_evidence:
                expected = " or ".join(sorted(allowed_live_evidence))
                errors.append(f"Row {index} ({name}): {decision} requires evidence_status {expected}")

    if args.source:
        source_rows, source_headers = read_csv(args.source)
        for key in (args.source_name_col, args.source_spend_col, args.source_results_col):
            if key not in source_headers:
                errors.append(f"Source is missing column: {key}")
        if not errors:
            for row in source_rows:
                spend = number(row.get(args.source_spend_col)) or 0
                results = number(row.get(args.source_results_col)) or 0
                name = str(row.get(args.source_name_col, "")).strip()
                if (spend > 0 or results > 0) and name not in ledger_names:
                    errors.append(f"Delivered object missing from ledger: {name or '[blank name]'}")

    if errors:
        print("DECISION_LEDGER_INVALID")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"DECISION_LEDGER_VALID rows={len(rows)} covered_objects={len(ledger_names)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
