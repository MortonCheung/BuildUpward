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
