// 生成 manifest.json：引擎只需读这一个文件
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { A } from "./export.mjs";
import { LEVELS } from "./scene.mjs";
import { C } from "./lib/palette.mjs";

const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

function scan(dir) {
  const base = A("assets", dir);
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const jp = join(base, d.name, `${d.name}.json`);
      if (!existsSync(jp)) return null;
      const j = readJson(jp);
      const m = j.meta ?? j;   // 兼容两种 json 结构
      return {
        id: m.id,
        image: `assets/${dir}/${d.name}/${d.name}.png`,
        image2x: `assets/${dir}/${d.name}/${d.name}@4x.png`,
        size: m.size,
        pivot: m.pivot,
        tile: m.tile ?? null,
        note: m.note ?? "",
        frames: m.frames ?? 1,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function buildManifest() {
  const scenes = Object.values(LEVELS).map((lv) => ({
    id: lv.id,
    title: lv.title,
    size: { w: 288, h: 448 },
    image: `assets/scenes/${lv.id}/scene.png`,
    image2x: `assets/scenes/${lv.id}/scene@2x.png`,
    sheet: `assets/scenes/${lv.id}/scene-sheet.png`,
    gif: `assets/scenes/${lv.id}/scene.gif`,
    frames: 4,
    fps: 4,
    floors: lv.floors.map((f) => ({ floor: f.n, tile: f.tile, variant: f.variant, ground: !!f.ground })),
    elevator: { cab: lv.cab, floor: lv.cabFloor, doors: "open-at-cab" },
    layers: {
      bg: `assets/layers/${lv.id}/bg.png`,
      structure: `assets/layers/${lv.id}/structure.png`,
      elevator: `assets/layers/${lv.id}/elevator.png`,
      actors: `assets/layers/${lv.id}/actors.png`,
      fg: `assets/layers/${lv.id}/fg.png`,
    },
    layerOrder: ["bg", "structure", "elevator", "actors", "fg"],
  }));

  const manifest = {
    name: "@buildupward/core-kit",
    version: "1.1.0",
    title: "《向上施工》核心玩法美术资产包 v1.1（比例尺重定 · 房间无内饰）",
    standard: {
      unit: "1 设计像素 = 1px（整数倍 1/2/3/4/6/8 放大，最近邻）",
      baseTile: 16,
      grid: 8,
      floorHeight: 64,
      buildingWidth: 224,
      scene: { w: 288, h: 448 },
      alpha: "0 或 255（软边仅限 cloud / fg 光效）",
      light: "左上暖主光，右下电力青补光",
      outline: "1px 暗描边，不抖动、不抗锯齿",
      // 比例尺：先定尺子再画东西，任何新件都必须落在这张表里
      scale: {
        pxPerMeter: 20,
        floorHeight: 64,
        workerHeight: 36,
        cab: { w: 30, h: 48 },
        door: { h: 40 },
        window: { w: 28, h: 36 },
        roomWidth: 80,
        shaftWidth: 36,
      },
      interior: "房间内不放任何家具/灯具/装饰，只有背墙、窗洞、楼板、层门",
      palette: C,
    },
    scenes,
    tiles: scan("tiles"),
    sprites: scan("sprites"),
  };

  writeFileSync(A("manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`manifest.json：${scenes.length} 个切面 · ${manifest.tiles.length} 件图块 · ${manifest.sprites.length} 件精灵`);
  return manifest;
}
