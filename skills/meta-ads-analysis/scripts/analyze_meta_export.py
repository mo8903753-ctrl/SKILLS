#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import math
import re
from pathlib import Path


SPEND_KEYS = ["spend", "amount spent", "花费", "花費", "花费金额", "花費金額"]
REVENUE_KEYS = ["revenue", "conversion value", "purchase value", "购买转化价值", "購買轉換價值", "收入", "销售额", "銷售額", "pledge"]
LEAD_KEYS = ["leads", "lead", "成果", "潜在客户", "潛在客戶", "名單"]
PURCHASE_KEYS = ["purchase", "purchases", "orders", "订单", "訂單", "购买", "購買"]
IMPRESSION_KEYS = ["impressions", "曝光", "曝光次数", "曝光次數"]
CLICK_KEYS = ["link clicks", "inline link clicks", "clicks", "链接点击", "連結點擊", "点击", "點擊"]


def norm(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def parse_number(value: object) -> float:
    if value is None:
        return 0.0
    text = str(value).strip()
    if not text or text in {"-", "--"}:
        return 0.0
    text = re.sub(r"[$,￥¥%]", "", text)
    try:
        return float(text)
    except ValueError:
        match = re.search(r"-?\d+(?:\.\d+)?", text)
        return float(match.group(0)) if match else 0.0


def pick_column(headers: list[str], explicit: str | None, keys: list[str]) -> str | None:
    if explicit:
        return explicit
    normalized = {norm(h): h for h in headers}
    for key in keys:
        key_norm = norm(key)
        for header_norm, header in normalized.items():
            if key_norm in header_norm:
                return header
    return None


def read_rows(path: Path) -> tuple[list[dict], list[str]]:
    if path.suffix.lower() in {".xlsx", ".xlsm"}:
        from openpyxl import load_workbook

        wb = load_workbook(path, data_only=True, read_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            return [], []
        headers = [str(v or "").strip() for v in rows[0]]
        data = [dict(zip(headers, row)) for row in rows[1:]]
        return data, headers

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        return list(reader), list(reader.fieldnames or [])


def ratio(num: float, den: float) -> float:
    return num / den if den else 0.0


def fmt_money(value: float) -> str:
    return f"{value:,.2f}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Summarize Meta Ads CSV/XLSX exports by performance group.")
    parser.add_argument("input", help="Meta Ads export CSV/XLSX path")
    parser.add_argument("--group-by", default="Campaign name,Ad set name,Ad name", help="Comma-separated grouping columns to use when present")
    parser.add_argument("--spend-col")
    parser.add_argument("--revenue-col")
    parser.add_argument("--lead-col")
    parser.add_argument("--purchase-col")
    parser.add_argument("--impression-col")
    parser.add_argument("--click-col")
    parser.add_argument("--target-roi", type=float, default=2.0)
    parser.add_argument("--value-per-lead", type=float, default=0.0, help="Use modeled lead value when revenue is absent")
    parser.add_argument("--top", type=int, default=30)
    args = parser.parse_args()

    path = Path(args.input)
    rows, headers = read_rows(path)
    if not rows:
        raise SystemExit("No rows found")

    spend_col = pick_column(headers, args.spend_col, SPEND_KEYS)
    revenue_col = pick_column(headers, args.revenue_col, REVENUE_KEYS)
    lead_col = pick_column(headers, args.lead_col, LEAD_KEYS)
    purchase_col = pick_column(headers, args.purchase_col, PURCHASE_KEYS)
    impression_col = pick_column(headers, args.impression_col, IMPRESSION_KEYS)
    click_col = pick_column(headers, args.click_col, CLICK_KEYS)

    if not spend_col:
        raise SystemExit(f"Spend column not found. Headers: {headers}")

    requested_groups = [x.strip() for x in args.group_by.split(",") if x.strip()]
    group_cols = [c for c in requested_groups if c in headers]
    if not group_cols:
        group_cols = [headers[0]]

    groups: dict[tuple, dict[str, float]] = {}
    labels: dict[tuple, str] = {}
    for row in rows:
        key = tuple(str(row.get(c, "") or "").strip() for c in group_cols)
        bucket = groups.setdefault(key, {"spend": 0.0, "revenue": 0.0, "leads": 0.0, "purchases": 0.0, "impressions": 0.0, "clicks": 0.0})
        labels[key] = " | ".join(key)
        bucket["spend"] += parse_number(row.get(spend_col))
        if revenue_col:
            bucket["revenue"] += parse_number(row.get(revenue_col))
        if lead_col:
            bucket["leads"] += parse_number(row.get(lead_col))
        if purchase_col:
            bucket["purchases"] += parse_number(row.get(purchase_col))
        if impression_col:
            bucket["impressions"] += parse_number(row.get(impression_col))
        if click_col:
            bucket["clicks"] += parse_number(row.get(click_col))

    total = {"spend": 0.0, "revenue": 0.0, "leads": 0.0, "purchases": 0.0, "impressions": 0.0, "clicks": 0.0}
    for bucket in groups.values():
        for k in total:
            total[k] += bucket[k]
    if not revenue_col and args.value_per_lead:
        total["revenue"] = total["leads"] * args.value_per_lead
        for bucket in groups.values():
            bucket["revenue"] = bucket["leads"] * args.value_per_lead

    print("# Meta Ads Export Diagnosis")
    print()
    print("> Directional summary only. Do not use this output alone to Stop, Scale, or change live budget/status.")
    print("> Apply the strict audit governance and validate a complete decision ledger first.")
    print()
    print(f"- Input: `{path}`")
    print(f"- Rows: {len(rows)}")
    print(f"- Group by: {', '.join(group_cols)}")
    print(f"- Spend column: `{spend_col}`")
    print(f"- Revenue column: `{revenue_col or 'missing'}`")
    print(f"- Target ROI: {args.target_roi:g}")
    print()
    overall_roi = ratio(total["revenue"], total["spend"])
    print("## Overall")
    print()
    print(f"- Spend: {fmt_money(total['spend'])}")
    print(f"- Revenue/model value: {fmt_money(total['revenue'])}")
    print(f"- ROI: {overall_roi:.2f}")
    print(f"- Leads: {total['leads']:.0f}, CPL: {fmt_money(ratio(total['spend'], total['leads']))}")
    print(f"- Purchases/orders: {total['purchases']:.0f}, CPA: {fmt_money(ratio(total['spend'], total['purchases']))}")
    print(f"- CTR proxy: {ratio(total['clicks'], total['impressions']) * 100:.2f}%")
    print()

    rows_out = []
    for key, bucket in groups.items():
        spend = bucket["spend"]
        revenue = bucket["revenue"]
        roi = ratio(revenue, spend)
        leads = bucket["leads"]
        purchases = bucket["purchases"]
        if spend <= 0:
            action = "Untested"
        elif revenue_col or args.value_per_lead:
            if roi >= args.target_roi:
                action = "Scale candidate - strict review required"
            elif roi < 0.7:
                action = "Risk review - no automatic Stop"
            else:
                action = "Hold/Test"
        elif leads:
            action = "Review lead quality and multi-window trend"
        else:
            action = "Zero-result review - evidence gate required"
        rows_out.append((spend, labels[key], bucket, roi, action, ratio(spend, leads), ratio(spend, purchases)))

    rows_out.sort(key=lambda x: x[0], reverse=True)
    print("## Top Spend Groups")
    print()
    print("| Review status | Group | Spend | ROI | Revenue | Leads | CPL | Purchases | CPA | CTR |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for spend, label, bucket, roi, action, cpl, cpa in rows_out[: max(1, args.top)]:
        safe_label = label.replace("|", "/")
        ctr = ratio(bucket["clicks"], bucket["impressions"]) * 100
        print(f"| {action} | {safe_label} | {fmt_money(spend)} | {roi:.2f} | {fmt_money(bucket['revenue'])} | {bucket['leads']:.0f} | {fmt_money(cpl)} | {bucket['purchases']:.0f} | {fmt_money(cpa)} | {ctr:.2f}% |")

    if not revenue_col and not args.value_per_lead:
        print()
        print("Revenue was not found. Treat ROI output as unavailable and use CPL/CPA plus downstream sheet data before making scale decisions.")

    if total["spend"] and total["revenue"] and overall_roi < args.target_roi:
        required_revenue = total["spend"] * args.target_roi
        gap = required_revenue - total["revenue"]
        print()
        print("## ROI Gap")
        print()
        print(f"- Revenue needed for ROI {args.target_roi:g}: {fmt_money(required_revenue)}")
        print(f"- Current revenue gap: {fmt_money(max(0.0, gap))}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
