---
name: ad-strategy-assistant
description: Create or revise adaptive, template-faithful Feishu paid advertising strategies for Meta-only or Meta plus Google campaigns across pretest, preheat, and crowdfunding phases. Use when the user asks for a 投广策略、广告投放计划、前测投放、预热投放、众筹期投放计划、Meta/Google media plan, or a correction to an existing Feishu advertising strategy. Interpret the template as a visual and structural baseline rather than a fixed answer, apply project-specific requirements, build logically variable forecasts with working formulas, create verified Meta audience packages, and preserve the approved Feishu visual system.
---

# Ad Strategy Assistant

## Live Advertising Data Boundary

- When validating a Meta/Google audience or using live performance data, acquire the shared `platform + ad account ID` lock via `scripts/ads_api_governor.py`. Reuse the latest verified snapshot; do not launch a second full-account collector.
- Use one baseline read, exact target/delta queries, cached stable metadata, and at most one final verification. Only new complete dates plus a short necessary attribution backfill may be fetched; large Insights uses async reporting with sparse polling.
- Record usage/throttle headers. The first Meta HTTP 429, code `4/17/32/613/80004`, subcode `2446079`, or other rate-limit signal stops immediately without retry or alternate API queries.
- This skill does not write ad-platform objects. Browser fallback is read-only only. Any approved live change must route to `ad-deployment-master`, which automatically uses the safe UI fallback for a few exact objects when no ambiguous write exists.

Create or revise an advertising strategy using the approved Feishu template as a visual and structural baseline. Never substitute the template for project-specific advertising judgment. Keep every visible statement within the user's supplied scope.

## Required intake

Read [references/intake-and-phase.md](references/intake-and-phase.md).

Before writing, ask all unanswered required questions in one concise message. Do not ask again for information already present in the conversation or supplied files. Do not start the strategy until the required intake is complete.

Ask these items in the initial intake:

1. 投放的平台有哪些？是只有 Meta，还是 Meta 加 Google？
2. 投放的地区是什么地方？日本、欧美、台湾、韩国或是其他？
3. 投放周期是几月几号到几月几号？
4. 投放阶段是前测期、预热期还是众筹期？
5. If no reliable total budget is already available: 总投放预算与币种是多少？
6. 产品名称是什么？请提供 KSP 网站，或任何可以帮助了解产品并设计相关受众人群的资料。

Do not ask for copy, creative, Deposit copy, or other production material unless the user requests those sections.

## Route by phase

- **前测期**: validate demand and audience direction while collecting email Leads. Use CPL as the primary outcome metric.
- **预热期**: accumulate qualified email Leads steadily before launch. Use CPL as the primary outcome metric.
- **众筹期**: optimize paid crowdfunding conversion and revenue. Use ROI as the primary outcome metric; do not treat email CPL as the primary result.

Never apply the pretest/preheat forecast model unchanged to a crowdfunding-period plan.

## Adapt to the project

Read [references/adaptive-strategy-policy.md](references/adaptive-strategy-policy.md).

Apply information in this order:

1. The user's latest explicit project instructions and exceptions.
2. Supported product, market, platform, phase, funnel, and historical-performance information.
3. Paid-media logic appropriate to the project.
4. The canonical template defaults when the project provides no reason to change them.

If extra project information changes the appropriate audience structure, platform split, regional split, pacing, metrics, forecast shape, or required tables, adapt those parts. Do not force an irrelevant template default into the finished strategy.

## Build or revise the document

1. Inspect the supplied KSP page and supporting materials. Use only supported product facts.
2. Use the canonical Feishu template named in [references/feishu-template-contract.md](references/feishu-template-contract.md), unless the user supplies a different approved template. Copy the approved template once for a new project; preserve its visual system while adapting business content and structure where the project requires it.
3. If the user asks to correct an existing strategy, edit that same Feishu document. Never create a replacement document.
4. Read [references/feishu-template-contract.md](references/feishu-template-contract.md) before editing the document.
5. Read [references/audience-package-policy.md](references/audience-package-policy.md) before writing Meta audiences.
6. Read [references/budget-forecast-formulas.md](references/budget-forecast-formulas.md) before writing budget tables or daily projections.
7. When designing scaling stages (horizontal creative expansion, 20%–30% vertical budget steps, or Surf Scale launch windows), consult [references/scaling-framework-symon.md](references/scaling-framework-symon.md).
8. Incorporate every relevant user-supplied adjustment; remove template content that is not relevant to the project.
9. Run the checks in [references/qa-and-failure-handling.md](references/qa-and-failure-handling.md) before delivery.

## Content boundaries

- Add only information the user supplied or content required by this skill's phase, formula, and template contracts.
- Do not paste internal product links, internal communication notes, or source research into the plan unless requested.
- Do not create copy, creative, Deposit-copy, product-angle, test-direction, or execution-note placeholders unless requested.
- Do not add visible labels such as `必投`, `仅美国`, targeting IDs, or explanatory notes the user did not request.
- Do not retain old project data from the template.
- If a required monetary input is absent from the request, source brief, or approved template, ask only for the missing total budget and currency before writing budget tables. Never invent or leave a fake value or placeholder.

## Delivery contract

Return the edited Feishu document link and a concise list of what changed. Do not expose internal scripts, credentials, validation mechanics, or work traces in the client-facing document.
