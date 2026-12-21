#!/usr/bin/env python3
"""Validate an exact native-Feishu paid-media report template snapshot.

The validator deliberately has no authorization escape hatch. A report either
matches the canonical template and its selected stage profile or it fails.
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import sys
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Callable


TEMPLATE_TOKEN = None
STAGES = ("prelaunch", "postlaunch")
CREATION_MODES = ("native_template_copy", "revise_existing_native_report")
CREATION_MODE_TO_OPERATION_MODE = {
    "native_template_copy": "create",
    "revise_existing_native_report": "revise",
}
TABLE_NAMES = ("creative", "adset", "country", "age", "gender")
CHART_NAMES = ("country", "age", "gender")
MAX_TABLE_WIDTH = Decimal("900")
MAX_HORIZONTAL_OVERFLOW = Decimal("1")
TWO_PLACES = Decimal("0.01")

CORE_ORDERS = {
    "prelaunch": (
        "impressions", "spend", "link_clicks", "ctr", "cpc", "cpm", "leads", "cpl"
    ),
    "postlaunch": (
        "impressions", "spend", "link_clicks", "ctr", "cpc", "cpm", "roi",
        "purchases", "purchase_value", "cpa"
    ),
}

CORE_LABELS = {
    "impressions": "曝光", "spend": "花费", "link_clicks": "点击", "ctr": "CTR",
    "cpc": "CPC", "cpm": "CPM", "leads": "邮箱数量", "cpl": "CPL", "roi": "ROI",
    "purchases": "转化数量", "purchase_value": "购买金额", "cpa": "CPA",
}

RAW_METRICS = {
    "prelaunch": ("impressions", "spend", "link_clicks", "leads"),
    "postlaunch": ("impressions", "spend", "link_clicks", "purchases", "purchase_value"),
}

INCOMPATIBLE_RAW_FIELDS = {
    "prelaunch": {"purchases", "purchase_value", "roi", "cpa", "revenue", "orders"},
    "postlaunch": {"leads", "emails", "email_count", "cpl"},
}

BASE_TABLE_CONTRACTS = {
    "prelaunch": {
        "creative": (
            "素材名称", "素材预览", "曝光", "花费", "点击", "CTR", "CPC", "CPM", "邮箱数量", "CPL"
        ),
        "adset": ("广告组名称", "花费", "CTR", "CPC", "邮箱数量", "CPL"),
        "country": ("国家", "花费", "CTR", "CPC", "邮箱数量", "CPL"),
        "age": ("年龄", "花费", "CTR", "CPC", "邮箱数量", "CPL"),
        "gender": ("性别", "花费", "CTR", "CPC", "邮箱数量", "CPL"),
    },
    "postlaunch": {
        "creative": (
            "素材名称", "素材预览", "曝光", "花费", "点击", "CTR", "CPC", "CPM",
            "ROI", "购买数量", "购买金额", "CPA"
        ),
        "adset": ("广告组名称", "花费", "CTR", "CPC", "购买数量", "购买金额", "ROI", "CPA"),
        "country": ("国家", "花费", "CTR", "CPC", "购买数量", "购买金额", "ROI", "CPA"),
        "age": ("年龄", "花费", "CTR", "CPC", "购买数量", "购买金额", "ROI", "CPA"),
        "gender": ("性别", "花费", "CTR", "CPC", "购买数量", "购买金额", "ROI", "CPA"),
    },
}

APPROVED_WIDTH_PROFILES = {
    "prelaunch": {
        "creative": [90, 85, 70, 80, 65, 60, 70, 75, 80, 75],
        "adset_single": [360, 110, 90, 100, 110, 110],
        "adset_multi": [75, 280, 100, 80, 90, 100, 100],
        "country": [110, 120, 90, 100, 110, 110],
        "age": [110, 120, 90, 100, 110, 110],
        "gender": [110, 120, 90, 100, 110, 110],
    },
    "postlaunch": {
        "creative": [85, 80, 65, 75, 60, 55, 65, 70, 55, 70, 85, 70],
        "adset_single": [300, 90, 70, 75, 80, 95, 70, 80],
        "adset_multi": [75, 255, 85, 65, 70, 75, 85, 65, 75],
        "country": [100, 110, 80, 90, 80, 110, 75, 90],
        "age": [100, 110, 80, 90, 80, 110, 75, 90],
        "gender": [100, 110, 80, 90, 80, 110, 75, 90],
    },
}

FIELD_MAP = {
    "曝光": "impressions", "花费": "spend", "点击": "link_clicks", "CTR": "ctr",
    "CPC": "cpc", "CPM": "cpm", "邮箱数量": "leads", "CPL": "cpl", "ROI": "roi",
    "购买数量": "purchases", "购买金额": "purchase_value", "CPA": "cpa",
}

EXPECTED_ROOT_BLOCKS = {"prelaunch": 34, "postlaunch": 36}
EXPECTED_SCOPE = {"prelaunch": "email_lead_only", "postlaunch": "postlaunch_sales_only"}
CONCLUSION_PREFIXES = ("目前结果：", "未来优化：", "风险控制：")
CREATIVE_NAME_RE = re.compile(r"^(?:Image|Video) [1-9]\d*$")
ACCOUNT_LABEL_RE = re.compile(r"^Meta [0-9]{2}$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
MONEY_RE = re.compile(r"^\$(?:0|[1-9]\d{0,2}(?:,\d{3})*)\.\d{2}$")
ROI_SUFFIX_RE = re.compile(
    r"(?i)(?:\bROI\b|投资回报率)\s*(?:为|是|[:：=])?\s*\d+(?:\.\d+)?\s*[xX×倍]"
)

FORBIDDEN_ALL_TEXT = (
    "Paid Media Performance Report", "近期广告投放分析", "客户精简版",
    "Google Asset Group", "Google 资产组",
)
FORBIDDEN_PRELAUNCH_TEXT = (
    "ROI", "CPA", "购买数量", "购买金额", "转化数量", "Purchase", "Revenue",
)


def _text(value: Any) -> str:
    return value if isinstance(value, str) else ""


def _decimal(value: Any) -> Decimal | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        result = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None
    return result if result.is_finite() else None


def _nonnegative_integer(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def _stable_identifier(value: Any) -> str | int | None:
    if isinstance(value, bool) or not isinstance(value, (str, int)):
        return None
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _scroll_position(value: Any) -> dict[str, Decimal] | None:
    if not isinstance(value, dict) or set(value) != {"x", "y"}:
        return None
    result = {axis: _decimal(value.get(axis)) for axis in ("x", "y")}
    if any(item is None or item < 0 for item in result.values()):
        return None
    return {axis: item for axis, item in result.items() if item is not None}


def _table_scroll_offsets(value: Any) -> dict[str, Decimal] | None:
    if not isinstance(value, dict) or set(value) != set(TABLE_NAMES):
        return None
    result = {name: _decimal(value.get(name)) for name in TABLE_NAMES}
    if any(item is None or item < 0 for item in result.values()):
        return None
    return {name: item for name, item in result.items() if item is not None}


def _money(value: Decimal) -> str:
    return f"${value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP):,.2f}"


def _parse_money_display(value: Any) -> Decimal | None:
    text = _text(value).strip()
    if not MONEY_RE.fullmatch(text):
        return None
    return _decimal(text.replace("$", "").replace(",", ""))


def _integer(value: int) -> str:
    return f"{value:,}"


def _ratio(value: Decimal) -> str:
    return f"{value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP):.2f}"


def _percent(value: Decimal) -> str:
    return f"{value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP):.2f}%"


def _raw_values(stage: str, raw: Any) -> dict[str, int | Decimal] | None:
    if stage not in STAGES or not isinstance(raw, dict):
        return None
    impressions = _nonnegative_integer(raw.get("impressions"))
    clicks = _nonnegative_integer(raw.get("link_clicks"))
    spend = _decimal(raw.get("spend"))
    if impressions is None or clicks is None or spend is None or spend < 0:
        return None
    result: dict[str, int | Decimal] = {
        "impressions": impressions, "spend": spend, "link_clicks": clicks,
    }
    if stage == "prelaunch":
        leads = _nonnegative_integer(raw.get("leads"))
        if leads is None:
            return None
        result["leads"] = leads
    else:
        purchases = _nonnegative_integer(raw.get("purchases"))
        purchase_value = _decimal(raw.get("purchase_value"))
        if purchases is None or purchase_value is None or purchase_value < 0:
            return None
        result["purchases"] = purchases
        result["purchase_value"] = purchase_value
    return result


def _expected_display(stage: str, raw: Any) -> dict[str, str] | None:
    values = _raw_values(stage, raw)
    if values is None:
        return None
    impressions = values["impressions"]
    spend = values["spend"]
    clicks = values["link_clicks"]
    assert isinstance(impressions, int) and isinstance(spend, Decimal) and isinstance(clicks, int)
    display = {
        "impressions": _integer(impressions),
        "spend": _money(spend),
        "link_clicks": _integer(clicks),
        "ctr": _percent(Decimal(clicks) * 100 / Decimal(impressions)) if impressions else "0.00%",
        "cpc": _money(spend / Decimal(clicks)) if clicks else "—",
        "cpm": _money(spend * 1000 / Decimal(impressions)) if impressions else "—",
    }
    if stage == "prelaunch":
        leads = values["leads"]
        assert isinstance(leads, int)
        display["leads"] = _integer(leads)
        display["cpl"] = _money(spend / Decimal(leads)) if leads else "—"
    else:
        purchases = values["purchases"]
        purchase_value = values["purchase_value"]
        assert isinstance(purchases, int) and isinstance(purchase_value, Decimal)
        display["roi"] = "0.00" if purchase_value == 0 else (_ratio(purchase_value / spend) if spend else "—")
        display["purchases"] = _integer(purchases)
        display["purchase_value"] = _money(purchase_value)
        display["cpa"] = _money(spend / Decimal(purchases)) if purchases else "—"
    return display


def _table_contract(stage: str, table_name: str, multi_meta: bool) -> tuple[str, ...]:
    contract = BASE_TABLE_CONTRACTS[stage][table_name]
    if table_name == "adset" and multi_meta:
        return ("账号",) + contract
    return contract


def _approved_width_profile(stage: str, table_name: str, multi_meta: bool) -> list[int]:
    key = f"adset_{'multi' if multi_meta else 'single'}" if table_name == "adset" else table_name
    return APPROVED_WIDTH_PROFILES[stage][key].copy()


def _expected_headings(since: date, until: date) -> list[str]:
    date_label = f"{since.month} 月 {since.day} 日 - {until.month} 月 {until.day} 日"
    return [
        f"一、核心数据指标（{date_label}）", "素材分析", "二、广告组分析", "三、人群分析",
        "国家表现", "年龄表现", "性别表现", "四、分析结论",
    ]


def _contains_incompatible_raw(stage: str, raw: dict[str, Any]) -> list[str]:
    return sorted(INCOMPATIBLE_RAW_FIELDS[stage].intersection(raw))


def _sum_raw_rows(stage: str, raw_rows: list[dict[str, Any]]) -> dict[str, int | Decimal] | None:
    total: dict[str, int | Decimal] = {
        key: Decimal("0") if key in {"spend", "purchase_value"} else 0
        for key in RAW_METRICS[stage]
    }
    for raw in raw_rows:
        values = _raw_values(stage, raw)
        if values is None:
            return None
        for key in RAW_METRICS[stage]:
            total[key] += values[key]  # type: ignore[operator]
    return total


def _metrics_equal(stage: str, left: Any, right: Any) -> bool:
    left_values = _raw_values(stage, left)
    right_values = _raw_values(stage, right)
    if left_values is None or right_values is None:
        return False
    for key in RAW_METRICS[stage]:
        if key in {"spend", "purchase_value"}:
            if abs(Decimal(left_values[key]) - Decimal(right_values[key])) > Decimal("0.02"):
                return False
        elif left_values[key] != right_values[key]:
            return False
    return True


def _sum_platform_totals(stage: str, totals: dict[str, Any]) -> dict[str, int | Decimal] | None:
    if not all(isinstance(raw, dict) for raw in totals.values()):
        return None
    return _sum_raw_rows(stage, list(totals.values()))


def _raw_has_activity(stage: str, raw: Any) -> bool:
    values = _raw_values(stage, raw)
    if values is None:
        return False
    return any(Decimal(value) > 0 for value in values.values())


def _column_values(tables: dict[str, Any], table_name: str, header: str) -> list[str]:
    table = tables.get(table_name)
    if not isinstance(table, dict):
        return []
    headers = table.get("headers")
    rows = table.get("rows")
    if not isinstance(headers, list) or header not in headers or not isinstance(rows, list):
        return []
    index = headers.index(header)
    values: list[str] = []
    for row in rows:
        if isinstance(row, list) and len(row) == len(headers):
            value = _text(row[index]).strip()
            if value:
                values.append(value)
    return values


def _expected_conclusion_text(
    stage: str, core: dict[str, Any], slots: dict[str, Any]
) -> tuple[str, str, str, str] | None:
    stable = _text(slots.get("stable")).strip()
    efficient_list = slots.get("efficient_list")
    low = _text(slots.get("low")).strip()
    adset_list = slots.get("adset_list")
    primary_country = _text(slots.get("primary_country")).strip()
    growth_country_list = slots.get("growth_country_list")
    priority_age = _text(slots.get("priority_age")).strip()
    threshold = _text(slots.get("risk_spend_threshold")).strip()
    if (
        not stable
        or not low
        or not primary_country
        or not priority_age
        or not threshold
        or not isinstance(efficient_list, list)
        or not efficient_list
        or not all(isinstance(item, str) and item for item in efficient_list)
        or not isinstance(adset_list, list)
        or not adset_list
        or not all(isinstance(item, str) and item for item in adset_list)
        or not isinstance(growth_country_list, list)
        or not growth_country_list
        or not all(isinstance(item, str) and item for item in growth_country_list)
    ):
        return None
    efficient_text = "、".join(efficient_list)
    adset_text = "、".join(adset_list)
    growth_country_text = "、".join(growth_country_list)
    efficiency = "邮箱获取效率" if stage == "prelaunch" else "转化效率"
    creative_conclusion = (
        f"素材结论：{stable} 兼具规模与稳定性；{efficient_text} 的{efficiency}相对更好；"
        f"{low} 明显低于账户基线。其余素材样本较小，暂不作胜负结论。"
    )
    if stage == "prelaunch":
        current = (
            f"目前结果：完整日累计花费 {core.get('spend')}，获得 {core.get('impressions')} 次曝光与 "
            f"{core.get('link_clicks')} 次点击；CTR 为 {core.get('ctr')}、CPC 为 {core.get('cpc')}、"
            f"CPM 为 {core.get('cpm')}。累计获得 {core.get('leads')} 个邮箱，CPL 为 {core.get('cpl')}。"
        )
        risk = (
            f"风险控制：每次预算调整不超过 20%；单一对象累计花费达到约 {threshold} "
            "仍无邮箱时，再进入暂停复核。"
        )
    else:
        status_sentence = _text(slots.get("status_sentence")).strip()
        if not status_sentence:
            return None
        current = (
            f"目前结果：完整日累计花费 {core.get('spend')}，获得 {core.get('impressions')} 次曝光与 "
            f"{core.get('link_clicks')} 次点击；CTR 为 {core.get('ctr')}、CPC 为 {core.get('cpc')}、"
            f"CPM 为 {core.get('cpm')}。Meta 后台登记购买金额 {core.get('purchase_value')}，"
            f"ROI {core.get('roi')}、CPA {core.get('cpa')}。{status_sentence}"
        )
        risk = (
            f"风险控制：完成 Meta、UTM 与 Kickstarter 订单对账前，每次预算调整不超过 20%；"
            f"单一对象累计花费达到约 {threshold} 仍无购买时，再进入暂停复核。"
        )
    future = (
        f"未来优化：预算优先保留在全周期表现较稳的 {adset_text} 等受众组合；"
        f"地区层面守住{primary_country}的主要规模，以{growth_country_text}作为受控增量方向，"
        f"年龄层面优先验证 {priority_age}。调整采用小幅、单变量方式，每次至少观察 3 个完整日。"
    )
    return creative_conclusion, current, future, risk


def _validate(snapshot: dict[str, Any]) -> list[str]:
    issues: list[str] = []
    if "authorizations" in snapshot:
        issues.append("authorizations are forbidden; the template has no extension escape hatch")
    if "scope" in snapshot:
        issues.append("legacy scope is forbidden; use source_scope")

    metadata = snapshot.get("metadata")
    if not isinstance(metadata, dict):
        issues.append("metadata must be an object")
        metadata = {}
    stage = _text(metadata.get("stage"))
    if stage not in STAGES:
        issues.append("metadata.stage must be prelaunch or postlaunch")
        stage = "postlaunch"
    for key in ("title", "document_token", "project", "currency", "date_since", "date_until"):
        if not _text(metadata.get(key)).strip():
            issues.append(f"metadata.{key} is required")
    if metadata.get("document_type") != "feishu_docx":
        issues.append("metadata.document_type must be feishu_docx")
    creation_mode = _text(metadata.get("creation_mode"))
    if creation_mode not in CREATION_MODES:
        issues.append(
            "metadata.creation_mode must be native_template_copy or revise_existing_native_report"
        )
    operation_mode = _text(metadata.get("operation_mode"))
    if operation_mode not in set(CREATION_MODE_TO_OPERATION_MODE.values()):
        issues.append("metadata.operation_mode must be create or revise")
    expected_operation_mode = CREATION_MODE_TO_OPERATION_MODE.get(creation_mode)
    if expected_operation_mode is not None and operation_mode != expected_operation_mode:
        issues.append(
            "metadata.operation_mode must match metadata.creation_mode: "
            f"{creation_mode} requires {expected_operation_mode}"
        )
    if not TEMPLATE_TOKEN or metadata.get("template_token") != TEMPLATE_TOKEN:
        issues.append("metadata.template_token must be the approved master identifier")
    if metadata.get("document_token") == TEMPLATE_TOKEN:
        issues.append("metadata.document_token must not equal the master template token")
    if metadata.get("import_used") is not False:
        issues.append("metadata.import_used must be false")
    if metadata.get("export_used") is not False:
        issues.append("metadata.export_used must be false")
    if metadata.get("source_status") != "ok":
        issues.append("metadata.source_status must be ok")
    if metadata.get("currency") != "USD":
        issues.append("metadata.currency must be USD")
    if metadata.get("partial_day_included") is not False:
        issues.append("metadata.partial_day_included must be false")
    revision = metadata.get("template_revision")
    if not isinstance(revision, int) or isinstance(revision, bool) or revision <= 0:
        issues.append("metadata.template_revision must be a positive integer")
    target_revision_before_write = metadata.get("target_revision_before_write")
    target_revision_final = metadata.get("target_revision_final")
    target_revision_before_write_valid = (
        isinstance(target_revision_before_write, int)
        and not isinstance(target_revision_before_write, bool)
        and target_revision_before_write > 0
    )
    target_revision_final_valid = (
        isinstance(target_revision_final, int)
        and not isinstance(target_revision_final, bool)
        and target_revision_final > 0
    )
    if not target_revision_before_write_valid:
        issues.append("metadata.target_revision_before_write must be a positive integer")
    if not target_revision_final_valid:
        issues.append("metadata.target_revision_final must be a positive integer")
    if (
        target_revision_before_write_valid and target_revision_final_valid
        and target_revision_final < target_revision_before_write
    ):
        issues.append(
            "metadata.target_revision_final must not be earlier than target_revision_before_write"
        )

    browser_qa = snapshot.get("browser_qa")
    if not isinstance(browser_qa, dict):
        issues.append("browser_qa must be an object")
        browser_qa = {}
    if browser_qa.get("channel") != "chatgpt_chrome_extension":
        issues.append("browser_qa.channel must be chatgpt_chrome_extension")
    if browser_qa.get("mode") != "background_read_only":
        issues.append("browser_qa.mode must be background_read_only")
    document_token = _text(metadata.get("document_token")).strip()
    if browser_qa.get("target_document_token") != document_token:
        issues.append("browser_qa.target_document_token must match metadata.document_token")
    target_url = _text(browser_qa.get("target_url")).strip()
    target_path = rf"/docx/{re.escape(document_token)}(?:[/?#]|$)" if document_token else ""
    if not target_path or re.search(target_path, target_url) is None:
        issues.append("browser_qa.target_url must contain the exact target document token")
    if browser_qa.get("target_url_verified") is not True:
        issues.append("browser_qa.target_url_verified must be true")
    if browser_qa.get("browser_zoom_percent") != 100:
        issues.append("browser_qa.browser_zoom_percent must be 100")
    for key in (
        "desktop_input_event_count", "uia_interaction_count", "window_activation_count",
        "page_mutation_count", "issue_count",
    ):
        if browser_qa.get(key) != 0:
            issues.append(f"browser_qa.{key} must be 0")
    for key in (
        "foreground_window_unchanged", "active_tab_unchanged", "scroll_position_restored",
        "background_visibility_verified",
    ):
        if browser_qa.get(key) is not True:
            issues.append(f"browser_qa.{key} must be true")
    if browser_qa.get("edit_state_entered") is not False:
        issues.append("browser_qa.edit_state_entered must be false")
    if browser_qa.get("target_tab_active_during_qa") is not False:
        issues.append("browser_qa.target_tab_active_during_qa must be false")
    if browser_qa.get("target_window_focused_during_qa") is not False:
        issues.append("browser_qa.target_window_focused_during_qa must be false")

    target_tab_id = _stable_identifier(browser_qa.get("target_tab_id"))
    if target_tab_id is None:
        issues.append("browser_qa.target_tab_id must be a nonempty stable identifier")
    target_window_id = _stable_identifier(browser_qa.get("target_window_id"))
    if target_window_id is None:
        issues.append("browser_qa.target_window_id must be a nonempty stable identifier")
    initial_foreground = _stable_identifier(browser_qa.get("initial_foreground_window_id"))
    final_foreground = _stable_identifier(browser_qa.get("final_foreground_window_id"))
    if initial_foreground is None or final_foreground is None:
        issues.append("browser_qa foreground window identifiers must be nonempty stable identifiers")
    elif initial_foreground != final_foreground:
        issues.append("browser_qa foreground window identifiers must remain unchanged")
    if (
        target_window_id is not None and initial_foreground is not None
        and target_window_id == initial_foreground
    ):
        issues.append("browser_qa target window must not be the initial foreground window")
    if (
        target_window_id is not None and final_foreground is not None
        and target_window_id == final_foreground
    ):
        issues.append("browser_qa target window must not be the final foreground window")
    initial_active_tab = _stable_identifier(browser_qa.get("initial_active_tab_id"))
    final_active_tab = _stable_identifier(browser_qa.get("final_active_tab_id"))
    if initial_active_tab is None or final_active_tab is None:
        issues.append("browser_qa active tab identifiers must be nonempty stable identifiers")
    elif initial_active_tab != final_active_tab:
        issues.append("browser_qa active tab identifiers must remain unchanged")
    if (
        target_tab_id is not None and initial_active_tab is not None
        and target_tab_id == initial_active_tab
    ):
        issues.append("browser_qa target tab must not be the initial active tab")
    if (
        target_tab_id is not None and final_active_tab is not None
        and target_tab_id == final_active_tab
    ):
        issues.append("browser_qa target tab must not be the final active tab")

    initial_page_scroll = _scroll_position(browser_qa.get("initial_page_scroll"))
    final_page_scroll = _scroll_position(browser_qa.get("final_page_scroll"))
    if initial_page_scroll is None or final_page_scroll is None:
        issues.append("browser_qa page scroll positions must contain nonnegative x and y values")
    elif initial_page_scroll != final_page_scroll:
        issues.append("browser_qa final_page_scroll must exactly restore initial_page_scroll")
    initial_table_scroll = _table_scroll_offsets(browser_qa.get("initial_table_scroll_left"))
    final_table_scroll = _table_scroll_offsets(browser_qa.get("final_table_scroll_left"))
    if initial_table_scroll is None or final_table_scroll is None:
        issues.append(
            "browser_qa table scroll offsets must cover all five tables with nonnegative values"
        )
    elif initial_table_scroll != final_table_scroll:
        issues.append(
            "browser_qa final_table_scroll_left must exactly restore initial_table_scroll_left"
        )

    revision_before = browser_qa.get("document_revision_before")
    revision_after = browser_qa.get("document_revision_after")
    if (
        not isinstance(revision_before, int) or isinstance(revision_before, bool)
        or revision_before <= 0 or not isinstance(revision_after, int)
        or isinstance(revision_after, bool) or revision_after <= 0
    ):
        issues.append("browser_qa document revisions must be positive integers")
    else:
        if revision_before != revision_after:
            issues.append("browser_qa document revision must remain unchanged during read-only QA")
        if target_revision_final_valid and revision_before != target_revision_final:
            issues.append(
                "browser_qa.document_revision_before must equal metadata.target_revision_final"
            )
        if target_revision_final_valid and revision_after != target_revision_final:
            issues.append(
                "browser_qa.document_revision_after must equal metadata.target_revision_final"
            )
    if browser_qa.get("measured_table_names") != list(TABLE_NAMES):
        issues.append(f"browser_qa.measured_table_names must exactly equal {list(TABLE_NAMES)}")
    if browser_qa.get("readback_chart_names") != list(CHART_NAMES):
        issues.append(f"browser_qa.readback_chart_names must exactly equal {list(CHART_NAMES)}")

    account_ids = metadata.get("meta_account_ids")
    if not isinstance(account_ids, list) or not account_ids or not all(
        isinstance(item, str) and item.strip() for item in account_ids
    ):
        issues.append("metadata.meta_account_ids must be a nonempty list of strings")
        account_ids = []
    elif len(account_ids) != len(set(account_ids)):
        issues.append("metadata.meta_account_ids must be unique")
    account_labels = metadata.get("meta_account_labels")
    expected_account_labels = {
        account_id: f"Meta {index:02d}" for index, account_id in enumerate(account_ids, start=1)
    }
    if not isinstance(account_labels, dict) or set(account_labels) != set(account_ids):
        issues.append("metadata.meta_account_labels keys must exactly match metadata.meta_account_ids")
        account_labels = {}
    else:
        ordered_labels = [account_labels.get(account_id) for account_id in account_ids]
        expected_ordered_labels = [expected_account_labels[account_id] for account_id in account_ids]
        if ordered_labels != expected_ordered_labels:
            issues.append("metadata.meta_account_labels must follow Meta 01, Meta 02 order")
        if not all(isinstance(item, str) for item in ordered_labels):
            issues.append("metadata.meta_account_labels values must be strings")
        elif len(ordered_labels) != len(set(ordered_labels)):
            issues.append("metadata.meta_account_labels values must be unique")
    google_ids = metadata.get("google_account_ids")
    if not isinstance(google_ids, list) or not all(isinstance(item, str) and item.strip() for item in google_ids):
        issues.append("metadata.google_account_ids must be a list of strings")
        google_ids = []
    elif len(google_ids) != len(set(google_ids)):
        issues.append("metadata.google_account_ids must be unique")
    if stage == "postlaunch" and google_ids:
        issues.append("metadata.google_account_ids must be empty for the postlaunch template")
    permitted_google_ids = google_ids if stage == "prelaunch" else []
    multi_meta = len(account_ids) > 1

    parsed_dates: dict[str, date] = {}
    for key in ("date_since", "date_until"):
        try:
            parsed_dates[key] = date.fromisoformat(_text(metadata.get(key)))
        except ValueError:
            issues.append(f"metadata.{key} must use YYYY-MM-DD")
    if len(parsed_dates) == 2:
        if parsed_dates["date_since"] > parsed_dates["date_until"]:
            issues.append("metadata.date_since must not be after date_until")
        expected_title = (
            f"{_text(metadata.get('project'))} 广告投放分析 "
            f"{metadata.get('date_since')} 至 {metadata.get('date_until')}"
        )
        if metadata.get("title") != expected_title:
            issues.append(f"metadata.title must exactly equal: {expected_title}")

    source_scope = snapshot.get("source_scope")
    if not isinstance(source_scope, dict):
        issues.append("source_scope must be an object")
        source_scope = {}
    expected_core_platforms = ["meta", "google"] if permitted_google_ids else ["meta"]
    if source_scope.get("core_platforms") != expected_core_platforms:
        issues.append(f"source_scope.core_platforms must equal {expected_core_platforms}")
    if source_scope.get("breakdown_platforms") != ["meta"]:
        issues.append("source_scope.breakdown_platforms must equal ['meta']")
    if source_scope.get("stage_campaign_scope") != EXPECTED_SCOPE[stage]:
        issues.append(f"source_scope.stage_campaign_scope must be {EXPECTED_SCOPE[stage]}")
    if source_scope.get("meta_account_count") != len(account_ids):
        issues.append("source_scope.meta_account_count must match metadata.meta_account_ids")
    expected_google_compatibility = bool(permitted_google_ids)
    for key in (
        "google_definition_compatibility_verified",
        "google_currency_compatibility_verified",
        "google_date_range_compatibility_verified",
    ):
        if source_scope.get(key) is not expected_google_compatibility:
            issues.append(f"source_scope.{key} must be {str(expected_google_compatibility).lower()}")
    for key in (
        "mixed_stage_row_count",
        "google_asset_group_row_count",
        "deposit_campaign_row_count",
        "kickstarter_prelaunch_page_row_count",
    ):
        if source_scope.get(key) != 0:
            issues.append(f"source_scope.{key} must be 0")
    if stage == "prelaunch":
        for key in (
            "postlaunch_sales_campaign_row_count", "non_email_campaign_row_count",
        ):
            if source_scope.get(key) != 0:
                issues.append(f"source_scope.{key} must be 0 for prelaunch")
    else:
        for key in ("email_lead_campaign_row_count", "non_sales_campaign_row_count"):
            if source_scope.get(key) != 0:
                issues.append(f"source_scope.{key} must be 0 for postlaunch")

    structure = snapshot.get("structure")
    if not isinstance(structure, dict):
        issues.append("structure must be an object")
        structure = {}
    if structure.get("root_block_count") != EXPECTED_ROOT_BLOCKS[stage]:
        issues.append(f"structure.root_block_count must be {EXPECTED_ROOT_BLOCKS[stage]} for {stage}")
    if len(parsed_dates) == 2:
        if structure.get("heading_sequence") != _expected_headings(parsed_dates["date_since"], parsed_dates["date_until"]):
            issues.append("structure.heading_sequence does not exactly match the template")
    expected_counts = {
        "native_table_count": 5, "horizontal_chart_count": 3,
        "creative_conclusion_paragraph_count": 1, "analysis_conclusion_bullet_count": 3,
        "body_title_repeat_count": 0, "extra_module_count": 0,
        "google_asset_group_block_count": 0,
    }
    for key, expected in expected_counts.items():
        if structure.get(key) != expected:
            issues.append(f"structure.{key} must be {expected}")
    for key in (
        "template_static_diff_count", "root_order_diff_count", "style_diff_count",
        "position_diff_count", "punctuation_diff_count", "dynamic_text_form_diff_count",
        "conclusion_punctuation_diff_count", "conclusion_evidence_diff_count", "extra_block_count",
    ):
        if structure.get(key) != 0:
            issues.append(f"structure.{key} must be 0")
    if creation_mode == "native_template_copy":
        if structure.get("native_template_copy_readback_ok") is not True:
            issues.append("structure.native_template_copy_readback_ok must be true")
    elif creation_mode == "revise_existing_native_report":
        if structure.get("existing_native_report_readback_ok") is not True:
            issues.append("structure.existing_native_report_readback_ok must be true")

    numeric_core = snapshot.get("numeric_core")
    if not isinstance(numeric_core, dict):
        issues.append("numeric_core must be an object")
        numeric_core = {}
    incompatible = _contains_incompatible_raw(stage, numeric_core)
    if incompatible:
        issues.append(f"numeric_core contains stage-incompatible fields: {', '.join(incompatible)}")
    expected_display = _expected_display(stage, numeric_core)
    if expected_display is None:
        issues.append(f"numeric_core must contain valid {stage} raw metrics")

    core = snapshot.get("core_metrics")
    if not isinstance(core, dict):
        issues.append("core_metrics must be an object")
        core = {}
    core_order = CORE_ORDERS[stage]
    if tuple(core) != core_order:
        issues.append(f"core_metrics keys and order must exactly equal {list(core_order)}")
    if expected_display is not None:
        for key in core_order:
            if core.get(key) != expected_display[key]:
                issues.append(
                    f"core_metrics.{key} does not match raw metrics: expected {expected_display[key]}, got {core.get(key)}"
                )
    expected_lines = [f"{CORE_LABELS[key]}：{core.get(key, '')}" for key in core_order]
    if snapshot.get("core_lines") != expected_lines:
        issues.append("core_lines must exactly match the template labels, punctuation, values, and order")

    tables = snapshot.get("tables")
    if not isinstance(tables, dict):
        issues.append("tables must be an object")
        tables = {}
    if tuple(tables) != TABLE_NAMES or set(tables) != set(TABLE_NAMES):
        issues.append(f"tables must contain exactly these five tables in order: {list(TABLE_NAMES)}")

    creative_identities: list[str] = []
    creative_source_account_ids: set[str] = set()
    all_table_raw_rows: dict[str, list[dict[str, Any]]] = {}
    for table_name in TABLE_NAMES:
        table = tables.get(table_name)
        if not isinstance(table, dict):
            issues.append(f"missing table: {table_name}")
            continue
        contract = _table_contract(stage, table_name, multi_meta)
        headers = table.get("headers")
        rows = table.get("rows")
        raw_rows = table.get("raw_rows")
        if headers != list(contract):
            issues.append(f"{table_name} headers must exactly equal {list(contract)}")
        if table.get("native_feishu_table") is not True:
            issues.append(f"{table_name} must be a native Feishu table")
        if table.get("header_row") is not True:
            issues.append(f"{table_name} header_row must be true")
        if table.get("header_bold") is not True:
            issues.append(f"{table_name} header must be bold")
        fill_color = _text(table.get("header_fill_color_readback")).strip()
        if not HEX_COLOR_RE.fullmatch(fill_color):
            issues.append(f"{table_name} header_fill_color_readback must be a hex color")
        if fill_color.casefold() in {"#ffffff", "#fff", "transparent"}:
            issues.append(f"{table_name} header fill must provide a non-white color distinction")
        output_fingerprint = _text(table.get("output_header_style_fingerprint"))
        template_fingerprint = _text(table.get("template_header_style_fingerprint"))
        if not SHA256_RE.fullmatch(output_fingerprint):
            issues.append(f"{table_name} output_header_style_fingerprint must be sha256")
        if not SHA256_RE.fullmatch(template_fingerprint):
            issues.append(f"{table_name} template_header_style_fingerprint must be sha256")
        if output_fingerprint != template_fingerprint:
            issues.append(f"{table_name} header style fingerprints must match")
        if table.get("header_has_color_distinction_readback") is not True:
            issues.append(f"{table_name} header_has_color_distinction_readback must be true")
        contrast_ratio = _decimal(table.get("header_contrast_ratio"))
        if contrast_ratio is None or contrast_ratio < Decimal("3"):
            issues.append(f"{table_name} header_contrast_ratio must be at least 3")
        if table.get("header_fill_matches_template") is not True:
            issues.append(f"{table_name} header fill must visually match the template")
        if table.get("header_visual_readback_ok") is not True:
            issues.append(f"{table_name} header visual readback must be true")
        if table.get("approved_width_profile_readback_ok") is not True:
            issues.append(f"{table_name} approved_width_profile_readback_ok must be true")
        if table.get("browser_zoom_percent") != 100:
            issues.append(f"{table_name} browser_zoom_percent must be 100")
        widths = table.get("column_widths")
        approved_widths = _approved_width_profile(stage, table_name, multi_meta)
        if widths != approved_widths:
            issues.append(f"{table_name} column_widths must exactly match approved profile {approved_widths}")
        if isinstance(widths, list):
            parsed_widths = [_decimal(item) for item in widths]
            if any(item is None or item <= 0 for item in parsed_widths):
                issues.append(f"{table_name} column_widths must be positive numbers")
            elif sum((item for item in parsed_widths if item is not None), Decimal("0")) > MAX_TABLE_WIDTH:
                issues.append(f"{table_name} total column width must not exceed 900")
        scroll_width = _decimal(table.get("dom_scroll_width"))
        client_width = _decimal(table.get("dom_client_width"))
        if scroll_width is None or scroll_width <= 0:
            issues.append(f"{table_name} dom_scroll_width must be a positive number")
        if client_width is None or client_width <= 0:
            issues.append(f"{table_name} dom_client_width must be a positive number")
        if scroll_width is not None and client_width is not None and scroll_width > client_width + 1:
            issues.append(f"{table_name} dom_scroll_width must not exceed dom_client_width by more than 1 px")
        overflow = _decimal(table.get("dom_horizontal_overflow_px"))
        if overflow is None or overflow < 0 or overflow > MAX_HORIZONTAL_OVERFLOW:
            issues.append(f"{table_name} DOM horizontal overflow must be between 0 and 1 px")
        elif scroll_width is not None and client_width is not None:
            expected_overflow = max(Decimal("0"), scroll_width - client_width)
            if abs(overflow - expected_overflow) > Decimal("0.01"):
                issues.append(f"{table_name} DOM horizontal overflow does not match scroll/client widths")
        if table.get("viewport_edges_visible_readback_ok") is not True:
            issues.append(f"{table_name} left and right edges must be visible without horizontal dragging")
        if not isinstance(rows, list) or not rows:
            issues.append(f"{table_name} must have at least one visible row")
            rows = []
        if not isinstance(raw_rows, list) or len(raw_rows) != len(rows) or not all(
            isinstance(item, dict) for item in raw_rows
        ):
            issues.append(f"{table_name} raw_rows must match the visible row count")
            raw_rows = []
        else:
            all_table_raw_rows[table_name] = raw_rows

        for row_index, row in enumerate(rows, start=1):
            if not isinstance(row, list) or len(row) != len(contract):
                issues.append(f"{table_name} row {row_index} width does not match headers")
                continue
            if row_index > len(raw_rows):
                continue
            raw = raw_rows[row_index - 1]
            incompatible = _contains_incompatible_raw(stage, raw)
            if incompatible:
                issues.append(
                    f"{table_name} raw row {row_index} contains stage-incompatible fields: {', '.join(incompatible)}"
                )
            if raw.get("platform") != "meta":
                issues.append(f"{table_name} raw row {row_index} must be Meta-only")
            if raw.get("stage_scope") != EXPECTED_SCOPE[stage]:
                issues.append(f"{table_name} raw row {row_index} has the wrong stage scope")
            display = _expected_display(stage, raw)
            if display is None:
                issues.append(f"{table_name} raw row {row_index} has invalid metrics")
                continue
            row_map = dict(zip(contract, row))
            for header, metric_key in FIELD_MAP.items():
                if header in row_map and row_map[header] != display[metric_key]:
                    issues.append(
                        f"{table_name} row {row_index} {header} does not match raw metrics: "
                        f"expected {display[metric_key]}, got {row_map[header]}"
                    )

            if table_name == "creative":
                label = _text(raw.get("label"))
                if not CREATIVE_NAME_RE.fullmatch(label):
                    issues.append(f"creative row {row_index} name must be Image N or Video N")
                if row_map.get("素材名称") != label:
                    issues.append(f"creative row {row_index} label does not match raw row")
                identity = _text(raw.get("creative_identity")).strip()
                if not identity:
                    issues.append(f"creative row {row_index} creative_identity is required")
                else:
                    creative_identities.append(identity)
                source_accounts = raw.get("source_account_ids")
                if not isinstance(source_accounts, list) or not source_accounts or not all(
                    isinstance(item, str) and item in account_ids for item in source_accounts
                ):
                    issues.append(f"creative row {row_index} source_account_ids are invalid")
                elif len(source_accounts) != len(set(source_accounts)):
                    issues.append(f"creative row {row_index} source_account_ids must be unique")
                else:
                    creative_source_account_ids.update(source_accounts)
                preview_token = _text(raw.get("preview_token"))
                if not preview_token or row_map.get("素材预览") != preview_token:
                    issues.append(f"creative row {row_index} preview token does not match raw row")
                if not SHA256_RE.fullmatch(_text(raw.get("preview_sha256"))):
                    issues.append(f"creative row {row_index} preview sha256 is invalid")
                width = raw.get("preview_width")
                height = raw.get("preview_height")
                if not isinstance(width, int) or not isinstance(height, int) or min(width, height) <= 0:
                    issues.append(f"creative row {row_index} preview dimensions are invalid")
                if raw.get("preview_readback_ok") is not True:
                    issues.append(f"creative row {row_index} preview readback must be true")
            elif table_name == "adset":
                label = _text(raw.get("label"))
                if row_map.get("广告组名称") != label or not label:
                    issues.append(f"adset row {row_index} name does not exactly match raw row")
                account_id = _text(raw.get("account_id"))
                if account_id not in account_ids:
                    issues.append(f"adset row {row_index} account_id is outside the selected Meta accounts")
                account_label = _text(raw.get("account_label"))
                if account_label != account_labels.get(account_id):
                    issues.append(f"adset row {row_index} account label must match metadata mapping")
                if multi_meta:
                    if not ACCOUNT_LABEL_RE.fullmatch(account_label):
                        issues.append(f"adset row {row_index} account label must use Meta NN")
                    if row_map.get("账号") != account_label:
                        issues.append(f"adset row {row_index} account marker must be the leftmost column")
            else:
                label_header = contract[0]
                if row_map.get(label_header) != _text(raw.get("label")) or not _text(raw.get("label")):
                    issues.append(f"{table_name} row {row_index} label does not match raw row")

    if len(creative_identities) != len(set(creative_identities)):
        issues.append("creative_identity values must be unique after cross-account aggregation")

    charts = snapshot.get("charts")
    if not isinstance(charts, dict):
        issues.append("charts must be an object")
        charts = {}
    if tuple(charts) != CHART_NAMES or set(charts) != set(CHART_NAMES):
        issues.append(f"charts must contain exactly these three charts in order: {list(CHART_NAMES)}")
    chart_tokens: list[str] = []
    chart_hashes: list[str] = []
    for chart_name in CHART_NAMES:
        chart = charts.get(chart_name)
        if not isinstance(chart, dict):
            issues.append(f"missing chart: {chart_name}")
            continue
        if chart.get("type") != "horizontal_bar":
            issues.append(f"{chart_name} chart must be horizontal_bar")
        if stage == "prelaunch" and chart.get("metric") != "CPL":
            issues.append(f"{chart_name} prelaunch chart metric must be CPL")
        if stage == "postlaunch" and not _text(chart.get("metric")).strip():
            issues.append(f"{chart_name} postlaunch chart metric must be read back from the frozen template")
        if chart.get("metric_readback_ok") is not True:
            issues.append(f"{chart_name} chart metric_readback_ok must be true")
        if chart.get("stage_metric_legal") is not True:
            issues.append(f"{chart_name} chart metric must be legal for the selected stage")
        if chart.get("template_metric_diff_count") != 0:
            issues.append(f"{chart_name} chart template_metric_diff_count must be 0")
        if chart.get("native_feishu_image") is not True:
            issues.append(f"{chart_name} chart must be a native Feishu image block")
        if chart.get("readback_ok") is not True:
            issues.append(f"{chart_name} chart readback must be true")
        width = chart.get("width")
        height = chart.get("height")
        if not isinstance(width, int) or not isinstance(height, int) or width <= 0 or height <= 0:
            issues.append(f"{chart_name} chart dimensions are invalid")
        overflow = _decimal(chart.get("dom_horizontal_overflow_px"))
        if overflow is None or overflow < 0 or overflow > MAX_HORIZONTAL_OVERFLOW:
            issues.append(f"{chart_name} chart horizontal overflow must be between 0 and 1 px")
        token = _text(chart.get("media_token"))
        digest = _text(chart.get("sha256"))
        if not token:
            issues.append(f"{chart_name} chart media_token is required")
        else:
            chart_tokens.append(token)
        if not SHA256_RE.fullmatch(digest):
            issues.append(f"{chart_name} chart sha256 is invalid")
        else:
            chart_hashes.append(digest)
    if len(chart_tokens) != len(set(chart_tokens)):
        issues.append("chart media tokens must be unique")
    if len(chart_hashes) != len(set(chart_hashes)):
        issues.append("chart images must be unique")

    creative_conclusion = _text(snapshot.get("creative_conclusion"))
    if not creative_conclusion.startswith("素材结论：") or "\n" in creative_conclusion:
        issues.append("creative_conclusion must be one paragraph beginning with 素材结论：")
    conclusions = snapshot.get("conclusions")
    if not isinstance(conclusions, list) or len(conclusions) != 3:
        issues.append("conclusions must contain exactly three bullet strings")
        conclusions = []
    else:
        for index, prefix in enumerate(CONCLUSION_PREFIXES):
            paragraph = _text(conclusions[index])
            if not paragraph.startswith(prefix) or "\n" in paragraph:
                issues.append(f"conclusion {index + 1} must be one bullet beginning with {prefix}")
    conclusion_slots = snapshot.get("conclusion_slots")
    if not isinstance(conclusion_slots, dict):
        issues.append("conclusion_slots must be an object")
        conclusion_slots = {}
    common_slot_keys = {
        "stable", "efficient_list", "low", "adset_list", "primary_country",
        "growth_country_list", "priority_age", "risk_spend_threshold",
    }
    expected_slot_keys = common_slot_keys | (
        {"status_sentence", "status_evidence_readback_ok"} if stage == "postlaunch" else set()
    )
    if set(conclusion_slots) != expected_slot_keys:
        issues.append(f"conclusion_slots keys must exactly equal {sorted(expected_slot_keys)}")
    creative_names = set(_column_values(tables, "creative", "素材名称"))
    adset_names = set(_column_values(tables, "adset", "广告组名称"))
    country_names = set(_column_values(tables, "country", "国家"))
    age_names = set(_column_values(tables, "age", "年龄"))
    for key in ("stable", "low"):
        value = _text(conclusion_slots.get(key)).strip()
        if not CREATIVE_NAME_RE.fullmatch(value) or value not in creative_names:
            issues.append(f"conclusion_slots.{key} must be an Image N or Video N from the creative table")
    efficient_list = conclusion_slots.get("efficient_list")
    if not isinstance(efficient_list, list) or not efficient_list:
        issues.append("conclusion_slots.efficient_list must contain at least one creative")
    elif not all(isinstance(item, str) and item for item in efficient_list):
        issues.append("conclusion_slots.efficient_list values must be nonempty strings")
    elif len(efficient_list) != len(set(efficient_list)):
        issues.append("conclusion_slots.efficient_list must not contain duplicates")
    elif any(item not in creative_names for item in efficient_list):
        issues.append("conclusion_slots.efficient_list values must come from the creative table")
    stable = _text(conclusion_slots.get("stable")).strip()
    low = _text(conclusion_slots.get("low")).strip()
    if (
        isinstance(efficient_list, list)
        and all(isinstance(item, str) for item in efficient_list)
        and len([stable, low, *efficient_list]) != len(set([stable, low, *efficient_list]))
    ):
        issues.append("conclusion_slots stable, low, and efficient_list must be mutually distinct")
    adset_list = conclusion_slots.get("adset_list")
    if not isinstance(adset_list, list) or not adset_list:
        issues.append("conclusion_slots.adset_list must contain at least one ad set")
    elif not all(isinstance(item, str) and item for item in adset_list):
        issues.append("conclusion_slots.adset_list values must be nonempty strings")
    elif len(adset_list) != len(set(adset_list)):
        issues.append("conclusion_slots.adset_list must not contain duplicates")
    elif any(item not in adset_names for item in adset_list):
        issues.append("conclusion_slots.adset_list values must come from the adset table")
    primary_country = _text(conclusion_slots.get("primary_country")).strip()
    if primary_country not in country_names:
        issues.append("conclusion_slots.primary_country must come from the country table")
    growth_country_list = conclusion_slots.get("growth_country_list")
    if not isinstance(growth_country_list, list) or not growth_country_list:
        issues.append("conclusion_slots.growth_country_list must contain at least one country")
    elif not all(isinstance(item, str) and item for item in growth_country_list):
        issues.append("conclusion_slots.growth_country_list values must be nonempty strings")
    elif len(growth_country_list) != len(set(growth_country_list)):
        issues.append("conclusion_slots.growth_country_list must not contain duplicates")
    elif any(item not in country_names for item in growth_country_list):
        issues.append("conclusion_slots.growth_country_list values must come from the country table")
    if isinstance(growth_country_list, list) and primary_country in growth_country_list:
        issues.append("conclusion_slots.primary_country must not appear in growth_country_list")
    if _text(conclusion_slots.get("priority_age")).strip() not in age_names:
        issues.append("conclusion_slots.priority_age must come from the age table")
    risk_threshold = _parse_money_display(conclusion_slots.get("risk_spend_threshold"))
    if risk_threshold is None:
        issues.append("conclusion_slots.risk_spend_threshold must use $ thousands formatting with two decimals")
    efficiency_cost_key = "cpl" if stage == "prelaunch" else "cpa"
    efficiency_cost = _parse_money_display(core.get(efficiency_cost_key))
    if efficiency_cost is None:
        issues.append(f"core_metrics.{efficiency_cost_key} cannot be an em dash when generating risk control")
    elif risk_threshold is not None and abs(risk_threshold - efficiency_cost * 3) > Decimal("0.02"):
        issues.append(
            f"conclusion_slots.risk_spend_threshold must equal core {efficiency_cost_key.upper()} times 3 within $0.02"
        )
    if stage == "postlaunch":
        status_sentence = _text(conclusion_slots.get("status_sentence")).strip()
        if not re.fullmatch(r"收入与广告费[^，。；\n]+，[^，。；\n]+。", status_sentence):
            issues.append("conclusion_slots.status_sentence must be one 收入与广告费..., ...。 evidence sentence")
        if conclusion_slots.get("status_evidence_readback_ok") is not True:
            issues.append("conclusion_slots.status_evidence_readback_ok must be true")

    expected_conclusions = _expected_conclusion_text(stage, core, conclusion_slots)
    if expected_conclusions is None:
        issues.append("conclusion evidence cannot be derived from the five template tables")
    else:
        expected_creative, expected_current, expected_future, expected_risk = expected_conclusions
        if creative_conclusion != expected_creative:
            issues.append("creative_conclusion does not match the exact two-semicolon, two-sentence template")
        if len(conclusions) == 3:
            current = _text(conclusions[0])
            if current != expected_current:
                issues.append("current-result core values, order, or punctuation do not match the template")
            if conclusions[1] != expected_future:
                issues.append("future-optimization evidence, two-sentence form, or punctuation does not match the template")
            if conclusions[2] != expected_risk:
                issues.append("risk-control text must exactly match the one-semicolon stage template")
        if stage == "prelaunch":
            conclusion_text = "\n".join([creative_conclusion, *[_text(item) for item in conclusions]])
            for forbidden in ("购买", "Kickstarter"):
                if forbidden.casefold() in conclusion_text.casefold():
                    issues.append(f"prelaunch conclusions must not contain {forbidden}")

    quality = snapshot.get("quality")
    if not isinstance(quality, dict):
        issues.append("quality must be an object")
        quality = {}
    for key in (
        "all_adset_names_exact", "creative_cross_account_aggregated",
        "table_color_visual_readback_ok", "final_location_readback_ok", "target_token_verified",
        "visible_text_full_readback", "template_revision_readback_ok",
        "template_original_unchanged",
    ):
        if quality.get(key) is not True:
            issues.append(f"quality.{key} must be true")
    if creation_mode == "native_template_copy":
        if quality.get("native_template_copy_verified") is not True:
            issues.append("quality.native_template_copy_verified must be true")
    elif creation_mode == "revise_existing_native_report":
        if quality.get("existing_native_report_verified") is not True:
            issues.append("quality.existing_native_report_verified must be true")
    for key in (
        "creative_duplicate_identity_count", "text_level_highlight_count", "unrequested_note_count",
        "non_target_change_count", "source_failure_count", "stage_scope_issue_count",
        "independent_readback_issue_count", "import_task_count", "exported_deliverable_count",
        "google_asset_group_module_count", "body_report_title_count", "raw_creative_name_count",
        "account_marker_right_count",
    ):
        if quality.get(key) != 0:
            issues.append(f"quality.{key} must be 0")

    reconciliation = snapshot.get("reconciliation")
    if not isinstance(reconciliation, dict):
        issues.append("reconciliation must be an object")
        reconciliation = {}
    platform_totals = reconciliation.get("platform_totals")
    if not isinstance(platform_totals, dict) or set(platform_totals) != set(expected_core_platforms):
        issues.append(f"reconciliation.platform_totals must exactly cover {expected_core_platforms}")
        platform_totals = {}
    else:
        for platform, raw in platform_totals.items():
            if not isinstance(raw, dict) or _raw_values(stage, raw) is None:
                issues.append(f"reconciliation.platform_totals.{platform} has invalid {stage} metrics")
            elif _contains_incompatible_raw(stage, raw):
                issues.append(f"reconciliation.platform_totals.{platform} contains stage-incompatible fields")
        combined = _sum_platform_totals(stage, platform_totals)
        if combined is None or not _metrics_equal(stage, combined, numeric_core):
            issues.append("numeric_core must equal the sum of Meta and optional Google core totals")
    meta_breakdown_total = reconciliation.get("meta_breakdown_total")
    if not isinstance(meta_breakdown_total, dict) or _raw_values(stage, meta_breakdown_total) is None:
        issues.append("reconciliation.meta_breakdown_total has invalid metrics")
    elif isinstance(platform_totals.get("meta"), dict) and not _metrics_equal(
        stage, meta_breakdown_total, platform_totals["meta"]
    ):
        issues.append("reconciliation.meta_breakdown_total must equal the Meta core total")

    meta_account_totals = reconciliation.get("meta_account_totals")
    if not isinstance(meta_account_totals, dict) or set(meta_account_totals) != set(account_ids):
        issues.append("reconciliation.meta_account_totals keys must exactly match metadata.meta_account_ids")
        meta_account_totals = {}
    else:
        for account_id, raw in meta_account_totals.items():
            if not isinstance(raw, dict) or _raw_values(stage, raw) is None:
                issues.append(f"reconciliation.meta_account_totals.{account_id} has invalid metrics")
            elif _contains_incompatible_raw(stage, raw):
                issues.append(f"reconciliation.meta_account_totals.{account_id} contains stage-incompatible fields")
        summed_meta_accounts = _sum_platform_totals(stage, meta_account_totals)
        if (
            summed_meta_accounts is None
            or not isinstance(platform_totals.get("meta"), dict)
            or not _metrics_equal(stage, summed_meta_accounts, platform_totals["meta"])
        ):
            issues.append("reconciliation.meta_account_totals must sum to platform_totals.meta")
        adset_rows = all_table_raw_rows.get("adset", [])
        for account_id in account_ids:
            account_rows = [row for row in adset_rows if row.get("account_id") == account_id]
            account_adset_total = _sum_raw_rows(stage, account_rows)
            if (
                account_adset_total is None
                or not isinstance(meta_account_totals.get(account_id), dict)
                or not _metrics_equal(stage, account_adset_total, meta_account_totals[account_id])
            ):
                issues.append(f"adset totals for {account_id} must equal its Meta account total")
        nonzero_meta_accounts = {
            account_id
            for account_id, raw in meta_account_totals.items()
            if isinstance(raw, dict) and _raw_has_activity(stage, raw)
        }
        missing_creative_accounts = sorted(nonzero_meta_accounts - creative_source_account_ids)
        if missing_creative_accounts:
            issues.append(
                "creative source_account_ids must cover every nonzero Meta account: "
                + ", ".join(missing_creative_accounts)
            )

    google_account_totals = reconciliation.get("google_account_totals")
    if not isinstance(google_account_totals, dict) or set(google_account_totals) != set(permitted_google_ids):
        issues.append("reconciliation.google_account_totals keys must exactly match metadata.google_account_ids")
        google_account_totals = {}
    else:
        for account_id, raw in google_account_totals.items():
            if not isinstance(raw, dict) or _raw_values(stage, raw) is None:
                issues.append(f"reconciliation.google_account_totals.{account_id} has invalid metrics")
            elif _contains_incompatible_raw(stage, raw):
                issues.append(f"reconciliation.google_account_totals.{account_id} contains stage-incompatible fields")
        if permitted_google_ids:
            summed_google_accounts = _sum_platform_totals(stage, google_account_totals)
            if (
                summed_google_accounts is None
                or not isinstance(platform_totals.get("google"), dict)
                or not _metrics_equal(stage, summed_google_accounts, platform_totals["google"])
            ):
                issues.append("reconciliation.google_account_totals must sum to platform_totals.google")
    if reconciliation.get("google_in_core_only") is not bool(permitted_google_ids):
        issues.append("reconciliation.google_in_core_only must reflect whether Google contributes to core only")
    if reconciliation.get("issue_count") != 0:
        issues.append("reconciliation.issue_count must be 0")
    if isinstance(meta_breakdown_total, dict) and _raw_values(stage, meta_breakdown_total) is not None:
        for table_name, raw_rows in all_table_raw_rows.items():
            table_total = _sum_raw_rows(stage, raw_rows)
            if table_total is None or not _metrics_equal(stage, table_total, meta_breakdown_total):
                issues.append(f"{table_name} totals must reconcile to Meta only, not the cross-platform core")

    visible_text = _text(snapshot.get("visible_text")).strip()
    if not visible_text:
        issues.append("visible_text is required")
    else:
        if visible_text.count(_text(metadata.get("title"))) != 1:
            issues.append("visible_text must contain the report title exactly once")
        for line in expected_lines:
            if line not in visible_text:
                issues.append(f"visible_text is missing exact core line: {line}")
        if creative_conclusion and creative_conclusion not in visible_text:
            issues.append("visible_text is missing creative_conclusion")
        for conclusion in conclusions:
            if conclusion not in visible_text:
                issues.append(f"visible_text is missing conclusion bullet: {conclusion}")
        for phrase in FORBIDDEN_ALL_TEXT:
            if phrase.casefold() in visible_text.casefold():
                issues.append(f"visible_text contains forbidden text: {phrase}")
        if "google" in visible_text.casefold():
            issues.append("visible_text must never expose Google; Google data may appear only implicitly in core values")
        if stage == "prelaunch":
            for phrase in FORBIDDEN_PRELAUNCH_TEXT:
                if phrase.casefold() in visible_text.casefold():
                    issues.append(f"prelaunch visible_text contains forbidden postlaunch metric: {phrase}")
        if "*" in visible_text or "＊" in visible_text:
            issues.append("visible_text contains an unrequested asterisk note")
        if ROI_SUFFIX_RE.search(visible_text):
            issues.append("visible_text contains an ROI multiplier suffix")

    return issues


def _table_shell(
    stage: str,
    table_name: str,
    multi_meta: bool,
    headers: tuple[str, ...],
    rows: list[list[str]],
    raw_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    widths = _approved_width_profile(stage, table_name, multi_meta)
    rendered_width = sum(widths)
    return {
        "native_feishu_table": True, "header_row": True, "header_bold": True,
        "header_fill_color_readback": "#DCE8F8", "header_fill_matches_template": True,
        "output_header_style_fingerprint": "e" * 64,
        "template_header_style_fingerprint": "e" * 64,
        "header_has_color_distinction_readback": True, "header_contrast_ratio": 4.5,
        "header_visual_readback_ok": True, "approved_width_profile_readback_ok": True,
        "browser_zoom_percent": 100, "column_widths": widths,
        "dom_scroll_width": rendered_width, "dom_client_width": rendered_width,
        "dom_horizontal_overflow_px": 0,
        "viewport_edges_visible_readback_ok": True, "headers": list(headers),
        "rows": rows, "raw_rows": raw_rows,
    }


def _visible_row(stage: str, table_name: str, raw: dict[str, Any], multi_meta: bool) -> list[str]:
    contract = _table_contract(stage, table_name, multi_meta)
    display = _expected_display(stage, raw)
    assert display is not None
    row: list[str] = []
    for header in contract:
        if header == "账号":
            row.append(_text(raw.get("account_label")))
        elif header == "素材名称":
            row.append(_text(raw.get("label")))
        elif header == "素材预览":
            row.append(_text(raw.get("preview_token")))
        elif header in {"广告组名称", "国家", "年龄", "性别"}:
            row.append(_text(raw.get("label")))
        else:
            row.append(display[FIELD_MAP[header]])
    return row


def _raw(
    stage: str, label: str, impressions: int, spend: int | float, clicks: int,
    result_count: int, purchase_value: int | float = 0, **extra: Any,
) -> dict[str, Any]:
    value: dict[str, Any] = {
        "label": label, "platform": "meta", "stage_scope": EXPECTED_SCOPE[stage],
        "impressions": impressions, "spend": spend, "link_clicks": clicks,
    }
    if stage == "prelaunch":
        value["leads"] = result_count
    else:
        value["purchases"] = result_count
        value["purchase_value"] = purchase_value
    value.update(extra)
    return value


def _fixture(
    stage: str, creation_mode: str = "native_template_copy"
) -> dict[str, Any]:
    assert stage in STAGES
    assert creation_mode in CREATION_MODES
    multi_meta = stage == "postlaunch"
    account_ids = ["meta-01", "meta-02"] if multi_meta else ["meta-01"]
    google_ids = ["google-01"] if stage == "prelaunch" else []
    if stage == "postlaunch":
        meta_total = _raw(stage, "meta", 1000, 100, 50, 1, 100)
        google_total = None
        numeric_core = {
            "impressions": 1000, "spend": 100, "link_clicks": 50,
            "purchases": 1, "purchase_value": 100,
        }
        adset_raw = [
            _raw(stage, "US｜上线后｜Broad", 600, 60, 30, 1, 100,
                 account_id="meta-01", account_label="Meta 01"),
            _raw(stage, "UK｜上线后｜Broad", 400, 40, 20, 0, 0,
                 account_id="meta-02", account_label="Meta 02"),
        ]
        creative_specs = [
            ("Video 1", 500, 50, 25, 0, 0),
            ("Image 1", 300, 30, 15, 1, 100),
            ("Image 2", 200, 20, 10, 0, 0),
        ]
        country_specs = [
            ("美国", 700, 70, 35, 1, 100),
            ("英国", 300, 30, 15, 0, 0),
        ]
    else:
        meta_total = _raw(stage, "meta", 1000, 100, 50, 10)
        google_total = {"impressions": 500, "spend": 50, "link_clicks": 25, "leads": 5}
        numeric_core = {"impressions": 1500, "spend": 150, "link_clicks": 75, "leads": 15}
        adset_raw = [
            _raw(stage, "US｜预热｜Email", 1000, 100, 50, 10,
                 account_id="meta-01", account_label="Meta 01")
        ]
        creative_specs = [
            ("Image 1", 500, 50, 25, 5, 0),
            ("Image 2", 300, 30, 15, 4, 0),
            ("Video 1", 200, 20, 10, 1, 0),
        ]
        country_specs = [
            ("美国", 700, 70, 35, 7, 0),
            ("英国", 300, 30, 15, 3, 0),
        ]

    creative_rows: list[dict[str, Any]] = []
    for index, (label, impressions, spend, clicks, result_count, purchase_value) in enumerate(
        creative_specs, start=1
    ):
        raw = _raw(stage, label, impressions, spend, clicks, result_count, purchase_value)
        raw.update({
            "creative_identity": f"asset-fingerprint-{index:03d}",
            "source_account_ids": account_ids.copy(),
            "preview_token": f"creative-preview-{index:03d}",
            "preview_sha256": chr(ord("c") + index) * 64,
            "preview_width": 1080,
            "preview_height": 1080,
            "preview_readback_ok": True,
        })
        creative_rows.append(raw)
    country_rows = [
        _raw(stage, label, impressions, spend, clicks, result_count, purchase_value)
        for label, impressions, spend, clicks, result_count, purchase_value in country_specs
    ]
    dimension_raw = copy.deepcopy(meta_total)
    dimension_raw["label"] = "示例"
    table_raw = {
        "creative": creative_rows, "adset": adset_raw,
        "country": country_rows, "age": [copy.deepcopy(dimension_raw)],
        "gender": [copy.deepcopy(dimension_raw)],
    }
    tables: dict[str, Any] = {}
    for name in TABLE_NAMES:
        contract = _table_contract(stage, name, multi_meta)
        rows = [_visible_row(stage, name, raw, multi_meta) for raw in table_raw[name]]
        tables[name] = _table_shell(stage, name, multi_meta, contract, rows, table_raw[name])

    core_display = _expected_display(stage, numeric_core)
    assert core_display is not None
    core = {key: core_display[key] for key in CORE_ORDERS[stage]}
    core_lines = [f"{CORE_LABELS[key]}：{core[key]}" for key in CORE_ORDERS[stage]]
    title = "Example 广告投放分析 2026-01-01 至 2026-01-02"
    headings = _expected_headings(date(2026, 1, 1), date(2026, 1, 2))
    conclusion_slots: dict[str, Any] = {
        "stable": creative_specs[0][0],
        "efficient_list": [creative_specs[1][0]],
        "low": creative_specs[2][0],
        "adset_list": [adset_raw[0]["label"]],
        "primary_country": country_specs[0][0],
        "growth_country_list": [country_specs[1][0]],
        "priority_age": "示例",
        "risk_spend_threshold": "$300.00" if stage == "postlaunch" else "$30.00",
    }
    if stage == "postlaunch":
        conclusion_slots.update({
            "status_sentence": "收入与广告费已完成同口径核对，当前数据状态可供本期分析。",
            "status_evidence_readback_ok": True,
        })
    expected_conclusions = _expected_conclusion_text(stage, core, conclusion_slots)
    assert expected_conclusions is not None
    creative_conclusion, current_result, future_optimization, risk_control = expected_conclusions
    conclusions = [current_result, future_optimization, risk_control]
    visible_text = "\n".join([title, *headings, *core_lines, creative_conclusion, *conclusions])
    platform_totals: dict[str, Any] = {"meta": {key: meta_total[key] for key in RAW_METRICS[stage]}}
    if google_total is not None:
        platform_totals["google"] = google_total
    meta_account_totals = {
        _text(raw["account_id"]): {key: raw[key] for key in RAW_METRICS[stage]}
        for raw in adset_raw
    }
    google_account_totals = {"google-01": google_total} if google_total is not None else {}
    chart_metric = "CPL" if stage == "prelaunch" else "template_sales_metric"
    document_token = f"output-{stage}"
    return {
        "metadata": {
            "title": title, "document_token": document_token, "document_type": "feishu_docx",
            "creation_mode": creation_mode, "template_token": TEMPLATE_TOKEN,
            "operation_mode": CREATION_MODE_TO_OPERATION_MODE[creation_mode],
            "template_revision": 309, "target_revision_before_write": 200,
            "target_revision_final": 226, "project": "Example", "currency": "USD",
            "date_since": "2026-01-01", "date_until": "2026-01-02", "stage": stage,
            "source_status": "ok", "partial_day_included": False, "import_used": False,
            "export_used": False, "meta_account_ids": account_ids,
            "meta_account_labels": {
                account_id: f"Meta {index:02d}" for index, account_id in enumerate(account_ids, start=1)
            },
            "google_account_ids": google_ids,
        },
        "browser_qa": {
            "channel": "chatgpt_chrome_extension", "mode": "background_read_only",
            "target_document_token": document_token,
            "target_url": f"https://example.feishu.cn/docx/{document_token}",
            "target_url_verified": True, "target_tab_id": "target-tab-01",
            "target_window_id": "target-window-02",
            "target_tab_active_during_qa": False,
            "target_window_focused_during_qa": False,
            "background_visibility_verified": True,
            "initial_foreground_window_id": "foreground-window-01",
            "final_foreground_window_id": "foreground-window-01",
            "foreground_window_unchanged": True,
            "initial_active_tab_id": "active-tab-01", "final_active_tab_id": "active-tab-01",
            "active_tab_unchanged": True, "browser_zoom_percent": 100,
            "initial_page_scroll": {"x": 0, "y": 480},
            "final_page_scroll": {"x": 0, "y": 480},
            "initial_table_scroll_left": {name: 0 for name in TABLE_NAMES},
            "final_table_scroll_left": {name: 0 for name in TABLE_NAMES},
            "scroll_position_restored": True, "document_revision_before": 226,
            "document_revision_after": 226, "edit_state_entered": False,
            "desktop_input_event_count": 0, "uia_interaction_count": 0,
            "window_activation_count": 0, "page_mutation_count": 0,
            "measured_table_names": list(TABLE_NAMES),
            "readback_chart_names": list(CHART_NAMES), "issue_count": 0,
        },
        "source_scope": {
            "core_platforms": ["meta", "google"] if google_ids else ["meta"],
            "breakdown_platforms": ["meta"], "stage_campaign_scope": EXPECTED_SCOPE[stage],
            "meta_account_count": len(account_ids), "mixed_stage_row_count": 0,
            "google_asset_group_row_count": 0, "non_email_campaign_row_count": 0,
            "deposit_campaign_row_count": 0, "kickstarter_prelaunch_page_row_count": 0,
            "postlaunch_sales_campaign_row_count": 0, "email_lead_campaign_row_count": 0,
            "non_sales_campaign_row_count": 0,
            "google_definition_compatibility_verified": bool(google_ids),
            "google_currency_compatibility_verified": bool(google_ids),
            "google_date_range_compatibility_verified": bool(google_ids),
        },
        "structure": {
            "root_block_count": EXPECTED_ROOT_BLOCKS[stage], "heading_sequence": headings,
            "native_table_count": 5, "horizontal_chart_count": 3,
            "creative_conclusion_paragraph_count": 1, "analysis_conclusion_bullet_count": 3,
            "body_title_repeat_count": 0, "extra_module_count": 0,
            "google_asset_group_block_count": 0, "template_static_diff_count": 0,
            "root_order_diff_count": 0, "style_diff_count": 0, "punctuation_diff_count": 0,
            "position_diff_count": 0, "dynamic_text_form_diff_count": 0,
            "conclusion_punctuation_diff_count": 0, "conclusion_evidence_diff_count": 0,
            "extra_block_count": 0,
            **(
                {"native_template_copy_readback_ok": True}
                if creation_mode == "native_template_copy"
                else {"existing_native_report_readback_ok": True}
            ),
        },
        "numeric_core": numeric_core, "core_metrics": core, "core_lines": core_lines,
        "tables": tables,
        "charts": {
            "country": {
                "type": "horizontal_bar", "metric": chart_metric, "template_metric_diff_count": 0,
                "metric_readback_ok": True, "stage_metric_legal": True,
                "native_feishu_image": True, "width": 900, "height": 400,
                "dom_horizontal_overflow_px": 0, "readback_ok": True,
                "media_token": "country-chart", "sha256": "a" * 64,
            },
            "age": {
                "type": "horizontal_bar", "metric": chart_metric, "template_metric_diff_count": 0,
                "metric_readback_ok": True, "stage_metric_legal": True,
                "native_feishu_image": True, "width": 900, "height": 400,
                "dom_horizontal_overflow_px": 0, "readback_ok": True,
                "media_token": "age-chart", "sha256": "b" * 64,
            },
            "gender": {
                "type": "horizontal_bar", "metric": chart_metric, "template_metric_diff_count": 0,
                "metric_readback_ok": True, "stage_metric_legal": True,
                "native_feishu_image": True, "width": 900, "height": 400,
                "dom_horizontal_overflow_px": 0, "readback_ok": True,
                "media_token": "gender-chart", "sha256": "c" * 64,
            },
        },
        "conclusion_slots": conclusion_slots,
        "creative_conclusion": creative_conclusion, "conclusions": conclusions,
        "quality": {
            "all_adset_names_exact": True, "creative_cross_account_aggregated": True,
            "table_color_visual_readback_ok": True, "final_location_readback_ok": True,
            "target_token_verified": True, "visible_text_full_readback": True,
            "template_revision_readback_ok": True,
            **(
                {"native_template_copy_verified": True}
                if creation_mode == "native_template_copy"
                else {"existing_native_report_verified": True}
            ),
            "template_original_unchanged": True, "creative_duplicate_identity_count": 0,
            "text_level_highlight_count": 0, "unrequested_note_count": 0,
            "non_target_change_count": 0, "source_failure_count": 0,
            "stage_scope_issue_count": 0, "independent_readback_issue_count": 0,
            "import_task_count": 0, "exported_deliverable_count": 0,
            "google_asset_group_module_count": 0, "body_report_title_count": 0,
            "raw_creative_name_count": 0, "account_marker_right_count": 0,
        },
        "reconciliation": {
            "platform_totals": platform_totals,
            "meta_breakdown_total": {key: meta_total[key] for key in RAW_METRICS[stage]},
            "meta_account_totals": meta_account_totals,
            "google_account_totals": google_account_totals,
            "google_in_core_only": bool(google_ids), "issue_count": 0,
        },
        "visible_text": visible_text,
    }


def _duplicate_creative(value: dict[str, Any]) -> None:
    table = value["tables"]["creative"]
    table["rows"].append(copy.deepcopy(table["rows"][0]))
    table["raw_rows"].append(copy.deepcopy(table["raw_rows"][0]))


def _move_account_right(value: dict[str, Any]) -> None:
    table = value["tables"]["adset"]
    table["headers"] = table["headers"][1:] + [table["headers"][0]]


def _creative_remove_account(value: dict[str, Any], account_id: str) -> None:
    for raw in value["tables"]["creative"]["raw_rows"]:
        raw["source_account_ids"] = [
            item for item in raw["source_account_ids"] if item != account_id
        ]


def _add_extra_table(value: dict[str, Any]) -> None:
    value["tables"]["account_summary"] = {}


def _add_google_asset_group(value: dict[str, Any]) -> None:
    value["tables"]["google_asset_group"] = {}
    value["visible_text"] += "\nGoogle Asset Group"


def _add_extra_chart(value: dict[str, Any]) -> None:
    value["charts"]["platform"] = {}


def _prelaunch_add_roi(value: dict[str, Any]) -> None:
    value["numeric_core"]["roi"] = 1
    value["core_metrics"]["roi"] = "1.00"
    value["visible_text"] += "\nROI：1.00"


def _prelaunch_purchase_header(value: dict[str, Any]) -> None:
    value["tables"]["country"]["headers"][-1] = "购买数量"


def _set_revise_mode(
    value: dict[str, Any], *, structure_ok: bool = True, quality_ok: bool = True
) -> None:
    value["metadata"]["creation_mode"] = "revise_existing_native_report"
    value["metadata"]["operation_mode"] = "revise"
    value["structure"].pop("native_template_copy_readback_ok", None)
    value["structure"]["existing_native_report_readback_ok"] = structure_ok
    value["quality"].pop("native_template_copy_verified", None)
    value["quality"]["existing_native_report_verified"] = quality_ok


def _set_revise_without_target_revision(value: dict[str, Any], key: str) -> None:
    _set_revise_mode(value)
    value["metadata"].pop(key)


def _self_test() -> int:
    positive_issues = {
        f"{stage}:{creation_mode}": _validate(_fixture(stage, creation_mode))
        for stage in STAGES
        for creation_mode in CREATION_MODES
    }
    post_cases: list[tuple[str, Callable[[dict[str, Any]], None], str]] = [
        ("wrong title", lambda v: v["metadata"].__setitem__("title", "Wrong"), "title must exactly equal"),
        ("wrong template token", lambda v: v["metadata"].__setitem__("template_token", "wrong"), "template_token must be"),
        ("master overwritten", lambda v: v["metadata"].__setitem__("document_token", TEMPLATE_TOKEN), "must not equal"),
        ("missing target write revision", lambda v: v["metadata"].pop("target_revision_before_write"), "target_revision_before_write must be a positive integer"),
        ("invalid target final revision", lambda v: v["metadata"].__setitem__("target_revision_final", 0), "target_revision_final must be a positive integer"),
        ("target final revision earlier", lambda v: v["metadata"].__setitem__("target_revision_final", 199), "target_revision_final must not be earlier"),
        ("browser revision not bound to target final", lambda v: v["metadata"].__setitem__("target_revision_final", 227), "document_revision_before must equal metadata.target_revision_final"),
        ("non-native creation", lambda v: v["metadata"].__setitem__("creation_mode", "docx_import"), "creation_mode must be native_template_copy or revise_existing_native_report"),
        ("missing operation mode", lambda v: v["metadata"].pop("operation_mode"), "operation_mode must be create or revise"),
        ("invalid operation mode", lambda v: v["metadata"].__setitem__("operation_mode", "update"), "operation_mode must be create or revise"),
        ("creation operation mismatch", lambda v: v["metadata"].__setitem__("operation_mode", "revise"), "native_template_copy requires create"),
        ("revise structure not verified", lambda v: _set_revise_mode(v, structure_ok=False), "existing_native_report_readback_ok must be true"),
        ("revise report not verified", lambda v: _set_revise_mode(v, quality_ok=False), "existing_native_report_verified must be true"),
        ("revise missing target write revision", lambda v: _set_revise_without_target_revision(v, "target_revision_before_write"), "target_revision_before_write must be a positive integer"),
        ("revise missing target final revision", lambda v: _set_revise_without_target_revision(v, "target_revision_final"), "target_revision_final must be a positive integer"),
        ("import used", lambda v: v["metadata"].__setitem__("import_used", True), "import_used must be false"),
        ("export used", lambda v: v["metadata"].__setitem__("export_used", True), "export_used must be false"),
        ("missing browser QA", lambda v: v.pop("browser_qa"), "browser_qa must be an object"),
        ("wrong browser QA channel", lambda v: v["browser_qa"].__setitem__("channel", "desktop_uia"), "channel must be chatgpt_chrome_extension"),
        ("wrong browser QA mode", lambda v: v["browser_qa"].__setitem__("mode", "foreground"), "mode must be background_read_only"),
        ("wrong browser target token", lambda v: v["browser_qa"].__setitem__("target_document_token", "wrong"), "target_document_token must match"),
        ("wrong browser target URL", lambda v: v["browser_qa"].__setitem__("target_url", "https://example.feishu.cn/docx/wrong"), "target_url must contain the exact target document token"),
        ("browser target URL unverified", lambda v: v["browser_qa"].__setitem__("target_url_verified", False), "target_url_verified must be true"),
        ("background visibility unverified", lambda v: v["browser_qa"].__setitem__("background_visibility_verified", False), "background_visibility_verified must be true"),
        ("missing target window identifier", lambda v: v["browser_qa"].pop("target_window_id"), "target_window_id must be a nonempty stable identifier"),
        ("target tab active during QA", lambda v: v["browser_qa"].__setitem__("target_tab_active_during_qa", True), "target_tab_active_during_qa must be false"),
        ("target window focused during QA", lambda v: v["browser_qa"].__setitem__("target_window_focused_during_qa", True), "target_window_focused_during_qa must be false"),
        ("target tab equals active tab", lambda v: v["browser_qa"].__setitem__("target_tab_id", "active-tab-01"), "target tab must not be the initial active tab"),
        ("target window equals foreground", lambda v: v["browser_qa"].__setitem__("target_window_id", "foreground-window-01"), "target window must not be the initial foreground window"),
        ("browser QA wrong zoom", lambda v: v["browser_qa"].__setitem__("browser_zoom_percent", 90), "browser_qa.browser_zoom_percent must be 100"),
        ("desktop input used", lambda v: v["browser_qa"].__setitem__("desktop_input_event_count", 1), "desktop_input_event_count must be 0"),
        ("UIA used", lambda v: v["browser_qa"].__setitem__("uia_interaction_count", 1), "uia_interaction_count must be 0"),
        ("window activated", lambda v: v["browser_qa"].__setitem__("window_activation_count", 1), "window_activation_count must be 0"),
        ("foreground changed", lambda v: v["browser_qa"].__setitem__("final_foreground_window_id", "other-window"), "foreground window identifiers must remain unchanged"),
        ("active tab changed", lambda v: v["browser_qa"].__setitem__("final_active_tab_id", "other-tab"), "active tab identifiers must remain unchanged"),
        ("scroll restore flag false", lambda v: v["browser_qa"].__setitem__("scroll_position_restored", False), "scroll_position_restored must be true"),
        ("page scroll not restored", lambda v: v["browser_qa"].__setitem__("final_page_scroll", {"x": 0, "y": 0}), "final_page_scroll must exactly restore"),
        ("table scroll not restored", lambda v: v["browser_qa"]["final_table_scroll_left"].__setitem__("creative", 1), "final_table_scroll_left must exactly restore"),
        ("document revision changed", lambda v: v["browser_qa"].__setitem__("document_revision_after", 227), "document revision must remain unchanged"),
        ("edit state entered", lambda v: v["browser_qa"].__setitem__("edit_state_entered", True), "edit_state_entered must be false"),
        ("page mutated", lambda v: v["browser_qa"].__setitem__("page_mutation_count", 1), "page_mutation_count must be 0"),
        ("browser QA issue", lambda v: v["browser_qa"].__setitem__("issue_count", 1), "browser_qa.issue_count must be 0"),
        ("browser table coverage incomplete", lambda v: v["browser_qa"].__setitem__("measured_table_names", ["creative"]), "measured_table_names must exactly equal"),
        ("browser chart coverage incomplete", lambda v: v["browser_qa"].__setitem__("readback_chart_names", ["country"]), "readback_chart_names must exactly equal"),
        ("wrong root count", lambda v: v["structure"].__setitem__("root_block_count", 35), "root_block_count must be 36"),
        ("static diff", lambda v: v["structure"].__setitem__("template_static_diff_count", 1), "template_static_diff_count must be 0"),
        ("root order diff", lambda v: v["structure"].__setitem__("root_order_diff_count", 1), "root_order_diff_count must be 0"),
        ("style diff", lambda v: v["structure"].__setitem__("style_diff_count", 1), "style_diff_count must be 0"),
        ("position diff", lambda v: v["structure"].__setitem__("position_diff_count", 1), "position_diff_count must be 0"),
        ("punctuation diff", lambda v: v["structure"].__setitem__("punctuation_diff_count", 1), "punctuation_diff_count must be 0"),
        ("dynamic text form diff", lambda v: v["structure"].__setitem__("dynamic_text_form_diff_count", 1), "dynamic_text_form_diff_count must be 0"),
        ("conclusion punctuation diff", lambda v: v["structure"].__setitem__("conclusion_punctuation_diff_count", 1), "conclusion_punctuation_diff_count must be 0"),
        ("conclusion evidence diff", lambda v: v["structure"].__setitem__("conclusion_evidence_diff_count", 1), "conclusion_evidence_diff_count must be 0"),
        ("extra block", lambda v: v["structure"].__setitem__("extra_block_count", 1), "extra_block_count must be 0"),
        ("repeated body title", lambda v: v["structure"].__setitem__("body_title_repeat_count", 1), "body_title_repeat_count must be 0"),
        ("extra table", _add_extra_table, "exactly these five tables"),
        ("google asset group", _add_google_asset_group, "exactly these five tables"),
        ("extra chart", _add_extra_chart, "exactly these three charts"),
        ("missing chart", lambda v: v["charts"].pop("gender"), "exactly these three charts"),
        ("vertical chart", lambda v: v["charts"]["age"].__setitem__("type", "vertical_bar"), "must be horizontal_bar"),
        ("wide table", lambda v: v["tables"]["creative"].__setitem__("column_widths", [100] * 12), "must not exceed 900"),
        ("arbitrary tiny widths", lambda v: v["tables"]["creative"].__setitem__("column_widths", [1] * 12), "must exactly match approved profile"),
        ("table overflow", lambda v: v["tables"]["country"].__setitem__("dom_horizontal_overflow_px", 2), "overflow must be between 0 and 1"),
        ("missing header row", lambda v: v["tables"]["country"].__setitem__("header_row", False), "header_row must be true"),
        ("wrong browser zoom", lambda v: v["tables"]["country"].__setitem__("browser_zoom_percent", 90), "browser_zoom_percent must be 100"),
        ("invalid scroll width", lambda v: v["tables"]["country"].__setitem__("dom_scroll_width", 0), "dom_scroll_width must be a positive number"),
        ("invalid client width", lambda v: v["tables"]["country"].__setitem__("dom_client_width", 0), "dom_client_width must be a positive number"),
        ("scroll exceeds client", lambda v: v["tables"]["country"].__setitem__("dom_scroll_width", 852), "must not exceed dom_client_width"),
        ("overflow disagrees with DOM", lambda v: v["tables"]["country"].__setitem__("dom_horizontal_overflow_px", 1), "does not match scroll/client widths"),
        ("not native table", lambda v: v["tables"]["country"].__setitem__("native_feishu_table", False), "must be a native Feishu table"),
        ("width profile not verified", lambda v: v["tables"]["country"].__setitem__("approved_width_profile_readback_ok", False), "approved_width_profile_readback_ok must be true"),
        ("header not bold", lambda v: v["tables"]["age"].__setitem__("header_bold", False), "header must be bold"),
        ("header color mismatch", lambda v: v["tables"]["gender"].__setitem__("header_fill_matches_template", False), "visually match"),
        ("white header", lambda v: v["tables"]["gender"].__setitem__("header_fill_color_readback", "#FFFFFF"), "non-white color distinction"),
        ("no header color distinction", lambda v: v["tables"]["gender"].__setitem__("header_has_color_distinction_readback", False), "header_has_color_distinction_readback must be true"),
        ("low header contrast", lambda v: v["tables"]["gender"].__setitem__("header_contrast_ratio", 2.99), "header_contrast_ratio must be at least 3"),
        ("invalid output fingerprint", lambda v: v["tables"]["gender"].__setitem__("output_header_style_fingerprint", "bad"), "output_header_style_fingerprint must be sha256"),
        ("header fingerprint mismatch", lambda v: v["tables"]["gender"].__setitem__("output_header_style_fingerprint", "f" * 64), "header style fingerprints must match"),
        ("long creative name", lambda v: v["tables"]["creative"]["raw_rows"][0].__setitem__("label", "Meta01_video3_long_name"), "name must be Image N or Video N"),
        ("duplicate creative identity", _duplicate_creative, "creative_identity values must be unique"),
        ("aggregation flag false", lambda v: v["quality"].__setitem__("creative_cross_account_aggregated", False), "creative_cross_account_aggregated must be true"),
        ("account marker right", _move_account_right, "headers must exactly equal"),
        ("Google in breakdown", lambda v: v["tables"]["country"]["raw_rows"][0].__setitem__("platform", "google"), "must be Meta-only"),
        ("four conclusions", lambda v: v["conclusions"].append("额外意见：不允许。"), "exactly three"),
        ("wrong conclusion prefix", lambda v: v["conclusions"].__setitem__(0, "结果：错误"), "beginning with 目前结果："),
        ("wrong creative conclusion", lambda v: v.__setitem__("creative_conclusion", "素材表现：错误"), "beginning with 素材结论："),
        ("creative conclusion punctuation", lambda v: v.__setitem__("creative_conclusion", v["creative_conclusion"].replace("；", "，", 1)), "two-semicolon, two-sentence template"),
        ("creative conclusion efficiency", lambda v: v.__setitem__("creative_conclusion", v["creative_conclusion"].replace("转化效率相对更好", "流量表现较好")), "two-semicolon, two-sentence template"),
        ("current result order", lambda v: v["conclusions"].__setitem__(0, v["conclusions"][0].replace("曝光与", "曝光、", 1)), "core values, order, or punctuation"),
        ("bad postlaunch status tail", lambda v: v["conclusions"].__setitem__(0, v["conclusions"][0] + "额外观点。"), "core values, order, or punctuation"),
        ("future punctuation", lambda v: v["conclusions"].__setitem__(1, v["conclusions"][1].replace("；", "，", 1)), "future-optimization evidence"),
        ("risk punctuation", lambda v: v["conclusions"].__setitem__(2, v["conclusions"][2].replace("；", "，", 1)), "risk-control text"),
        ("stable creative outside table", lambda v: v["conclusion_slots"].__setitem__("stable", "Image 99"), "stable must be an Image N or Video N from the creative table"),
        ("duplicate efficient list", lambda v: v["conclusion_slots"].__setitem__("efficient_list", ["Video 1", "Video 1"]), "efficient_list must not contain duplicates"),
        ("stable overlaps efficient", lambda v: v["conclusion_slots"].__setitem__("efficient_list", ["Video 1"]), "stable, low, and efficient_list must be mutually distinct"),
        ("stable overlaps low", lambda v: v["conclusion_slots"].__setitem__("low", "Video 1"), "stable, low, and efficient_list must be mutually distinct"),
        ("empty efficient list", lambda v: v["conclusion_slots"].__setitem__("efficient_list", []), "efficient_list must contain at least one"),
        ("adset slot outside table", lambda v: v["conclusion_slots"].__setitem__("adset_list", ["不存在广告组"]), "adset_list values must come from the adset table"),
        ("primary country outside table", lambda v: v["conclusion_slots"].__setitem__("primary_country", "不存在国家"), "primary_country must come from the country table"),
        ("empty growth list", lambda v: v["conclusion_slots"].__setitem__("growth_country_list", []), "growth_country_list must contain at least one"),
        ("primary overlaps growth", lambda v: v["conclusion_slots"].__setitem__("growth_country_list", ["美国"]), "primary_country must not appear in growth_country_list"),
        ("priority age outside table", lambda v: v["conclusion_slots"].__setitem__("priority_age", "不存在年龄"), "priority_age must come from the age table"),
        ("bad risk threshold format", lambda v: v["conclusion_slots"].__setitem__("risk_spend_threshold", "225"), "risk_spend_threshold must use $ thousands formatting"),
        ("unsupported risk threshold", lambda v: v["conclusion_slots"].__setitem__("risk_spend_threshold", "$224.00"), "must equal core CPA times 3"),
        ("bad status sentence skeleton", lambda v: v["conclusion_slots"].__setitem__("status_sentence", "当前状态正常。"), "must be one 收入与广告费"),
        ("status evidence missing", lambda v: v["conclusion_slots"].__setitem__("status_evidence_readback_ok", False), "status_evidence_readback_ok must be true"),
        ("independent QA issue", lambda v: v["quality"].__setitem__("independent_readback_issue_count", 1), "must be 0"),
        ("native copy not verified", lambda v: v["quality"].__setitem__("native_template_copy_verified", False), "native_template_copy_verified must be true"),
        ("template original changed", lambda v: v["quality"].__setitem__("template_original_unchanged", False), "template_original_unchanged must be true"),
        ("import task created", lambda v: v["quality"].__setitem__("import_task_count", 1), "import_task_count must be 0"),
        ("deliverable exported", lambda v: v["quality"].__setitem__("exported_deliverable_count", 1), "exported_deliverable_count must be 0"),
        ("Google module count", lambda v: v["quality"].__setitem__("google_asset_group_module_count", 1), "google_asset_group_module_count must be 0"),
        ("body report title", lambda v: v["quality"].__setitem__("body_report_title_count", 1), "body_report_title_count must be 0"),
        ("raw creative name", lambda v: v["quality"].__setitem__("raw_creative_name_count", 1), "raw_creative_name_count must be 0"),
        ("account marker right count", lambda v: v["quality"].__setitem__("account_marker_right_count", 1), "account_marker_right_count must be 0"),
        ("core formula mismatch", lambda v: v["core_metrics"].__setitem__("roi", "9.99"), "does not match raw metrics"),
        ("core platform mismatch", lambda v: v["numeric_core"].__setitem__("spend", 151), "must equal the sum"),
        ("table reconciliation mismatch", lambda v: v["tables"]["country"]["raw_rows"][0].__setitem__("spend", 90), "totals must reconcile to Meta only"),
        ("missing Meta02 total", lambda v: v["reconciliation"]["meta_account_totals"].pop("meta-02"), "meta_account_totals keys must exactly match"),
        ("adset account total mismatch", lambda v: v["reconciliation"]["meta_account_totals"]["meta-02"].__setitem__("spend", 41), "adset totals for meta-02"),
        ("creative misses Meta02", lambda v: _creative_remove_account(v, "meta-02"), "cover every nonzero Meta account"),
        ("duplicate Meta labels", lambda v: v["metadata"]["meta_account_labels"].__setitem__("meta-02", "Meta 01"), "values must be unique"),
        ("Meta label order", lambda v: v["metadata"].__setitem__("meta_account_labels", {"meta-01": "Meta 02", "meta-02": "Meta 01"}), "must follow Meta 01, Meta 02 order"),
        ("adset label mapping mismatch", lambda v: v["tables"]["adset"]["raw_rows"][1].__setitem__("account_label", "Meta 01"), "must match metadata mapping"),
        ("postlaunch deposit included", lambda v: v["source_scope"].__setitem__("deposit_campaign_row_count", 1), "deposit_campaign_row_count must be 0"),
        ("postlaunch Kickstarter page included", lambda v: v["source_scope"].__setitem__("kickstarter_prelaunch_page_row_count", 1), "kickstarter_prelaunch_page_row_count must be 0"),
        ("postlaunch email lead included", lambda v: v["source_scope"].__setitem__("email_lead_campaign_row_count", 1), "must be 0 for postlaunch"),
        ("postlaunch non-sales included", lambda v: v["source_scope"].__setitem__("non_sales_campaign_row_count", 1), "must be 0 for postlaunch"),
        ("postlaunch Google requested", lambda v: v["metadata"].__setitem__("google_account_ids", ["google-01"]), "must be empty for the postlaunch template"),
        ("missing postlaunch scope count", lambda v: v["source_scope"].pop("email_lead_campaign_row_count"), "must be 0 for postlaunch"),
        ("source failure", lambda v: v["metadata"].__setitem__("source_status", "failed"), "source_status must be ok"),
        ("authorization escape hatch", lambda v: v.__setitem__("authorizations", {}), "authorizations are forbidden"),
        ("legacy scope key", lambda v: v.__setitem__("scope", copy.deepcopy(v["source_scope"])), "legacy scope is forbidden"),
        ("forbidden duplicate subtitle", lambda v: v.__setitem__("visible_text", v["visible_text"] + "\n近期广告投放分析"), "forbidden text"),
        ("visible Google name", lambda v: v.__setitem__("visible_text", v["visible_text"] + "\nGoogle"), "must never expose Google"),
        ("unrequested footnote", lambda v: v.__setitem__("visible_text", v["visible_text"] + "\n*说明"), "unrequested asterisk"),
    ]
    pre_cases: list[tuple[str, Callable[[dict[str, Any]], None], str]] = [
        ("prelaunch ROI", _prelaunch_add_roi, "stage-incompatible"),
        ("prelaunch purchase header", _prelaunch_purchase_header, "headers must exactly equal"),
        ("prelaunch chart not CPL", lambda v: v["charts"]["country"].__setitem__("metric", "ROI"), "metric must be CPL"),
        ("prelaunch deposit included", lambda v: v["source_scope"].__setitem__("deposit_campaign_row_count", 1), "deposit_campaign_row_count must be 0"),
        ("prelaunch Kickstarter page included", lambda v: v["source_scope"].__setitem__("kickstarter_prelaunch_page_row_count", 1), "kickstarter_prelaunch_page_row_count must be 0"),
        ("prelaunch postlaunch-sales included", lambda v: v["source_scope"].__setitem__("postlaunch_sales_campaign_row_count", 1), "must be 0 for prelaunch"),
        ("prelaunch non-email included", lambda v: v["source_scope"].__setitem__("non_email_campaign_row_count", 1), "must be 0 for prelaunch"),
        ("missing Google account total", lambda v: v["reconciliation"]["google_account_totals"].pop("google-01"), "google_account_totals keys must exactly match"),
        ("Google definition incompatible", lambda v: v["source_scope"].__setitem__("google_definition_compatibility_verified", False), "google_definition_compatibility_verified must be true"),
        ("Google currency incompatible", lambda v: v["source_scope"].__setitem__("google_currency_compatibility_verified", False), "google_currency_compatibility_verified must be true"),
        ("Google date incompatible", lambda v: v["source_scope"].__setitem__("google_date_range_compatibility_verified", False), "google_date_range_compatibility_verified must be true"),
        ("missing prelaunch scope count", lambda v: v["source_scope"].pop("postlaunch_sales_campaign_row_count"), "must be 0 for prelaunch"),
        ("prelaunch purchase raw", lambda v: v["tables"]["creative"]["raw_rows"][0].__setitem__("purchases", 1), "stage-incompatible fields"),
        ("prelaunch CPA text", lambda v: v.__setitem__("visible_text", v["visible_text"] + "\nCPA：$1.00"), "forbidden postlaunch metric"),
        ("prelaunch creative efficiency phrase", lambda v: v.__setitem__("creative_conclusion", v["creative_conclusion"].replace("邮箱获取效率相对更好", "转化效率相对更好")), "two-semicolon, two-sentence template"),
        ("prelaunch bad risk threshold", lambda v: v["conclusion_slots"].__setitem__("risk_spend_threshold", "$29.00"), "must equal core CPL times 3"),
        ("prelaunch em dash CPL", lambda v: v["core_metrics"].__setitem__("cpl", "—"), "cannot be an em dash"),
        ("duplicate growth list", lambda v: v["conclusion_slots"].__setitem__("growth_country_list", ["示例", "示例"]), "growth_country_list must not contain duplicates"),
        ("prelaunch purchase conclusion", lambda v: v["conclusions"].__setitem__(2, v["conclusions"][2] + "购买"), "must not contain 购买"),
        ("prelaunch Kickstarter conclusion", lambda v: v["conclusions"].__setitem__(2, v["conclusions"][2] + "Kickstarter"), "must not contain Kickstarter"),
        ("prelaunch wrong root count", lambda v: v["structure"].__setitem__("root_block_count", 36), "root_block_count must be 34"),
    ]
    failures: list[dict[str, Any]] = []
    for stage, cases in (("postlaunch", post_cases), ("prelaunch", pre_cases)):
        for name, mutate, expected_fragment in cases:
            candidate = _fixture(stage)
            mutate(candidate)
            case_issues = _validate(candidate)
            if not any(expected_fragment in issue for issue in case_issues):
                failures.append({
                    "stage": stage, "case": name, "expected": expected_fragment,
                    "issues": case_issues,
                })
    if any(positive_issues.values()) or failures:
        print(json.dumps(
            {"self_test": "failed", "positive_issues": positive_issues, "failures": failures},
            ensure_ascii=False, indent=2,
        ))
        return 1
    print(json.dumps({
        "self_test": "ok", "positive_fixture_count": len(STAGES) * len(CREATION_MODES),
        "negative_case_count": len(post_cases) + len(pre_cases),
    }, ensure_ascii=False))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", nargs="?", type=Path)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    global TEMPLATE_TOKEN
    if args.self_test:
        TEMPLATE_TOKEN = "synthetic-master"
        return _self_test()
    from feishu_template import template_url
    from urllib.parse import urlsplit
    path = urlsplit(template_url()).path.rstrip("/")
    if not re.fullmatch(r"/docx/[A-Za-z0-9_-]+", path):
        parser.error("Expected a canonical docx template")
    TEMPLATE_TOKEN = path.split("/")[-1]
    if not args.snapshot:
        parser.error("snapshot is required unless --self-test is used")
    try:
        snapshot = json.loads(args.snapshot.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"issue_count": 1, "issues": [f"unable to read snapshot: {exc}"]}, ensure_ascii=False))
        return 1
    if not isinstance(snapshot, dict):
        print(json.dumps({"issue_count": 1, "issues": ["snapshot root must be an object"]}, ensure_ascii=False))
        return 1
    issues = _validate(snapshot)
    print(json.dumps({"issue_count": len(issues), "issues": issues}, ensure_ascii=False, indent=2))
    return 0 if not issues else 1


if __name__ == "__main__":
    sys.exit(main())
