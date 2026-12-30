# MadSpace 案例与营销资源

在技能根目录运行，仅需 Python 3 标准库。命令默认打印 JSON，指定 `--output` 可保存到项目工作目录。

```sh
python3 scripts/cases.py --business crowdfunding --market JP --category "储能 户外" --count 8 --output work/shortlist.json
python3 scripts/cases.py --business dtc --market US --category "激光雕刻机" --count 6
python3 scripts/cases.py --verify
```

- `--business` 选 crowdfunding（众筹）或 dtc（品牌独立站）。`--market` 选 US、JP、TW、KR 或 GLOBAL。品类可用空格分隔的多个词，也可用 `--tags`。默认美国众筹、8 条，可选 6–8 条。
- `assets/library/catalog.json` 记录 75 条案例和 46 条资源。公司介绍原有 65 条，按产品与市场合并《案例与职责清单》61 行，新增 Mokacam Alpha3 美国、UGREEN NASync 韩国，再合并两套独立站母版共有的 8 个品牌。66 条众筹、1 条 Shopify 自建预售、8 条 DTC。自建预售单独存档，筛选时不计入众筹或品牌站案例。
- `assets/library/manifest.json` 收录 182 张按 SHA-256 去重的图片，保留不同尺寸、构图、页面和证据截图。来源包括公司介绍 2026、BD 公司介绍、众筹及独立站母版。已排除项目专属方案、人员头像、团队合影与个人证书。营销资源中的公开采访、评测及活动截图只作原场景展示。
- 所有图片路径均相对 `assets/library/`。`image` 是主图，`gallery` 为辅助图，DTC 的 `record` 和 `evidence` 对应站点存档。仅复制选中项实际使用的图片至项目，保持子目录或同步改写引用。交付前目视检查图中文字、币种、市场和实际型号，尤其注意跨市场复用的产品图。勿向客户发布完整索引、内部备注或未选中资产。

## 从候选到页面

1. 读取 `cases`，先按名称或品类字面命中、标签重合、邻近场景排序，再参考市场和历史金额。相同产品跨平台只出现一次。DTC 以全球品牌设计为参考，市场主要用于营销资源筛选。候选过少或关联较弱时需补充资料，不把跨市场案例写成本地业绩。
2. 从前列选择相关度高且证据充分的一例做主卡，按品类、用户或市场拆成 2–4 组。把 `reason` 改写为具体可借鉴的动作。按 `ledger.role` 限定实际服务范围，未记录职责时不宣称全案。没有品牌站销售数据时只讲页面设计和导购逻辑。
3. `resources` 为按市场和业务建议的营销素材，不计入产品数。另可在索引按 `category` 查找 platform、kol、pr、offline、ad、landing、sns、edm、brand 等。历史合作不能表述为未来推荐位、奖项或曝光承诺。没有直接出处链接的资源只按公司介绍页码标注。
4. `project_url` 用作案例卡链接，先逐条复核页面、型号、地区与主体。整卡新标签打开，使用 `target="_blank" rel="noopener noreferrer"`。不可用平台首页或搜索结果代替项目。品牌站链接只用于独立站案例，当前页面可能与存档不同。
5. `--verify` 检查离线文件、哈希、引用与编号。它不访问网络。制作项目时另行核对实际链接和页面渲染。

## 来源与差异

- `page_match` 表示旧库曾打开核对页面，`search_match` 表示旧库曾定位官方搜索结果或公告，`ledger_match` 表示来自案例清单，`brand_archive` 表示母版收录的品牌网址。71 条带链接，均须在使用时重新核实。日本 Dreame X30 Ultra、3DMakerpro Whale、Segway Cube1000 无可用链接，Monster Pro 的清单链接指向 S5000，四条都不会入选。
- `amount_source` 和 `amount_display` 为历史口径，`original_amount` 为原币。原库按 160 日元或 32 新台币兑 1 美元折算。韩国 Wadiz 仅保留韩元，另行确认汇率后再折算。禁止跨平台相加。INMO GO3、HooRii ClawStage 的公司介绍与清单金额有差异，分别保留在主字段与 `ledger.amount`，先核对时间与币种再取值。
- 日本 UGREEN NASync 按项目页归入 GREEN FUNDING。该项目旧截图与清单金额也有差异，不混用。历史排名、徽章和数据须带时间与来源，无法核实时省略。
