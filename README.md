# 向上施工 · BuildUpward V0.0.4-explore

> **超前玩法实验版**：在 V0.0.3 施工手感之上，打通五阶段、技能、施工队、运营、天赋、遗物、债务、周目与结局。所有数值与系统均为探索方案，不是正式策划定稿。正式手感主线由 Codex 负责，本分支不合并正式分支、不主动推远端。

## 试玩入口（实验版）

```sh
export PATH="$HOME/.trae-cn/binaries/node/versions/26.14.0/bin:$PATH"
npm run dev -- --port 5190 --strictPort
```

打开 http://127.0.0.1:5190/ ：

- **正常 preview**：主菜单“开始新施工”，完整五阶段与假/真结局；楼层和成本已缩短，用于验证系统而非正式时长。
- **常规数值候选**：更接近原策划的高楼与成本，可用模拟比较节奏。
- **Lab 实验台**：主菜单右侧 13 个预设，直接体验多队自动化、天赋队列、债务 A/B/无债、珠峰、月球、深空、周目继承、真结局与真实策略模拟。Lab 使用独立存档并永久标记“实验档”。
- 存档前缀 `bup-explore`，与正式项目隔离；自动保存 + 双版本备份，支持导出/导入。

操作不变：鼠标拖电梯或空格蓄力/松手发射，落地前点底座/空格 QTE；滚轮缩放，0 复位。弹窗期间逻辑暂停。

## 验证与模拟

```sh
npm test                    # 33 项单元测试
npx playwright test         # Chromium + WebKit 各 12 项（先停掉占用 5190 的手动服务）
npm run build
npx tsx tools/sim.ts        # 真实核心的单策略通关日志
npx tsx tools/balance.ts    # preview/standard × 3 策略 × 5 seeds
```

模块完成度、已知问题与待拍板项见 [docs/explore-progress.md](docs/explore-progress.md)。

---

# V0.0.3 说明（旧）

弹簧电梯增量施工白模。**鼠标**：按住黄色电梯向下拖蓄力，松手弹射；回落时等底座亮框点击弹簧井 QTE。**键盘**：空格长按蓄力、松手弹射、QTE 窗口内按空格判定。**镜头**：滚轮/捏合连续缩放（L1 单楼 ↔ L2 建筑群），点击建筑聚焦，0 或双击复位。刷新页面会重置游戏。

## 本地运行

本机已备好依赖。在 BuildUpward 目录执行以下命令，然后打开 [本机试玩页](http://127.0.0.1:5186/)。

```sh
export PATH="$HOME/.trae-cn/binaries/node/versions/26.14.0/bin:$PATH"
npm run dev
```

第一行用于本机终端找不到 npm 或默认 Node 无法加载原生模块的情况。其他环境使用带 npm 的 Node.js 即可（实测 Node 26.14.0，旧记录 Node 22/24 亦可）。全新检出先执行一次 `npm ci`。本机 5173 已占用，因此默认使用 5186。若端口被占用，以 Vite 输出为准。

```sh
npm test
npm run build
npm run test:e2e:install
npm run test:e2e
```

浏览器安装只需一次。Playwright 复用本机 5186 服务或自行启动 Vite。截图输出在 test-results，下次运行会更新。已交付的截图在 screenshots。

## 规则与调参

| 位置 | 参数和含义 |
| --- | --- |
| [世界坐标](src/core/world.ts) | 1 世界单位=1 层层高。楼宽 4.8、轿厢 1.1×0.9、弹簧 1.2/压缩 1.1、井深 1.6、工人 0.5、建筑群位置 districtX。 |
| [游戏配置](src/core/config.ts) | 目标 36 层。力度每级 +3 层上限；速度技能改变真实 v0/触底速度（speedPerLevel=0.18/级）；施工效率每级 +1 层自然成长。运动时间预算 upBase/upPerFloor/dnBase/dnPerFloor 及饱和上下限、顶点停顿 apexPause、下落加速占比 fallAccelShare、键盘蓄力 keyChargeSeconds。 |
| [镜头](src/camera.ts) | 构图 widthShare/heightShare/headroom/pitKeep；平滑 smoothOut/smoothIn；缩放 zoomStep/zoomIn/zoomOut；层级滞回 levelIn/levelOut；蓄力行程 dragShare/minDrag/maxDrag。 |
| [运动模型](src/core/motion.ts) | flight()/sample() 闭式曲线；MotionState 接口。验证：`node tools/motion.mjs 24`。 |
| [手感与特效](src/render/feedback.ts) | feel.A/B 视听强度；速度线/残影/冲击波参数；工人行为池上限。 |
| [界面](src/style.css) | --ink/--ochre/--jade 色板、面板间距、qte-edge 屏幕空间预告。 |
| [输入](src/input.ts) | 鼠标/键盘共享状态机；滚轮缩放、空格蓄力/QTE、0 复位。 |

## 设计决策

见 [docs/decisions.md](docs/decisions.md)。V0.0.3 核心变化：统一世界坐标（建筑增长=纵向扩张+等比拉远，tests/camera.test.ts 守护）、游戏化运动模型（力度定高度、速度技能定真实速度，tests/motion.test.ts 守护）、伪自由镜头（L1/L2 同一世界连续缩放）、空格键盘操作、速度驱动特效、工人独立行为周期、UI 去班味方案甲。详见 [docs/motion-camera.md](docs/motion-camera.md)、[docs/feel.md](docs/feel.md)、[docs/legacy.md](docs/legacy.md)。

低层饱和后不再提供普通收益，成长仍可继续。高度封顶后需覆盖到施工进度 100% 才交付。

[试玩页]: http://127.0.0.1:5186/

提交记录可用 `git log --oneline` 查看（实验分支不推正式远端）。
