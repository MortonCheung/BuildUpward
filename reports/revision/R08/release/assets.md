# 发布包资产来源与替换

|内容|原始文件或生成过程|接入与范围|
|---|---|---|
|住宅轿厢与样板层|项目自绘 src/render/home-study.ts，经 tools/home-art.mjs 生成 home.car.png、home.course.png|src/render/skins/quarry。npm run art:home 保护现有图，校准用 unfake.js 6636868，可选、MIT。尺寸及锚点见 src/render/slots.ts 与 reports/revision/R05/assets/catalog.json。|
|驾驶舱明暗|自绘车体经 tools/cab-light.mjs 烘焙，Xprite Lighter 9324f3f、PixelFX 5294518 的 PNG 编码，均 MIT|quarry/cab.key.png，运行时不引入两工具。替换车体后重烘，见 reports/revision/R07/light。|
|对照图|项目提交 77e96ac 的 graphite 目录下 fx.coin.svg、home.cloud.svg、delivery.celebration.svg|开发时切换。生产不可用参数激活。SVG 为路径图形，无外部引用。|
|五区与十站|项目绘图代码 src/render 下 harbor、cbd、alpine、lunar、orbit、environment、regions、horizon、site|按区域与建筑族选择。场景和角色预览见 reports/revision/R05、R06，未把参考游戏截图或图元放入运行包。|
|角色、设备、反馈|actors、providers、materials、lights、reward、impulse、sweep、trail、tower 的代码绘制和纹理池|优先用 slots.ts 中的语义键，未注册项目修改对应 provider。缺 PNG 保留程序绘制，包含代码回退的双端预览见本目录 no-skins 图片。|
|界面、抽奖、音效|项目 src/Hud.tsx、CSS、src/audio.ts 等。系统字体、程序音效|未引入商用游戏音乐或字体文件。holo-reverse 只作动作观察，不打包无授权内容。|

离线工具来源、提交和许可记录见 docs/revision-20261217/tools-inventory.csv。未把下载目录当运行依赖。生产依赖和开发工具在 dependencies.tsv 分开，THIRD-PARTY-NOTICES.txt 汇总生产闭包的原始许可与署名。来源核查范围为项目历史、源代码和本地依赖清单，不替代正式发行法律审查。
