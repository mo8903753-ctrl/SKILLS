# MadSpace Skills

MadSpace 迈思自研的众筹代运营工作流 Skills（Claude Code / Codex 通用）。

## 安装

```bash
git clone git@github.com:mo8903753-ctrl/SKILLS.git
cp -R SKILLS/skills/* ~/.claude/skills/        # Claude Code
cp -R SKILLS/skills/* ~/.codex/skills/         # Codex
```

## 目录

### 方案与提案

| Skill | 用途 |
|---|---|
| **[superproposal](skills/superproposal/README.md)** | 固定版 v1.0.0。独立站、欧美及日本众筹互动商务提案，含完整源码、营销模型、48 位素材墙和案例库。复制整个 `skills/superproposal` 目录安装。 |
| **crowdfunding-proposal-site** | 把众筹提案做成客户可直接看的**沉浸式 3D 滚动网站**（唯一形式，已替代原结论版 / 叙事版；3D 产品结构=章节、整屏色块切换、彩色卡片堆叠、产品自转换色 + 3D 丝带、盘位 sleeve 转场；`templates/immersive-bay/` 为可运行母版）。做方案时同步并行全量跑 `ad-flywheel-impact` 并将全量图文＋AI视频打乱混排铺满两页展示（`#adWall` + `tools/mix_ad_creatives.py`）。含**演讲稿 + 演讲者窗口**、方案图谱、时间线三件套及完整商业分析方法论。 |
| **crowdfunding-proposal-ppt** | 众筹方案 PPT 版本 |
| **crowdfunding-marketing-plan** | 众筹整合营销方案生成器 |

### 投广看板与报告

| Skill | 用途 |
|---|---|
| [**campaign-dashboard**](skills/campaign-dashboard/SKILL.md) | 众筹广告数据看板，汇总 Meta 与 Wix 数据。接入 Wix 需由使用者在自己的服务端配置 App Secret。 |
| [**ad-strategy-assistant**](skills/ad-strategy-assistant/SKILL.md) | 制定预热、前测和正式众筹阶段的 Meta 与 Google 投放策略。 |
| [**meta-ads-analysis**](skills/meta-ads-analysis/SKILL.md) | 分析广告账户、广告组和素材表现，核对复盘指标。 |
| [**meta-creative-analysis**](skills/meta-creative-analysis/SKILL.md) | 按素材汇总广告成效，生成含预览的分析表。 |
| [**weekly-ads-client-report**](skills/weekly-ads-client-report/SKILL.md) | 生成通用众筹周报或逐国完整版，核验阶段进度和环比。 |
| [**meta-postlaunch-client-report**](skills/meta-postlaunch-client-report/SKILL.md) | 按统一复盘规范制作或修订客户投放报告。 |

### 投放与内容

| Skill | 用途 |
|---|---|
| **ad-flywheel-impact** | 投放飞轮·震慑版（3.1-team）：静态完整广告生图 + AI 投广视频必触发分支（UGC 数字人/生活场景/多品类快剪/大色块视觉创意，Google Flow 优先、关键帧先对齐、三套去品牌外框复刻）+ 有源片时联动 `crowdfunding-ad-video`。Figma 只收纳成品，不能替代生图。 |
| **landingpage** | 众筹预热页中英文文案生成器（从产品 Excel 出） |
| [**competitor-visual-reference**](skills/competitor-visual-reference/SKILL.md) | 可单独安装。优先看竞品官网，每个卖点选四张不同主图，制作四套独立方案，逐图验收动作、结果和图内短字。 |
| [**kickstarter-campaign-visuals**](skills/kickstarter-campaign-visuals/SKILL.md) | 可单独安装。优先看 Kickstarter Story 正文，每个板块选四张不同主图，制作四套独立方案，在本地工作台选图并统一风格。 |
| **luodiye-zhenshe** | [落地页震慑版](skills/luodiye-zhenshe/SKILL.md) · 众筹预热页与单产品官网。内置逐卖点竞品研究、参考驱动的素材制作、三套完整交互稿及跨端验收，选定方向后精修。 |
| **guanwang-zhenshe** | [独立站官网震慑版](skills/guanwang-zhenshe/SKILL.md) · [三套脱敏前端源码，含五个版本](skills/guanwang-zhenshe/references/sources.md)。以范例源码为准，逐镜复刻前端动效和 3D 交互。仅按产品特点做必要适配，禁止擅自简化或重新设计。 |
| **ad-copywriting** | Meta / Google 海外广告文案（从 KSP 或预热页文案出） |
| **pretest-report-v2** | 预热投广前测报告（从 Meta 后台导出数据出）；`pretest-report` 为初版 |
| **crowdfunding-edm-image** | 图片式众筹 EDM |
| **EDM** | 众筹 EDM 文本生成（模板变量替换，一问一答收集参数） |
| **Update** | 众筹 Update 更新公告生成 |

### 达人与素材

| Skill | 用途 |
|---|---|
| **youtube-kol-finder** | YouTube KOL candidate 检索、筛选、打分、成表 |
| **shooting-brief-master** | 众筹产品拍摄需求文档（户外/消费电子），输出单页 HTML |

### 获客与沟通

| Skill | 用途 |
|---|---|
| **madspace-lead-sourcing** | 获客自动化系统：发现中国硬件品牌方线索、搭建/运行扫描器 |
| **crowdfunding-lead-generation** | KS/IGG 代运营获客：线索筛选、cron 自动扫描 |
| **chinese-business-copy** | 把机翻/英文思维的中文商务文案，改写成能在会议室逐页讲的正式版本 |
| **chinese-client-messaging** | 甲方微信/邮件短消息：排期协商、风险沟通、范围讨论 |

### 设计与前端

| Skill | 用途 |
|---|---|
| **frontend-design** | 防止模板化「AI 味」的前端设计规范（版式、字体、动效、文案），同步自 Anthropic 官方 [anthropics/skills](https://github.com/anthropics/skills)，Apache-2.0，改动以上游为准。 |

## 开工前必读

- `crowdfunding-proposal-site/reference/PITFALLS.md` — 30 条实战踩坑
- `crowdfunding-proposal-site/reference/content-methodology.md` — 预算 / KPI / 定价 / 风险的硬规则

## 说明

- 本仓库**不含**各 skill 的大体积素材（模板 PDF、归档 zip），只保留 SKILL.md 与 references 等逻辑部分。
- 部分 reference 母版内含真实客户方案数据，**仅限内部使用，请保持仓库 private**。

### 投放飞轮·震慑版

调用：`执行投放飞轮·震慑版`。安装或更新后重载技能，确认加载 `3.1-team`。实际生图/编辑工具、当前环境可用的浏览器自动化工具与 Figma 权限由本机提供；缺少生图工具时明确阻塞，不改用 Figma 拼广告。仓库只含规则、脚本与脱敏案例，不含客户原始素材或第三方技能。


## 投广素材飞轮 3.1：静态生图＋AI 视频＋源片剪辑

调用“执行投放飞轮·震慑版”。静态图片必须生图工具输出完整成图；**AI 投广视频分支（`ai_video_generation`）每次调用飞轮默认必触发**（4 类方向、Google Flow 优先、关键帧先对齐、三套去品牌化外框复刻与 `ffmpeg` / 3×3 抽帧 QA）；获授权素材另含源视频/TVC/客户成片时，同时执行 `crowdfunding-ad-video` 制作投广 MP4。Figma 仅参考与整理。用户明确“只做图片/只修技能/先别做视频”时按边界跳过并写明原因。

| Skill | 用途 |
|---|---|
| `ad-flywheel-impact` | 图片与视频统一调度、AI 投广视频规范（`references/ai-video-production.md` + `templates/video-frames/`）、共用事实及独立验收。 |
| `crowdfunding-ad-video` | 原片审片/转写、TVC长短剪辑、逐镜竖版构图、来源可追溯压字、真实MP4与音画QA。 |
