# Wix V2 交付

## 本地

使用 templates/starter 副本。project.json 的 tag 应独立且含连字符。target.site、page 使用实际站点和页面标识。components 是 a/b/c/d 的四个自定义元素宿主 ID，forms 按首屏、中段、末屏填三个独立原生表单组件的实际 DOM ID（外层可定位，含邮箱与按钮）。table、popup 分别核对后台目标，不能从示例推断。表单不可嵌入 sticky 层，不按全页表单次序猜测匹配。若实际 Wix DOM 不同，在项目副本适配并复测。

scenes 顺序为 a/b/c/d，第一项 id 为 hero。slot 0、1、2 分布在 a/b/d。file、poster、extraAssets 相对 assets/。每个项目单独实现实际版式、字体和动效，演示文件只验证布局与数据接口。内置 zoom、reveal、slide、iris、diagonal、window、scan、focus 供小样。可在有 motion 的场景另设 accent 为 underline 或 tracking，配合六个不同主动作达到八种；仅在服务卖点时使用。新动作在项目版构建器中一并登记，效果相近不能重复算。版本验收按 motion-library.md。替换全部演示内容，删除示例素材，关闭 demo，检查媒体与事实、完成视觉验收后才设 reviewed 为 true。任何实质修改重做审核。

## 分阶段操作

1. **本地预览**。运行 SKILL.md 的本地命令。预览的表单是不会上传的模拟控件。默认不生成生产包，不复用上次 release。不要把整个项目目录上线。
2. **已授权准备草稿**。先从已登录的 Wix 编辑器核对站点、域名和页面，记录当前代码与布局供回退。通过可用的 Wix 工具或媒体管理器上传本项目清单所需的已核准媒体。不要读取会话令牌。对每个图片、SVG、视频、封面核实正确的可访问 HTTPS 媒体地址、类型与内容，视频需验证 Range 和播放。若格式受限，按项目授权改用受支持的素材方案，不能跳过。将 media-map.template.json 复制为 media-map.production.json，保留每项 sha256，填入相应 url。不得为旧地址直接更新哈希。
3. **打包和只读预演**。生产校验要求全部本地文件、哈希和 HTTPS 映射一致。脚本不验证 URL 的实际内容或远端账号。预演只读，不触碰 Wix。预期 ID 取自独立核对的目标，不要从 plan 自我复制。

```sh
python3 "$S/scripts/wix/build_wix.py" "$P" --production
node "$S/scripts/wix/deploy.mjs" "$P" "$SITE_ID" "$PAGE_ID"
```

4. **写草稿**。仅在当前授权包含写入时操作。核对 release/plan.json 与编辑器，任何不一致立即停写。只把已核对的 release/<tag>.js 放到对应的 public/custom-elements/ 文件。将四个自定义元素指向该文件与同一个标签，分别设置 part=a/b/c/d。各段按预览真实高度布局，检查 980px 宿主、全出血、段间缝隙、手机叠放。首屏放原生 poster 兜底。通过 Wix 界面设置专用原生表单、提交表、成功弹窗，不复制旧项目表单绑定，不自行收集邮箱。保存后核对草稿，不默认发布。
5. **整站发布**。每次需要本次明确授权，检查其他页面草稿与协作人改动，任何目标或范围变化重新核对。用已授权 Wix 工具或可见编辑器发布，状态未知先核对，不盲目重试。禁止运行历史交接里的部署命令。
6. **核验**。打开正式 URL 核对新版本、媒体、四段导航、首屏、输入、三处表单、手机布局与弹窗。编辑器预览和本地模拟都不能替代线上结果。未经同意不向真实表单提交。若异常保留证据，按授权恢复上版代码、绑定、素材和布局；再次发布仍核对整站范围。
