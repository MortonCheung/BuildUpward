# 向上施工 · BuildUpward V0.0.1

L1 单体建筑交互白模。用鼠标按住黄色电梯向下拖，松手弹射。回落时，等底座亮黄框再点击弹簧井或刚落地的电梯。悬停在升级行可以查看效果。刷新页面会重置游戏。

## 本地运行

本机已备好依赖。在 BuildUpward 目录执行以下命令，然后打开 [本机试玩页](http://127.0.0.1:5186/)。

```sh
export PATH="$HOME/.trae-cn/binaries/node/versions/26.14.0/bin:$PATH"
npm run dev
```

第一行用于本机终端找不到 npm 或默认 Node 无法加载原生模块的情况。其他环境使用带 npm 的 Node.js 即可，本轮实测 Node 26.14.0。全新检出先执行一次 `npm ci`。本机 5173 已占用，因此默认使用 5186。若端口被占用，以 Vite 输出为准。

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
| [游戏配置](src/core/config.ts) | 目标 36 层。初始最高 6 层，首次满蓄可达 8 层。每次有效弹射后上限增长 1 层。高度按最接近的整层结算。 |
| [游戏配置](src/core/config.ts) | baseSeconds、secondsPerFloor、minSeconds、maxSeconds 控制往返时间。力度每级增加 3 层上限，速度每级增加 18% 基础速度，施工效率每级增加 1 层后续自然成长。途中购买从下一发起生效。 |
| [游戏配置](src/core/config.ts) | earlyWindow 和 lateWindow 分别为接地前 180 ms、接地后 200 ms。每次命中奖励 5 × 连击数金币，下一发每连击增加 15% 基础收益。未命中只清连击。 |
| [镜头与构图](src/camera.ts) | layout.center、width、ground、floor 控制楼体和地面比例。drag、maxDrag、deadZone 控制拖动距离和死区。release、landing、rebound 控制压缩回弹。follow、ease、minZoom 和 zoomRate 控制跟随与尺度。 |
| [界面](src/style.css) | --inset、--panel、--space 控制左侧边距、宽度和组间距，小窗口调整见媒体查询。 |
| [场景](src/scene.ts) | PixiJS 绘制楼层、井道、弹簧和轿厢。替换几何白模时保留 View 坐标与 Game 只读查询接口。 |
| [输入](src/input.ts) | 主指针捕获，拖出轿厢仍可松手。窗口失焦、调整大小或丢失捕获时取消蓄力。 |

## 设计决策

- 空目录独立初始化，沿用相邻 mvp 的依赖锁、工具链和施工函数口径，未改动旧工程。React 负责界面，PixiJS 负责场景。运动用绝对飞行时间求抛物线，跨帧补齐途经楼层。镜头在垂直阈值外平滑跟随，缩放依据历史楼高缓慢收敛。
- 依据 V2.1 第 1.4 和 2.1 节，[施工状态](src/core/construction.ts)仅存升序 Top-K，开局 [0, 2, 4, 6] 用于同时展示不同施工阶段。K 为数组长度，当前四种已建状态。相同高度保留，未满补零。每层次数为不低于该层的元素数，整栋进度为高度总和除以 K × 目标层数。单次插入和状态空间均为 O(K)。
- [结算](src/core/game.ts)从本次发射前的快照生成上升预览。墙体跟随轿厢，跨过整数层才计一次。施工效率仅加快可达高度成长，维持连续覆盖且每层等量的前提。不能直接套用到分层独立变化或不同施工量。
- 低层饱和后不再提供普通收益，成长仍可继续。高度封顶后需要继续覆盖到施工进度 100%。本轮到此为止，没有交付跳转、存档或额外系统。经验只用于反馈。

## 验收记录 · 2026-12-15

- TypeScript 与 Vite 生产构建通过。[Vitest](tests/core.test.ts) 9/9，含 Top-K 对照、乱序与重复高度、饱和、跨帧一致性、升级、连击和窗口边界。
- [Playwright](tests/play.spec.ts) Chromium 4/4，实际鼠标验证轻拉、满拉、防重入、连续命中与漏点、升级购买、面板折叠、拖动时调整窗口后恢复。覆盖 1024×600、1280×720、1440×900、1920×1080。最终运行未捕获控制台错误、页面异常或失败请求。
- 独立代码与截图审查发现图标请求 404、顶点轿厢脱离导轨、提示文字压在横梁上、购买升级影响本趟浮动收益。已修复并复测。另调整短屏间距和两位数层高字距。
- 1440×900 Chromium 连续 11 次满拉，依次轮换购买三项升级，到达 36 层且可继续操作。按每趟飞行采样 requestAnimationFrame，帧间隔 P95 均约 17 ms。第 1、8、9 趟分别出现约 117、117、83 ms 的最长间隔。独立抽样也出现过约 117 ms 的间隔，原因尚未定位，可能感到瞬时顿挫。
- 当前验收限桌面 Chromium，未验证手机或其他浏览器。镜头舒适度与 QTE 节奏仍需人工试玩。所有数值均为测试值。

[待机](screenshots/idle.png) · [满蓄力](screenshots/full.png) · [顶点](screenshots/apex.png) · [连击](screenshots/combo.png) · [高楼](screenshots/high.png) · [小窗口](screenshots/size-1024.png)

提交记录可用 `git log --oneline` 查看。
