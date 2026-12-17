# P08.04 综合回归

全量基线 8cf7036。npm run typecheck、npm test（14 文件 100 项）、npm run build、sh tools/sim.sh grid、生产 storage.mjs 和 campaign.mjs 均通过。PROFILE=final caffeinate -i npm run test:e2e 在正式工程独占 5192 运行 9.7 分钟，Chromium 和 Playwright WebKit 共 89 通过、0 失败、3 跳过。跳过均为 WebKit 缺少 CDP 的两条性能采样与一条触控注入，Chromium 有覆盖。浏览器明细见 reports/program/regression.txt。

|范围|证据和检查点|
|---|---|
|P02 世界|world.spec.ts、stage.spec.ts、program.spec.ts 检查区域往返、视差、资源替换、实验隔离和输入|
|P03 运动与经济|mechanics、home、program 检查上下行、QTE、运营、光束、增长和随机流。曲线见 reports/program/curves.json|
|P04 队伍|program.test.ts 与 crew.json 比较接管、投资、调度和自动施工|
|P05 效果|effects、integration、input 检查选择、交付、惊喜和恢复|
|P06 周目|migration、restore、storage.mjs 和 campaign.mjs 检查旧档、七栋交付、债务、预装备和再开|
|P07 实验|program.spec.ts 检查十套预设，grid.json 对照 50 条策略，有限样本不能排除所有软锁|
|P08 交付|profile、input、program、stage 和生产脚本检查资源、视口、失焦、暂停和静态构建|

## 新增失败与修复

全量后补测，先得到 3 失败、100 通过。三项均为实现缺陷，未放宽断言。

- 存档风险。深空楼末趟手动飞行时预约并设停工计划，交付撤队后残留计划，读档报错。现交付同时清除，旧档只修复已交付且数值合法的残留，保留队伍策略。
- 实验局启动失败。次周目装备与待领惊喜组合先生成了第一周目编号。现先设周目再推进前置楼，断言奖励和债务编号。
- 隔离缺陷。正式文件即使标记关闭抽取也可能带入实验天赋。正式解码拒绝此状态，实验通道仍允许。

## 性能和人工边界

reports/program/final.json 三场景 P99 均 16.8 ms，超过 50 ms 的帧均为 0。switch-final.json 第 5 至 60 次切换的对象数均为 142，纹理像素均为 2533416，首尾 JS 堆 10.35 至 11.79 MiB。短采样不能证明长期无泄漏。详见 program-performance.md。主包大于 500 kB 有构建警告。实际 Safari、移动触屏、高刷机与主观操作节奏仍待验收。

修复后的正式工作树重新执行类型检查、103 项单测、构建、50 组模拟（失败 0）、5592 生产坏档保留和完整跨周目流程，全部通过。对受影响的 B07、P02.01、P06.04、P07.05 双引擎定向复跑 8/8 通过。89 项全量为修复前结果，两轮不累加。
