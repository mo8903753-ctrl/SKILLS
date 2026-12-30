# superproposal · MadSpace 商务提案技能

**固定版 v1.0.0**　适用于新独立站、已有站代运营、Kickstarter、Indiegogo、Makuake、GREEN FUNDING。整合项目按业务独立建站。面向品牌方的提案默认中文，统一采用 Edition 互动母版。

## 安装

需要可读取本私有仓库的账号，或管理员分发的完整 ZIP。下载 ZIP 后先解压，进入包含 SKILL.md 的目录。使用 Git 时可执行以下命令。

```sh
git clone --branch v1.0.0 --depth 1 https://github.com/mo8903753-ctrl/superproposal.git
cd superproposal
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 -B scripts/doctor.py
python3 -B scripts/install.py
```

默认将整个包复制到用户的 `~/.agents/skills/superproposal`。使用其他兼容客户端时，给 install.py 传 `--skills-dir` 指定客户端的 skills 目录，或直接复制完整文件夹。若已经在客户端技能目录中克隆，无需重复安装。安装器拒绝覆盖现有版本。重新打开客户端会话，使用能访问项目工作目录的代理。Python 运行时应继续使用已安装依赖的环境，安装器不复制虚拟环境。

需 Python 3.10+、Node.js 22 或 24 和 npm。首次构建由锁文件安装前端开发依赖。制作实际模型时需要 Blender 或同等建模工具，视频解码支持 ffmpeg 或 imageio-ffmpeg。生成媒体、检索数据、登录 GitHub 及发布 Vercel 使用员工自己的授权。不提供任何个人凭据、不要求其他自定义 Skill。缺少生成平台或网络能力时，代理会保留未完成项并继续其它任务。不同客户端的工具能力与自动发现目录以其实际环境为准。

## 怎么调用

在支持技能的客户端中指定 `$superproposal`，把实际产品链接、文件或目录放到同一任务里。可以直接说：

- “用 $superproposal 给这款产品做美国独立站冷启动方案，半年 50 万和 100 万美元。”
- “用 $superproposal 做已有站代运营提案，基于我上传的六个月 Shopify 及媒体数据。”
- “用 $superproposal 做美国 Kickstarter 方案，默认双目标，补齐广告、订金和排期。”
- “用 $superproposal 拆成日本 Makuake、美国 Kickstarter、后续独立站三套独立提案。”
- “用 $superproposal 更新现有项目，只调整主推价和关联数据，保留原设计与域名。”

仅验证安装时可运行下列命令。校准站使用抽象测试模型及图形，不能交付给客户，也无需登录生成平台。

```sh
python3 -B scripts/site.py demo ../check-superproposal --mode dtc --videos 4 --build
python3 -m http.server 8958 --bind 127.0.0.1 --directory ../check-superproposal/site/public
```

打开 [本机校准站](http://127.0.0.1:8958/)，试滚动、点击展画并按 P 打开讲者窗口。用 B 切换重点，A 自动导览，M 打开目录。测试完关闭本地服务。

## 工作方式

[技能入口](SKILL.md) 负责全流程调度。代理执行研究、创意、媒体、建模、项目输入整理、独立审核与发布。脚本负责计算、组装、构建、校验和交付归档。已确认默认值直接复用，只在关键事实或权限缺失时询问。商业提案不讨论、测算产品成本或利润。

- [数据和母版](references/edition.md) · [测算](references/model.md) · [独立站](references/dtc.md) · [众筹](references/crowdfunding.md) · [中文文案](references/copy.md)
- [视觉素材](references/media.md) · [历史实绩库](references/library.md) · [可选动效源码](references/patterns.md)
- [制作验收](references/acceptance.md) · [交付发布](references/release.md)

运行母版采用固定源码、通用数据接口和独立项目资源。参考组件不属于可直接发布的旧客户项目。资源库含历史公开展示材料，使用前复核业务授权和当前链接，勿公开分发整个技能包。生产项目九项交付分别核验。禁止把技能仓库整体部署为网站。

## 维护

GitHub 私库和发布标签是版本依据。日常工作只修改客户工程，不从客户项目回写本包。明确收到升级请求才合并指定模块，其他功能保持原样。新版本更新 VERSION、文档与文件校验清单，用独立安装目录测试后发布新标签。保留当前标签可回退。
