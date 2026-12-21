# 飞书原生制作与零差异验收

## 1. 生产路径

默认交付物只能是飞书原生 Docx。先锁定一种生产模式，不得混用：

- `create`：在线读取主模板 token、最新 revision、标题、根块、五张表、三张根级图、素材媒体和样式指纹，再使用飞书原生复制能力建立一份新报告。若用户指定文件夹不可写但已允许“随便找地方建档”，复制到当前账号可写的飞书位置并返回在线链接，让用户自行移动。
- `revise`：用户明确指定“改这个”的现有原生飞书报告时，先核对精确 URL／token、最新 revision、Docx 类型和模板合同，再原位更新该报告。不得另建重复报告、不得改写同名其他文档，也不得把目标默认为最近打开的文档。

两种模式都要求目标 token 与主模板不同，且默认不导出 DOCX、PDF 或其他本地文件。

永久禁止：

- 先做本地 DOCX 再通过 import task 导入飞书
- PDF／DOCX 中转后重新上传
- 原生复制失败后降级为 Word 导入
- 修改主模板原件
- 在 `revise` 模式另建重复报告或修改非指定 token

若当前工具不能完成原生复制或原生 Docx 写入，停止并报告阻碍；不得用导入路线假装完成。

## 2. 写前指纹

写前分别冻结主模板和目标报告：

- document token、写前 revision、最终 revision、标题和保存位置
- 根块总数、顺序、block type、标题级别、静态文字和空白段落位置
- 核心 bullet 数量、标签顺序、加粗范围和全角冒号
- 五张 Table 的 block id、row-major cell 顺序、表头、header-row 状态、颜色、加粗、对齐和列宽
- 国家、年龄、性别图的 block id、顺序、尺寸与媒体哈希
- 素材表媒体位置、尺寸与哈希
- 允许变化的动态槽位与禁止变化的全部块

同名文档不能替代 token 验证。`create` 的目标报告刚建立时必须与主模板指纹一致；`revise` 的目标报告必须先通过模板合同差异检查。两者都必须在允许变化范围明确后才能开始更新，并分别保存 `target_revision_before_write` 与 `target_revision_final`。

## 3. 只更新动态槽位

- 使用固定 revision；每个写入批次前确认目标报告仍是预期 revision。
- 优先更新既有 Text child、表格 cell 和图片 block，不删除后重建整份文档。
- 只有阶段合同允许的核心 bullets 和表格指标列可以删除／替换；其余静态根块禁止插入、删除或换序。
- 数据行数量可随项目变化，但表头、列序、表格位置和样式必须符合 `template-contract.md`。
- 多 Meta 账号时只在广告组表最左侧增加 `账号` 列；素材表不得增加账号列。
- 结论只写入现有一段素材结论和末尾三个 bullets，不得在表下新建段落。
- 调用结果不明确时，先只读回读精确对象；歧义消除前禁止重复提交。同一路径最多一次有证据的重试。

## 4. 表格颜色、宽度与媒体

- 五张表必须是飞书原生 Table，`header_row=true`。
- 表头文本加粗，并继承主模板的真实标题行／单元格颜色区分。禁止用 `text_element_style.background_color` 制造贴着文字的高亮。
- API 无法直接返回具体底色时，必须通过原生模板复制保留样式，并在最终页面或渲染截图中视觉回读；不能凭本地字段自报“有颜色”。逐表记录冻结模板与输出表头的视觉样式 SHA-256 指纹，两者必须相同；指纹只哈希底色、粗体、对齐和文字色，不含表头文字、列数或列宽。采样底色不能是白色／透明色，文字对比度至少 `3:1`。
- 标签列左对齐，数字列居中或右对齐；表头按模板对齐。
- 每张表必须逐列使用 `template-contract.md` 的阶段／账号数批准宽度档案，且列宽总和不得超过 `900`。不得把所有列压成极窄宽度来通过上限；长广告组名称必须换行，不得扩大表格。
- 在飞书页面 100% 缩放下实际测量每张表容器：`scrollWidth <= clientWidth + 1`，`horizontal_overflow_px <= 1`，左右边缘同时可见。
- 素材图片与视频封面必须与 `Image N`／`Video N` 身份一致，回读媒体 token、尺寸和哈希；禁止低分辨率占位或错图。
- 国家、年龄、性别三张图分别存在、清晰、水平排列，并固定在各自 H2 与表格之间。

### ChatGPT Chrome 扩展后台验收

- 页面视觉与 DOM 验收只允许使用 ChatGPT Chrome 扩展的标签页级后台接口，目标 URL／token 必须与本轮目标完全一致。
- 优先接管已打开的精确目标页；若必须打开页面，只能建立不激活前台的后台标签。禁止 UI Automation、`activate_window`、切换前台窗口／活动标签、操作系统鼠标键盘和可见桌面滚动。
- 验收前记录前台窗口、活动标签、目标窗口／标签、目标页 revision、缩放比例、主滚动容器及嵌套表格容器的 `scrollX`／`scrollY`／`scrollLeft`。验收前 revision 必须等于 `metadata.target_revision_final`。
- 目标标签在整个验收期间必须不是初始或最终活动标签，目标窗口不得是初始或最终前台窗口；同时通过 Chrome tabs／windows 状态回读确认 `target_tab_active_during_qa=false`、`target_window_focused_during_qa=false` 和 `background_visibility_verified=true`。只写一个总布尔值不能替代窗口／标签 ID 与状态证据。
- 飞书虚拟化导致五张表不能同时存在于 DOM 时，可在目标后台标签内分段滚动读取；每段只做只读 DOM／截图验收，结束后恢复精确滚动位置。
- 最终回读必须证明前台窗口和活动标签未变、目标标签／窗口始终处于后台、桌面输入事件为零、窗口激活次数为零、页面写入次数为零、验收后 revision 仍等于 `metadata.target_revision_final`、滚动位置已恢复。
- 扩展无法可靠确认目标 URL、后台读取失败或恢复位置失败时立即停止；不得改用桌面控制兜底，也不得把 API 结构回读冒充视觉验收。

## 5. 避免自动保存污染

通过 API 编辑或验收时，不得同时在飞书编辑页面进行人工编辑。页面打开仅用于最终只读视觉验收。

若页面曾产生自动保存：

1. 停止页面操作。
2. API 重新读取当前 revision。
3. 与写前允许变化清单精确比较。
4. 只修复确认差异。
5. 修复后只做一轮独立最终验收，不重复打开编辑状态。

## 6. 写后在线回读

从目标 token 重新读取并逐项确认：

- 标题严格为 `{项目} 广告投放分析 {YYYY-MM-DD} 至 {YYYY-MM-DD}`
- 第一根块是核心标题，正文报告标题计数为零
- `postlaunch` 根块总数 36；`prelaunch` 根块总数 34
- 标题级别、块顺序、静态文字、全角标点、空白段落与模板合同一致
- 核心 bullet 标签、顺序、格式和阶段指标正确
- 只有五张原生表、三张根级横向图、一个素材结论和三个结论 bullets
- 表头精确相等，颜色、加粗、对齐、列宽和无横向滚动均已视觉／实际测量通过
- 素材跨账号合并、简短名称和媒体对应正确
- 多账号广告组的 `账号` 是第一列，`广告组名称` 是第二列
- `Google 资产组表现`／`Asset Group` 出现次数为零
- 预热期的订金、Kickstarter 预热页和购买类字段／文字出现次数为零
- 金额、百分比、ROI、CPL、CPA 与 em dash 格式正确
- import task 数量为零、默认导出文件数量为零
- 主模板、非目标块、非目标文件和其他项目数据零变化
- `create` 只有一个正确目标报告；`revise` 只修改精确目标 token 且没有产生重复文档
- `metadata.target_revision_before_write` 与 `metadata.target_revision_final` 均已保存，最终 revision 不早于写前 revision
- Chrome 扩展后台验收的窗口、活动标签、revision、滚动恢复与零桌面输入证据全部通过

## 7. 独立只读复核

写入流程结束后，使用不复用写入成功结果的只读流程重新获取：

- 原始平台快照与阶段 campaign 分类
- 目标报告 token、写前／最终 revision、保存位置和全量 blocks
- 五张表的真实矩阵、样式、列宽和 DOM 溢出测量
- 三张图及素材媒体的顺序、尺寸和哈希
- 可见全文、结论前缀和禁止内容计数
- 主模板最新状态及非目标差异
- Chrome 扩展后台验收快照，包括精确目标 URL／token、目标窗口／标签 ID、100% 缩放、目标标签非活动、目标窗口非焦点、前台窗口／活动标签不变、滚动恢复、零桌面输入和零页面写入；验收前后 revision 必须同时等于 `metadata.target_revision_final`

必须同时满足：

- `structure.template_static_diff_count=0`
- `structure.root_order_diff_count=0`
- `structure.style_diff_count=0`
- `structure.position_diff_count=0`
- `structure.punctuation_diff_count=0`
- `structure.dynamic_text_form_diff_count=0`
- `structure.conclusion_punctuation_diff_count=0`
- `structure.conclusion_evidence_diff_count=0`
- `structure.extra_block_count=0`
- `quality.unrequested_note_count=0`
- `quality.non_target_change_count=0`
- `quality.independent_readback_issue_count=0`
- `browser_qa.issue_count=0`

API 返回成功、复制成功、保存成功或 validator 本地通过都不能单独作为完成证据。

## 8. 验证快照最低字段

传给 `scripts/validate_report_snapshot.py` 的 JSON 至少包含：

- `metadata`：stage、项目、日期、币种、账号 ID、唯一 ID→`Meta NN` 显示映射、模板／目标 token、`template_revision`、`target_revision_before_write`、`target_revision_final`、`operation_mode=create|revise`、creation mode、来源与部分日状态
- `source_scope`：纳入平台、slot scopes、阶段分类、排除类别、混杂数量
- `numeric_core`、`core_metrics` 与 `core_lines`：原始总量、按阶段固定顺序的格式化指标和客户可见 bullets
- `tables`：五张表的 exact headers、rows、raw_rows、原生状态、`header_row`、表头底色／颜色区分／对比度、模板与输出样式指纹、批准列宽档案，以及 100% 缩放下的 scroll/client width 与横向溢出测量
- `charts`：国家、年龄、性别三张横向图的类型、位置、阶段指标与回读状态
- `structure`：根块总数与标题顺序，以及静态文字、根块顺序、样式、位置、标点和额外块差异
- `reconciliation`：平台核心小计、逐 Meta／Google 账号小计、核心总计和 Meta 各层级主转化闭合
- `conclusion_slots`：来自五张表的稳定／高效／低效素材、广告组列表、主／增量国家、年龄、3 倍 CPA／CPL 阈值，以及上线后状态句证据
- `creative_conclusion`、`conclusions` 与 `visible_text`
- `quality`：原生复制、颜色视觉回读、素材合并、账号位置、Google 模块、import／export、保存位置、非目标变化和独立复核结果
- `browser_qa`：`channel=chatgpt_chrome_extension`、`mode=background_read_only`、目标 URL／token／窗口 ID／标签 ID、`target_tab_active_during_qa=false`、`target_window_focused_during_qa=false`、`background_visibility_verified=true`、100% 缩放、零桌面输入、零窗口激活、前台窗口／活动标签不变、滚动位置恢复、零页面写入、验收前后 revision 均等于 `metadata.target_revision_final`，以及 `issue_count=0`

`raw_rows` 必须提供重新计算当前阶段表格指标所需的原始值，不能只验证格式化文字。
