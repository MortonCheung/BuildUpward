# 《向上施工》程序白模交接

正式工程 BuildUpward，分支 experiment/night-20261216，程序源码基准 4a5d53f。交接提交用 `git log -1 --grep='^program/P08.05'` 定位。仅本地提交，未推送或合并。macOS 27.2.1、Apple M5、Node 26.14.0、npm 11.21.3。P02 至 P08 的专项索引和实际提交见 [进度](program-progress.md)。

## 启动与核对

在工程根目录先检查 git status -sb 和 git log -3。无需回退。缺依赖时 npm ci。执行 npm run build，再执行 npm run preview -- --host 127.0.0.1 --port 5592 --strictPort，打开 [生产入口](http://127.0.0.1:5592/)。服务占用时先核对 HTML 的 bu-head 等于当前 git rev-parse HEAD，build-upward 为 BU-night-02:production。离线复制 dist 后可在父目录运行 python3 -m http.server 5592 --bind 127.0.0.1 --directory dist。

在首栋拖动轿厢向下并释放，回落时以提示预判，进入内圈再按空格。观察上下行局部金币、连击反弹、通电交付与停站。首楼交付后派队，右侧选楼切换，试手动接管、预约停工和升级。七栋交付后核对还款、预装备、进入次周目、刷新恢复。生产自动保存，换端口前在左下混音面板导出。旧本地 schema 1 用 src/storage.ts 与 Game.restore 校验后写入 revision 2，文件导入需同通道。bu-main.original 保留首次覆盖前原文，.backup 为轮换，.beforeReplace 为主动替换前备份。坏档先导出，勿直接重置。

## 进度和实验

|专项|状态与证据|
|---|---|
|P08.01 f514caa|完成，见 [资源报告](program-performance.md)，短时样本未证实整体性能提升|
|P08.02 80cbd62|完成，面板暂停并取消输入，双引擎路径 15 通过 1 跳过|
|P08.03 8cf7036|完成，临时目录离线安装 93 包，相对路径构建和生产校验通过|
|P08.04 4a5d53f|完成，[综合回归](program-regression.md) 记录 89 通过、3 跳过，修复后相关 8 通过，策略网格 50 通过|
|P08.05 本文|完成，补旧档迁移到同通道文件的在途结算检查。npm run typecheck、npm test 14 文件 104 项通过|

复跑生产时保持预览运行，在根目录分别执行 node tests/storage.mjs 和 node tests/campaign.mjs。验证三种损坏记录和真实控件加速首栋 116 趟、七栋交付、还款 10000、次周目装备与刷新。全量用 npm run test:e2e，独占 5192。核心模拟用 sh tools/sim.sh grid。生产无调试参数。

开发 npm run dev，访问 [实验面板](http://127.0.0.1:5191/?lab=1&seed=41)，打开面板即暂停，应用新局。十组预设见 [P07](program-P07-report.md)。加 campaign=1 按完整查询串独立保存。src/lab.ts 控制 stage=1…5、site=0…6、growth=B 或 C、curve=steep、coop=1、queue=1,0、cross=0。draft=1 开启天赋实验。次周目组合可复现为 /?lab=1&site=2&relic=watch&prize=1&pending=1。Shift+F 对照手感。src/core/config.ts 定义建筑参数，game.ts 负责全局账本和队伍，construction.ts 管 Top-K，effects.ts 管效果，debt.ts 和 surprise.ts 管债务及奖励。世界、收益、队伍、效果和周目详见 [P02](program-P02-report.md)、[P03](program-P03-report.md)、[P04](program-P04-report.md)、[P05](program-P05-report.md)、[P06](program-P06-report.md)。

## 寒假美术切片的前置条件

正式美术、模型、音乐与正式音效继续暂停。先由负责人验收普通速度下的 QTE 提前量、切楼、交付、可读性与声响，选定居民区一栋楼的目标屏幕、像素倍率、色板、贴图和帧预算，确认素材授权。再以同种子、同输入、同分辨率留存替换前后轨迹。通过后再讨论其他区域。

- [资源表](staged-assets.md) 与 src/render/catalog.ts 定义语义键、像素尺寸和归一化锚点。src/render/skins/quarry/ 下每键仅一份同名 png、webp 或 svg。示例 elevator.car 128×96、worker.walk 64×96 均底中，building.lit 512×128 左上沿 Y 拼接，qte.path 16×128 底中，fx.coin 64×64 居中。缺图回退占位。开发 skin=graphite 对照，保持命中框和共享纹理生命周期。
- src/render/tower.ts、sweep.ts 和 feedback.ts 负责运动、从顶向下通电与局部喷发。动画跟随逻辑进度，奖励以事件 ID 去重。卡片使用 src/core/presentation.ts 的 relic.* 和 talent.*，不在动画回调中扣款。
- src/audio.ts 的 audioCatalog 按 chargeStart、fullCharge、release、qteAccepted、impact、qteBurst、coin、landing、upgrade 等事件替换合成音，保留总线、并发上限、节流和静音。资源替换后复跑 world.spec.ts、home.spec.ts、audio.test.ts、profile.spec.ts 和生产流程。

## 停止点

无已知阻断。尚需真机 Safari、触屏、高刷、长时间资源趋势和人工试听。主包压缩前超过 500 kB。成长曲线、队伍偏好和投资门槛、协作、天赋池、装备与债务结局仍待定，未做最终平衡。下一次从人工验收反馈续接，无后续自动开发任务。
