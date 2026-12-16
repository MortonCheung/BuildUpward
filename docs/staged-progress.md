# 第一阶段 · 工程修复
正式分支 experiment/night-20261216。每项提交按 stage/编号 查询。浏览器独占 http://127.0.0.1:5192/，校验 cwd 与 HEAD，默认 1440×900、seed=41、auto 画质、B 表现。

## 01.01 修正运营电梯减速段 · 工程通过

起始 HEAD ff18181666443a545a48e1f69b5d71dbab226fe1。r=.24，积分归一化，未改调度和停站结算。旧版 t=.8 越过 32 层至 33.447，修后 28.711。npm run typecheck、npm test 59/59、STAGE_RECORD=1 npm run test:e2e -- --project chromium -g 01.01 通过。1280×720，final=pair、speed=10、campaign=1，两楼各至少三站，reports/staged/01/stops.webm。实际舒适度待验。下一项 01.02。

## 01.02 自由镜头与操作目标解耦 · 工程通过

起始 HEAD 7ac01de0d4f3178467cd615d6ed687435c72950a。平移门槛 4px，边界余量 12 层，光标锚定、缩放反向、自由视口中心和捕获取消。npm run typecheck、npm test 60/60、Chromium test:e2e 01.02 两项与双楼按下、空格与指针通过，含 CDP touchCancel、离屏空格。reports/staged/01/free.png。触屏真机待验，下一项 01.03。

## 01.03 按时间步平移与按键清理 · 工程通过

起始 HEAD 2142131ee5f04d27b6418dcc0817ec0621497288。实验 660 CSS 像素/秒。npm run typecheck、npm test 61/61，npm run test:e2e -- -g 01.03 双引擎 4/4，含失焦、模拟 visibilitychange、文本录入和拖动接管。reports/staged/01/keys.png。移动速度待试玩。下一 01.04。
