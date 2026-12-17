# 画面和文字

以 1360 px 图宽为基准等比换算。核心数字 144 px、大标题 96 px、小标题 72 px；图标、气泡、动作、关键 UI 和表格必要文字至少 48 px。仅非核心 UI 可降至 36 px。字号达标即过字号项，手机观感不额外否决。图内文字要准确。位图无法反查排版字号，应标明估算方法或记录可靠字号依据，不能伪称精确测量。

保留每张原图比例，统一页面显示宽度。避免在多个候选之间交叉引用。先解决产品与内容再统一风格。用户给定品牌、字体、方向优先。统一底色、重点色、圆角、装饰线、UI 和按钮时，保持原主体和信息不变。摄影原片不上色，带 UI 的照片限于图层外观的生成式局部编辑。每张独立 1+3 次样式机会，失败保留首轮合格稿。始终锁定产品、脸、文字、机位、照明与接触点。不要覆盖原版。

预热项目可运行 style.py init 后填 visual.json，按当前项目从原稿选母版，写明 canvas、background、accent、type、radius、graphics、ui、spacing、photography，设置 scene、text、on_page、single_review。对需要统一的非实景图指定 master 和 changes。style.py preflight KEY 取输入，调用后用 style.py record KEY 文件.json 归档，字段为 tool、method=image_generation、mixed=false、inputs、file、unchanged、single_pass、qa、functional_review。选定 pick 后运行 review，展示图与原稿对照，目视检查并填写 page_review 和 page_pass 后 check。在样式批处理中锁定整张摄影图。照片上的 UI 需另行局改时，按操作手册单独记录并核对保护区。
