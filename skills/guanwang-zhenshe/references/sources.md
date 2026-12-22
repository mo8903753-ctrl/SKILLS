# 内置前端源码使用说明

这里有三类范例的五个独立目录。每个目录含原站的前端结构、样式和实际交互程序，以及用于离线测试的中性素材。不要混用不同分支的脚本、选择器和时间轴。主范例有更新且获准使用时，以用户指定版本为准。

| 标识与入口 | 选择依据 | 开发时先读 |
|---|---|---|
| [film](../assets/sources/film/index.html) | 连续叙事双页，手部接触、外观变化与隐私收尾。另有 [产品页](../assets/sources/film/product.html)、policy、privacy、terms | 首页 media/home.js、formation.js。详情 media/product.js、product-grip.js。法律页根目录 site.js 与点阵页脚。site.css 和页面专用 CSS 一起读 |
| [step](../assets/sources/step/index.html) | 日文分步双页，成品拉远、设备内部行程、托盘和工作头联动。[产品页](../assets/sources/step/product.html) | media/scene-wheel.js、home.js、product.js、device.css、japan.css、[可编辑三维场景](../assets/sources/step/src/scene.js) |
| [step-en](../assets/sources/step-en/index.html) | 同一设备的英文连续滚动分支。[产品页](../assets/sources/step-en/product.html) | 对照本分支的 home.js、product.js 和 src/scene.js。不要擅自加入日文版的滚轮截停 |
| [chapters](../assets/sources/chapters/index.html) | 默认单页展厅最终版，开场折幕、插入章节、滑杆、画墙、评测、型号比较和放大 | site.js、chapters.js、site.css、chapters.css、vendor 下的局部补间与滚动依赖 |
| [orbit](../assets/sources/orbit/index.html) | 同系列可拖拽三维展厅，按用户指定选择此版本 | site.js、gallery.css、[可编辑三维代码](../assets/sources/orbit/src/gallery.js)、vendor/gallery.js。拖拽只在原时间轴的可操控区间启用 |

## 先复制再开发

令 S 为技能根目录，P 为新产品目录。所有源码仅在副本中开发。复制整套，先在原比例记录关键帧和交互，再替换本品内容。内置 JS 已构建，预览不需要安装 npm 依赖。运行服务时仅指向要预览的站点目录。

```sh
python3 "$S/scripts/source.py" verify
python3 "$S/scripts/source.py" copy film "$P/work/baseline"
python3 "$S/scripts/source.py" copy film "$P/site"
node "$S/scripts/serve.mjs" "$P/site" 8876
```

浏览 http://127.0.0.1:8876/ 。以选定标识替换两处 film。基线与成品用同一设备和视口对照，保留点击、滚动和回程证据。原始标尺见 motion.md。脚本拒绝覆盖已有站点。assets/sources/index.json 只用于校验和复制，不要改它来掩盖缺件。

## 素材替换与重建

- 原始客户图像、视频、标志、模型、文案、评价、价格、商店与联系地址均不随包发送。占位图为抽象色块，视频为短测试片，按钮外链接到 destination.html。编号与选择器供程序关联，不可当作真实 SKU 或规格。技术演示中保留坐标及相机标定值。通用字体、第三方运行库与许可证随对应分支保留。不得把客户后台、私有访问控制或旧追踪复制到新站。
- 逐个检查 HTML 的 src、srcset、data-src、poster、preload、内联 SVG、aria、页面元信息、CSS url、JS 动态路径、比较表、弹窗、分享与购买地址。用本品证据填充。重新制作模型、光影、手持和遮罩，保留触发逻辑。原素材已移除，单靠占位画面无法核对原实拍质感。文件名可保持以避免断链，不能把测试图当产品外观。
- film 的 formation.js 和 product-grip.js 使用原始 WebGL 网格与深度纹理。按新图重新量取中心、接触区、直径、遮挡边界和取样点，主底板和深度图同尺寸同视角。grip-depth.webp 的 R/G 两通道对应两组遮挡。sample-original.webp 为表面取样图，默认标尺 2880×1800；原目标定位是示例参数。没有手部素材时设计本品合理的接触物，不伪造手。勿因几何简化而丢弃光影和手势。
- step 与 step-en 用中性 GLB 维持 ENCLOSURE、PLATEN、CARRIAGE 三个组名及网格。替换时保持节点映射、枢轴、法线、UV、材质匹配和移动方向。media/press.js 是浏览器实际加载文件，media/device.glb 和作品纹理独立加载。原型先看作品再拉回工作台，图案、进料和显色必须对齐。调整 src/scene.js 后必须重建。
- chapters 的 site.js 动态生成标题、型号、变体、价格、帮助和链接。不要只改 HTML。图墙、对比、媒体封面、移动分支和画布同时替换。保留主时钟在附加段内冻结的逻辑。
- orbit 的 GLB 和四张纹理会被内嵌进 vendor/gallery.js。已从可编辑源文件和中性占位物重新打包。模型中 Artwork 必须是有正确 UV 的网格，FW、FH、AW、AH 与渲染尺寸同步。**任何模型或贴图改动后都要重建**，仅替换 media 文件无效。重建后验证拖拽、按键和特写。
- 改动三维源码后，在对应项目副本有 package.json 的目录按锁定版本执行 npm install --no-audit --no-fund 与 npm run build。依赖可用本机缓存。step 的启动文件为 src/scene.js，orbit 为 src/gallery.js。仅发布需要的前端文件与许可证，剔除 node_modules、工程缓存及构建输入中的私有资料。

## 交付前

将实际发布目录单独暂存并运行 python3 "$S/scripts/source.py" check-site "$P/release"。原始副本因含测试素材应当失败。遇到命中必须替换对应占位内容或在核实无引用后从新发布副本排除，不得删原件、改校验清单或仅改哈希。逐页核对文字、外链、素材、权限及交互。站点清单脚本只检查已知残留，不能证明视觉还原和授权。范例源码模式按 qa.md 做整体验收。旧音箱生成器的 brief.json 不适用于这些原始工程。
