# QA and failure handling

## Final verification

Before delivery, confirm:

1. The correct Feishu document was edited; a correction did not create another document.
2. Every relevant extra project instruction has been integrated, and irrelevant template defaults have been removed.
3. The platform and region sections match the intake exactly.
4. Every inclusive campaign date has one daily row.
5. Daily, platform, regional, and total budgets reconcile exactly.
6. Currency rounding uses distributed smallest-unit remainders and does not create a final-day spike.
7. Every non-Benchmark table containing calculable values, totals, ratios, date sequences, or repeated references has working editable formulas; no derivable metric has been manually hard-coded across the table.
8. Formula cells remain error-free when editable inputs are blank or zero.
9. The Benchmark table contains no formulas unless the user explicitly supersedes that earlier rule.
10. Daily CPL, CPC, CPM, CTR, and conversion assumptions form a coherent connected model rather than unrelated values.
11. Longer cycles use explicit formula factors and controlled local fluctuations; they contain no random functions, manually scattered values, flat lines, or perfectly linear patterns.
12. The CPL curve shows opening fluctuation, stabilization or decline, and a later gradual rise for pretest/preheat plans, with additional coherent waves when the period is long.
13. Crowdfunding forecasts derive purchases and revenue from supported CVR or CPA and order-value assumptions; spend, purchases, revenue, CPA, conversion rate, and ROI reconcile.
14. Every audience package keeps its strategic package name and contains multiple verified targeting names when available.
15. Technology and High Income appear as normal package names without unrequested labels.
16. No targeting IDs, unverified targeting names, old project data, or unrequested placeholders remain.
17. Title color is consistent, small headings are bold, tables are centered, colors remain intact, and simple values do not wrap.
18. Every added or expanded table visually matches the nearest existing table in fill colors, borders, typography, alignment, row height, column width, number format, and wrapping.

Read back document text, formulas, calculated totals, and key formatting properties. Inspect the rendered document at normal viewing size and compare representative original and added tables. Do not treat an API success response as proof that the rendered strategy is correct.

## Failure handling

- If the same Feishu operation is stuck for three minutes, stop repeating it and switch methods immediately.
- Do not retry the same failing operation indefinitely.
- Prefer a smaller targeted update over rebuilding the entire document when only one section needs correction.
- Preserve existing content when an external platform or source fails; report the exact failure instead of inserting zero or guessed data.
- If no safe alternative works, stop and report the exact blocker and the remaining unfinished item.
