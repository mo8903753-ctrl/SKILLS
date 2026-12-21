# 投放报告数据合同

## 1. 写前锁定

在任何取数或飞书写入前，内部锁定且保存：

- 唯一项目、`stage`、完整日起止日期、币种和时区
- Meta 账号 ID 与唯一显示映射，例如 `meta_account_labels={账号ID: Meta 01, 账号ID: Meta 02}`；keys 必须覆盖全部所选账号，values 不得重复
- 用户明确要求纳入的 Google Ads 账号 ID
- campaign／广告组的阶段分类和纳入／排除清单
- 每个模板槽位的数据平台范围
- 权威数据源、归因窗口和账号专用凭证路由
- 主模板 token、最新 revision、目标飞书保存位置和允许变化范围
- `operation_mode=create|revise`；两种模式都必须保存精确目标 URL／token、`target_revision_before_write` 与 `target_revision_final`，`revise` 的目标必须来自用户明确指定的现有报告，`create` 的目标必须是本轮唯一新建的原生模板副本

同名账号、同名文档或通用环境变量都不是充分证据。缺少项目专用来源时停止，不得跨项目回退。

## 2. 阶段分类

阶段主要看 campaign／广告组名称、投放目的和落地目标，不以是否偶然产生 purchase 事件判断。

每个对象只能归入一个内部类别：

- `email_lead`：收集邮箱的预热 Lead 广告
- `deposit`：订金、reservation 或 deposit 广告
- `kickstarter_prelaunch_page`：导向 Kickstarter 预热页／Notify 页面
- `postlaunch_sales`：正式上线后的销售广告
- `other`：无法确认或不属于本报告

`prelaunch` 只能纳入 `email_lead`；`deposit`、`kickstarter_prelaunch_page`、`postlaunch_sales` 和 `other` 全部排除。

`postlaunch` 只能纳入 `postlaunch_sales`；预热、订金和 Kickstarter 预热页全部排除。

日期跨阶段或任一纳入对象仍有两个类别时，停止生成报告。禁止把不同阶段拆成同一文档的两个模块。

验证快照必须保存所有排除计数且明确为零：两个阶段都要求 `deposit_campaign_row_count=0`、`kickstarter_prelaunch_page_row_count=0`；预热另要求 `postlaunch_sales_campaign_row_count=0`、`non_email_campaign_row_count=0`；上线后另要求 `email_lead_campaign_row_count=0`、`non_sales_campaign_row_count=0`。字段缺失不能视为零。

## 3. 模板槽位的数据范围

| 模板槽位 | 可用平台 | 强制范围 |
| --- | --- | --- |
| 核心指标 | prelaunch 可用定义兼容的 Meta／Google；postlaunch 只用 Meta | 同币种、同完整日期、同阶段、来源全部成功 |
| 素材表与素材结论 | Meta | Meta 01／02 同素材合并，当前阶段同一 campaign 子集 |
| 广告组表 | Meta | 当前阶段同一 campaign 子集；多账号显示独立左侧账号列 |
| 国家／年龄／性别图表 | Meta | 当前阶段同一 campaign 子集，Unknown 需要在内部闭合 |
| 三条结论 | 与对应模板槽位一致 | 不得用 Google 不可见细项推导 Meta 人群或素材结论 |

Google 只能在 `prelaunch` 进入兼容的通用核心指标。`postlaunch` 模板的购买句式明确写 Meta 后台，Google 没有合法槽位，因此不得纳入；若用户要求，停止并说明必须先更新主模板。任何阶段都不得创建 Google Asset Group、campaign、平台汇总或说明模块，也不得把不可见细项推测成零。

## 4. 指标定义

### 共同指标

| 指标 | 定义 | 显示 |
| --- | --- | --- |
| 曝光 | 纳入平台的 impressions | 整数、千位符 |
| 花费 | 纳入平台的 spend | `$`、千位符、两位小数 |
| 点击 | Meta 使用 `link_click`；Google 使用已锁定兼容 click 定义 | 整数、千位符 |
| CTR | 点击 ÷ 曝光 | 百分比、两位小数 |
| CPC | 花费 ÷ 点击 | `$`、千位符、两位小数；无点击为 `—` |
| CPM | 花费 ÷ 曝光 × 1,000 | `$`、千位符、两位小数；无曝光为 `—` |

### prelaunch 专用

| 指标 | 定义 | 显示 |
| --- | --- | --- |
| 邮箱数量 | email-only 范围内确认的 Lead／邮箱数 | 整数、千位符 |
| CPL | 花费 ÷ 邮箱数量 | `$`、千位符、两位小数；无邮箱为 `—` |

预热数据、raw keys、表头、图表和可见文字中都不得出现 purchases、purchase value、购买数量、购买金额、ROI 或 CPA。

### postlaunch 专用

| 指标 | 定义 | 显示 |
| --- | --- | --- |
| 转化数量／购买数量 | 经项目确认回退规则选中的 purchase action | 整数、千位符 |
| 购买金额 | 广告后台已登记 purchase value | `$`、千位符、两位小数 |
| ROI | 购买金额 ÷ 花费 | 纯数字、两位小数 |
| CPA | 花费 ÷ 购买数量 | `$`、千位符、两位小数；无购买为 `—` |

ROI 永远不加 `x`、`X`、`×` 或 `倍`。已登记购买金额为零时写 `$0.00`，ROI 写 `0.00`；不得估算未登记金额。

## 5. purchase 与 Lead 回退

上线后优先使用项目已确认的 purchase action。没有项目专用规则时，依次检查：

1. `purchase`
2. `offsite_conversion.fb_pixel_purchase`
3. `onsite_conversion.purchase`
4. `omni_purchase`

每行只选择一个候选，不能相加。

预热期只使用项目确认的邮箱 Lead action 或后端实收邮箱映射。不得用页面访问、按钮点击、订金、Kickstarter Notify 或 purchase 代替邮箱数量。Meta 与 Google 的 Lead 定义不兼容时不能合并。

## 6. 闭合

按当前阶段的主转化指标闭合：

- `prelaunch`：邮箱数量／Lead
- `postlaunch`：购买数量

Meta 范围必须在 account、campaign、广告组、广告、全量素材、国家、年龄、性别之间一致；Unknown 不能因不展示而从内部合计中消失。同一素材跨 Meta 账号先聚合再闭合。

预热核心指标若包含 Google，另存每个平台的核心小计并验证：

`Meta 01 + Meta 02 + Google = 核心总计`

Meta 五张表仍只与 Meta 小计闭合，不能强迫 Meta 人群表等于含 Google 的核心总计。平台小计只用于内部验收，不得新增到客户正文。

账号覆盖也必须闭合：

- `meta_account_totals` 的 keys 必须与本次所有 Meta 账号 ID 完全一致，逐账号合计等于 Meta 平台小计。
- 广告组 raw rows 按 `account_id` 分组后必须逐账号等于 `meta_account_totals`；不能只用 Meta 01 的数据冒充已包含 Meta 02。
- 每个广告组 raw row 的 `account_label` 必须等于 `meta_account_labels[account_id]`；两个账号不能同时显示成 `Meta 01`。
- 素材 raw rows 的 `source_account_ids` 并集必须覆盖所有主转化或花费非零的 Meta 账号。
- `google_account_totals` 只允许在 prelaunch 出现，keys 必须与本次所有 Google Ads 账号 ID 完全一致，合计等于 Google 平台小计；没有 Google 或 stage 为 postlaunch 时必须是空对象。

## 7. 素材身份与名称

- 先建立 `creative_identity -> display_name` 映射。
- `creative_identity` 优先使用确认的源文件哈希、稳定素材 ID 或人工确认映射；广告名称不是素材身份。
- 同一 `creative_identity` 在 Meta 01／02 只生成一行并汇总指标。
- `display_name` 只允许 `Image N` 或 `Video N`，N 从 1 开始。禁止 raw ad name、campaign、文案、日期、哈希和账号后缀。
- 预览图必须对应同一身份，图片或视频封面清楚可辨；不能用错图或低分辨率占位。

## 8. 广告组名称与账号

- 后台广告组原名逐字保留，包括内部空格和分隔符；禁止 trim、缩写、翻译或概括。
- 多 Meta 账号时，`账号` 是独立第一列，`广告组名称` 是第二列。账号不得置于名称右侧，也不得写入原始名称单元格。
- 单一 Meta 账号不增加账号列。

## 9. 客户可见格式

- 核心指标必须是模板中的 bullets，不得改成 KPI 表或卡片。
- 五张表、三张横向图、一个素材结论和三条固定前缀结论之外，不得有其他内容。
- 金额、百分比、ROI、em dash 和全角冒号严格按 `template-contract.md`。
- 分析证据、平台小计、范围清单、归因窗口和闭合结果只保留在内部快照，不进入客户正文。
