# Feishu template contract

## Canonical template

Use this approved template unless the user supplies another template for the project:

使用本技能 `scripts/feishu_template.py` 的 `template_url()` 在进程内读取已授权的飞书模板地址。优先读取 `MADSPACE_AD_STRATEGY_TEMPLATE_URL`，其次读取 macOS 钥匙串同名服务（账户 `madspace`）。不要在日志、聊天或文件中记录地址与标识。其他设备需安全配置该值或由用户提供授权模板。

Open the live template before writing. Do not reconstruct it from memory when it is accessible. Use its visual system and the following content flow as the default baseline:

1. 投放设置
2. Benchmark 与指标调整方式
3. 欧美地区预算分配（仅欧美多国家项目）
4. 受众包设置
5. Meta 每日投放数据计划
6. Google 每日投放数据计划（仅 Meta 加 Google）

Adapt this default flow when the user's additional project information requires another section, table, metric, or order. Keep the recognizable visual hierarchy and place new material beside the most relevant existing section.

If the live template is temporarily inaccessible, stop before creating a supposedly 1:1 visual document and report that exact blocker. Do not invent a replacement layout.

## Document identity

- For the first deliverable of a project, copy the approved template once when one is supplied.
- For every later correction, edit the same existing Feishu document.
- Never open a second correction document unless the user explicitly requests a new document.
- Prefer direct Feishu APIs when available so embedded sheets, formulas, colors, and formatting remain intact.

## Required layout rules

- Treat the template as the visual source of truth, not as a fixed business answer.
- Match the template's table colors, borders, typography, spacing, dimensions, and hierarchy exactly wherever the platform exposes those properties. Do not approximate a property that can be copied from the source table.
- Preserve existing visible table columns by default. Add, remove, or rename a column only when the user's information or project-specific advertising logic requires it.
- Use one title color throughout the document; follow the template's dominant title color.
- Bold every small heading, including labels such as `第一优先级` and `Advantage+`.
- Center all table content horizontally and vertically.
- Widen columns so simple dates, percentages, and currency values stay on one line.
- Preserve blue table headers and alternating row colors when they exist in the approved template.
- Build every added or expanded table by copying the styling of the nearest equivalent template table. Match header fill, row fills, font color, font weight, borders, alignment, row height, column width, number formats, and wrapping behavior.
- Never insert an unstyled default grid into an otherwise formatted document.

## Style transfer procedure

1. Identify the closest existing table by purpose, such as a platform allocation table, daily-plan table, audience table, or summary table.
2. Duplicate that entire table or range with formatting and formulas intact. Do not start from a blank default table.
3. Clear or replace only project-specific cell contents. Preserve the source formatting, merged-cell pattern, formula/input distinction, and total-row treatment.
4. When adding rows, duplicate formatted body rows from the same table. Preserve alternating-row parity rather than applying one fill to every new row.
5. When adding a column, duplicate the most similar existing column first, then change its header, formula, width, and number format. Reapply the source header and body styles to the new column.
6. After population, read back and compare representative header, odd-row, even-row, input, formula, and total cells. Check fill, font, border, horizontal and vertical alignment, row height, column width, number format, and wrapping.
7. Inspect the rendered document at normal viewing size. Confirm that the new table is visually indistinguishable from the surrounding template tables.

If the current method cannot clone or read formatting reliably, switch to a Feishu method that can. If no available method can preserve and verify the style, report the blocker instead of claiming the table matches.

## Campaign settings section

Write only these three items, each on its own line:

```text
周期：
总预算：
地区：
```

Do not add an execution scope or product-source link to this section.

## Conditional sections

- Treat these as defaults. Override them when the user explicitly supplies a different project requirement.
- Include a regional budget-allocation table only for an 欧美 multi-country strategy.
- Omit regional allocation for a single-market strategy such as Japan, Taiwan, or Korea.
- Include a Google daily-plan table only when the intake says Meta plus Google.
- Do not create a Google section for Meta-only work.

## Remove from the template

Remove old project data and all unrequested content, including:

- project-specific country exclusions not supplied for the current project;
- internal product links or communication notes;
- product-selling-point test direction;
- execution explanation;
- copy placeholders;
- creative placeholders;
- Deposit-copy placeholders;
- empty placeholder sections;
- Meta targeting IDs;
- labels or notes such as `必投` and `仅美国` unless the user explicitly requests that exact wording.

Do not leave blank space for a removed section.
