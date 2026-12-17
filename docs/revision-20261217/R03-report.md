# R03 升级与后期能力

|提交|行为|证据|
|---|---|---|
|bf8e8f3|保留旧三项和主备投资索引，标识匹配、原子购买、窄屏可读|shop.webm、tests/upgrades.test.ts|
|e8d6488|开放计件、额外率、连击、停站、调度，飞行技能在起飞时冻结|extra.webm、extra-3.jpg、extra-6.jpg|
|60f7e52|比较实际运动周期与通行收入，商务 A 全期每分钟从 679 提至 841，前区极端旧楼 741|before.json、purchasing.json、grid.json、meter.webm|
|4942ad4|两队各选接班区，自动突破开关，保留到期或全部债务，运营停站能支援在建信标|tests/dispatch.test.ts、parallel.jpg、support.jpg、crew.webm|
|5d31205|16 项开发预设、K20 和五区统计、有序购买回放、正式区域派工重载|presets.webm、tests/campaign.mjs、生产与开发隔离回归|

证据目录 reports/revision/R03，视频和截图按浏览器分目录。对应试验数据、取样条件和参考资料见 docs/revision-decisions.md。新单价只调整商务区，不触发前区惩罚。试验价格、概率、支援成长和切换节奏均待试玩。完整施工期不计一次性交付，自动运营按停站另算。后期购买力高，满连击与常规手动差距大，仍需真实玩家评估。

## 试玩与实验

运行 npm run dev，从控制台显示的地址进入。开发服 ?lab=1&seed=41 启用实验按钮，正式构建忽略查询参数。首次交付后派队，商务开放后在左侧调度指定接班区域，在右侧开启接班策略。珠峰可关闭自动突破，月球可保护全部债务，深空可开启停站支援。参数在 src/core/upgrades.ts 与 src/core/config.ts。sh tools/sim.sh purchasing 输出固定窗口、全期与回本对照，sh tools/sim.sh grid 覆盖五策略与五组参数、两种种子。

## 验收

5d31205 通过类型检查、18 文件 134 单测和生产构建，主包 588.07 kB，Vite 有体积警告。浏览器测试使用独立上下文，生产主线通过脚本加速页面时钟，操作均走游戏界面。

PROFILE_DIR=reports/revision/R03/check PROFILE=profile REV_BASELINE=1 npm run test:e2e 共 114 通过，4 项 CDP 用例在 WebKit 跳过。真实 Safari、高刷和触屏未测。check 下两引擎 journey.webm 和五区截图可对照上阶段，复核 Chromium 10.00–10.28 秒稳定构图。生产回归确认 132 趟交付首栋、购买计件、重载区域派工、七楼完工、债务付清、二周目保留头盔。实验与生产各自保留存档，3 种坏档保留原文。50 组模拟全通，购买力复跑文件与专项结果一致。

Apple M5 Chromium 1440×900 DPR 1，36 层、百万层及商务双队 P95 分别为 16.7、16.7、16.8 ms，P99 均 16.8 ms，超过 50ms 均 0。纹理像素与 R02 同为 2746408。切换 5 至 60 次堆 10920220→12430760 字节，短时结果不能排除长期泄漏。
