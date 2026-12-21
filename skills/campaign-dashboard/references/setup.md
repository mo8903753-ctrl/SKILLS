# 初始化、接入与发布

## 新项目配置

在工作目录创建 `project-input.json`（只是 ID 映射，不包含 Token）：

```json
{
  "slug": "example-project",
  "name": "Example Brand",
  "chineseName": "示例项目",
  "since": "2026-10-01",
  "accounts": ["act_123456789"],
  "campaigns": {
    "123456780": {
      "stage": "pre",
      "objective": "email",
      "event": "offsite_conversion.fb_pixel_lead"
    }
  }
}
```

上例 ID 是占位示例，必须换成已核实项目 ID。新增订金或上线广告时添加单独映射：`pre/deposit` 或 `live/purchase`，以及实际验证过的 event；不能为没有追踪的 KS 关注凭空设置转换。

由 AI 执行，而不是让不懂代码的同事手动执行：

```sh
python3 <skill目录>/scripts/init_dashboard.py --config project-input.json --output <新项目目录>
cd <新项目目录>
npm ci
npm test
npm run build
```

初始化工具拒绝覆盖现有目录；不会联网或发布。输出带 `project.json`，采集器从中读取账户、Campaign、阶段与开始日期。模板当前只支持 USD、Asia/Shanghai，接入前确认广告账户匹配；其他时区需要同时修改归日、Wix 去重、筛选和预测并验证，不能只修改标题。

## 服务端凭据

所有值只保存到目标 Vercel 项目的加密环境变量，`.env.example` 仅列空变量名：

| 变量 | 从哪里取得 |
|---|---|
| `META_ACCESS_TOKEN` | 使用者通过本人授权的 Meta 应用取得，仅在自己的服务端配置，禁止复制其他项目的凭据 |
| `BLOB_READ_WRITE_TOKEN` | 该 Vercel 项目绑定的私有 Blob store |
| `DASHBOARD_PASSWORD` | 用户指定的访问密码 |
| `SESSION_SECRET` | 为这个项目随机生成，不能跨客户复用 |
| `WIX_APP_ID`, `WIX_APP_SECRET` | 使用者自己的 Wix 应用 ID 与 App Secret，须由使用者在当前 Vercel 项目服务端设置，缺少任一值即停止 Wix 采集 |
| `WIX_INSTANCE_ID`, `WIX_SITE_ID` | 应用安装到目标 Wix 站点后确认的实例与站点 |

Wix 需要联系人读取与订单读取权限；查阅当前 Wix 官方文档确认实际授权范围。应用 client credentials 需有有效安装实例。ChatGPT 连接器的 OAuth 会话不是部署项目的 Secret。没有 Wix 配置时可以先只接 Meta，但必须如实显示 CPL 来源。

不同项目独立 GitHub 仓库、Vercel 项目、密码、Session Secret 和私有 Blob。Slug 决定 Blob 路径和 Cookie 名称，不能把已有客户 Blob 绑定给新项目。

## 首次数据与生产部署

在用户授权的 GitHub/Vercel 账号创建并关联项目；代码和部署不包含真实数据。使用用户已授权的登录方式配置服务端环境变量，重新部署后生效。保留 `vercel.json` 的函数时限、私有缓存和安全响应头，不创建 cron。

首次 Blob 尚无快照时 `/api/dashboard` 返回 503，这是未同步状态。登录取得 HttpOnly 会话后，通过同源 `POST /api/sync`、JSON body `{"mode":"manual"}` 初始化，成功后刷新页面；不要向未认证外部服务传 Cookie。页面首次 GET 失败不一定会自动触发首次采集，AI 应完成这一步，不让客户面对空白首次状态。

Meta 分页获取账户、Campaign、广告日数据、素材与受众，Wix 汇总联系人与订单。两源并行，单源失败保留此前已成功数据；首次无 Meta 数据不能仅凭 Wix 成功发布“广告数据已就绪”。手动同步失败也计入限频，避免连续重试打满上游 API。

发布后用真实浏览器验证：密码错误被拒绝；登录后可见正确项目；直接访问 `/api/dashboard` 与 `/api/sync` 未登录被拒绝；日期、图片链接、展开层、手机显示可用；结果与源站核对。只汇报状态和汇总值，不能记录原始联系人。GitHub `main` 与 Vercel 生产版本都应回读确认。

## 更新已有看板

先保存现状并检查未提交工作，不直接覆盖源目录。对照模板选择性迁移，只复制所需变动；保留项目自己的 IDs、Blob 路径、Cookie、密码配置、数据起始日期和 Campaign 映射。执行回归检查再发布，不自动修改广告投放设置。
