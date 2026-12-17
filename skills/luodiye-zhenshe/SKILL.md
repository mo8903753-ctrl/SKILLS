---
name: luodiye-zhenshe
description: 落地页震慑版 V2。用于 MadSpace 的 Kickstarter 与众筹预热落地页创意、素材盘点与补图、滚动交互制作、改稿、Wix 原生表单对位、验收和发布交接。用户点名震慑版，或要求制作、重构、评审众筹预热页时使用。普通网站、提案站、广告和 Kickstarter Story 单独处理。
metadata:
  version: "2.0.0"
---

# 落地页震慑版 V2

先明确用户希望访客看懂哪件事、相信哪条证据、接下来做什么。以本次要求、品牌方定稿和实物为准。案例只提供手法。沟通默认中文，页面语言按项目，未指定时用英文。

## 先选任务

- **审阅或比稿**：读 [视觉评审](references/visual-review.md)，复查用户指出的场景，给出证据、影响、改法和未实测项。只审不改。
- **局部修改**：读 [改稿约定](references/client-taste-and-rules.md)。固定改动范围，沿用已确认的布局、素材和文案，只检查增量及受影响的相邻场景。范围明确直接做。仅改文字不重走整套创意流程。
- **新建或完整重构**：按下文推进。重构要留可回退版本，旧版只作内容库。
- **单独补图**：按 [素材流程](references/asset-pipeline.md) 调用同级 competitor-visual-reference。只做缺口对应的图。
- **只验收或发布**：直接读 [验收交付](references/qa-and-delivery.md) 和 [Wix 操作](references/wix-custom-element.md)。预览、写草稿、发布、真实提交分开。未要求上线时停在本地。

## 制作顺序

1. 核对产品型号、市场、主色款、用户指定素材、飞书定稿列和 KSP、活动档位与日期。按 [转化和事实核对](references/conversion-strategy.md) 记来源、冲突与不可使用的数字。Wix 信息不齐可先做本地版。结构范例见 [页面骨架](references/page-blueprint.md)。
2. 只读全量盘点原片、官网媒体和已有精修。逐张看总览、逐段看候选视频。把文件和时间码映射到卖点，先查缺口，再按需生成。不能更改产品身份、凭空补齐未知结构或用生成图充当实拍、测量、认证。
3. 按 [品类](references/product-strategy.md)、[创意方向](references/creative-direction.md)、[首屏](references/hero-design.md) 选择表现方式。从 [参考拆解](references/reference-teardown.md) 到 [动效库](references/motion-library.md)，先出动效对照表和逐屏计划。默认在确认计划后开发。用户要求直接执行或已有确认方案时继续并写清假设。
4. 按 [设计系统](references/design-system.md)、[手机设计](references/mobile-design.md)、[性能预算](references/performance-budget.md) 实现。先验首屏与最难的一屏，再铺全页。标准震慑版至少 6 屏、6 个真正吸顶演示、8 种动效，参考外新增至少 2 种，各自证明卖点。普通叙事和收集区用自然高度。单独的短页需求记录为定制范围，不宣称通过标准版验收。
5. 使用 [起步模板](templates/starter/project.json) 在独立项目里开发。复制整个 templates/starter，修改 project.json、element.js 和 theme.css。演示只有 5 屏 3 种动效，必须替换示例内容并按计划扩展。可借鉴 [Sweetmyo](examples/sweetmyo-gen2-v4/README.md) 的交互引擎、[Genesis01](examples/biaxbew-genesis01/README.md) 的键盘工艺镜头。两个旧项目的站点、业务数字、文案和发布命令都不可继承。
6. 技术脚本、逐帧视觉、留资路径分别验收。首屏、中段、结尾各有一个 Wix 原生表单，输入一次，提交后接原生弹窗。占位在普通流或非吸顶层。只对当次获准的目标发布。交付附截图总览、非原句、冲突项、验证范围、回退位置。

## 工具与入口

设 S 为本技能目录的绝对路径，P 为新的项目目录。需要 Python 3.10+、Pillow、Node 24+、Chrome（非 macOS 设置 CHROME_PATH），视频用 ffmpeg 或 imageio-ffmpeg。脚本从项目副本读写，依赖按需加载。先检查目标目录为空。

```sh
mkdir -p "$P"
cp -R "$S/templates/starter/." "$P/"
python3 "$S/scripts/wix/build_wix.py" "$P"
node "$S/scripts/serve.mjs" "$P" 8796
```

预览 /preview/index.html。测试和上线步骤见验收交付。历史偏好可查 [反馈记录](references/feedback-log.md) 与 [旧动效](references/motion-playbook.md)。只在跨模型交接时使用 [正面提示](references/positive-prompts.md)、[否决清单](references/negative-prompts.md) 和 [Wix 简报](references/wix-custom-page-prompt.md)，不重复加载整套文档。
