# 可选动效源码的迁移方法

默认运行母版是 `assets/edition/`。这里保留可供逐段移植的 DOM、CSS、相机、着色器和输入处理。不要把整个参考目录编译进项目。旧产品数据、报价、财务模型、票据组件、外链、媒体、第三方库和构建产物均未随附。文件已作 JS 语法检查，未做独立运行或浏览器验收。

## 找到对应版本

- 原 DTC 工程的 `src/<相对路径>` 对应 `assets/patterns/base/src/<相对路径>`。
- 原众筹 Edition 的同名文件先查 `assets/patterns/crowdfunding/src/<相对路径>`，没有差异文件时查 base。两处皆无表示未收录，不能推断其依赖已经存在。优先用运行母版已有实现。
- 文件名沿用旧模块名。两个业务的案例展示统一由 `scripts/bind_cases.py` 写入项目的 `src/model/cases.js`，接 `src/cinema/proof.js` 和 `src/cinema/platform-book.js`。新业务数据从生成后的 `src/data.js` 与 `src/settings.js` 取得。所有旧数据接口只用于识别所需字段，不能沿用原方案的计算规则。

| 旧模块 | 可迁移部分 | 接入前应准备 |
|---|---|---|
| cinema/flight、product-focus | 首屏转场、画面聚焦和滚动分镜 | 使用当前产品的海报、视频及相机参数，重建轮廓和机位数据 |
| art/warp、bloom、folio、journey | 图像变形、着色器、画册与旅程 | 重置图片顺序和焦点位置，逐项接入真实素材 |
| art/atlas、orbit-points、studio、kinetic | 地球投影、模型镜头、粒子 | 自备地图点阵或模型，若运行环境缺少渲染能力则使用静态图 |
| cinema/launch、portal | 首发倒计时、舱窗镜头 | 按市场时区输入日期。portal 仅保留镜头与画面逻辑，需另写布局样式 |
| cinema/dispatch | 运输车辆、车间与分段镜头 | 用已确认的生产和交付节点驱动 |
| cinema/prism、volume、weave | 档位展示、分布图、渠道线束 | 从当前方案取已计算的档位、分配和订单来源 |
| cinema/editions、pairing、vortex、vault | 评测唱片、受众配对、素材墙与案例展厅 | 替换作者、卡片、项目资料与资源索引，检查裁切 |
| cinema/sheets、chapters/media | 平面章节过渡与阶段图表 | 前者使用 mountSheets，后者需要当前项目投放阶段与已核实的基准 |
| cinema/people、markets、talent、broadcast | 人群、市场和创作者展示 | 根据项目研究重建字段和图片，不沿用旧来源 |

## 迁移顺序

1. 只复制要用的模块和配套样式到生成项目，先核对 CSS 类、相邻章节与移动端断点，避免覆盖共用文件。众筹版可复用 base 同名样式。检查所有 import，逐项映射至当前运行母版，缺失的辅助函数需自行实现或移除对应分支。
2. 搜索 `patternInput(`、`待填`、`_SLOT`、`mediaSlot` 和 `featureSlot`。它们是源码替换点。根据使用处的字段、数组长度和下标重建数据，不把占位符展示给客户。旧模型与产品目录只保留接口引用。没有配套的外部依赖安装步骤。
3. 在生成项目的章节注册处接入 `markup(plan, def)` 和 `mount(root, plan, api, def)`。用原引擎提供的进度、视口、触摸和减少动态效果状态驱动 frame，切章时释放订阅和纹理。对导出名不同的模块单独适配。先做模块解析和构建，再检查桌面、手机、正反滚动、锚点直达、键盘操作和降级表现。
4. 发布前检查占位符、静态资源、项目专属词、站外链接、数据来源和演讲稿。不得把参考源码目录、临时数据和调试文件带入发布目录。
