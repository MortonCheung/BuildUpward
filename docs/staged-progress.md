# 第一阶段 · 工程修复
正式分支 experiment/night-20261216。每项提交按 stage/编号 查询。浏览器独占 http://127.0.0.1:5192/，校验 cwd 与 HEAD，默认 1440×900、seed=41、auto 画质、B 表现。

## 01.01 修正运营电梯减速段 · 工程通过

起始 HEAD ff18181666443a545a48e1f69b5d71dbab226fe1。r=.24，积分归一化，未改调度和停站结算。旧版 t=.8 越过 32 层至 33.447，修后 28.711。npm run typecheck、npm test 59/59、STAGE_RECORD=1 npm run test:e2e -- --project chromium -g 01.01 通过。1280×720，final=pair、speed=10、campaign=1，两楼各至少三站，reports/staged/01/stops.webm。实际舒适度待验。下一项 01.02。

## 01.02 自由镜头与操作目标解耦 · 工程通过

起始 HEAD 7ac01de0d4f3178467cd615d6ed687435c72950a。平移门槛 4px，边界余量 12 层，光标锚定、缩放反向、自由视口中心和捕获取消。npm run typecheck、npm test 60/60、Chromium test:e2e 01.02 两项与双楼按下、空格与指针通过，含 CDP touchCancel、离屏空格。reports/staged/01/free.png。触屏真机待验，下一项 01.03。

## 01.03 按时间步平移与按键清理 · 工程通过

起始 HEAD 2142131ee5f04d27b6418dcc0817ec0621497288。实验 660 CSS 像素/秒。npm run typecheck、npm test 61/61，npm run test:e2e -- -g 01.03 双引擎 4/4，含失焦、模拟 visibilitychange、文本录入和拖动接管。reports/staged/01/keys.png。移动速度待试玩。下一 01.04。

## 01.04 常驻楼房表与阶段验收 · 工程通过

起始 HEAD `b3397619ac55f2318b835ada9b479b26a672a825`。桌面常驻平铺，标题只分组。自动构图为双楼视角收窄取景宽度，保留单楼中心。宽度不超过 950 或高度不超过 620 CSS 像素时用单层抽屉，打开时隐藏局部控制，收起后恢复。筛选不切换目标。右栏尺寸、抽屉断点和移动速度待人工确认。

- npm run typecheck、npm test 61/61、npm run build、git diff --check 均通过。
- STAGE_RECORD=1 caffeinate -i npm run test:e2e 完整运行 56 例。首轮 53 通过，2 条 01.04 错误假设 720×450 一定溢出，1 条 Chromium CDP 触摸取消用例在 WebKit 跳过。实测 Chromium 内容与容器同为 221px，720×300 时容器 185px。仅修正测试的溢出前提后，STAGE_RECORD=1 npm run test:e2e -- -g 01.04 双端复跑 2/2 通过。合计 55 通过，1 跳过。真实 Safari、实体触摸及高刷屏手感未测。
- npm run preview -- --host 127.0.0.1 --port 5492 --strictPort --bypass-lock，BU_PREVIEW=http://127.0.0.1:5492/ node tests/campaign.mjs。使用独立 Chromium 加速浏览器时钟，全程真实控件、生产随机种子、默认画质。零金币开局，手动首栋 32 趟，自动接班、跨区、七栋交付、五个债务节点、第二周目装备与刷新成功。1280×720 和 1440×900 七行列表均无溢出。
- 证据在 reports/staged/01，list-1280、list-1440、list-720 为不同视口，all-1280 和 all-1440 为全开放。复测同步更新前三项画面和录像。
- 本阶段提交索引为 7ac01de、2142131、b339761 和本条所在的 stage/01.04。下一步停止开发，等待人工验收与新指令。

## 02.01 镜头坐标解析与按需创建区域背景

起始 HEAD 2d9187f0cadf7d73b14e973ad47c90c49127a747，工程验证通过。npm run typecheck、npm test 62/62、Chromium 02.01 往返通过，独占 5192，1440×900 seed=41 B auto，reports/staged/02/home.png。过渡半宽暂用4层，解锁后返回随阶段末验证。下一 02.02。

## 02.02 分层投影与区域光照

起始 HEAD 4652ca04674f7874fb40729a3978f027a9378e56，工程验证通过。npm run typecheck、npm test 63/63、Chromium 02.02 实录 reports/staged/02/parallax.webm，5192 1280×720 seed41 B auto，远中近 .15/.45/1。场景统计 1714088 纹理像素、101 对象、静止一秒 24 次呈现（包含工人动画，非 GPU 时间）。下一 02.03。

## 02.03 统一世界位置与珠峰山脚施工

起始 HEAD 6e525c1198ec908f1fce288d27fe95424cb118b6，工程验证通过。npm run typecheck、npm test 65/65、build、WORLD_RECORD=1 BU_PREVIEW=http://127.0.0.1:5592/ node tests/campaign.mjs 通过。生产默认种子 1440×900，跨区七楼恢复二周目，reports/staged/02/region-*.png 与 completed.png。首次回住宅发现山体边角串入，西移山体后复测通过。保留楼数 ID 和存档。下一 02.04。

## 02.04 提取工人云层并接入语义纹理

起始 HEAD 41d358663ede84be60e389a926571ee24c7f93e0，工程验证通过。9a56e77 只读获取，见 docs/staged-assets.md。npm run typecheck、npm test 65/65、npm run build、npm run test:e2e -- tests/world.spec.ts 6/6。5192 双端 1440×900 seed41，reports/staged/02 下 quarry/graphite 对照，世界与命中一致。阶段二结束，依用户连续执行指令转 03。

## 03.01 区分普通积累与回弹突破

起始 HEAD 77e96ace1ce598af801acaf3cd8b9856b5fd776c，工程验证通过。npm run typecheck、npm test 67/67。seed41 同楼四趟对照见 reports/staged/03/growth.txt。满程阈值 .8，普通 .25 层，命中另加 1 层，旧在途 gain 原值继续结算。最大可达取整，目标锁定，施工高度取 Top-K 最大，进度取占比。零购买路径放宽测试趟数覆盖全通。下一 03.02。

## 03.02 饱和通行定点账本与双程反馈

起始 HEAD cb72e952e2a0660c9e99e1e9a8340e759855ea20，工程验证通过。npm run typecheck、npm test 68/68、Chromium 03.02 通过。5192 1440×900 seed41 stress36 final=1，reports/staged/03/pass.png。通行10%，下降35%，零入账仅浅色碎光，超高楼四批；旧在途无通行，下一趟生效。提交 fa219a7。下一 03.03。

## 03.03 阶段购买力与旧楼主动策略对照

起始 HEAD fa219a7f34e6e63b97e6c9faa5458a8ffe242831，工程验证通过。npm run typecheck、npm test 69/69、sh tools/stage-economy.sh，固定 seed41 120Hz 实测见 reports/staged/03/economy.md。施工与交付逐阶段×4，通行×2，连击经济上限6，不改显示计数，旧运营/债务和免费保障保留，旧在途 unit=1。首分钟增量回本过快待调，未做最终平衡。下一 03.04。

## 03.04 独立井道扫光领先回弹轿厢

起始 HEAD 716886575f78846103c271a4e49866e87649f3e4，工程验证通过。复用带楼号、趟号、时间、目标的 launch 事件和 flightAge。160ms 内到顶再淡出240ms，短程按上行55%缩短。npm run typecheck、npm test 70/70，Chromium A05 9层低品质与48层自动品质、移动镜头见 reports/staged/03/sweep.webm。下一 03.05。

## 03.05 双向拖尾随连击分层

起始 HEAD 5df82e10ebcfce181a3e4eb59675fbbdd8cc33bc，工程验证通过。沿用六条速度线与双向裁剪，热度 10 连封顶，低品质两条。npm run typecheck、npm test 70/70、Chromium 03.05 连续10次命中后停稳归零，1280×720 speed3，reports/staged/03/trails.webm。下一 03.06。

## 03.06 自动突破、接班估算与自愿投资

起始 HEAD a15ca0d762175f9c2b472b2853a0c87b3d79a72e，工程验证通过。typecheck、npm test 71/71、build、5592 生产 campaign.mjs 通过，reports/staged/03/invest.png 和 automation.md。自动判定加0.5层，仅自动落地时检查投资，默认关，保护已到期金额和自设保留额。下一 03.07。

## 03.07 后期能力入口与深空进度计划

起始 HEAD 52ce2d316d78ce9bc7808575d30d976ce83d0e29，工程验证通过。npm run typecheck、npm test 72/72、build、5592 生产 campaign.mjs 首栋116趟、主线接班、深空停工再派、投资切换、二周目恢复通过。实验每25%落地停工，按阶段提示，解锁模拟秒见 automation.md。下一 03.08。

## 03.08 实验天赋分流与已选旧能力兼容

起始 HEAD 7f770665daf2b7377b3ad5d9fb2ae29013ff1ba8，工程验证通过。typecheck、npm test 73/73、Chromium 真实交付选择通过。见 reports/staged/03/choices.md。生产关闭，开发 draft=1，已选旧项继续生效。下一 03.09。

## 03.09 只读奖励快照和幂等展示回调

起始 HEAD e90573e49b315a0de23e1d360b2b33d44b6e6dd6，工程验证通过。见 docs/reward-adapter.md。npm run typecheck、npm test 74/74、build、5192 双浏览器 mechanics.spec.ts 4/4、B07 与真实交付 4/4、5592 生产完整流程通过。未接入独立扭蛋或收藏存档。第三阶段结束，转 04。

## 04.01 居民区日光和分层街景

起始 HEAD 5dbea086f82cb500ee8f9bba053eb4f33ee6dad0，工程验证通过。home.sun/tree/mid 独立缓存，远中近 0.15/0.45/1，树冠 40×64 亮面朝左，街道按地表循环。day/far/near，主动放大后可观察楼顶局部。npm run typecheck、npm test 74/74、EVIDENCE=1 npm run test:e2e -- --project chromium -g 04.01 通过。5192 开发版 1440×900 seed41 自动品质 B，证据 reports/staged/04/。下一项 04.02。

## 04.02 钢架砖墙玻璃与施工设备

起始 HEAD 25556be3c1e00484b8eeaf00850014d1153f4437，工程验证通过。保留工人动作及区间 LOD，增加可换吊钩和警示纹，基础组件共享。empty 开发空场、start 新开、half 18层半施工、roof 36层末趟前。npm run typecheck、npm test 74/74、EVIDENCE=1 npm run test:e2e -- --project chromium -g 04.02 通过。5192 开发版 1440×900 seed41 自动品质 B，证据 reports/staged/04/。下一项 04.03。

## 04.03 分层金币及回弹窗口结束反馈

起始 HEAD c0f69e516cabe4c41b4bfc5a92cba7fa8de32dc4，工程验证通过。action.webm、coil/sweep/pass。通行粒子约四成，晚按区珊瑚描边，不改判定。修复 Pixi Graphics 加子项警告。初测定位器轮询错过短窗口，改按动画帧读取。npm run typecheck、npm test 74/74、EVIDENCE=1 npm run test:e2e -- --project chromium -g 04.03 通过。5192 开发版 1440×900 seed41 自动品质 B，证据 reports/staged/04/。下一项 04.04。

## 04.04 居民窗饰缓存与通电运营

起始 HEAD b3abdf9567bbabe378aad3ea673bbe096bf85cc1，工程验证通过。service.webm、lights/finish/stop。18层末趟、入账、召回、手动再运营。第二栋冷色，稳定窗饰只在构图变化时排布。npm run typecheck、npm test 74/74、EVIDENCE=1 npm run test:e2e -- --project chromium -g 04.04 通过。5192 开发版 1440×900 seed41 自动品质 B，证据 reports/staged/04/。下一项 04.05。

## 04.05 蓝墨与暖金 HUD 和停站双音

起始 HEAD 52723b10e2d36396d7bb1fdeb5baf40111f5d4a9，工程验证通过。hud1440/960/390，修复运营中错误下拉提示，通行音量 55%，停站双音。音量静音与离线混音一并 3/3，audio.json。未主观试听。npm run typecheck、npm test 74/74、EVIDENCE=1 npm run test:e2e -- --project chromium -g 04.05 通过。5192 开发版 1440×900 seed41 自动品质 B，证据 reports/staged/04/。下一项 04.06。

## 04.06 惊喜开壳与可跳过的奖励卡面

起始 HEAD fb0c34d081be989f596e18eb018647b4c4cbde7e，工程验证通过。复用范围见 docs/staged-assets.md。typecheck、npm test 74/74、build 通过，5192 双引擎 -g "B07|04.0|01.01" 14/14，避开井道后 B07 复跑 2/2。HOME_FILM=reports/staged/04 BU_PREVIEW=http://127.0.0.1:5592/ node tests/campaign.mjs 生产无种子 1440×900 自动品质，home.webm 和 card.png。主包超 500kB 警告。第四阶段工程通过，视觉与听感待人工验收。按最新指令继续 05。

## 05.01 旧趟迁移与损坏存档保护

起始 HEAD 3f5d8619210e05a12152ed30f89b932a575576ec，工程验证通过。git archive ff18181 src/core 隔离编译并取七栋首趟 0.5 秒快照，对照原版再过 3 秒余额和 Top-K；另有 16fcc1b 双楼样本。schemaVersion 1 支持 1/2/4/7 栋，未穷举历史组合。生产空串原被当成新档，现拒绝并保留，补缺周目带装备校验。npm run typecheck、npm test 76/76、npm run build，BU_PREVIEW=http://127.0.0.1:5592/ 分别 node tests/storage.mjs 和 tests/campaign.mjs，独立 Chromium 无调试入口，三类坏档两读保留，正常零余额不判定 116 趟到七楼全交付再周目，见 reports/staged/05/save.txt。下一 05.02。

## 05.02 全流程视口与逐帧运营验收

起始 HEAD 4a56096c304da6d85d24ef022b61ab529fa9218e，工程验证通过。npm run test:e2e 原集 75 通过 1 WebKit CDP 跳过，新增 05.02 双引擎 2/2，typecheck、npm test 76、build 通过。逐帧记录见 reports/staged/05 双 JSON，实录 04/home.webm 2.96 秒起每 80ms 检查扫光，VISIT=1 生产 5592 加速到七栋后新页面原速 visit.webm。下一周目移到左下，窄屏债务换行，复查 wide/narrow。后续按新程序包接续，05.03/04 合入 P07/P08。
