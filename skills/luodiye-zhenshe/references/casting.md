# 真人选角与输入示例

在项目目录运行。每个镜头必填 visible_faces（实际可辨并需保留的人脸数）、framing（主图具体取景及动作）、background（主图背景、道具与照明）。有几张脸就填几个角色，0 张时才填 no_faces 为 true。仅在用户已明确要求内部非名人试样时，可在该项目 project.json 单独记录 internal_study 为 true、internal_instruction 为用户的具体限定，在允许作为参考的普通成年人条目中记 ordinary_adult 为 true、source_use 为 internal、verified 为 false；不能回填虚假授权。未明确要求时不用。内部用途限制不得用来跳过真人选角。S 为 scripts/studio.py 绝对路径。每次 plan 后按 jobs.json 确认新任务。先核实候选资料，再由 AI 依适配度排序并写 spec.json。用代号，来源写已脱敏的公开出处或资料编号，授权依据写可回查的内部引用，合同、联系方式和证件不得放进项目图库。只收录允许在项目内保存的照片。无权保存的候选只在研究记录中列来源。

以下为结构示例，授权默认未核实。替换编号与文件后使用。每个角色的候选按优先顺序排列。同一主参考可复用同一份配置，精确任务编号优先，适用于 B 版改场或不同的角色安排。

```json
{
  "product":"与 project.json 完全相同的产品名称",
  "models":{
    "M01":{"file":"input/model01.jpg","source":"模特资料编号 01","note":"侧脸角度、年龄感和视线接近主图","verified":false,"evidence":"","modes":[]}
  },
  "shots":{
    "R主参考编号":{"visible_faces":1,"framing":"侧位半身，主角居左","background":"左侧窗光与桌面","roles":{"画面左侧的佩戴者":["M01"]}},
    "R主参考编号-B-1":{"visible_faces":1,"framing":"侧位半身，主角居左","background":"左侧窗光与桌面","roles":{"画面左侧的佩戴者":["M01"]},"scene":{"file":"input/shop.jpg","source":"实景资料编号 02"}},
    "R静物编号":{"visible_faces":0,"framing":"正面斜放","background":"浅灰渐变","roles":{},"no_faces":true}
  }
}
```

- 人像输入可为完整授权照或清楚露出发际线、耳侧及下颌的面部裁片。作为身份参考只选同一位模特，保留完整原照来源。多人分列角色，检查同一张脸没有重复分配给不同人。
- 核实授权后才能填写 verified 为 true、evidence 为具体依据、modes 为实际允许的版本，例如仅允许内部 AI 肖像测试填 ["A"]。覆盖 B 的用途才填 B。脚本只检查声明，不能替代查看授权。不得把竞品照或不明来源照片标成授权模特。
- 没有授权候选时保留角色名和空数组。纯产品等无可辨人脸的镜头明确声明 no_faces。没有匹配实景时省略 scene。实景图与模特照用途不同。
- 每次调用 cast 前检查有效期、用途和人工选择。新增角色需提交该镜头完整配置；省略的已配置任务沿用上次设置。撤回或失效时同步更新所有涉及的镜头和版本，保留原人选编号但标记不可用，立即停止使用。不得以无脸声明跳过缺失的授权。

```sh
python3 "$S" cast spec.json
python3 "$S" preflight P01-1-R主参考编号-A
```

默认自动选择已核实且适用的首位候选，生成 casting.html。用户要选人时可在此页按角色改选、导出 picks.json，或口头指定。口头指定时按下方结构生成相同文件，revision 使用当前 casting.json 中的值，仅填需要变更的角色。

```json
{"product":"产品名称","revision":"当前快照版本","picks":{"P01-1-R主参考编号-A":{"画面左侧的佩戴者":"M01"}}}
```

```sh
python3 "$S" choose picks.json
python3 "$S" preflight P01-1-R主参考编号-A
```

手选优先，过期清单需按新快照重新核对。已生成的记录保持原貌，改选只影响后续调用。已通过的图若明确要求换人重做，单独登记人工修订，保留旧版且不增加方案计数。

preflight 返回 primary、products、faces、scene。实际传入主参考、与机位匹配的产品照、每位选中模特的归档照以及已选实景。scene 为空时直接使用主图环境，不传额外背景。若后续决定不用独立实景，先从该任务配置去掉 scene 并重新 cast。按真实顺序将归档路径写入 attempt.json 的 inputs。record 会校验声明的输入路径并保存本次绑定，无法验证模型是否真正采纳。每次都要目视比对人物。

casting.html 和带人物对照的 index.html 只在获准的内部范围内使用。不要把人像原片、授权记录、缩略图或选角清单加入公开成品包。

整图生成时主参考排第一位。局部修复先放底稿，再放原始主参考。不要对人物照取代竞品原场景的结果打通过。每一轮 cast 都要重新核对角色数；旧记录缺少构图信息时补齐再运行。
