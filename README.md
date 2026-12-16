# 向上施工 · BuildUpward V0.0.3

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

## 扭蛋机原型（Relic Lab）

建造荒诞遗迹的扭蛋机小玩法原型，纯静态页（HTML + JS + 自带像素字体），放在 public/relic-lab/，不参与游戏主循环。`npm run dev` 后打开 [扭蛋机](http://127.0.0.1:5186/relic-lab/) 试玩；`npm run build` 会把它原样拷进 dist/relic-lab。字体 CutePixel 的授权见同目录 OFL.txt。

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
