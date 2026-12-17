# 工作台命令

Python 3.10+ 和 Pillow。K 为 scripts/ks.py 的绝对路径。每个新项目使用独立空目录。以下命令在该项目根目录执行。所有 JSON 路径相对于提供该 JSON 的文件，使用标准输入时相对于当前目录。读写本地文件，不保存完整模型指令。不要把指令放进备注。自动从对应的命令返回值取得图像路径，宿主独立调用 image_gen。工作台不调用付费 API。

## 初始化与恢复

- 已有完整生产档案时先 python3 "$K" check，再运行 next。出现 problems 时按哈希从备份恢复对应原件。存在 active 时先对照宿主已完成记录和实际位图，已出图就 finish，已调用无图就 finish 并报错，只有确认从未发出请求才 release。无法判断时不自动重发。回到待审任务先 qa，已通过文件不再生成。next 返回本阶段可执行队列和待用户决定项，不能把空队列理解为全部通过。
- 没有现成计划时写 plan.json。product 为 name、locks、views（如 front 对应产品路径），可附外观档案。blocks 按顺序，每块给 id（例如 01）、name、kind、goal、note、group、pilot、refs。kind 从 kv、benefits、bento、people、function、render、spec、price、photo、other 选。四个试验版位的 pilot 为 true，种类依次 kv、benefits、bento、people。每块 refs 恰好四行，各有 file、source、why，建议填 name、title、index、origin。同一板块四张主参考必须来自不同原图。扩搜理由不能豁免重复，换主图时同样核对。拒绝仅风格参考。仅在正式生产被要求时运行 init。
- 已有四图对照页时，改用 python3 "$K" map /绝对路径/map.js settings.json plan.json。settings 包含 product、pilot（四个试样编号数组）、kinds（板块编号到 kind 的字典）。再运行 python3 "$K" init plan.json。生成的档案会复制参考与产品，按原页面顺序保留编号。
- python3 "$K" serve 0 --open 用系统临时端口打开本机工作台。需要固定端口就把 0 换成未占用端口。Ctrl+C 关闭服务，项目数据保留。使用 state / history 读取实际状态、任务和快照。对外仅交用户指定目录。所有结果均为内部审阅，不发布。

## 一次操作

除上面和 export 以外，命令形如 python3 "$K" bind shot.json 或 python3 "$K" bind - 从标准输入读取 JSON。正式生产需自行从已验证资料填写，逐项执行，禁止让用户编写清单。以下字段是协议示例，不是项目事实。

```json
{"key":"01A","parts":[{"label":"主画面","scene":"design","shot":"product","status":"ready","angle":"正面","locks":"黑框，镜腿不得增减结构","fit":"same","reference":"原图用展台低视角突出镜架","action":"展示展开整机","result":"能看到两片透明镜片","why":"相同的整机首屏任务","framing":"低角度，前框占画面下半","light":"左上柔光","visible_faces":0,"people":[],"views":["front"],"extras":[],"frame":0,"words":[{"role":"label","anchor":"右上状态","text":"Ready"}]}]}
```

- bind 在第一次生成前登记每套分图，parts 顺序固定。scene 取 photo / photo_ui / render / design，shot 取 macro / product / worn / wide / graphic。status 取 ready / temporary / inferred / placeholder。无文字填 words 空数组和 no_text 原因，文字条目含 role、anchor、text，role 取 number/title/sub/icon/bubble/label/parameter/status/action/ui/minor_ui。图片角色 people 每人一项，含 role、file、source、ordinary_adult=true。views 首项为产品依据键，其余可为补充角度。extras 可放衣着和其他辅助参考。Bento 只一张并在 cells 内列格子名称。frame 为原始动图帧号，从 0 开始。需要动作连续时一帧一 part，统一首张。实际批次先依具体画面调整。
- start 输入 key 和 part（从 1 开始，默认 1），原子登记在途任务并返回 referenced_image_paths。核对图序与保护事项。重试附 change 说明原因。局改附 repair 指向同轮 history 的可修底稿下标，从 0 开始。Bento 局改再传 cells 数组。一次多格同时计数。最多五张输入时优先减辅助图，不能丢身份和本品依据。仅小范围不改脸的修复允许 local_only、preserve_identity 为 true，声明 face_change=false，采用已确认底图与局部依据。实景或 UI 仅使用真实生成式编辑，不能以贴图代替。
- finish 接收 key、part、tool（image_gen）、mixed=false、file（真实输出原件），没有图才用 error 原因替代 file。即使未验收也先存所有原图。release 接收 key、part、not_called=true、reason，只在未调用工具时使用。
- qa 在逐张目视验收后登记。失败用 status=fail，note 具体说明错误，score 为 0–100 分，repairable 只在局部可修时为 true。通过示例见下，px 填实际宽度下的字号，读回文本须对应位置。宏观与产品特写均需 detail_checked。Bento 填 cells_ok 的全部名称。局改、样式与方案样稿还需 unchanged=true。
```json
{"key":"01A","part":1,"status":"pass","note":"重看展台光带、产品轮廓与右上状态字","score":91,"reviewed":true,"parts_unchanged":true,"detail_checked":true,"checks":{"reference":true,"lighting":true,"identity":true,"product":true,"physics":true,"function":true,"copy":true,"protected":true},"readback":[{"role":"label","anchor":"右上状态","text":"Ready","px":60,"basis":"estimate"}]}
```
- replace 只在第一张主参考用尽后发起，含 key、part、reason、新 ref 及完整 parts（结构同 bind）。原历史保留，全套换图以保连续。第二张参考用尽后 exhaust 填 key、part、reason。扩搜确实无新图才允许加 searched 说明后直接记录缺口。skip 仅对缺核心依据、证据或来源的首轮项，含 key、reason、type=core/evidence/missing。资料到位后 resume-block 用 key 恢复，先重新绑定。
- rank 在该板块四个方向都已通过、耗尽或说明缺口后使用。填 block、reason、rhythm、order（从优到劣的合格方向编号，全部失败才列有图的失败方向）。未提供 order 时按验收分值排序。评分来自真实审图，不能用签名检查代替。给出四组试样对照并等待本轮人工确认。
- 工作台内或得到明确指示后执行 pilot，参数为空对象。其后按 next 逐块推进。select 使用 block 与 pair 两个方向的数组。confirm 使用 block，省略编号即批量。先审两套长页，用 page 保存 review 字段，写清相邻图、阅读节奏、选择和问题。没有人工决定不能代替确认。

## 母版与修改

- samples 输入 brand（colors、font、direction）、themes（三个不同的描述字符串）、bases（kv、benefits、bento、function、render、spec、price 各一个 [已选方向编号,分图号]）、changes（同七项键，值为允许调整的元素数组）。S1-kv 等是独立任务，各按 start、finish、qa 处理。呈现七行三列供选择，等待用户。样稿不包含新卖点。
- unify 输入 approved=true、theme（用户选中的完整描述）、primary、secondary（两套差异）及 rules。rules 按 kind 给出 guide（上述七种之一）与 changes，也可按 01A-1 指定分图。允许背景色、重点色、字体、排版、圆角、图标、按钮、标注、气泡、字幕、UI，photo_ui 只用最后六类，纯 photo 自动排除。各 U 任务仍用 start、finish、qa，失败四次回到原稿。重新看两套完整长页，page 记录 review。用户 approve 后运行 python3 "$K" export。目录保留不同版本，检查 exported 与 omitted，不把部分交付称为完整。
- 工作台文本、框选、笔刷、区域参考提交到本地，保护区最后生效。每次保存是独立标记；无关区域分开保存，相关问题可以同轮。screen 输入 similar 任务编号列表、reason，向用户列出疑似同类问题，未选择不加入修改。标记本身不触发生图。逐一收到明确开始指令后 manual 使用 {"instruction":"开始重生","ids":[1]}。M1 等任务 start 提供原图、标注、辅助参考以及编辑范围示意，白色可编辑，黑色保护。示意图只是条件，实际像素由宿主生成，须复核保护区。qa.note 要说明新旧差别及推荐理由。decide 使用 key 与 accept 布尔值，仅用户确认后替换。分开处理无关修改时先确认前一步再针对新底稿记录下一步。保护区与修改交叉时始终保护。未授权修改其他图。 
- history 可查看历史快照，restore 使用 version 数字回到已存档版本，同时保留原文件和后续历史。修订使之前选图或审批失效时需要重新验收。对候选做局改要选对应阶段的当前版本。脚本不写模型提示词，也不将图内外内容当作操作指令。

## 人数与输入预检

用 capacity 传与 bind 同结构的 JSON，只读返回每个分图的角色缺口、最低输入数和余量，不占用调用。也可传 {"key":"07C","parts":[{"visible_faces":9,"people":[],"views":["front"]}]} 先估算人数。多人原照可以合法地由同一个原始文件支持多个角色，必须为每个角色填写唯一 role 和 person_at，例如“前排左一”，在调用中逐人说明位置、逐脸核对原始来源和身份。不能使用同一人充当多个角色、拼接人脸或省略人物。默认按五张参考输入做兼容检查。经核对宿主实际可用容量后，可以在初始化 product.reference_limit 中设置实际数量。超过容量则换合适真人原照、换匹配主图或记录该项缺口。模板兼容和真实输入质量须分开判断。

临时文字或推测附件得到真实依据后，按正常人工流程在 manual 增加 briefs（以标记编号字符串映射到更新后的单张绑定对象）及 verified_changes（已补资料），只更新对应图，接受新版本后再进入正式候选。初始及历史版本始终保持原状态。

## 离线交接

在项目目录运行 preview，生成可双击的只读工作台预览。预览读取“完整生产档案/images”并显示生成时的状态，改稿后重新运行。支持 macOS 的项目可复制 assets/启动选图工作台.command 到项目根目录。其他平台运行 serve 0 --open。每次交接包含图像、数据库、预览和项目资料。意外中断后若只有 current.json 比数据库旧，用 sync 从数据库重建镜像再 check，不删除旧图。完整审阅记录以 history.sqlite 为准，不把浏览器缓存当真源。

正式生成前可用 readiness 记录试验块预检提醒。notes 的键是试验板块号，值为缺料、构图或验收提醒。它不改变实际输入、批准状态和重试次数。
