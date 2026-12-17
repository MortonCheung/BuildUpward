
## P02.01 隔离实验入口

起点 1ac9125，终点见 git log --grep=^program/P02.01。文件 src/lab.ts,src/main.tsx,tests/program.spec.ts。

基准 2d9187f 后已完成旧阶段 2–4 和 05.01/02。开发 ?lab=1&stage=4&coins=0&seed=41&speed=3，site 从0起且优先，顺序交付后恢复校验。__bu.config 和 reset 仅当前实验键，重置阻断卸载回写。typecheck、npm test 76、test:e2e -g P02.01 双引擎2、build、生产 storage.mjs 均通过。坏档保留且无法进入控制台桥。下一 P02.02。

## P02.02 复核 统一环境

起点 396c3eb，终点见 git log --grep=^program/P02.02。文件 。

已有等效实现，跳过重复开发。4652ca0、6e525c1，environment.ts 按相机中心选择，regions.ts 相邻归一，scene.ts 单独地形。05.02 双浏览器 world.spec.ts 及实录 visit.webm 通过。证据见 docs/staged-progress.md。下一 3。

## P02.03 验证七站逐楼聚焦

起点 2090e1a，终点见 git log --grep=^program/P02.03。文件 reports/staged/05/narrow.png,reports/staged/05/side.png,reports/staged/05/visit.webm,reports/staged/05/visit0.png,reports/staged/05/visit1.png,reports/staged/05/visit2.png,reports/staged/05/visit3.png,reports/staged/05/visit4.png,reports/staged/05/visit5.png,reports/staged/05/visit6.png,reports/staged/05/wide.png,tests/campaign.mjs。

41d3586 坐标见 src/core/config.ts positions 和 elevations，站4由0至72层，峰顶向右16。typecheck、npm test 76、build、VISIT=1 5592 campaign.mjs 生产七次楼表聚焦通过。reports/staged/05/visit0–6 与 visit.webm。布局待试玩。下一 P02.04。

## P02.04 复核 资源替换契约

起点 be184c0，终点见 git log --grep=^program/P02.04。文件 。

已有等效实现，跳过重复开发。77e96ac 与 docs/staged-assets.md；catalog.ts 解码成功才清画布，scene.ts 统一销毁。tests/world.spec.ts 两皮肤命中及收益对照双引擎通过，失败回退仅代码核查，长期泄漏留 P08。证据见 docs/staged-progress.md。下一 5。

## P02.05 世界回归与阶段报告

起点 9be898e，终点见 git log --grep=^program/P02.05。文件 docs/program-P02-report.md。

见 docs/program-P02-report.md。下一 P03。

## P03.01 金币事件标识及渠道总额

起点 b541baf，终点见 git log --grep=^program/P03.01。文件 src/core/game.ts,src/feedback.ts,tests/program.test.ts。

原事件增加周目序号、方向，惊喜走同一入口，旧档累计从恢复起算，保留65比35。npm run typecheck、npm test 77 通过。下一 P03.02。

## P03.02 补验多重施工的饱和通行收益

起点 a4f86e0，终点见 git log --grep=^program/P03.02。文件 tests/program.test.ts。

沿用 fa219a7 的前缀和与补差。人工、自动、回弹跨恢复比较。npm run typecheck、npm test 78 通过。下一 P03.03。

## P03.03 可选陡峭曲线与收益差值

起点 33a2908，终点见 git log --grep=^program/P03.03。文件 reports/program/curves.json,src/core/config.ts,src/core/game.ts,src/lab.ts,tests/program.test.ts,tools/curves.cjs,tools/program.sh。

sh tools/program.sh curves 输出 reports/program/curves.json。lab=1&curve=steep 试验 5 倍递增，对照默认4倍。首分钟各区普通均超过此前完工楼满级连击样本。lucky 独立记领奖，未穷举最优策略，seconds 按均速估算。npm run typecheck、npm test 79 通过。下一 P03.04。

## P03.04 三种手动突破方案

起点 5a0eee7，终点见 git log --grep=^program/P03.04。文件 src/Hud.tsx,src/core/config.ts,src/core/game.ts,src/lab.ts,tests/program.test.ts。

默认 A 四趟，lab=1&growth=B 普通不增长，每级力度8保证满级可达88；C 八趟。自动独立。零余额不判定三种均通七栋，B 需购买力度。npm run typecheck、npm test 80 通过。下一 P03.05。

## P03.05 复核 独立井道扫光与双向拖尾

起点 6e1238f，终点见 git log --grep=^program/P03.05。文件 。

已有等效实现，跳过重复开发。5df82e1、a15ca0d、1ac9125。05.02 实际逐帧读取两个引擎 hit、ops，见 reports/staged/05；04/action.webm。飞行快照和寿命为唯一依据，非物理高刷实测。证据见 docs/staged-progress.md。下一 6。

## P03.06 核心循环软锁检查

起点 1df00c5，终点见 git log --grep=^program/P03.06。文件 docs/program-P03-report.md,tests/program.test.ts。

01 统一入账，02 饱和复验，03 双曲线，04 三种突破，05 复用扫光，06 交叉回归。npm run typecheck、npm test 81、build 和 5592 生产 campaign.mjs 通过。seed41 六组合短程、连续判定、后台、回旧楼均有产出，三种突破无判定七楼可达。/?lab=1&growth=B&curve=steep 为候选，数值待试玩。下一 P04。

## P04.01 满载撤回与手动接管

起点 feb59ad，终点见 git log --grep=^program/P04.01。文件 tests/program.test.ts。

assign 和 intent 维持一队一楼，撤回不打断旧趟，空闲可立即接管。无招募费用。npm run typecheck、npm test 82 通过。下一 P04.02。

## P04.02 自动生产计划快照

起点 953abfb，终点见 git log --grep=^program/P04.02。文件 src/core/game.ts,tests/program.test.ts。

将已有频率、成长、覆盖、上限、分成归入 crewPlan。60/144Hz 与整分钟推进对照，无幽灵结算。首分钟收入见 reports/program/curves.json。npm run typecheck、npm test 83 通过。下一 P04.03。

## P04.03 可选有序接班白名单

起点 a38151d，终点见 git log --grep=^program/P04.03。文件 src/core/game.ts,src/lab.ts,tests/program.test.ts。

lab=1&queue=1,0&cross=0 限第一队当前实验区，仍需开启接班。空白名单待命，手动可覆盖。只选已开放楼，跨刷新保留。npm run typecheck、npm test 84 通过。下一 P04.04。

## P04.04 自动投资显式备选和最近交易

起点 2049324，终点见 git log --grep=^program/P04.04。文件 src/Hud.tsx,src/core/game.ts,src/main.tsx,tests/program.test.ts。

主项不可买时仅检查指定备选，默认关，沿用 buy 与到期债务、额外保留底线。最近一笔为会话显示。npm run typecheck、npm test 85 通过。下一 P04.05。

## P04.05 五区授权表与单次协作实验

起点 1d594a4，终点见 git log --grep=^program/P04.05。文件 src/core/config.ts,src/core/game.ts,src/lab.ts,tests/program.test.ts。

配置 abilities，authorized 按交付数。lab=1&coop=1 七栋交付后深空首次停稳额外1金，同一事件结算一次，默认关。npm run typecheck、npm test 86 通过。下一 P04.06。

## P04.06 自动化等时模拟

起点 00fd898，终点见 git log --grep=^program/P04.06。文件 docs/program-P04-report.md,reports/program/crew.json,tools/crew.cjs。

01 双队撤回，02 自动快照，03 队列，04 投资备选，05 授权及协作，06 模拟通过。sh tools/program.sh crew 见 reports/program/crew.json，seed41 商务区起三策略各含纯自动和第四楼手动连击，60秒与900秒，六组均完工，闲时含完工等待。npm run typecheck、npm test 86、build、5592 生产 campaign.mjs 通过。/?lab=1&stage=4&coop=1，协作及策略偏好待试玩。下一 P05。

## P05.01 稳定效果注册与顺序

起点 138dfdd，终点见 git log --grep=^program/P05.01。文件 src/core/effects.ts,src/core/game.ts,tests/program.test.ts。

装备修正依次加乘覆盖，天赋仅在命中、失误或交付触发，不递归；重复去重，未知存档 ID 拒绝。沿用旧效果。npm run typecheck、npm test 87 通过。下一 P05.02。

## P05.02 天赋快照及原子放弃

起点 3812d75，终点见 git log --grep=^program/P05.02。文件 src/Hud.tsx,src/core/game.ts,src/main.tsx,tests/program.test.ts。

draft=1 复用现有三种候选，不另扩池。并发候选按快照去除已选项，跨楼可返回，选择和放弃立即保存。双引擎真实交付2通过。npm run typecheck、npm test 88 通过。下一 P05.03。

## P05.03 遗物来源和类型校验

起点 88fd84f，终点见 git log --grep=^program/P05.03。文件 src/core/game.ts,src/core/relics.ts,tests/program.test.ts。

沿用两槽、独立收藏及预装备。拒绝数组伪装字符串或未知 ID，原文保留。npm run typecheck、npm test 89 通过。下一 P05.04。

## P05.04 惊喜来源队列与固定奖额

起点 24db4d7，终点见 git log --grep=^program/P05.04。文件 src/core/game.ts,src/core/surprise.ts,tests/program.test.ts。

每个资格记录楼号，揭晓锁定实际金额，旧来源未知记 -1。余额与领取记录保存在同一存档，跨周目清空局内机会。npm run typecheck、npm test 90 通过。下一 P05.05。

## P05.05 只读展示项及资源键

起点 1062e02，终点见 git log --grep=^program/P05.05。文件 src/Hud.tsx,src/core/game.ts,src/core/presentation.ts,tests/program.test.ts。

沿用 rewardView、choiceView 和回调，奖励候选使用冻结 options，资源缺失仍有文字。未增加正式资产。npm run typecheck、npm test 91 通过。下一 P05.06。

## P05.06 效果及跨周目奖励矩阵

起点 5824042，终点见 git log --grep=^program/P05.06。文件 docs/program-P05-report.md,tests/program.test.ts。

01 注册，02 快照，03 收藏，04 惊喜，05 展示，06 边界种子回归通过。npm run typecheck、npm test 92、build、双浏览器 B07 与真实交付 4/4。/?draft=1&final=1。下列池及触发均待确认，局内天赋不继承，装备仅预选两件。下一 P06。

|效果|触发和指标|上限|
|---|---|---|
|动能、压轴、旧装置|真人二连增长、三击追加覆盖、独立随机追加覆盖|每项每次至多一次，不额外发普通收益|
|接力、旧保险|交付后下一楼成长、失误保连|每楼一次、每局一次|
|安全帽、怀表、图纸|发射时力度、速度、成长加一|同 ID 不叠加|
|惊喜|进度四分点，揭晓固定金额|每资格只兑一次|

## P06.01 规范债务节点并显示已还金额

起点 fed88c9，终点见 git log --grep=^program/P06.01。文件 src/Hud.tsx,src/core/debt.ts,tests/program.test.ts。

仅里程碑记账，提前支付不透支，拒绝重复或伪造节点格式，无托管和时间息。npm run typecheck、npm test 93 通过。下一 P06.02。

## P06.02 楼表显示必建数与验收凭证

起点 fe755cc，终点见 git log --grep=^program/P06.02。文件 src/Hud.tsx,tests/program.test.ts。

沿用七栋五区，天赋可放弃，通关无还债门槛。无额外可选楼。npm run typecheck、npm test 94 通过。下一 P06.03。

## P06.03 周目重开边界

起点 fc361c0，终点见 git log --grep=^program/P06.03。文件 src/Hud.tsx,src/core/game.ts,tests/program.test.ts。

保留收藏、债务及实验配置，装备来自预选，重开清空天赋、施工、队伍、金币和未领取机会；新种子由上轮种子和轮数派生。三次取消及刷新确认一致。npm run typecheck、npm test 95 通过。下一 P06.04。

## P06.04 本地导入导出与版本备份

起点 02dde79，终点见 git log --grep=^program/P06.04。文件 src/Hud.tsx,src/core/game.ts,src/main.tsx,src/storage.ts,tests/program.spec.ts,tests/program.test.ts。

schema1 兼容旧站点，新增 siteId、channel 和 revision2。混音设置内导入导出及重置，拒绝跨环境文件。首次写入前 original、轮转 backup、显式替换 beforeReplace。坏档仅可导出，配额异常明确提示。build、storage.mjs 三项与双引擎 P06.04 2 项通过。npm run typecheck、npm test 96 通过。下一 P06.05。

## P06.05 生产主线还款及次周目验证

起点 9eefe22，终点见 git log --grep=^program/P06.05。文件 docs/program-P06-report.md,reports/program/production.txt,tests/campaign.mjs。

01 债务，02 凭证，03 继承，04 存档，05 主线均通过。npm run typecheck、npm test 96、build、BU_PREVIEW=http://127.0.0.1:5592/ node tests/campaign.mjs，生产浏览器时间加速，以真实控件首楼手动116趟，不做判定，接班完成七栋，还清10000、刷新、预装备安全帽开启次周目再刷新。见 reports/program/production.txt。实验仅核心模拟，0 和 4294967295 边界另测、seed41 三方案。旧楼满载时可主动撤队。试玩从 / 开始，债务结局和局内未领取机会是否继承待定。下一 P07。

## P07.01 开发实验面板与配置校验

起点 70cd2f8，终点见 git log --grep=^program/P07.01。文件 src/lab.ts,src/labPanel.ts,src/main.tsx,tests/program.spec.ts,tests/program.test.ts。

/?lab=1 左上实验，v1 配置校验导入、导出、默认值，应用新局；遗物为模拟次周目，正式构建不含入口。build 与双引擎面板 2/2。npm run typecheck、npm test 97 通过。下一 P07.02。

## P07.02 有界收益分析和导出

起点 3bef722，终点见 git log --grep=^program/P07.02。文件 src/analysis.ts,src/labPanel.ts,src/main.tsx,tests/program.test.ts。

实验面板本页统计，刷新清零。按模拟时间事件计数，少于10秒不推算分钟收益；支出以收支差反算。9000秒跨楼汇总验证。npm run typecheck、npm test 98 通过。下一 P07.03。

## P07.03 复用 Game 的有界策略模拟

起点 6d59d9a，终点见 git log --grep=^program/P07.03。文件 reports/program/simulation.json,src/simulate.ts,tests/program.test.ts,tools/sim.sh,tools/simulate.cjs。

sh tools/sim.sh 三周目通过，REPLAY 传 JSON。60/144Hz 比较七楼趟次，普通首楼116与生产一致，精确重复和极短限时停机通过。reports/program/simulation.json，策略不能代表真人。npm run typecheck、npm test 99 通过。下一 P07.04。

## P07.04 五十组限步软锁扫描

起点 b088e03，终点见 git log --grep=^program/P07.04。文件 reports/program/grid.json,src/core/game.ts,src/simulate.ts,tests/program.test.ts,tools/grid.cjs。

sh tools/sim.sh grid，基于 b088e03 及本提交，41/217 两种子五策略五组参数，50/50 完工。wait 是未能购买的3秒槽位，farmIncome 为额外一分钟，通行比仅模拟器重放时注入。非完整笛卡尔积。npm run typecheck、npm test 100 通过。下一 P07.05。

## P07.05 十个跨阶段预设与恢复

起点 11fc1d8，终点见 git log --grep=^program/P07.05。文件 docs/program-P07-report.md,src/lab.ts,src/labPanel.ts,tests/program.spec.ts。

01 实验配置，02 本地统计，03 模拟器，04 网格，05 预设通过。npm run typecheck、npm test 100、build、test:e2e -g P07.05 双引擎 2/2。正式入口 / 无参数。开发 npm run dev 访问 /?lab=1 左上实验，选择链接进入 seed41 独立持久键。刷新恢复，__bu.reset() 只清当前实验。面板应用为新局，不恢复原预设。下一 P08。

|预设|核对|
|---|---|
|基线|首栋前施工队锁定|
|商务区、珠峰、月球、深空|楼表凭证、免费满力弹射及右侧施工状态|
|无判定|B 模式先买力度，观察满蓄上限|
|饱和前缀|满力末趟上下行及通电|
|自动投资|月球派队，选择项目，保留金额|
|奖励待领|刷新、领取、关闭，核对一次入账|
|次周目|模拟安全帽已装备，核对力度|

突破、曲线、协作、卡池与装备候选均待人工比较。统计需展开实验面板，刷新清零。模拟与复现见 reports/program，sh tools/sim.sh grid。

## P08.01 运行采样、裁剪与销毁

起点 dfa0871，终点见 git log --grep=^program/P08.01。文件 docs/program-performance.md,reports/program/after.json,reports/program/before.json,reports/program/switch.json,src/core/game.ts,src/main.tsx,tests/profile.spec.ts,tests/program.spec.ts。

docs/program-performance.md 含前后实测与限制，P99 16.8ms。60次切换堆仍增约1.44 MiB，未证实收敛。独审后补异步清理，修复实验配置导入新增后测试选择器歧义。Chromium 离屏和导入复跑2通过。npm run typecheck、npm test 100 通过。下一 P08.02。

## P08.02 实验面板输入接管与模拟暂停

起点 f514caa，终点见 git log --grep=^program/P08.02。文件 src/labPanel.ts,src/main.tsx,tests/program.spec.ts。

复现蓄力中开面板松键额外飞行1次，现打开取消输入并暂停时钟，Esc 恢复。双引擎关键路径15通过，WebKit CDP跳过，触屏和Safari真机未测。npm run typecheck、npm test 100 通过。下一 P08.03。

## P08.03 可移植静态构建与离线试玩

起点 80cbd62，终点见 git log --grep=^program/P08.03。文件 README.md,tests/campaign.mjs,vite.config.ts。

临时目录 npm ci --offline --ignore-scripts --no-audit --no-fund 成功93包。相对路径 build、5592 production storage.mjs 及完整 campaign.mjs 通过，未观察外部请求。README 说明本机启动、导出和限制。主包大于500kB。npm run typecheck、npm test 100 通过。下一 P08.04。

## P08.04 综合回归与缺陷清单

起点 8cf7036。src/core/game.ts、src/lab.ts、src/storage.ts、tests/program.test.ts 修复末趟预约坏档、周目实验生成顺序和正式导入隔离。复现 3 条失败后全部修复。npm run typecheck、npm test 103、build、模拟 50、生产存档和七栋周目通过。全量浏览器 89 通过 3 跳过，修复后相关 8 条通过。命令、未测设备、证据见 docs/program-regression.md 和 reports/program/{regression.txt,final.json,switch-final.json}。下一 P08.05。

## P08.05 最终交接与后续美术边界

起点 4a5d53f，终点见下方索引。README.md 统一端口与天赋入口，tests/migration.test.ts 补旧档文件迁移。npm run typecheck 和 npm test 104 通过。docs/program-P08-report.md 汇总生产演练、存档、实验及资源替换要求。无后续阶段，等待真人验收。

## 程序专项提交索引

|专项|起点|终点|
|---|---|---|
| P02.01 | 1ac9125 | 396c3eb |
| P02.02 | 396c3eb | 2090e1a |
| P02.03 | 2090e1a | be184c0 |
| P02.04 | be184c0 | 9be898e |
| P02.05 | 9be898e | b541baf |
| P03.01 | b541baf | a4f86e0 |
| P03.02 | a4f86e0 | 33a2908 |
| P03.03 | 33a2908 | 5a0eee7 |
| P03.04 | 5a0eee7 | 6e1238f |
| P03.05 | 6e1238f | 1df00c5 |
| P03.06 | 1df00c5 | feb59ad |
| P04.01 | feb59ad | 953abfb |
| P04.02 | 953abfb | a38151d |
| P04.03 | a38151d | 2049324 |
| P04.04 | 2049324 | 1d594a4 |
| P04.05 | 1d594a4 | 00fd898 |
| P04.06 | 00fd898 | 138dfdd |
| P05.01 | 138dfdd | 3812d75 |
| P05.02 | 3812d75 | 88fd84f |
| P05.03 | 88fd84f | 24db4d7 |
| P05.04 | 24db4d7 | 1062e02 |
| P05.05 | 1062e02 | 5824042 |
| P05.06 | 5824042 | fed88c9 |
| P06.01 | fed88c9 | fe755cc |
| P06.02 | fe755cc | fc361c0 |
| P06.03 | fc361c0 | 02dde79 |
| P06.04 | 02dde79 | 9eefe22 |
| P06.05 | 9eefe22 | 70cd2f8 |
| P07.01 | 70cd2f8 | 3bef722 |
| P07.02 | 3bef722 | 6d59d9a |
| P07.03 | 6d59d9a | b088e03 |
| P07.04 | b088e03 | 11fc1d8 |
| P07.05 | 11fc1d8 | dfa0871 |
| P08.01 | dfa0871 | f514caa |
| P08.02 | f514caa | 80cbd62 |
| P08.03 | 80cbd62 | 8cf7036 |
| P08.04 | 8cf7036 | 4a5d53f |
| P08.05 | 4a5d53f | 9efc6fc |
