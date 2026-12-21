---
name: luodiye-zhenshe
description: 落地页震慑版。用于众筹预热落地页（默认，Wix 原生留资）或单产品官网（吸顶导航、直接购买、独立开发）的创意、素材制作、滚动交互、改稿、验收及发布交接。用户点名或要求制作、重构、评审这两类页面时使用。多产品官网、提案、广告和 Kickstarter Story 单独处理。
---

# 落地页震慑版

先明确用户希望访客看懂哪件事、相信哪条证据、接下来做什么。以本次要求、品牌方定稿和实物为准。案例只提供手法。沟通默认中文，页面语言按项目，未指定时用英文。

## 先判断页面模式

- **众筹预热（默认）**。收集邮箱、活动预约、众筹预热或未指明模式时，执行原有 Wix 预热流程。已有项目沿用确认的类型。仅参考官网视觉或在上线阶段切换众筹按钮不改变模式。
- **单产品官网**。明确要求单品官网、单品独立销售站或从预热转正式购买时，先读 [单产品官网](references/single-product.md)。完整制作使用 `flow.py init pages 产品名 --single-product`。吸顶导航、首屏、中段和尾屏都能购买，末端提供商品选择与品牌页脚，全页不留邮箱。采用独立模板和购买路径验收。仅共用下方的自动统筹、素材、视觉、交互与评审能力，跳过预热专用的首屏结构、表单、构建、验收及发布指令。审阅、局改、单方案或只发布也按该模式的边界执行。
- 同一型号的颜色、规格和套装仍属于单产品。多产品官网不在本技能范围内。一次要两种页面时分目录、分状态、分别验收。

## 自动统筹

完整制作先读 [创意与分工](references/production.md) 和 [工作台与验收](references/flow.md)。协同方式由主控自动选择，默认智能多 Agent，按宿主能力实际分派、分批或明示单人自查。主控自动决策，过程不逐项等待。用户限定的研究、审阅、单图、局部修改、指定单方案优先，按需读取，不强制全流程。费用、授权、真实提交及发布须另有明确授权。使用当前包自身的文件，路径相对本目录，项目状态在项目内。优先服从用户指定的浏览器与工具规则。

**必经流程**。两种页面完整制作均先读 [从竞品到成品](references/creative-proof.md)。主控决定卖点优先级、参考、分镜、工具、候选、质检与自动返工。默认无需任何中间创意确认，三份可实测完整稿通过后才请用户选一次。逐卖点实看同类或相似任务画面并执行 research，通过后据参考制作本品图片、视频或程序交互，再执行 produce。两步缺一不可，禁止先铺页面再补研究。只要涉及新卖点画面的局改或单稿也按同一证据标准执行相应范围。旧项目续作按需补证，不因工具缺失或排期直接跳过。

全新完整页面或全量重构运行 flow.py init pages，单产品官网追加 --single-product。四层研究后，用三个不同主站分别统筹三份完整网页，每份另选 2–3 个辅站。先复现各自 3–5 个高难交互样板，独立选片、构图、转场和开发，三个方向共享事实、原片、模型与候选池，锁定同一卖点顺序。初稿前互不可见。每方向单独执行对应模式的制作顺序。缺图按 [包内视觉规范](references/visual-production.md)、[图库](references/run.md)、[匹配](references/matching.md)、[选角](references/casting.md)、[统一](references/visual-system.md) 生产；真实视频、建模、生成各自验收。

三个方向都须覆盖全页、实际可滚动，按桌面、手机、卖点、原站对照和独立评审逐项验收。未达标自动返工，不能拿分数、模板或静态稿充数。ready 通过后才交三份可体验预览和推荐，等用户选择。只精修选定副本，锁定设计语言、结构与顺序，可择优融合局部镜头、渲染和转场。重验后保留原版与精修版。用户事先指定方向或要求只改一处时直接按范围执行。

## 众筹预热模式 · 先选任务

- **审阅或比稿**：读 [视觉评审](references/visual-review.md)，复查用户指出的场景，给出证据、影响、改法和未实测项。只审不改。
- **局部修改**：读 [改稿约定](references/client-taste-and-rules.md)。固定改动范围，沿用已确认的布局、素材和文案，只检查增量及受影响的相邻场景。范围明确直接做。仅改文字不重走整套创意流程。
- **新建或完整重构**：按下文推进。重构要留可回退版本，旧版只作内容库。
- **单独补图**：按 [素材流程](references/asset-pipeline.md) 使用包内视觉工具。只做缺口对应的图。
- **只验收或发布**：直接读 [验收交付](references/qa-and-delivery.md) 和 [Wix 操作](references/wix-custom-element.md)。预览、写草稿、发布、真实提交分开。未要求上线时停在本地。

## 众筹预热模式 · 制作顺序

1. 核对产品型号、市场、主色款、用户指定素材、飞书定稿列和 KSP、活动档位与日期。按 [转化和事实核对](references/conversion-strategy.md) 记来源、冲突与不可使用的数字。Wix 信息不齐可先做本地版。结构范例见 [页面骨架](references/page-blueprint.md)。
2. 只读全量盘点原片、官网媒体和已有精修。逐张看总览、逐段看候选视频。把文件和时间码映射到卖点，先查缺口，再按需生成。不能更改产品身份、凭空补齐未知结构或用生成图充当实拍、测量、认证。
3. 按 [品类](references/product-strategy.md)、[创意方向](references/creative-direction.md)、[首屏](references/hero-design.md) 选择表现方式。从 [参考拆解](references/reference-teardown.md) 到 [动效库](references/motion-library.md)，先出动效对照表和逐屏计划。自动完成三个独立方向的计划与样板后继续，保留已定约束。
4. 按 [设计系统](references/design-system.md)、[手机设计](references/mobile-design.md)、[性能预算](references/performance-budget.md) 实现。先验首屏与最难的一屏，再铺全页。长页可按 [卖点节奏方案](references/creative-proof.md) 自动选择静态、自动演示和吸顶组合，记录取舍并逐屏验证，避免凑数。无专门节奏方案时，标准震慑版至少 6 屏、6 个真正吸顶演示、8 种动效，参考外新增至少 2 种，各自证明卖点。普通叙事和收集区用自然高度。单独的短页需求记录为定制范围，不宣称通过标准版验收。
5. 使用 [起步模板](templates/starter/project.json) 在独立项目里开发。每个方向分别复制整个 templates/starter 至各自独立目录，修改 project.json、element.js 和 theme.css。演示只有 5 屏 3 种动效，必须替换示例内容并按计划扩展。可借鉴 [Sweetmyo](examples/sweetmyo-gen2-v4/README.md) 的交互引擎、[Genesis01](examples/biaxbew-genesis01/README.md) 的键盘工艺镜头。两个旧项目的站点、业务数字、文案和发布命令都不可继承。
6. 技术脚本、逐帧视觉、留资路径分别验收。首屏、中段、结尾各有一个 Wix 原生表单，输入一次，提交后接原生弹窗。占位在普通流或非吸顶层。只对当次获准的目标发布。交付附截图总览、非原句、冲突项、验证范围、回退位置。

## 众筹预热模式 · 工具与入口

设 S 为本技能目录的绝对路径，P 为新的项目目录。内置构建和测试按需使用 Python 3.10+、Pillow、Node 24+ 和获准的浏览器环境，视频用 ffmpeg 或 imageio-ffmpeg。脚本从项目副本读写，依赖按需加载。完整制作由 init pages 自动生成 A/B/C，不重复复制。以下手工初始化只用于单方案，目标目录应为空。当前用户有浏览器限制时不启动自带 CDP 脚本，按允许的工具做等价验收。

```sh
mkdir -p "$P"
cp -R "$S/templates/starter/." "$P/"
python3 "$S/scripts/wix/build_wix.py" "$P"
node "$S/scripts/serve.mjs" "$P" 8796
```

预览 /preview/index.html。测试和上线步骤见验收交付。历史偏好可查 [反馈记录](references/feedback-log.md) 与 [旧动效](references/motion-playbook.md)。只在跨模型交接时使用 [正面提示](references/positive-prompts.md)、[否决清单](references/negative-prompts.md) 和 [Wix 简报](references/wix-custom-page-prompt.md)，不重复加载整套文档。
