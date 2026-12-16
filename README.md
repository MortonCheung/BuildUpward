# @buildupward/core-kit

《向上施工》**核心玩法**美术资产包 v1。
一套「垂直切面母版」+ 一套「224×64 垂直可平铺楼层图块」，用来定住整款游戏的像素画风与装配方式。

- **所有图片都由本仓库的代码渲染**：`src/` 是唯一来源，`assets/` 是产物。改代码 → `npm run build` → 图片全部重出，不存在手工修图的脏资产。
- 切面两档：**Lv1 木架卷扬**（最低级电梯）→ **Lv2 黄铜曳引**（稍高一级）。
- 一键自检：`npm run check`（尺寸 / 透明度 / 色数 / 分层可还原 / 清单一致）。

---

## 1. 目录

```
core-kit-v1/
├─ manifest.json           ← 引擎只读这一个文件（含全部路径、尺寸、pivot、平铺、色板、规格）
├─ package.json
├─ assets/
│  ├─ scenes/lv1/          scene.png · scene@2x.png · scene-sheet.png(4 帧) · scene.gif
│  ├─ scenes/lv2/
│  ├─ layers/lv1/          bg / structure / elevator / actors / fg（各 1x + @2x，透明底）
│  ├─ layers/lv2/
│  ├─ tiles/<id>/          <id>.png · <id>@4x.png · <id>.json
│  └─ sprites/<id>/        远景剪影（skyline / towerblock / cloud），同样由 src/ 代码绘制
├─ src/                    ★ 渲染源码（全部资产由此生成）
│  ├─ lib/palette.mjs      唯一调色板
│  ├─ lib/draw.mjs         像素原语（整数坐标、1px 笔触、不抗锯齿）
│  ├─ lib/layout.mjs       场景几何（一层 64 高、建筑 224 宽）
│  ├─ tiles.mjs            图块绘制
│  ├─ scene.mjs            切面合成 + 分层 + 4 帧动画
│  ├─ manifest.mjs / preview.mjs / check.mjs / build.mjs
├─ preview/index.html      本地双击即可看（分层开关 / 下载）
└─ docs/                   像素美术资产标准 v1.1 · 项目交接 v1.0（过程文档；规格以本 README 第 3 节 + manifest.standard 为准）
```

---

## 2. 当成依赖用

### 方式 A：git 依赖（推荐，随仓库走）

```json
{
  "dependencies": {
    "@buildupward/core-kit": "github:你的账号/你的仓库#v1.1.0"
  }
}
```

### 方式 B：本地 tarball

```bash
npm pack                 # 产出 buildupward-core-kit-1.1.0.tgz
# 对方项目里：
npm i ../buildupward-core-kit-1.1.0.tgz
```

### 方式 C：本地目录

```json
{ "dependencies": { "@buildupward/core-kit": "file:../core-kit-v1" } }
```

### 读取资产

```js
import manifest from "@buildupward/core-kit/manifest.json" with { type: "json" };
// 或 const manifest = require("@buildupward/core-kit/manifest.json")

const lv2 = manifest.scenes.find(s => s.id === "lv2");
lv2.layers.bg        // "assets/layers/lv2/bg.png"
lv2.layerOrder       // ["bg","structure","elevator","actors","fg"] ← 按此顺序叠
lv2.floors           // [{ floor:1, tile:"tile_lobby" }, ...] ← 楼层从下往上
manifest.tiles       // 图块：建筑件 / 轿厢 / 工人 / 道具（tile.v === true 表示上下无缝）
manifest.sprites     // 远景剪影（含 pivot，落地件 pivot.y = 1 表示脚底锚点）
manifest.standard    // 规格、比例尺与色板
```

打包器（Vite / Webpack / Unity / Godot）直接按 `manifest` 里的相对路径解析即可，`package.json` 的 `exports` 已把 `./assets/*` 暴露出来。

---

## 3. 装配规则（美术与程序必须一致）

| 项 | 值 |
|---|---|
| 设计像素 | 1 设计像素 = 1 px；只能整数倍放大 1/2/3/4/6/8，最近邻 |
| 对齐网格 | 一切宽高必须是 **8** 的倍数；基础图块 16×16 |
| 楼层 | 高 **64**，建筑宽 **224** |
| 剖面横向 | 外墙 6 + 房间 **80** + 井道壁 8 + 井道 **36** + 井道壁 8 + 房间 80 + 外墙 6 = 224 |
| 切面画布 | 288 × 448；地面线 y = 384；第 n 层底边 y = 384 − 64n |
| 垂直平铺 | 楼层图块上下无缝：把 `tile_floor*` 以 64 为步长向上叠，就是一座无限高的塔 |
| 透明度 | 只有 0 或 255；软边仅限 `cloud` 与切面 `fg` 光效 |
| 光照 | 左上暖主光（黄铜 #e8b04b），右下电力青补光（#4fd1c5） |
| 描边 | 1px 暗边；不抖动、不抗锯齿 |
| 色数 | 单件 5–18 色（切面整幅 146–163 色） |
| 室内 | **房间里不放任何家具、灯具、装饰**：只有背墙、窗洞、楼板、层门 |

### 比例尺（先定尺子，再画东西）

一切新件都要能对上这张表，不允许「电梯和房间一样大」这种失真。

| 物件 | 像素 | 折算 |
|---|---|---|
| 1 米 | 20 px | 基准 |
| 一层（层高） | 64 | ≈ 3.2 m（净高 58） |
| 房间净宽 | 80 | ≈ 4.0 m |
| 井道净宽 | 36 | ≈ 1.8 m |
| 轿厢 | 30 × 48 | ≈ 1.5 × 2.4 m（比房间窄一半以上、比层高矮 16px） |
| 层门洞口 | 高 40 | ≈ 2.0 m |
| 窗 | 28 × 36 | ≈ 1.4 × 1.8 m |
| 工人 | 高 36（画布 24×40） | ≈ 1.8 m |
| 交通锥 | 16 × 16 | ≈ 0.8 m |
| 楼板厚 | 6 | ≈ 0.3 m |


### 色板

| 用途 | 取值 |
|---|---|
| 黄铜 6 阶 | `#2a1a0c` `#553514` `#8a5a1d` `#c1892e` `#e8b04b` `#ffe6a8` |
| 电力青 | `#0d2b2c` `#16544f` `#2b9d92` `#4fd1c5` `#a8f5ec` |
| 钢蓝结构 | `#0b0e14` `#141c28` `#1e2a3a` `#2b3a4d` `#3f5468` `#6b849b` `#9fb6c9` |
| 木（低级阶段） | `#26150a` `#3f2712` `#5b3a1c` `#7d5427` `#a0743a` |
| 石 / 街面 | `#171b22` `#232a33` `#333c47` `#4a5563` `#66727f` |
| 危险红 | `#3d1015` `#8f3038` `#cf4d57` |

---

## 4. 两档切面差异（玩法递进的语言：先简陋，后豪华）

| | Lv1 起步（毛坯） | Lv2 通电（完工一档） |
|---|---|---|
| 已建楼层 | 4 层（毛坯大堂 + 3 层毛坯） | 5 层（精装大堂 + 1 层毛坯 + 3 层装玻璃） |
| 房间 | 只有背墙 + **没装玻璃的洞** + 临时斜撑 | 背墙 + 玻璃窗 + 窗台 |
| 外墙 | 木夹板条 + 粗糙楼板 | 混凝土 + 受光边 |
| 一层大门 | 木过梁毛坯口 | 黄铜门套 |
| 轿厢 | `cab_lv1` 木板 + 锈铁箍 + 单开门 | `cab_lv2` 黄铜双开门 |
| 顶部机构 | `hoist_lv1` 木架卷扬 + 手摇轮 | 井道顶机房 + 曳引轮 |
| 配重 | 无 | 井道内深色配重块（挂在轿厢上方） |
| 缆绳 | 细绳，无能量 | 钢缆，青色能量脉冲下行 |
| 顶部收头 | 露头钢筋 + 木撑 + 外脚手架 | `tile_crown` 女儿墙 + 栏杆 + 障碍灯 |
| 外围 | 脚手架 + 警示带 | 无 |

两档都保留：井底的 `launchpad`（发射底座，青能量环呼吸）、轿厢所在层**自动开门**、其余层关门。

**房间里从头到尾都没有内饰**——简陋与豪华的差别只体现在结构、玻璃、门套与顶部机构上。


---

## 5. 改图 / 加图

```bash
npm i
npm run build     # 重新渲染全部资产 → assets/ + manifest.json + preview
npm run check     # 校验，不通过会列出具体条目
```

- 加一件图块：在 `src/tiles.mjs` 里写一个 `export function xxx(t)`，返回 `D.canvas(w,h)`；然后在 `src/build.mjs` 的 `buildTiles()` 里加一行。尺寸必须是 8 的倍数。
- 加一层：在 `src/scene.mjs` 的 `buildScenes()` 里加一个函数并在 `layers` 对象中登记，`manifest` 的 `layerOrder` 同步。
- 只用 `src/lib/palette.mjs` 里的颜色，不要在绘制代码里写十六进制字面量。

---

## 6. 校验覆盖

`npm run check` 会对每一件资产检查：8 倍数尺寸、alpha 二值、标注字段完整、pivot 合法、可平铺图块高度是否为 64 的倍数、色数是否超 48，并且**把 5 层重新叠一遍和 `scene.png` 逐像素比对**，确保分层导出没有偏差；最后核对 `manifest.json` 与磁盘是否一一对应。
