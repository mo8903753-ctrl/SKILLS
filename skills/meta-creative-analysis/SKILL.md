---
name: meta-creative-analysis
description: 抓取并导出 Meta 广告素材成效分析，并默认导入飞书云文档。Use when the user asks for Meta/Facebook ad creative/material performance by ad account ID, date range, imageXX/videoXX/dpaXX naming, 素材分析, 素材成效, 广告素材汇总, 文案汇总, or wants Excel/Feishu output with material previews, video screenshots, ad-level details, local source-asset matching, and account summary. Supports securely injected Meta API tokens such as `META_ACCESS_TOKEN`, and Feishu app credentials such as `FEISHU_APP_ID`, `FEISHU_APP_SECRET`, `FEISHU_DRIVE_FOLDER_TOKEN`.
---

# Meta Creative Analysis

## 持续周报模板路由

项目约定使用逐国完整版的广告报告默认使用 [MadSpace Skills：逐国广告周报](../weekly-ads-client-report/SKILL.md)，按最新四章图表正文加附录模板执行。其他项目仅在用户明确指定该模板时使用；其他项目继续遵守本技能合同。


## 广告复盘模式优先

当本技能参与任何广告复盘、周期总结或客户报告时，必须先读取并执行 [唯一复盘合同](../meta-ads-analysis/references/retrospective-report-contract.md)。只复用本技能的取数、素材身份匹配和图文分析能力；本文件后续的默认 Excel 导出、在线表格导入、广告级明细及文案汇总布局不适用于复盘交付。素材嵌入原生报告，先分目标再分平台，使用可点开的约 60 px 小图；不能另附长明细表。只有用户明确要求原始素材数据导出、而不是复盘报告时，才执行下面的独立导出流程。

## Mandatory Ads API Efficiency And Browser Fallback

- Acquire the shared Meta `ad account ID` lock through `scripts/ads_api_governor.py` before live collection; do not run beside another report or optimization task for the same account.
- Use one Insights pull, bulk-ID Ad/Creative reads, cached stable metadata, and one final targeted verification. Never issue one Ad/Creative GET per row when a bulk field query or prior verified snapshot can answer it.
- Fetch only new complete dates plus a short necessary attribution backfill window. Reuse prior raw snapshots and use asynchronous Insights for large datasets with low-frequency polling.
- Record Meta usage/throttle headers. The first HTTP 429, code `4/17/32/613/80004`, subcode `2446079`, or other limit signal stops immediately with no retry or fallback API query.
- This skill is read-only on the ad account. Browser fallback may perform only targeted read-only confirmation; any upload, status, budget, targeting, or creative write must route to `ad-deployment-master` and its safe UI fallback gate.

## Purpose

Use this skill to fetch Meta Ads data for a specific ad account and date range, then export an Excel workbook that groups performance by material name rather than raw Meta creative ID.

By default, after creating the final Excel workbook, import it into Feishu Cloud Docs as an editable online spreadsheet unless the user explicitly says not to upload, wants local files only, or Feishu credentials/permissions are unavailable.

The expected naming pattern is:

- `imageXX-textXX`
- `videoXX-textXX`
- `dpaXX-textXX`

Group by the prefix only: `imageXX`, `videoXX`, or `dpaXX`.

If the user provides a local asset folder or zip, do not rely on Meta backend thumbnails as final previews. Use the backend images/video frames only as references, visually match them to the local source assets, and embed the matched local assets in Excel.

## Inputs

Collect or infer:

- Meta ad account ID, without or with `act_`
- Date range, with explicit `since` and `until`
- Output slug or project name if useful
- Token source, macOS Keychain via a trusted helper that injects `META_ACCESS_TOKEN`
- Optional local source asset folder or zip for high-quality previews
- Feishu upload config from secure process variables: `FEISHU_APP_ID`, `FEISHU_APP_SECRET`, and `FEISHU_DRIVE_FOLDER_TOKEN`

Do not include the current partial day unless the user explicitly asks. For “至今为止”, use yesterday as the cutoff.

## Workflow

1. Use Keychain via the authorized local helper.
   - Do not print the token.
   - Load `META_ACCESS_TOKEN`.
   - Preserve existing process proxy settings.

2. Run the raw Meta fetch script.
   - It writes raw API JSON under `outputs/<slug>/raw/`.
   - It attempts to download available image/video assets under `outputs/<slug>/assets/`.
   - If full asset download is slow or times out, stop the process after raw `account.json`, `insights.json`, and `ads.json` exist; those files are sufficient for the grouped performance workbook.

3. Run the grouped material report script.
   - It reads `raw/insights.json` and `raw/ads.json`.
   - It groups by `imageXX`, `videoXX`, or `dpaXX` parsed from `ad_name`.
   - It creates video previews from downloaded `.mp4` files when available.
   - It falls back to Meta thumbnail/image URLs for preview only when original video/image files are unavailable.

4. Verify the workbook.
   - Confirm row counts: ad-level rows and grouped material count.
   - Confirm `素材汇总` has one row per material prefix, not one row per Meta creative ID.
   - Confirm `videoXX` rows show screenshots/previews, not black placeholder blocks.
   - Confirm unmatched count is zero or explicitly report unmatched names.

5. If local source assets are provided, run the local matching workflow.
   - Safely extract zip files with illegal Windows path characters by using `scripts/extract_assets_safe.py`.
   - Build the local matched workbook with `scripts/build_local_asset_matched_report.py`.
   - Confirm `素材汇总` embeds local matched assets, not unclear Meta thumbnails.
   - Include a `匹配明细` sheet with local file paths and match scores.

6. Import the final workbook into Feishu Cloud Docs by default.
   - Use `scripts/upload_xlsx_to_feishu.py`.
   - Read Feishu config from secure process variables; never print `FEISHU_APP_SECRET`.
   - Use `FEISHU_DRIVE_FOLDER_TOKEN` as the default target folder unless the user provides another folder token/link.
   - Upload the `.xlsx` file only as a temporary import source, create a Feishu import task with `type=sheet`, poll until the task succeeds, then list the folder and return the generated editable sheet URL.
   - After import succeeds, delete the temporary raw Excel file from the Feishu folder by default. Keep only the editable Feishu online spreadsheet in the folder. Preserve the raw uploaded Excel only when the user explicitly asks for it or `FEISHU_KEEP_RAW_XLSX=1` is set.
   - If Feishu upload fails because of missing credentials, missing permissions, or missing folder access, keep the local Excel as the deliverable and report the exact Feishu error family plus the local path.
   - If the user explicitly says not to upload or asks for local Excel only, skip Feishu upload.

## Commands

Run from the user's current project workspace unless the user specifies another folder. Set `META_WORKSPACE` or `ADS_WORKSPACE` when the output should be written somewhere else. Use the bundled Python runtime when available, but do not hard-code one user's runtime path.

```powershell
$env:PYTHONIOENCODING='utf-8'
$env:META_WORKSPACE=(Get-Location).Path
$env:META_ACCOUNT_ID='<META_ACCOUNT_ID>'
$env:META_SINCE='<YYYY-MM-DD>'
$env:META_UNTIL='<YYYY-MM-DD>'
$env:META_REPORT_SLUG='<project_slug>_material_analysis'
python '<path-to-this-skill>/scripts/meta_creative_analysis.py'
```

Then build the grouped workbook:

```powershell
$env:PYTHONIOENCODING='utf-8'
$env:META_WORKSPACE=(Get-Location).Path
$env:META_ACCOUNT_ID='<META_ACCOUNT_ID>'
$env:META_SINCE='<YYYY-MM-DD>'
$env:META_UNTIL='<YYYY-MM-DD>'
$env:META_REPORT_SLUG='<project_slug>_material_analysis'
python '<path-to-this-skill>/scripts/build_meta_grouped_material_report.py'
```

If a local asset zip/folder is provided, adapt and run:

```powershell
$env:PYTHONIOENCODING='utf-8'
$env:LOCAL_ASSET_ZIP='D:\path\to\assets.zip'
$env:META_WORKSPACE=(Get-Location).Path
$env:LOCAL_ASSET_OUT_DIR='D:\path\to\safe-output-folder'
python '<path-to-this-skill>/scripts/extract_assets_safe.py'

$env:PYTHONIOENCODING='utf-8'
$env:META_ACCOUNT_ID='<META_ACCOUNT_ID>'
$env:META_SINCE='<YYYY-MM-DD>'
$env:META_UNTIL='<YYYY-MM-DD>'
$env:META_REPORT_SLUG='<project_slug>_material_match'
$env:LOCAL_ASSET_DIR='D:\path\to\safe-output-folder'
python '<path-to-this-skill>/scripts/build_local_asset_matched_report.py'
```

## Output

The grouped workbook is saved as:

```text
outputs/<slug>/Meta素材成效_<account_id>_<since>_to_<until>_素材名称汇总版.xlsx
```

Expected sheets:

- `分析结论`
- `素材汇总`
- `匹配明细` when local asset matching is used
- `广告明细`
- `账户信息`

If raw asset files are needed, zip `outputs/<slug>/assets/` separately after generation.

By default, also provide the Feishu online spreadsheet URL after importing the workbook. If import succeeds, keep only the Feishu online spreadsheet in the cloud folder; the local `.xlsx` remains the backup artifact on disk.

## Notes

- Meta video source downloads can fail with permission error `(#10) Application does not have permission for this action`; report that as a permission limitation.
- If the user asks for “素材原档”, distinguish original/source downloads from preview thumbnails.
- Preserve all raw API JSON in the output directory for auditability.
- For local matching, use content similarity rather than filename similarity. Asset names in the local folder may not match Meta ad names.
- Use `link_click` from actions for link clicks when present.
- Use purchase fallback order: `purchase`, `offsite_conversion.fb_pixel_purchase`, `onsite_conversion.purchase`, `omni_purchase`.
- For post-launch/crowdfunding live-sale analysis, remove preheat-only columns such as `LEAD数` and `LEAD成本` unless the user asks for lead metrics. Prefer funnel/purchase fields such as landing page view, view content, initiate checkout, purchase count, purchase value, CPA, and ROAS.
- When embedding material previews in Excel, prefer the highest-resolution downloaded image file in `assets/` or the matched local source file. Do not use tiny thumbnails as final A-column previews when a higher-resolution file is available.
