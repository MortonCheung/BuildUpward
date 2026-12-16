# 第一阶段 · 工程修复
正式分支 experiment/night-20261216。每项提交按 stage/编号 查询。浏览器独占 http://127.0.0.1:5192/，校验 cwd 与 HEAD，默认 1440×900、seed=41、auto 画质、B 表现。

## 01.01 修正运营电梯减速段 · 工程通过

起始 HEAD ff18181666443a545a48e1f69b5d71dbab226fe1。r=.24，积分归一化，未改调度和停站结算。旧版 t=.8 越过 32 层至 33.447，修后 28.711。npm run typecheck、npm test 59/59、STAGE_RECORD=1 npm run test:e2e -- --project chromium -g 01.01 通过。1280×720，final=pair、speed=10、campaign=1，两楼各至少三站，reports/staged/01/stops.webm。实际舒适度待验。下一项 01.02。
