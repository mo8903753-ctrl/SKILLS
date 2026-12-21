# Budget, forecast, and formula rules

## Platform allocation

- Meta only: allocate the supplied platform budget to Meta and do not add Google.
- Meta plus Google: default to Meta 70% and Google 30% unless the user supplies a different ratio.
- When Google is included, create a separate Google daily-plan table.
- Every platform's daily budgets must sum exactly to its allocation, and all platform allocations must sum exactly to the total budget.

## Daily budget shape

- Include one row for every date in the inclusive campaign period.
- For a fixed preheat total, use a smooth or gradually increasing daily budget that stabilizes at a reasonable level.
- For a fixed pretest amount that the user explicitly requires to be fully spent, use a controlled staged allocation.
- Do not create an unexplained single-day spike followed by an immediate drop.
- Keep simple budget figures numeric so formulas and manual edits continue to work.

Round daily budgets to the currency precision used by the template. Reconcile rounding with the largest-remainder method: calculate unrounded weighted amounts, round down to the chosen currency unit, then distribute the remaining smallest units across the rows with the largest fractional remainders. Do not dump the entire rounding remainder into the final day.

Adjust the pacing when the user supplies a project-specific launch event, platform constraint, test gate, promotion, creative refresh, or required spending milestone. The supplied constraint overrides the default smooth shape, but the resulting daily path must still reconcile and make advertising sense.

## Data rationality

Build the forecast as one connected advertising model. Do not type CPL, CPC, CPM, CTR, CVR, Leads, purchases, revenue, and ROI as unrelated daily guesses.

- Anchor assumptions to verified historical data when it exists. Otherwise use the project phase, market, platform, audience breadth, product, offer, and funnel as the basis.
- Treat Benchmark values as ranges for judgment, not fixed values that must appear every day.
- Make changes correlated: CPM reflects auction pressure; CTR reflects creative-audience response; CPC follows CPM and CTR; CPL follows CPC and CVR; crowdfunding ROI follows CPA and revenue.
- Use formulas to derive dependent metrics. Cross-check that `CPC = CPM / (1000 × CTR)` and `CPL = CPC / CVR` when CTR and CVR are stored as decimals.
- Use controlled variability, not decorative randomness. Every rise or decline must come from an explicit model factor or a supplied project event.
- For longer cycles, include multiple local rises and falls around the larger trend. Do not use one flat value, a perfectly straight line, or a single smooth three-stage curve for the entire period.
- Typical long-cycle behavior may include learning volatility, stabilization, auction changes, audience saturation, creative fatigue, and later recovery. Only label a project-specific event such as a creative refresh or promotion when the user actually supplied it.
- Keep daily assumptions within a defensible project-specific range unless the user or verified history supports an outlier.

## Deterministic forecast construction

Never use `RAND`, `RANDBETWEEN`, another random-number function, or manually scattered daily values.

1. Establish one baseline for each independent assumption from recent verified history when available. Otherwise select a defensible project-specific assumption within the applicable Benchmark range and store it in an existing assumption cell or helper range.
2. Define the complete factor table before calculating daily results. Use only factors that have a clear role: phase trend, learning volatility, normal delivery-cycle variation, a supported weekday pattern, or a user-supplied event.
3. Calculate each daily assumption from `Baseline × Phase Factor × Delivery Factor × Supported Calendar Factor × Supplied Event Factor`.
4. Use a fixed, formula-driven delivery pattern rather than choosing each day independently. Reduce its amplitude after the learning period, then allow a modest increase during later saturation. Keep the opening variation larger than the stabilized variation.
5. Use weekday, weekend, promotion, creative-refresh, or landing-page factors only when the user or verified historical data supports them. Do not silently invent or label those events.
6. Derive all dependent metrics from the resulting assumptions and verify that the output remains within defensible bounds.

For a long period with no historical cadence or supplied event, use a small, explicitly stored normal-delivery factor pattern around `1.00`. Apply it deterministically by day index and combine it with the phase trend. This is a forecast assumption, not claimed historical fact.

## Pretest and preheat result model

Do not repeat one CPL, CPC, or CPM value for every day.

Use this three-stage shape as the baseline for a normal email-collection forecast:

1. Opening days: allow several days of realistic CPL, CPC, and CPM fluctuation while delivery learns.
2. Stabilization: gradually improve CPL for approximately the first one to two weeks.
3. Later period: gradually raise CPL again as the easiest audience is consumed and delivery matures.

Vary CPM and CTR assumptions across the period so the derived CPC also changes. On longer cycles, add smaller coherent waves within and between the stages. Avoid random isolated jumps.

Use editable assumptions and derived formulas. Preserve the template's existing visible columns. Put assumptions in existing editable cells or an existing non-visible helper range; never add a visible `Assumed CPL`, `Assumed CPM`, `Assumed CTR`, or similar column unless the approved template or user explicitly requires it.

```text
Estimated Leads = IF(Assumed CPL <= 0, blank, Daily Budget / Assumed CPL)
Impressions = IF(Assumed CPM <= 0, blank, Daily Budget / Assumed CPM * 1000)
Clicks = IF(Impressions is blank, blank, Impressions * Assumed CTR)
CPC = IF(Clicks <= 0, blank, Daily Budget / Clicks)
CVR = IF(Clicks <= 0, blank, Estimated Leads / Clicks)
```

Use weighted summary formulas:

```text
Summary CPL = IF(Total Leads <= 0, blank, Total Budget / Total Leads)
Summary CPC = IF(Total Clicks <= 0, blank, Total Budget / Total Clicks)
Summary CPM = IF(Total Impressions <= 0, blank, Total Budget / Total Impressions * 1000)
Summary CTR = IF(Total Impressions <= 0, blank, Total Clicks / Total Impressions)
Summary CVR = IF(Total Clicks <= 0, blank, Total Leads / Total Clicks)
```

## Crowdfunding-period result model

Make ROI the primary result. Choose one supported prediction route and derive the rest:

- CVR route: derive Purchases from Clicks and an assumed conversion rate supported by history or the user.
- CPA route: derive Purchases from Spend and an assumed CPA supported by history or the user.
- Derive Revenue from Purchases and a supported average order value or pledge value.

Use guarded formulas such as:

```text
Purchases = IF(Assumed CVR <= 0, blank, Clicks * Assumed CVR)
or Purchases = IF(Assumed CPA <= 0, blank, Spend / Assumed CPA)
Revenue = IF(Supported AOV <= 0, blank, Purchases * Supported AOV)
CPA = IF(Purchases <= 0, blank, Spend / Purchases)
ROI = IF(Spend <= 0, blank, Revenue / Spend)
Conversion Rate = IF(Clicks <= 0, blank, Purchases / Clicks)
```

Do not enter Purchases, Revenue, CPA, and ROI as independent guesses. If no defensible CVR or CPA and no supported order or pledge value exists, ask for the missing input or omit the unsupported numeric revenue/ROI forecast. Do not use an email-CPL forecast as the primary crowdfunding result model.

## Formula policy

- Add working editable formulas to every non-Benchmark table that contains calculable values, totals, ratios, date sequences, or repeated cell references.
- If a plain document table cannot store required formulas, use the template's spreadsheet-backed equivalent instead of hard-coding derived values.
- Never manually enter a value that can be derived reliably from another table cell.
- Use formulas for totals, budget amounts, percentages, platform splits, regional splits, daily derived metrics, weighted summary metrics, and repeated references already present in the template.
- Keep at least one useful formula in each non-Benchmark data table. Do not add a meaningless arithmetic column solely to satisfy this rule in a genuinely text-only table.
- Keep total budget cells as editable inputs when that matches the approved template.
- Preserve existing formula/input color conventions from the template. If the template visually distinguishes editable inputs from calculated outputs, reproduce that distinction in added cells.
- Guard every division and dependent formula against blank or zero denominators using the template's supported `IF` or `IFERROR` pattern. Manual edits must not create `#DIV/0!` or another formula error.
- Verify formula expressions, calculated values, error states, and reconciled totals after writing them; delivery success alone does not prove formulas work.

## Benchmark table

Do not add formulas to this table. Include a short `如何优化该数据` column.

For pretest and preheat plans, use these ranges unless the user supplies another project-specific range:

| 指标 | 参考范围 | 简短优化方式 |
| --- | --- | --- |
| CTR | 2% - 3% | 优化广告素材与开头卖点 |
| CPM | $18 - $30 | 优化受众、版位或素材相关性 |
| CPC | $0.5 - $2 | 优化素材、受众与点击意图 |
| CPL | $3 - $5 | 优化落地页与表单转化 |
| CVR | 15% - 20% | 优化落地页、权益与转化路径 |

For crowdfunding plans, make ROI the primary benchmark. Use an ROI target only when the user supplies one.
