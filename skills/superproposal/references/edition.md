# 从客户资料到固定 Edition 工程

本包是给代理执行的技能。采集、判断、文案、素材和修正由代理负责，不把填表工作交给客户。生成器只接收整理好的数据和本地文件。主站与附录没有用户登录或访问控制，能上线的内容一律按公开资料对待。

## 文件组织

所有路径相对技能根目录。INPUT、BUILD、WORK 和 DELIVERY 位于技能包之外，均用项目中不同的目录。执行 `python3 -B scripts/site.py schema INPUT --mode ks` 获得结构，再由代理逐项换成当前项目的内容。六个模式分别是 dtc、existing、ks、igg、makuake、green。输入不应带凭据、私人信息、未公开的合作底稿或原始问卷。不能仅给校准数据改名。

- `INPUT/brief.json` 是商业参数，见 [模型](model.md)。`market` 是国家参数匹配键，如 US；`content.json.market` 为中文展示名。多市场要先以相同档位按国家独立运行，汇总后反推主模型的加权参数。在附录 research 写入各地假设和结账可用日期。指定开始日用 start 的 YYYY-MM-DD。未指定用 D1、W01 等相对节点。
- `INPUT/content.json` 只放允许写入客户公开站点的内容。所有文字用纯文本和中文引号。禁止 HTML、脚本、临时签名链接、身份证明和本机路径。未知顶层字段会被拒绝。所有嵌套字段仍需做公开性复核。
- `INPUT/assets/model/product.glb` 自包含、不依赖外部贴图的真实 GLB。使用普通网格及三角面。首屏海报固定为 `assets/photo/hero-view.webp`。双产品加 `secondProduct: true` 和透明的 `assets/photo/second.webp`。按真实模型调校相机起始姿态和边界，不改控制、光照与动效形式。
- 四张特写为 `assets/photo/feature0.webp` 至 `feature3.webp`。菜单和过渡图可独立提供 daylight、indoor、poppy、forest、walk、gathering、senior、work 同名 WebP。缺省复用特写作过渡。交付前按相应场景补齐合适的画面。正式广告图片、视频及达人头像封面分别放 photo、film、media。文件均为一级目录下的本地文件，不带软链接。批量生成前先读 [媒体](media.md)。
- 在 INPUT 之外留内部证据、试算、落选素材和核验日志。正式命令 `python3 -B scripts/site.py create BUILD --input INPUT --build`，目标目录须不存在。只将 BUILD/site 交付和部署。内部模型保存在同级 internal-plan.json。
- 打包的运行母版包含启动所需的本地动画、样式、字体、地图、浏览器脚本、组件及锁文件。用 Node 22/24、npm、Python 3.10+。首次安装 npm 开发依赖需要网络或已有缓存。发布目录不依赖本地路径或第三方运行时 CDN。项目中二次编译顺序为 `npm ci`、`python3 tools/fonts.py`、`npm run build`、`npm run verify`、`npm run static`。发布前在新目录导出，确保不混入旧文件。

## 数据绑定

1. 目标与价格。由产品、价格带、主推比例计算加权客单价 aov。rewards 第一项是主推，每项含 name、price、weight、caption、note、tentative，可指定 units。使用至多 5 个档位。按权重分配整数订单，核对实际分项收入与目标的尾差，超过一个最高档单价停止。连一单都不能解释的差额需要重算。申报总额和档位收入是不同指标，差额在附录注明。不同售价导致客单变化时重算订单。不要给每档照抄同一价格。
2. 第二变量。欧美默认 45/30 天两个选项。日本固定 60 天，站内无其他变量时隐藏控件。品牌有两套以上真实可选策略时，在 brief 增加 variable 和 variants。每个选项提供正整数 value、客户能读懂的 label、覆盖原模型的 model 和可选的同序 rewards。所有组合共用目标档。每一组独立算，主屏、附录及讲稿据此同步。例如赠 1 月和赠 6 月可分别配置 model.aov、model.subscription 及权益说明。不能为展示交互制造没有业务差别的开关。
3. 订阅扩展。仅独立站启用。subscription 是以档位金额的整数字符串为键、36 个月按月收入数组为值的对象。先逐月按新增、激活、赠期、首扣与流失建队列，保存依据。每档 aov 为订单口径的混合客单，档位收入加首六个月确认订阅应与目标相符。M7–36 只用于观察长期收入，输出累计收入和每单价值。无订阅不出现本段。若两目标档的加权客单明显不同，按档单独算，更新项目副本里的数据绑定与校验，不得强行同比。
4. 产品与市场。blocks 包括 product、audience、benchmark、matrix、company、brief、decision；formats 是保留的原结构字段，获客路径实际读取预算和第 4 章数据。每项 title 及三组 rows，每行依次为标题、说明、右侧指标名、短数值。产品首行的数值和单位会作为视觉重点，不放长句。features 为四个 title、body、photo。competitors 应有 5–8 位，name、数字 price、terms、url、label，直接竞品在前、替代方案在后。priceNote 解释同口径结论，captions 三行分别对应两个比较组和全部。research 每条 title、body。sources 每条 title、url、date、note。asOf 标明核验日。
5. 运营画廊。沿用两侧弧墙、双击次序、原相机与独立展签。按实际业务替换 11 个展位。每个展位含 art、name、short、tag、topic、caption、ratio、intro、steps。ratio 为画幅宽除以高。tag 2–3 字，short 为短名称，caption 建议 4 字，避免远景重叠。art 对应 `assets/static/exhibit-标识.svg`，新标识只用小写英文、数字或连接符。SVG 不要外链或脚本。一定检查标志与渠道对应，不能用联盟图标冒充平台。所有状态均不带金额。预估订单、营销预算、渠道明细分开展示。若业务真实方向少于 11，可按同一渠道不同工作内容配独立展画，不能创造不存在的渠道。
6. 执行。regions 逐项 name、iso（数字国家代码）、longitude、latitude、pct（百分数合计 100），可选 span 为镜头视野。regionNote 写地区选择依据。audiences 六行，各含名称和执行切入点。follow 两组，每组含标题和三组“阶段、动作”。uses 按渠道名或预算名称给出投放动作与考核。stageActions 分 test、pre、live 及 launch，分别写阶段动作和众筹开盘及后段六条提示。日本只启用预热和上线两组，另两组按需供图表使用，禁止引入前测。monthlyActions 独立站六条。tasks 四组阶段任务，按实际依赖排序。weekCopy 可按周序号提供 title、summary、detail、action、output。默认相对排期拆周，跨周时间按真实日期和资源审核。
7. 创作者与公司实绩。creators 6–12 位，每项 name、title、image、avatar、url、views、subscribers、likes、published、angle。没有公开数值时明确“未公开”，不能编造。实绩从 [案例库](library.md) 选择，检查结果中的角色、金额、币种、链接及图片。达人合作矩阵的三行分别对应三种合作形式，短指标标题写如“长视频”“短演示”“体验”。用 reviewMix 按目标金额字符串提供三个人数的数组。未给时仅按候选人数分组作规划，不能冒充签约。自动选入的项目逐一核实再定稿。案例以历史事实呈现，公司独家、第一、覆盖量和资质等只使用可核验证据。
8. 素材墙与讲稿。wall 结构见 [媒体](media.md)，48 位各有独立封面，视频另附视频文件。chapterCopy 的三个二元数组分别为目标与预算、传播与获客、执行与资源，每项标题用换行分两行，另写短说明。notes 沿 schema 的主题 ID 逐条填讲稿。可插入 {project}、{market}、{target}、{orders}、{aov}、{marketing}、{ads}、{rate}、{period}、{variant}、{weeks}。所有会变动的数字都须引用当前计划，必要时在项目 notes.js 补充相应变量。不得让静态话术和切换后的数据冲突。脚本会检查全部主题，线上演讲窗口与当前选择同步。
9. 数据流。原始输入 → plan.py → bind.py → site/src/data.js → model/finance.js → report.js 与 notes.js → 站点、附录、讲稿。操作过程中以输入为准，禁止直接修改压缩后的 JS 或截图替代。需要完整保留旧业务专题时先查 [源组件映射](patterns.md)，提取所需原件，不要改写已有视觉系统。

## 执行与回看

主版本提供 35 个内容区和 58 个讲解位置。开场两屏复用同一产品实例，品牌配合使用四步联动，项目资产使用五张可拖动卡带。可在 content.json 写 handoff 数组，四项各含 date、name、body。legacy 数组五项各含 title、detail、copy，依次对应产品说明、创意素材、渠道计划、执行排期、启动决策。默认从品牌配合三行内容及项目资料取值。按材料和市场调整标题与动作，禁止把其他客户的承诺复制进来。

正式投放素材按渠道、市场和展示方式分组。程序只验证媒体结构，必须由代理查看像素和真实模型，判断是否能用。实际需要变更项目交付和口径时只在项目内调整。改动后从原始数据重算，逐项检查联动并回写讲稿。
