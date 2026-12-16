# 第二阶段资源契约

只读基准 9a56e77 的 public/relic-lab。paint.js 的笔刷改用显式 Canvas 上下文，site.js 的 worker、cloud 分离至 providers.ts，以局部坐标、方向、挥手幅度、视觉种子参数生成。skyline、crane、crate、cone、localTower 分别复用正式 site.ts 的 skyline、equipment.crane、pallet、cone 与 materials.ts 分区铺设。machine.js 胶囊和 relics.js 卡面作为独立演出候选，本阶段不接入。style.css 引用的 CutePixel 未导入，保留系统字体。

src/render/catalog.ts 定义画布像素及规范锚点。按 skins/quarry/语义键.png 放置单帧资源，也可用 SVG 或 WebP，保持宽高比及透明边缘。开发 ?skin=graphite 提供替换对照。初始化时每种纹理创建一次，在原画布上解码替换，加载失败保留生成图。世界内尺寸由 Tower 与 Feedback 控制，图片尺寸不参与命中。每个物体只有一份显示。纹理由场景销毁。

|键|放置与重复|
|---|---|
|building.frame/wall/glass/closed/lit|4.2×1 楼层，左上对齐，沿 Y 重复，顶部按区间裁剪|
|elevator.rails/pit/spring/car|井道沿 Y 重复，底坑与弹簧 1.85 层深，压缩缩放；车底中心 1.02×0.76|
|worker.walk、equipment.*|工人脚底中心约 0.3×0.49 层，设备左上，单帧变换，吊钩随绳索|
|decor.*|窗内 48×64，按楼层种子放置，不参与结算|
|home.sky/cloud/city/earth|天空覆盖视口，云底中心，城市横向循环，地表每 12.8 层横向重复；其余区域图形由 environment 分区生成|
|qte.*、delivery.*、fx.coin|单帧池化，光束底中心拉伸，爆发中心缩放|
|ui.team|24×24 语义槽，当前 HUD 使用 Hud.tsx 的内联 SVG 路径，独立于 Pixi|

## 居民区切片

- 天光 home.sun 96×96 居中，树 home.tree 40×64 底部居中。远景 home.city、中景 home.mid 各 1536×512，按不同深度横向重复。道路在 home.earth 上沿，纹理底部接 #223046。设备新增 equipment.hook 与 equipment.stripe。详见 src/render/catalog.ts 的尺寸与覆盖路径。
- 远处蓝灰、近处深蓝描边，机械暖橙，薄荷色用于判定。居民楼共用施工纹理，二号楼冷色，交付后按楼号、层与侧面取稳定窗饰。其他区域仅保留共用基础件和占位环境。
- 惊喜只取 9a56e77 卡面比例、反光分层与开壳时序思路，Hud.tsx 的 PrizeCard 接收 rewardId 并允许同 ID 注入 model 渲染函数。当前为 CSS 透视卡片，没有三维模型、独立抽奖机或收藏逻辑。点卡跳过，直接点领取也可跳过。刷新会重播未领取卡面，账本由 Game 负责。
- reports/staged/04/home.webm 从生产新局开始，浏览器时间加速中间重复趟，开头连击、末段交付与停站保留正常播放。action.webm 和 service.webm 是专项测试。Playwright 视频无声。
