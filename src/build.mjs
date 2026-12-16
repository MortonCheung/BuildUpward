// 一键构建：图块 → 远景 → 分层合成切面 → 导出 → 清单 → 预览
// assets/ 全部是产物：跑一次就整包重出，不存在手工修图的脏资产
import { rmSync } from "node:fs";
import { A, saveAsset } from "./export.mjs";
import * as TILE from "./tiles.mjs";

const only = process.argv[2] || "all";

/* ---------------- 0. assets 是产物，每次全量重出 ---------------- */
if (only === "all") {
  rmSync(A("assets"), { recursive: true, force: true });
}

/* ---------------- 1. 建筑图块 ---------------- */
function buildTiles() {
  const list = [
    { id: "tile_floor", img: TILE.floorTile(0, 1), tile: { v: true, h: false }, note: "Lv2 楼层：装玻璃、空房间，只有背墙/窗/楼板/层门" },
    { id: "tile_floor_bare", img: TILE.floorTile(0, 0), tile: { v: true, h: false }, note: "Lv1 楼层：毛坯洞窗 + 临时斜撑、木夹板外墙、粗糙楼板" },
    { id: "tile_lobby", img: TILE.floorTile(0, 0, { ground: true }), tile: { v: false, h: false }, note: "一层大堂：整跨落地开口，毛坯木过梁" },
    { id: "tile_crown", img: TILE.crownTile(0), tile: { v: false, h: false }, note: "顶部收头：女儿墙 + 栏杆 + 井道顶机房 + 障碍灯" },
    { id: "tile_ground", img: TILE.groundStrip(0), tile: { v: false, h: false }, note: "街面：人行道 + 路缘 + 沥青 + 中线" },
    { id: "launchpad", img: TILE.launchPad(0), tile: { v: false, h: false }, note: "发射底座 36 宽：井底黄铜台 + 弹簧 + 青能量环" },
    { id: "cab_lv1", img: TILE.cabLv1(0), tile: { v: false, h: false }, note: "最低级轿厢 30×48：木板 + 锈铁箍 + 单开门" },
    { id: "cab_lv2", img: TILE.cabLv2(0), tile: { v: false, h: false }, note: "黄铜轿厢 30×48：双开门 + 黄铜包边" },
    { id: "hoist_lv1", img: TILE.hoistFrame(0), tile: { v: false, h: false }, note: "一级卷扬架 40×24：木柱 + 滚筒 + 手摇轮" },
    { id: "worker", img: TILE.person(0, "worker"), tile: { v: false, h: false }, note: "工人 36 高（画布 24×40，脚底贴最下行）" },
    { id: "resident", img: TILE.person(0, "resident"), tile: { v: false, h: false }, note: "住户 36 高：Lv2 入住用，同一套骨架换色" },
    { id: "cone", img: TILE.cone(0), tile: { v: false, h: false }, note: "交通锥 16×16" },
  ];
  for (const it of list) {
    saveAsset(it.img, {
      dir: "tiles", id: it.id, kind: "tile", pivot: { x: 0.5, y: 1 }, tile: it.tile, note: it.note,
    });
  }
  console.log(`图块 ${list.length} 件 → assets/tiles/`);
  return list.map((x) => x.id);
}

/* ---------------- 2. 远景剪影（同样由代码画，不引用外部图） ---------------- */
function buildBackdrops() {
  const list = [
    { id: "skyline", img: TILE.skyline(0), note: "城市天际线 320×56（切面里压暗到 16%–22%）" },
    { id: "towerblock", img: TILE.towerBlock(0), note: "远处板楼 64×160（压到 14%）" },
    { id: "cloud", img: TILE.cloud(0), note: "云带 240×40（压到 42%–50%）" },
  ];
  for (const it of list) {
    saveAsset(it.img, {
      dir: "sprites", id: it.id, kind: "sprite", pivot: { x: 0.5, y: 1 }, tile: { v: false, h: false }, note: it.note,
    });
  }
  console.log(`远景剪影 ${list.length} 件 → assets/sprites/`);
}

if (only === "tiles" || only === "all") buildTiles();
if (only === "sprites" || only === "all") buildBackdrops();
if (only === "all") {
  const { buildScenes } = await import("./scene.mjs");
  await buildScenes();
  const { buildManifest } = await import("./manifest.mjs");
  const { buildPreview } = await import("./preview.mjs");
  buildPreview(buildManifest());
  console.log("\n下一步：node src/check.mjs");
}
