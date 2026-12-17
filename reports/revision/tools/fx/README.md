# R00.02 离线焊花及墙材候选

在工程目录运行 `node tools/fx-smoke.mjs`。macOS arm64、Node 26.14.0，使用工程现有 rolldown 在内存编译 TypeScript，无外部请求或安装。默认读取 ~/Desktop/Skills/gamedev，可通过 BU_GAMEDEV 指定。脚本检查来源版本和工作树，外部源码更新时先审查。

- [PixelFX](https://github.com/patch-gg/pixelfx/tree/5294518) 0.3.1，Patch 与 Hugo Duprez，MIT。仅使用核心帧缓冲、粒子、hit-spark 及 PNG 写入器，没有使用图库字体或人物。按本机 pixelfx Skill 的逐帧检查流程，首次检查后将 160×112 扩为 192×128 防止喷溅裁剪，冷色偏向施工焊弧，叠光从 0.74 减为 0.35。weld.png 透明 5 列 3 行、左上向右，30 fps，种子 41，原点 (48,98)，焊点 (48,78)，前 3 帧为闪光，随后碎屑下坠，尾帧留空。仅测试导出，未接入运行时。
- [Xprite Lighter](https://github.com/rhinoc/xprite-lighter/tree/9324f3f) 0.1.2，rhinoc，含 Red Hat Sprite 的 MIT 算法。使用原创 64×32 双窗 wall.png，建筑预设生成 normal.png 法线、mask.png 遮光及左上单灯 lit.png。emission.png 由脚本按墙面标志灯区域单独输出，与遮光用途不同。所有地图尺寸一致，左上锚点。仅生成占位候选，无第三方示例贴图。重打光未叠加自发光层。
- LICENSES.txt 收录相关授权。脚本验证法线变化、重打光差异及非空帧，SHA256SUMS 可复算。
