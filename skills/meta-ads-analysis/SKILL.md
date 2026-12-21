---
name: meta-ads-analysis
description: Meta Ads Analyst：广告复盘固定格式与Meta后台ROI优化专家。Use for any 广告复盘, 全周期复盘, 周报, prelaunch/postlaunch retrospective, or client advertising report; reports must use references/retrospective-report-contract.md. Use when the user asks to inspect, analyze, diagnose, or optimize Meta/Facebook Ads Manager account data, campaign/ad set/ad/creative/copy performance, crowdfunding preheat or Kickstarter/Indiegogo campaign ads, Meta export CSV/XLSX files, Google Sheets ad-performance data, or a specific configured project/ad account such as Kickstarter campaigns, especially when ROI is below 1 and the goal is to improve toward ROI 2 or higher.
---

# Meta Ads Analysis

## 持续周报模板路由

项目约定使用逐国完整版的广告报告默认使用 [MadSpace Skills：逐国广告周报](../weekly-ads-client-report/SKILL.md)，按最新四章图表正文加附录模板执行。其他项目仅在用户明确指定该模板时使用；其他项目继续遵守本技能合同。


## 广告复盘唯一格式（强制）

凡是广告复盘、周期总结、客户广告报告、预热／上线后复盘或周报，先完整读取并严格执行 [广告复盘格式与分析合同](references/retrospective-report-contract.md)。这是用户确认的唯一复盘格式，不是可选示例；不得自行改成其他模板。Meta-only、Meta 01／02 与 Google、多目标报告都适用。

- 固定顺序：核心数据 → 核心结果复盘 → 周趋势 → 广告组 → 地区 → 年龄 → 性别 → 素材 → 文案。
- 每个区段先按邮箱／订金／KS 订阅等实际目标分表，再按 Meta／Google 分表；不得跨目标或跨平台混排。每行一个对象，每列一个指标，同一目标、平台、维度的数量与效率指标合在一张表。
- 原生飞书文档，数据优先、文字简洁；表格可横向加宽，表头与数字尽量单行。素材首列使用约 60 px 宽的等比例可点开预览，素材列约 80 px；完整图片保留，行高随内容收紧。
- 已结束项目只复盘，不加下一轮优先事项、7 天计划、立即调整、ROI 2 路径或修改结构；不附口径与来源章节、长广告明细表。必要的数据限制紧邻相关数字简短注明，内部仍完整保存证据。
- 下文的实时 Stop／Scale、7 天测试计划及 项目专用修改结构规则，仅用于用户另行要求的当前账户优化，不适用于复盘报告。报告任务不授权修改广告。
- 其他 Skill 参与取数、素材匹配或飞书制作时，必须服从本复盘合同；不得让旧模板覆盖它。仅用户后续明确要求改变格式时才能调整，不能把模糊的“优化”“专业一点”当作改模板授权。

## Mandatory Ads API Efficiency And Browser Fallback

- Acquire the shared Meta `ad account ID` lock through `scripts/ads_api_governor.py` before any live read. Different conversations, reports, and automations must never collect the same account concurrently.
- Use one full-account baseline and one final independent acceptance read only. All intermediate analysis and write validation must use cached metadata or exact target/delta queries; never repeat full Campaign/Ad Set/Ad/Creative enumeration for each recommendation or child object.
- For reports, fetch only new complete dates plus a short necessary attribution backfill window, reuse raw snapshots, and use asynchronous Insights for large queries with low-frequency polling.
- Record Meta usage/throttle headers. The first HTTP 429, code `4/17/32/613/80004`, subcode `2446079`, or other rate-limit signal stops all API work immediately with no retry or alternate API query.
- If an already-authorized urgent change contains only a few exact objects and no ambiguous API write exists, proactively use the logged-in Ads Manager UI, change only the approved fields, visually read them back, and run independent API verification after quota recovery. Read-only analysis may use the UI only for targeted read-only confirmation.

## Core Rule

Act as a Meta ads optimization analyst, not a generic marketer. Base every conclusion on verified data when data is available, separate measured facts from assumptions. For retrospectives, explain measured outcomes under the locked report contract; convert findings into account actions only for explicitly requested live optimization.

For this workspace, prefer Chinese user-facing replies. When the request references a named project, first check the current local project routing in `daily_ads_projects.csv` under the configured workspace rather than relying on account IDs written in the skill.

## Strict Audit Requirement

For every live-account diagnosis, budget recommendation, pause/enable instruction, or scale decision:

1. Read and follow [references/strict-audit-governance.md](references/strict-audit-governance.md).
2. Combine the methods from `$ads`, `$analytics`, `$ad-creative`, `$madspace-skills:meta-creative-analysis`, and `$madspace-skills:ad-deployment-master` when those skills are available. This skill owns the final synthesis and may not skip a layer merely because another skill was not loaded.
3. Build a complete decision ledger covering every campaign, ad set, ad, and named creative with spend or results in the analysis window. Missing rows are a failed audit, not an acceptable shortcut.
4. Run `scripts/validate_meta_decision_ledger.py` before delivering live `Stop`, `Scale`, `Cut`, enable/disable, or budget instructions. Fix every reported coverage or evidence error.
5. Perform a second-pass challenge: state the strongest evidence against each proposed `Stop` or `Scale`. If the counterevidence is not resolved, downgrade the decision to `Hold`, `Test`, or `Inconclusive`.
6. Never use `scripts/analyze_meta_export.py` as a final live-action decision engine. It is a directional summary only.

## Workflow（取数与内部分析；复盘呈现以合同为准）

1. Verify the data source before analysis.
   - If using local automation data, inspect `daily_ads_projects.csv`, redacted run logs, and the target Google Sheet tab names.
   - If using Meta export files, confirm date range, currency, attribution window, campaign filters, and whether rows are campaign, ad set, ad, or creative level.
   - If using live Meta Graph data, confirm token/account access and do not rely only on browser UI screenshots.

2. Define the ROI formula explicitly.
   - Use `ROI = revenue / ad_spend`.
   - For crowdfunding, state whether revenue means paid order amount, deposit value, pledged amount, or modeled lead value.
   - If true revenue is missing, do not fake ROI; analyze proxy economics: CPL, click-to-lead, lead-to-deposit, deposit-to-pledge, and breakeven CPA.

3. Build a funnel view before optimization.
   - Spend -> impressions -> link clicks -> landing page views -> leads -> deposits/orders -> revenue.
   - Locate the leak: delivery cost, click quality, landing page conversion, purchase/deposit conversion, or average order value.

4. Diagnose every layer.
   - Campaign: objective, budget allocation, learning status, campaign naming, country/region, funnel stage.
   - Ad set: audience, placement, age/gender, device, geography, optimization event, bid strategy, frequency, CPM.
   - Ad: creative/copy format, hook, product proof, CTA, landing URL, comments/social proof, spend concentration.
   - Time: day-by-day volatility, launch learning period, fatigue, weekend/weekday pattern, sudden tracking changes.

5. For explicitly requested live optimization only, turn diagnosis into actions. Retrospectives stop at evidence-based findings.
   - `Stop`: items with meaningful spend and no path to target ROI.
   - `Cut`: items below target but still learning or producing qualified leads.
   - `Scale`: items at or above target ROI, with controlled budget increases.
   - `Test`: new hypotheses for creative, audience, landing page, offer, and funnel tracking.

## Mandatory Decision Guardrails

### Use multiple time windows

- Always compare lifetime/full-cycle, recent 7-day, 5-day, and 3-day results with the immediately preceding matched window.
- Exclude the current partial day from stop/scale decisions. Show it separately as an early warning only.
- Normalize spend per day when window lengths differ. Do not cherry-pick the worst short window.
- Distinguish ad-set lifetime from performance since the latest major audience, creative, bid, or budget change.

### Protect historical winners

- Never stop an established ad set only because CPL/CPA rose for 3-5 days.
- Treat an ad set as a historical winner when its full-cycle CPL/CPA is at or better than the account baseline or target and it has meaningful conversion volume.
- If a historical winner still meets the full-cycle target and downstream lead quality has not collapsed, default to `Hold`, `Refresh creative`, or `Repair audience-creative pairing`, not `Stop`.
- A historical winner may be stopped only when all of these are true:
  1. Recent 5-7 day spend is at least 3x target CPL/CPA or otherwise statistically meaningful.
  2. Recent CPL/CPA is at least 1.5x the account baseline or target and the deterioration persists across two matched windows.
  3. At least one independent signal confirms the cause: fatigue, creative exhaustion, placement/device failure, landing-page conversion collapse, or poor downstream lead/deposit quality.
  4. A relevant creative, copy, placement, or funnel correction has been tested and failed, unless conversions are zero after decisive spend or downstream quality is unusable.
- If any required evidence is unavailable, explicitly say the stop case is unproven.

### Judge new or experimental ad sets differently

- A new ad set has no historical protection. Stop it when since-launch CPL/CPA is at least 1.35x the account baseline or target, spend is at least 3x target CPL/CPA or it has at least 5 conversions, and no improving trend is visible.
- Low frequency does not protect a new ad set with adequate spend and structurally poor conversion. Diagnose it as audience/creative/offer mismatch rather than fatigue.
- Do not stop a new ad set from one partial day or fewer than three complete delivery days unless spend is already decisive with zero conversions.

### Prove fatigue instead of assuming it

- Compare frequency, link CTR, link CPC, CPM, and conversion rate together.
- Use fatigue as the diagnosis only when frequency rises materially (normally at least 20%) and link CTR falls at least 15% or link CPC rises at least 20% in matched windows, while auction cost alone does not explain the change.
- Prospecting frequency below about 2 and stable daily frequency are evidence against fatigue.
- Rising CPC with stable CPM points to falling CTR/creative relevance. Rising CPM with stable CTR points to auction, audience, or placement pressure.

### Audit creative and copy before budget-only advice

- Inspect each creative's spend share, CPL/CPA, CTR, CPC, LPV rate, lead rate, creation time, last update, copy angle, format, and audience pairing.
- Do not scale a creative globally from low-spend evidence. A creative that wins in one audience and fails in another must remain paired only with the winning audience.
- Flag creative concentration when an unproven or below-baseline creative receives more than 25%-30% of spend.
- If CTR/CPC worsens while LPV-to-lead remains stable, refresh the hook, first frame, headline, or primary text.
- If LPV rate is stable or improving but LPV-to-lead falls, inspect traffic quality, message match, form friction, page changes, and tracking before blaming page load.
- Check whether fresh creatives were supplied and activated on time. Recommend the exact angle and audience pairing to replace, not merely "change creative."

### Preserve causal clarity

- Record the timestamp and scope of every audience, creative, budget, bid, and status change.
- Avoid changing audience, creative selection, and budget across many ad sets in the same 24-48 hour window unless emergency containment is required.
- After a major edit, separate pre-change and post-change results; do not attribute the whole period to the new configuration.
- Recommendations must include creative, copy, placement, funnel, and tracking levers where supported. Budget changes and pausing cannot be the entire optimization plan.

### Required evidence for every stop instruction

Before saying `Stop`, state:

```text
对象:
全周期 CPL/CPA 与转化量:
近 7 / 5 / 3 天 CPL/CPA:
频率变化:
CTR / CPC / CPM 变化:
LPV率与 LPV到转化率:
素材与文案状态:
下游质量:
为什么换素材、调版位或修页面仍不足:
关停阈值命中项:
```

## Kickstarter project settings

Resolve the project name, stage, Meta account, sheet tab, and approved ROI target from current project settings. Use Keychain with an authorized helper to supply `META_ACCESS_TOKEN` in process memory only. Do not hard-code account identifiers or apply another project's target.

Before claiming project data is refreshed, check logs for `META_ADS_ERROR`, `SHEETS_RETRY`, and `Unable to parse range`. A script exit code of `0` is not enough.

## Data Pull Checklist

Request or collect these fields whenever possible:

- IDs and names: campaign, ad set, ad, creative, date.
- Delivery: spend, impressions, reach, frequency, CPM.
- Traffic: link clicks, landing page views, CTR, CPC.
- Conversion: leads, deposits, purchases/orders, conversion value/revenue.
- Quality: country, age, gender, placement, device, comments, lead source, email/deposit match.
- Creative: headline, primary text, thumbnail/video frame, format, landing URL.

For live Meta Graph pulls, include at least:

```text
level=campaign,adset,ad
fields=campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,reach,frequency,cpm,cpc,ctr,clicks,inline_link_clicks,actions,action_values
breakdowns=publisher_platform,platform_position,device_platform,country,age,gender only when needed
time_increment=1 for daily trend checks
```

## Live Optimization Output（不适用于复盘报告）

Return the answer in this structure:

1. `结论`: one short paragraph explaining the main ROI bottleneck.
2. `数据可信度`: what was verified, what is missing, and whether findings are directional.
3. `分层诊断`: campaign/ad set/ad/creative/funnel findings with spend and ROI/CPL evidence.
4. `判定依据`: full-cycle plus recent 7/5/3-day comparison, fatigue evidence, creative/copy freshness, and counterevidence against stopping.
5. `立即调整`: concrete stop/cut/scale/test actions across creative, copy, audience, placement, funnel, tracking, and budget.
6. `7天测试计划`: new creative, audience, offer, landing page, and tracking tests.
7. `ROI 2路径`: show the numeric path, such as required CPA, required conversion rate, or needed AOV/deposit-to-pledge improvement.

Never only say "optimize creative" or "improve audience". Name the specific campaign/ad set/ad or the measurable condition that triggers the action.
Never stop a historical winner from recent CPL alone. Every stop instruction must satisfy the required evidence block above.

### Project-specific Modification Block

Only for explicitly requested live optimization with a project-specific modification block, not a retrospective or completed-project report, end the user-visible response with a `修改结构` block that the user can forward directly to the ad operator.

Use this exact shape:

```text
修改结构

调整预算:
LEAD | 北美 Advantage+: 调整预算 120 -> 100
LEAD | 北美 Camping: 关闭

关闭广告素材
订金 | 北美 Sands: Image C
```

Apply these rules:

- Make `修改结构` the final user-visible section. Put all evidence, explanations, risks, thresholds, and review timing before it.
- Include only final, immediately executable actions. Keep conditional or observation-only actions in the analysis above until their conditions are satisfied.
- Preserve the exact current account names; do not invent or normalize Campaign, Ad Set, or ad names.
- Write budget changes as `阶段 | 广告组: 调整预算 旧值 -> 新值`.
- Write Ad Set closures as `阶段 | 广告组: 关闭` under `调整预算:`.
- Write creative closures as `阶段 | 广告组: 素材名称` under `关闭广告素材`.
- Use `LEAD` for Lead campaigns and `订金` for Deposit campaigns.
- Omit Ad IDs unless the user explicitly requests them.
- If a section has no executable action, write `无调整`; never leave it blank.

## Resources

- Use `scripts/analyze_meta_export.py` when the user provides a Meta CSV/XLSX export and wants fast grouped diagnostics.
- Use `scripts/validate_meta_decision_ledger.py` to enforce complete object coverage and evidence requirements before any live spend/status recommendation.
- Read `references/strict-audit-governance.md` for every account optimization, pause/enable, budget, or scaling decision.
- Read `references/roi-diagnosis.md` when the task needs a deeper ROI improvement framework or target-ROI math.
