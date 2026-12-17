# R01 施工与账本验收

|专项|结果|证据|
|---|---|---|
|4191805 施工状态|16 与 20 两组逐层模型 4800 事件。20 单位解锁满级至少五趟|tests/revision-work.test.ts、model.txt|
|b8ed8f7 存档|保留旧趟、回弹、预约、惊喜及交付。新文件 revision 3，schema 2。迁移备份 .beforeWork20|tests/revision-migration.test.ts、program.spec.ts|
|e3a37ca 施工图层|四阶段，20 级纹理近景逐级区分。远景显示四阶段|chromium 与 webkit 的 units.png、work.webm|
|92663ad 增长|A/B/C 及自动策略从零金币全通。升级不改变自然增高|routes.json 为归一前，routes-final.json 为归一后|
|R01.05 分账|K4/K20 基础同预算，0.25/30/144 Hz，通行与施工分开，惊喜按四分点。新入口默认 K20|grid.json、tests/revision-work.test.ts|

证据位于 reports/revision/R01。路线数组每行是编号、首次触顶趟、交付趟。零币无判定 A 首栋 113 趟首次到顶，不买效率 132 趟交付，满效率 117 趟。sh tools/sim.sh grid 在20单位下跑两种种子、五个策略、五种配置。原始 Game 构造保留旧事务对照，正式入口和新周目启用 enableFineWork。自写脚本对新模型需显式选择。

## 工程回归

PROFILE_DIR=reports/revision/R01 PROFILE=profile REV_BASELINE=1 caffeinate -i npm run test:e2e 共 95 通过，WebKit 两项 CDP 和一项触控注入跳过。真实 Chromium 和 Playwright WebKit 录像见 journey.webm。Chromium 7.70 秒起每40ms看8帧，最高效率后斜撑、洞口与窗面仍分阶段呈现。对照 R00 同种子截图。WebKit 不代表 Safari。

Apple M5、Chromium、1440×900、DPR 1，按 P08.01 方法，36层、百万层、商务双队 P95 依次16.7/16.7/16.8 ms，P99 均16.8 ms，>50ms 均0，原 reports/program/final.json 同口径 P99 均16.8。纹理像素2533416至2615336，增加81920。60次切换，第5至60次堆10857440至12460028字节。短时观测无法排除长期泄漏，未测高刷与实体触屏。阶段录制与 profile 在以下两个账本修补前完成。

独立审查复现 180 币浮点误差被分成118/62，K20 缺少余数会多发1币。新账本用整数7/20算下降，拒绝缺失余数。旧四格沿用原来舍入。旧版起飞时的分配与旧随机数不回滚。发行包体积警告仍在。经济数值、细分图样均为候选。下一阶段 R02。

修补后 npm run typecheck、npm test 117、npm run build、网格50、5592真实生产坏档保留和首楼132趟七栋还款次周目均通过。完整回归后针对通行与存档另跑双引擎6/6。详见 regression.txt。
