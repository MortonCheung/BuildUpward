# 《向上施工》试玩与工程交接

这版可从空白存档完成七座主线建筑，派遣施工队，结清债务并携带遗物开始二周目。五个区域各有两站，三座选建站不阻断主线。工程按施工包规定的回退方案验收。美术、概率、价格与节奏均为试玩候选，正式音乐暂缓。

**重点限制**　第三个抽奖参考“音乐盒”没有可核实的原仓库与许可证。普通惊喜实际采用原创扭蛋转盘。holo-reverse 未核实授权，仅观察拆封交互，未复制代码或图像。遗物采用原创开盒与可旋转模型，卡面分层参考 RuiC-card-skill。三套交互已分别实测，未声称集成缺失项目。真实 Safari、物理触屏、120/144 Hz 屏幕及真人审美未验收。

## 启动和试玩

在正式项目目录执行以下命令。安装过依赖的本机可直接构建。迁移到新环境时先按 package-lock.json 执行 npm ci。测试环境使用 Node 26.14.0，浏览器回归另需本机 Playwright 浏览器。

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 5632 --strictPort
```

访问 http://127.0.0.1:5632/ 。离线包解压后可在 dist 目录执行 `python3 -m http.server 5632 --bind 127.0.0.1`。使用本地 HTTP 服务，避免直接双击 HTML。存档按浏览器和来源隔离，更换端口或浏览器前可在左下角设置导出。

按住空格蓄力、松开发射，落地判定时再按空格回弹。也可下拉轿厢。方向键或 WASD 移动观察点，鼠标拖动、滚轮和双指缩放，R 或 0 恢复自动构图。左侧升级，右侧工地管理。点击左下混音设置可减少闪光、开启低画质，两项仅对本页有效。第一次交付后看天赋和收藏，普通惊喜按施工进度获得。区域接班、债务预留、支援随进程开放。

开发调试使用 `npm run dev -- --host 127.0.0.1 --port 5191 --strictPort`。下列查询串只用于开发服，生产忽略实验参数。

|目标|查询串|
|---|---|
|五区切换|/?lab=1&stage=5&seed=41|
|天赋、收藏及惊喜|/?seed=41&final=1&draft=1|
|空楼二十级|/?campaign=1&seed=41&empty=1|
|百万层静止压力|/?seed=41&stress=1000000|

## 阶段与需求矩阵

下表对应总控核心要求。每个阶段的专项提交、验收和局限另见 R00-report.md 至 R08-report.md。逐项证据见 [专项索引](tasks.md)，具体来源及选择见 [决策记录](../revision-decisions.md)。

|要求|阶段与验收|直接证据|
|---|---|---|
|接管与续接|R00 通过。基线、互斥锁、断点损坏与证据丢失测试|[接管](R00-report.md)|
|1 珠峰|R02 通过。山在左，井道沿右侧由底到顶|[珠峰截图](../../reports/revision/R08/visual/chromium/layer-4.jpg)|
|2 镜头|R02、R08 通过。键盘启停、拖拽、锚点缩放、输入目标解耦；高刷为模拟轨迹|[运动与边界](R02-report.md)|
|3 三层背景|R02 通过。100 px 拖动对应 100、45、15 px，各区双向过渡|[跨区实录](../../reports/revision/R08/visual/chromium/blend.webm)|
|4 施工|R01 通过。四阶段各五级，Top-K、存档迁移和通行收益|[施工录像](../../reports/revision/R08/visual/chromium/work-input.webm) · [迁移](R01-report.md)|
|5 成长|R03 通过。多维升级、自动投资、施工队接班、债务与周目|[经济与自动化](R03-report.md)|
|6 奖励|R04 按回退通过，第三参考源缺失。横拉天赋、遗物开盒、普通惊喜转盘|[天赋](../../reports/revision/R08/visual/pack/chromium.webm) · [遗物](../../reports/revision/R08/visual/shelf/chromium.webm) · [惊喜](../../reports/revision/R08/visual/drum/chromium.webm)|
|7 扫光|R07 通过。覆盖整井，顶部锁定、底部上收|[慢放](../../reports/revision/R08/visual/sweep/chromium.webm)|
|8 光迹|R07 通过。双向采样、速度衰减、加色光效|[上下行实录](../../reports/revision/R07/trails/chromium.webm)|
|9 五区|R06 通过。住宅、商务、高山、月面、深空的设备、施工与运营分别绘制|[十站导航](../../reports/revision/R06/tour/visit.webm)|
|10 资产|R05 通过。独立 PNG、图块、角色帧与生成源|[图例](../../reports/revision/R05/assets/edges.png) · [替换规格](home-style.md)|
|11 光影|R07 通过。环境分层、法线烘焙、移动灯、接触影和天气|[灯光与特效](R07-report.md)|
|12 风格|R05–R07 候选。参考像素风景、局部照明、动作反馈和现代像素层次，用原创绘制，待真人取舍|[住宅](R05-report.md) · [五区替换矩阵](R06-report.md)|
|全流程交接|R08 验收范围与实际跳过项|[阶段报告](R08-report.md)|

## 数据和已知风险

- 正式入口首栋 132 趟，七主站交付后偿还 10000 金币，安全帽带入二周目，首飞 9 层。生产流程推进浏览器时间，不能当作真人游玩时长。
- 50 组原网格无失败。40 次长程运行覆盖两种子、五策略、K4 与 K20，以及有无反复恢复。种子 41、K20 双周目十站无判定约 12599 模拟秒、余额 951362，自动 2819 秒、727052，连续判定 1649 秒、1868355。连续判定与普通手动差距大，仍需玩家试玩。K4 是兼容模式。[明细](../../reports/revision/R08/routes.json)
- 159 单测通过，完整浏览器回归 156 通过、8 跳过。录像、长测与 CDP 能力范围见 [逐项日志](../../reports/revision/R08/release/browser.log) 和 [跳过说明](../../reports/revision/R08/release/README.md)。三份损坏存档保留原文。两端离线、缺失皮肤构建均可结算。
- Apple M5 上 604 秒、645 次切区，P99 为 16.8 ms。回收后堆从 13.05 到 15.48 MB，纹理和场景对象稳定。快切 1500 次后文字缓存已封顶，总堆仍略增。主 JS 627.94 kB，保留 Vite 体积警告。不能据 60 Hz 样本承诺高刷或无限时收敛。
- 优先审看深空底部提示、远景光束、峰区与月台关系、窄屏展牌遮挡、遗物模型相交面。角色动作、住宅内部变化、字体和音色仍可替换。

## 资产交接

[工具清查](tools-inventory.csv) 记录首次盘点的 64 项来源、版本、下载状态和阻塞。清查状态不代表投产。PixelCore 和 Pixel Loom 用于前期试样，unfake.js 用于像素校准，Xprite Lighter 与 PixelFX 编码器用于车体离线烘焙。FancyLighting 参考照明思路，未嵌入其游戏框架。运行时沿用 React、PixiJS 和 TypeScript。详见 [资产来源](../../reports/revision/R08/release/assets.md)、[依赖表](../../reports/revision/R08/release/dependencies.tsv) 和 [第三方声明](../../reports/revision/R08/release/THIRD-PARTY-NOTICES.txt)。

1. 先查 [语义资产清单](../../reports/revision/R05/assets/catalog.json) 和 src/render/slots.ts。住宅每层 48 美术像素，202×48 楼层格中央 66 像素透明，48×36 轿厢及 24×24 角色使用底部中心锚点。
2. 单张候选按语义键放入 src/render/skins/quarry，保持尺寸和透明通道。npm run art:home 默认保留已有图。换车体后按 tools/cab-light.mjs 要求重新烘焙。区域工序和运营状态按 R06 的家族矩阵修改各自绘制源，不能仅靠住宅皮肤替换全部建筑。
3. 用 sh tools/visual-audit.sh 复核动态变化，npm run build 后运行 node tools/offline-check.mjs 核查原图与程序回退。保留音频接口与现有效果，未新增正式配乐。
