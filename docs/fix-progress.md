# 体验修复记录
正式分支 experiment/night-20261216，起点 abf97f7。模块提交按 fix/编号查询。测试服务独占 5192，启动校验工作树及 HEAD。未列项未开始，手感待人工验收。
 - 01 工程通过 · 下降首次尝试锁定，预告650ms、命中前后100ms。npm test 38 项及 Chromium 早按负例通过。提交见 git log --grep=fix/01，下一项 2。
 - 02 工程通过 · 参考屏幕距离反算运动。38 单测及双尺度实录通过，见 reports/fix-motion.csv、fix/motion.webm。提交见 git log --grep=fix/02，下一项 3。
 - 03 工程通过 · 镜头按距离平滑过渡。38 单测与双视口 Chromium 镜头实录通过。下一项 4。
 - 04 工程通过 · 预约派遣保留已确认奖励，落地接管。开发默认开放，生产锁定，39 单测与 Chromium 预约通过。下一项 5。
 - 05 工程通过 · 多楼目标与捕获。开发 multi=1，K 锁定，typecheck 和 Chromium 双楼并行通过。下一项 6。
