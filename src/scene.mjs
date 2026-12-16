// 垂直切面母版：Lv1（起步·毛坯）与 Lv2（通电·完工）
// 输出：整幅切面 / 5 层分离 PNG / 4 帧动画 sheet + GIF
// 依赖顺序：bg → structure → elevator → actors → fg
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import gifencPkg from "gifenc";
const { GIFEncoder } = gifencPkg;
import { A } from "./export.mjs";
import { C } from "./lib/palette.mjs";
import * as D from "./lib/draw.mjs";
import {
  SCENE_W, SCENE_H, GROUND_Y, BUILD_X, BUILD_W, T,
  floorY, SILL, CAB_X, CAB_Y, SHAFT_X, SHAFT_MID, DOOR_L_X, DOOR_R_X,
} from "./lib/layout.mjs";
import * as TILE from "./tiles.mjs";

const SPR = (id) => D.load(A("assets", "sprites", id, `${id}.png`));
const TIL = (id) => D.load(A("assets", "tiles", id, `${id}.png`));

/* ============================ 关卡配置 ============================ */
export const LEVELS = {
  lv1: {
    id: "lv1",
    title: "Lv1 · 起步（毛坯 + 木架卷扬）",
    floors: [
      { n: 1, tile: "tile_lobby", variant: 0, ground: true },
      { n: 2, tile: "tile_floor_bare", variant: 0 },
      { n: 3, tile: "tile_floor_bare", variant: 0 },
      { n: 4, tile: "tile_floor_bare", variant: 0 },
    ],
    top: 4,
    cabFloor: 2,
    cab: "cab_lv1",
    hoist: true,
    crown: false,
  },
  lv2: {
    id: "lv2",
    title: "Lv2 · 通电（装玻璃 + 黄铜曳引）",
    floors: [
      { n: 1, tile: "tile_lobby", variant: 1, ground: true },
      { n: 2, tile: "tile_floor_bare", variant: 0 },
      { n: 3, tile: "tile_floor", variant: 1 },
      { n: 4, tile: "tile_floor", variant: 1 },
      { n: 5, tile: "tile_floor", variant: 1 },
    ],
    top: 5,
    cabFloor: 3,
    cab: "cab_lv2",
    hoist: false,
    crown: true,
  },
};

/* ============================ 背景层：天空 / 远景 / 云 ============================ */
function buildBg(lv, t) {
  const img = skyBackdrop(t);
  // 远景一律压暗，只做体量，不抢主楼
  const sky = SPR("skyline");
  if (sky) {
    D.blitTint(img, sky, -34, GROUND_Y - sky.height + 4, 1, 0.85);
    D.blitTint(img, sky, 194, GROUND_Y - sky.height + 12, 1, 0.7);
  }
  const tb = SPR("towerblock");
  if (tb) D.blitTint(img, tb, BUILD_X + BUILD_W + 10, GROUND_Y - tb.height - 6, 1, 0.5);
  const cl = SPR("cloud");
  if (cl) {
    D.blitTint(img, cl, 4 + [0, 4, 8, 13][t % 4], 92, 1, 0.42);
    D.blitTint(img, cl, 150 - [0, 4, 8, 13][t % 4], 48, 1, 0.34);
  }
  return img;
}

/* ============================ 天空 288×448 ============================ */
export function skyBackdrop(t = 0) {
  const img = D.canvas(SCENE_W, SCENE_H);
  const bands = [
    [0, C.sky0], [40, C.sky1], [84, C.sky2], [128, C.sky3],
    [168, C.sky4], [208, C.sky5], [248, C.sky6], [286, C.sky7],
    [330, C.sky8], [GROUND_Y, C.sky7],
  ];
  for (let i = 0; i < bands.length - 1; i++) {
    D.rect(img, 0, bands[i][0], SCENE_W, bands[i + 1][0] - bands[i][0], bands[i][1]);
  }
  // 星点只在高空
  for (let y = 2; y < 78; y++) {
    for (let x = 0; x < SCENE_W; x++) {
      const r = D.hash(x, y, 91);
      if (r > 0.9965) D.px(img, x, y, t % 2 ? C.steel6 : C.steel5);
    }
  }
  // 地平线暖光
  D.hline(img, 0, 330, SCENE_W, C.brass2);
  D.hline(img, 0, 331, SCENE_W, C.sky8);
  return img;
}

/* ============================ 结构层：街面 / 楼层 / 顶部 ============================ */
function buildStructure(lv, t) {
  const img = D.canvas(SCENE_W, SCENE_H);
  D.blit(img, TILE.groundStrip(t), 0, GROUND_Y);

  // 楼前警示带（施工围挡）
  for (let x = BUILD_X - 4; x < BUILD_X + BUILD_W + 4; x += 8) {
    D.rect(img, x, GROUND_Y + 13, 4, 4, C.brass3);
  }
  D.hline(img, BUILD_X - 4, GROUND_Y + 12, BUILD_W + 8, C.brass1);

  // 楼层
  for (const f of lv.floors) {
    const tile = f.tile === "tile_lobby"
      ? TILE.floorTile(t, f.variant, { ground: true })
      : TILE.floorTile(t, f.variant);
    D.blit(img, tile, BUILD_X, floorY(f.n));
  }

  // 顶部
  if (lv.crown) {
    D.blit(img, TILE.crownTile(t), BUILD_X, floorY(lv.top) - 24);
  } else {
    // 未封顶：露头钢筋 + 两根木撑
    const y = floorY(lv.top);
    for (let x = BUILD_X + 10; x < BUILD_X + 78; x += 8) {
      D.vline(img, x, y - 6, 6, C.brass1);
      D.px(img, x, y - 7, C.brass3);
    }
    for (let x = BUILD_X + 142; x < BUILD_X + 210; x += 8) {
      D.vline(img, x, y - 6, 6, C.brass1);
      D.px(img, x, y - 7, C.brass3);
    }
    D.rect(img, BUILD_X + 60, y - 10, 3, 10, C.wood2);
    D.rect(img, BUILD_X + 160, y - 10, 3, 10, C.wood2);

    // 外脚手架（只挂在未完工的一侧，交代「还在施工」）
    const sx = BUILD_X + BUILD_W + 2;
    const top = y - 4;
    for (const px of [sx + 2, sx + 14]) {
      D.rect(img, px, top, 2, GROUND_Y - top, C.wood2);
      D.vline(img, px, top, GROUND_Y - top, C.wood4);
    }
    for (let yy = top + 10; yy < GROUND_Y - 8; yy += 32) {
      D.rect(img, sx, yy, 18, 3, C.wood2);
      D.hline(img, sx, yy, 18, C.wood4);
      D.hline(img, sx, yy + 2, 18, C.wood0);
    }
    // 每个开间一道斜撑，到地面收住
    for (let yy = top + 10; yy < GROUND_Y - 8; yy += 64) {
      const n = Math.min(30, GROUND_Y - yy - 4);
      for (let i = 0; i < n; i++) D.px(img, sx + 2 + (i >> 1), yy + 3 + i, C.wood1);
    }
  }

  // 街面道具（只有两个锥）
  const cone = TIL("cone");
  if (cone) {
    D.blit(img, cone, BUILD_X - 22, GROUND_Y + 20 - cone.height);
    D.blit(img, cone, BUILD_X + BUILD_W + 12, GROUND_Y + 20 - cone.height);
  }
  return img;
}

/* ============================ 电梯层 ============================ */
function cable(img, x, y0, len, t, w = 2) {
  if (len <= 0) return;
  D.rect(img, x, y0, w, len, C.steel1);
  if (w > 1) D.vline(img, x + w - 1, y0, len, C.steel3);
  const ph = (t * 9) % Math.max(1, len);
  for (let i = 0; i < 8; i++) {
    const yy = y0 + Math.floor((ph + i) % len);
    D.px(img, x, yy, i < 2 ? C.teal4 : i < 5 ? C.teal3 : C.teal2);
  }
}

/** 轿厢层门打开：把结构层画好的门扇换成暗洞 + 黄铜门套 */
function openDoor(img, x, floorTop) {
  const oy = floorTop + T.DOOR_Y, oh = T.DOOR_H;
  D.rect(img, x + 1, oy, 6, oh, C.void);
  D.vline(img, x + 1, oy, oh, C.brass2);
  D.vline(img, x + 2, oy, oh, C.brass3);
  D.vline(img, x + 5, oy, oh, C.brass3);
  D.vline(img, x + 6, oy, oh, C.brass1);
  D.hline(img, x + 1, oy - 1, 6, C.brass4);
  D.hline(img, x + 1, floorTop + T.SURFACE - 2, 6, C.teal2);
}

function buildElevator(lv, t) {
  const img = D.canvas(SCENE_W, SCENE_H);
  const cabY = CAB_Y(lv.cabFloor);
  const cab = TIL(lv.cab);

  // —— 顶部机构 ——
  if (lv.hoist) {
    D.blit(img, TILE.hoistFrame(t), BUILD_X + 92, floorY(lv.top) - 24);
  }

  // —— 缆绳 ——
  const ropeTop = lv.crown ? floorY(lv.top) - 8 : floorY(lv.top) - 14;
  cable(img, SHAFT_MID - 1, ropeTop, cabY - ropeTop, t, 2);

  // —— 配重（挂在井道上方，深色压后）——
  if (lv.crown) {
    const cwY = floorY(lv.top) - 24 + 32;
    cable(img, SHAFT_X + 5, ropeTop, cwY - ropeTop, t, 1);
    D.rect(img, SHAFT_X + 1, cwY, 8, 28, C.steel2);
    D.outline(img, SHAFT_X + 1, cwY, 8, 28, C.steel0);
    D.vline(img, SHAFT_X + 2, cwY + 1, 26, C.steel4);
    for (const y of [cwY + 4, cwY + 12, cwY + 20]) D.hline(img, SHAFT_X + 2, y, 6, C.brass2);
    D.vline(img, SHAFT_X + 8, cwY + 1, 26, C.teal1);
  }

  // —— 井底发射座 ——
  D.blit(img, TILE.launchPad(t), BUILD_X + 92, SILL(1) - 16);

  // —— 轿厢所在层开门 ——
  openDoor(img, DOOR_L_X, floorY(lv.cabFloor));
  openDoor(img, DOOR_R_X, floorY(lv.cabFloor));

  // —— 轿厢 ——
  if (cab) D.blit(img, cab, CAB_X, cabY);
  return img;
}

/* ============================ 角色层 ============================ */
function actor(img, id, cx, feetY, flip) {
  const sp = TIL(id) ?? SPR(id);
  if (!sp) { console.warn("  缺角色", id); return; }
  const w = sp.width;
  for (let y = 0; y < sp.height; y++) {
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4;
      if (sp.data[si + 3] === 0) continue;
      const dx = cx - (w >> 1) + (flip ? w - 1 - x : x);
      const dy = feetY - sp.height + y;
      if (dx < 0 || dy < 0 || dx >= img.width || dy >= img.height) continue;
      const di = (dy * img.width + dx) * 4;
      img.data[di] = sp.data[si];
      img.data[di + 1] = sp.data[si + 1];
      img.data[di + 2] = sp.data[si + 2];
      img.data[di + 3] = 255;
    }
  }
}

function buildActors(lv, t) {
  const img = D.canvas(SCENE_W, SCENE_H);
  if (lv.id === "lv1") {
    actor(img, "worker", BUILD_X + 42, SILL(2), false);
    actor(img, "worker", BUILD_X + 176, SILL(3), true);
    actor(img, "worker", BUILD_X - 6, GROUND_Y + 20, false);
  } else {
    actor(img, "resident", BUILD_X + 44, SILL(4), false);
    actor(img, "worker", BUILD_X + 178, SILL(2), true);
    actor(img, "resident", BUILD_X + 196, GROUND_Y + 20, true);
  }
  void t;
  return img;
}

/* ============================ 前景层：只在井道里做少量光效 ============================ */
function buildFg(lv, t) {
  const img = D.canvas(SCENE_W, SCENE_H);
  // 发射座上升的热流
  for (let i = 0; i < 10; i++) {
    const yy = SILL(1) - 18 - ((i * 6 + t * 5) % 40);
    const xx = SHAFT_X + 6 + ((i * 7) % 24);
    D.px(img, xx, yy, i % 3 ? C.teal1 : C.teal2);
  }
  // 井道里的空气尘
  for (let i = 0; i < 26; i++) {
    const x = SHAFT_X + 2 + ((D.hash(i, 3, 5) * (T.SH_W - 4)) | 0);
    const y = ((D.hash(i, 7, 9) * (GROUND_Y - 60)) | 0) + 40 + (t % 2);
    D.px(img, x, y, C.steel4);
  }
  return img;
}

/* ============================ 合成 + 导出 ============================ */
function compose(layers) {
  let out = layers[0];
  for (let i = 1; i < layers.length; i++) out = D.over(out, layers[i]);
  return out;
}

function gif(frames, path, delay = 220) {
  const enc = GIFEncoder();
  for (const f of frames) {
    const rgba = new Uint8Array(f.data);
    const pal = _q(rgba, 255);
    const idx = _a(rgba, pal);
    enc.writeFrame(idx, f.width, f.height, { palette: pal, delay });
  }
  enc.finish();
  writeFileSync(path, enc.bytes());
}

let _q, _a;
async function loadGif() {
  const m = await import("gifenc");
  _q = m.quantize ?? m.default.quantize;
  _a = m.applyPalette ?? m.default.applyPalette;
}

export async function buildScenes() {
  await loadGif();

  const report = [];
  for (const lv of Object.values(LEVELS)) {
    const dir = A("assets", "scenes", lv.id);
    mkdirSync(dir, { recursive: true });
    const layDir = A("assets", "layers", lv.id);
    mkdirSync(layDir, { recursive: true });

    const frames = [];
    for (let t = 0; t < 4; t++) {
      const layers = {
        bg: buildBg(lv, t),
        structure: buildStructure(lv, t),
        elevator: buildElevator(lv, t),
        actors: buildActors(lv, t),
        fg: buildFg(lv, t),
      };
      if (t === 0) {
        for (const [name, im] of Object.entries(layers)) {
          writeFileSync(join(layDir, `${name}.png`), PNG.sync.write(im));
          writeFileSync(join(layDir, `${name}@2x.png`), PNG.sync.write(D.scaleUp(im, 2)));
        }
      }
      frames.push(compose([layers.bg, layers.structure, layers.elevator, layers.actors, layers.fg]));
    }

    writeFileSync(join(dir, "scene.png"), PNG.sync.write(frames[0]));
    writeFileSync(join(dir, "scene@2x.png"), PNG.sync.write(D.scaleUp(frames[0], 2)));

    const sheet = new PNG({ width: SCENE_W * 4, height: SCENE_H });
    frames.forEach((f, i) => {
      for (let y = 0; y < SCENE_H; y++) {
        for (let x = 0; x < SCENE_W; x++) {
          const si = (y * SCENE_W + x) * 4;
          const di = (y * SCENE_W * 4 + i * SCENE_W + x) * 4;
          sheet.data[di] = f.data[si];
          sheet.data[di + 1] = f.data[si + 1];
          sheet.data[di + 2] = f.data[si + 2];
          sheet.data[di + 3] = 255;
        }
      }
    });
    writeFileSync(join(dir, "scene-sheet.png"), PNG.sync.write(sheet));

    const flat = frames.map((f) => {
      const o = new PNG({ width: f.width, height: f.height });
      for (let i = 0; i < f.data.length; i += 4) {
        if (f.data[i + 3] === 0) {
          o.data[i] = 11; o.data[i + 1] = 16; o.data[i + 2] = 23; o.data[i + 3] = 255;
        } else {
          o.data[i] = f.data[i]; o.data[i + 1] = f.data[i + 1];
          o.data[i + 2] = f.data[i + 2]; o.data[i + 3] = 255;
        }
      }
      return o;
    });
    gif(flat, join(dir, "scene.gif"));

    report.push({ id: lv.id, title: lv.title });
    console.log(`切面 ${lv.id} → assets/scenes/${lv.id}/ (5 层 + 4 帧)`);
  }
  return report;
}
