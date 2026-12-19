# 向上施工 · Build Upward

macOS 双击根目录的 [一键启动.command](一键启动.command) 即可构建并打开生产版。保留终端窗口，按 Control+C 停止。默认使用 5592，端口冲突时备用地址使用独立存档。

双击 [一键重启.command](一键重启.command) 会先构建，再核对并重启上次启动的本项目服务，保留原端口。服务未运行时直接启动。建议先关闭旧游戏标签页，避免同时写入同一存档。

[本轮交接报告](docs/revision-20261217/handover.md) · [程序交接与验收](docs/program-P08-report.md)

五阶段七栋楼交互白模。生产构建保存在当前浏览器，开发版默认刷新重置，隐藏标签页暂停。建议使用近期 Node 22.12+ 或 24+。首次安装运行 `npm ci`，已有依赖直接运行以下命令。

```sh
npm run dev
```

打开 [本地工地](http://127.0.0.1:5191/)。端口被占用时服务会退出。自动化独占 5192，并核对工作树的 HTML 标识。

## 本地生产试玩

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 5592 --strictPort
```

打开 [生产白模](http://127.0.0.1:5592/)。构建需在 Git 工作树执行以写入版本标识。构建后可只复制 dist 目录，断网环境在其父目录执行下列命令，使用同一网址。浏览器不支持直接双击模块入口。

```sh
python3 -m http.server 5592 --bind 127.0.0.1 --directory dist
```

生产进度按浏览器与地址隔离。左下混音设置可以导出、导入同环境 JSON 或确认重置。当前键 bu-main，首次覆盖前备份 .original，自动滚动 .backup，显式替换前 .beforeReplace。损坏记录保留并提供原文导出。更换端口前请先导出。开发版 [实验面板](http://127.0.0.1:5191/?lab=1) 使用 bu-lab 独立键，带 campaign=1 才持续保存。面板打开时暂停，配置应用为新局。详见 [实验预设](docs/program-P07-report.md)、[程序记录](docs/program-progress.md)、[实测](docs/program-performance.md)。

桌面封装待定。后续可比较自带运行时的包体成本和系统 WebView 的跨平台一致性，目前只交付静态网页。

## 试玩路线

- 按住轿厢向下拖，或按住空格。松开发射，回落看到青绿色框内出现填色时按一次空格或点底座。提前命中会等到接触再回弹，持续按住无法续连。
- 空白处按住左键或中键拖动，或按 WASD、方向键自由观察。滚轮以光标为中心缩放。离屏后空格仍操作原楼。按 R 恢复自动构图，点击建筑或右侧楼房表切换目标。桌面列表常驻，窄屏使用右下抽屉。给一栋楼派施工队，再到另一栋手动施工。收回或调动时旧趟会先完成。
- 左侧三项技能全局共用，下一趟生效。每楼独立成长。所有楼层饱和后下行通电，交付一次并开放对应升级上限，之后运营电梯实际停稳发放收益。

- 「世界」远看五阶段，「楼房表」筛选和聚焦。队伍按钮切换待派遣队伍，「接班」在关闭、主线、最快竣工、预估产出之间循环。撤回保留手动控制，重新派遣解除保留。
- 债务在区域交付时到期，左上可手动还款。施工每跨四分之一进度可免费翻牌一次。周目结束前可领完本局惊喜，选择至多两件遗物进入下一局。未用机会随本局结束清空。
- 灰框预告不消耗尝试，青绿框开始判定。上升与下降沿途发放普通金币。空中可单独下压弹簧。
- 见 [整合检查点](docs/integration-progress.md) 与 [本轮证据](reports/integration/)。数值均为实验配置，节点、装备和翻牌分别见 src/core/debt.ts、relics.ts、surprise.ts。

## 本轮体验修复

- 每趟下降只有一次回弹机会。「准备回弹」是预告，等框内填色或「点击回弹」再按。提前失败后仍保留普通收益。
- 开发环境可在飞行时预约施工队，已确认的命中保留奖励并在触底后交接。生产构建交付第一、二栋后依次开放两支队伍，禁用调试参数。
- [多楼操作实验](http://127.0.0.1:5191/?multi=1) 中直接拖动可见轿厢，空格跟随最近操作楼，K 锁定或解锁。自由观察时目标离屏仍保留键盘锁定。
- [每层三次施工](http://127.0.0.1:5191/?work=3) 便于比较局部金币喷发。交付完成后运营电梯自动往返，可在底座停站时手动操作。
- [修复记录](docs/fix-progress.md) 与 [上轮录像](reports/fix/)。

## 调试和验证

开发服务中 Shift+F 切换克制 A 与强化 B。默认 B 保留更明显的压缩、突破和金币节拍。可对照 [A](http://127.0.0.1:5191/?feel=A&seed=41) 与 [B](http://127.0.0.1:5191/?feel=B&seed=41)。[高速交付](http://127.0.0.1:5191/?stress=36&final=1&speed=10)、[替换皮肤](http://127.0.0.1:5191/?skin=graphite)、[百万层](http://127.0.0.1:5191/?stress=1000000) 为测试入口。可加 zoom=direct、quality=low 或 high、share=0。测试入口不代表正式成长限制。

| 位置 | 调整内容 |
|---|---|
| src/core/config.ts、game.ts、construction.ts | 测试参数、调度、收益、Top-K |
| src/core/motion.ts、camera.ts | 运动曲线、投影、楼距、构图和拖距 |
| src/input.ts、clock.ts、surface.ts | 蓄力、时间戳、点击区域 |
| src/scene.ts、render/ | 分辨率、共享纹理、工地、冲击、奖励池 |
| src/Hud.tsx、hud.css、prompt.ts | 全局与局部操作、提示 |
| src/audio.ts、render/catalog.ts | 合成声音、混音、替换素材 |

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run preview -- --host 127.0.0.1 --port 5592 --strictPort
# 独立执行本轮实录，Playwright 自动启动开发服务
BU_RECORD=1 npm run test:e2e -- --project chromium tests/fix.spec.ts
```

若浏览器未安装先运行 `npm run test:e2e:install`。参阅 [施工记录](docs/night-progress.md)、[决策](docs/night-decisions.md)、[替换资源](docs/site-review.md)、[性能实测](reports/night-performance.md) 和 [无声录像](reports/clips/)。

## 夜间成长实验

[两阶段试玩](http://127.0.0.1:5191/?districts=2&draft=1&seed=41) 从住宅开始。两栋交付解锁商务区，可随时返回。用 [住宅末趟](http://127.0.0.1:5191/?districts=2&draft=1&final=pair&seed=41) 快速验证，给一栋派施工队，另一栋满蓄。待选天赋可切楼后再选，选择后该楼开始运营。

- `districts=2` 和 `draft=1` 分别启用商务区与天赋候选，默认走五阶段。别和单楼压力参数混用。
- `talent=finisher`、`talent=momentum`、`talent=relay` 可重复传入不同候选。触发参数与技术适配见 src/core/effects.ts。只提供三种候选，可选数量随已获得天赋减少。
- `node tools/night-replay.mjs` 用相同指令时点复放 8 组策略，核对步长、交付和金币。内核检查点通过 Game.checkpoint() 导出和 Game.restore(text) 还原。生产版自动写入本地 bu-main，开发版 campaign 按参数分库。
- 无声实录包括 [A](reports/clips/A.webm)、[B](reports/clips/B.webm)、[通电](reports/clips/delivery.webm)、[并行建设](reports/clips/district.webm)、[解锁与返回](reports/clips/expansion.webm)。声音请直接在游戏中试听。

## 生产全程验证

在当前 HEAD 运行下列命令，另开终端运行 `node tests/campaign.mjs`。脚本校验构建标记，用隔离浏览器和加速时钟操作实际界面。开发版可用 `?campaign=1&crew=locked` 单独测试持久化和队伍延迟开放。

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 5592 --strictPort
```

镜头可用 R、数字 0 或「复位」恢复当前视图。方向键平移不切换操作目标。
