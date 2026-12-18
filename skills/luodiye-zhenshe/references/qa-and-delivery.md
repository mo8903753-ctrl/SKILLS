# 验收与交付

优先遵守用户浏览器约束。使用指定浏览器时在其独立空间内按下列视口、滚动、回程与表单标准执行并记录，不运行会另启浏览器的命令。仅环境允许时可用独立 Chrome 测试本地副本，Node 24+，默认无头，CHROME_HEADLESS=0 可见。其他浏览器用于复核。先按主文件构建和启动服务，不用缺少 Range 的服务器测视频。另开终端设置相同的 S、P。

```sh
for page in index host host-split; do
  url="http://127.0.0.1:8796/preview/$page.html"
  node "$S/scripts/qa/page-metrics.mjs" "$url" || exit 1
  node "$S/scripts/qa/scroll-shots.mjs" "$url" "$P/work/shots/$page" || exit 1
done
```

## 读结果

- 三页分别测 1440×900、390×844、320×720、2000×1050。脚本要求唯一 hero h1、section[data-scene]、有 id 的 section[data-pin]、实际 sticky 舞台，以及三个 .wix-form-placeholder[data-form-id] 对应的表单。比较两个进度点的定位及视觉状态。canvas 或滚动视频需要在真实绘制后同步更新 data-frame。脚本通过只表示这些抽样通过。自定义结构写对应测试，不能用空标签凑数。
- 默认 GATE: FAIL 返回非零。demo 仅可用 QA_FIXTURE=1 冒烟测试，结果为 FIXTURE，不能交付。mock=true 表示未验真实表单。标准预热版必须 GATE: PASS。上线后的活动页另按阶段验收链接与预热表单退场。定制短页、旧站局部改稿和只读审查按本次范围复测并列差异，不能伪称全套通过。
- 逐张打开截图目录 index.html，检查 opening、0/25/50/75/100%、普通段、页尾。检查 shots.json 实到位置、回滚残影、画面比例、数字终值、自动轮播、视频有效动作、遮挡、字体加载和控制台报错。复杂段落加测时间边界与快速滑动。按 visual-review.md 打分，按 mobile-design.md 和 performance-budget.md 测真机和弱网。
- 转化检查按 conversion-strategy.md。表单位置差目标 0，脚本最多容许 2 CSS 像素误差。键盘、真实点击、提交表、归因、弹窗需另验。测试站优先。正式表单获准后才用约定测试邮箱，说明测试记录的处理。
- 技能维护者回归在 S 下运行 python3 tests/regression.py --browser。测试使用临时合成数据，不是产品视觉效果验证。

## 交付

汇报当前版本、改动范围、预览或线上地址、桌面与手机总览图、视觉分项、技术结果、留资状态、未测项、非原句、事实冲突、需决定的事项。交接正文只写当前状态，历史另存。记录可复现命令、文件位置、依赖、原片未包含项、站点/页面/组件/表单与弹窗映射、版本哈希、回退办法和责任人。私有资料留在项目内。分享前排除原片、未批样稿、竞品库、密钥、个人数据、本机路径与旧测试站产物。
