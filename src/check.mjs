// 资产校验：尺寸 / alpha / 色数 / 清单一致 / 分层可还原
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import { A } from "./export.mjs";

const SOFT = new Set(["fg", "cloud"]);
const fails = [];
const warns = [];
const add = (id, m) => fails.push(`${id} · ${m}`);
const warn = (id, m) => warns.push(`${id} · ${m}`);

function colors(png) {
  const s = new Set();
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i + 3] === 0) continue;
    s.add((png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2]);
  }
  return s.size;
}

function checkPng(id, path, { allowSoft = false } = {}) {
  if (!existsSync(path)) { add(id, `缺文件 ${path}`); return null; }
  const png = PNG.sync.read(readFileSync(path));
  if (png.width % 8 || png.height % 8) add(id, `尺寸 ${png.width}×${png.height} 不是 8 的整数倍`);
  if (!allowSoft) {
    let soft = 0;
    for (let i = 3; i < png.data.length; i += 4) {
      const a = png.data[i];
      if (a !== 0 && a !== 255) soft++;
    }
    if (soft) add(id, `alpha 非二值：${soft} 个半透明像素`);
  }
  const c = colors(png);
  if (c > 48) warn(id, `色数 ${c} 超过单件基准 48`);
  return { png, c };
}

const rows = [];

/* 1) 图块 */
const tdir = A("assets", "tiles");
if (existsSync(tdir)) {
  for (const d of readdirSync(tdir, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const id = d.name;
    const jp = join(tdir, id, `${id}.json`);
    if (!existsSync(jp)) { add(id, "缺 json 标注"); continue; }
    const j = JSON.parse(readFileSync(jp, "utf8"));
    const r = checkPng(id, join(tdir, id, `${id}.png`));
    if (!r) continue;
    if (r.png.width !== j.size.w || r.png.height !== j.size.h) add(id, `标注尺寸 ${j.size.w}×${j.size.h} 与实际不符`);
    for (const k of ["app", "id", "kind", "image", "size", "pivot", "tile", "note"]) {
      if (j[k] === undefined) add(id, `标注缺字段 ${k}`);
    }
    if (j.pivot.x !== 0.5) add(id, "pivot.x 必须 0.5");
    if (j.tile && j.tile.v && j.size.h % 64 !== 0) add(id, `可垂直平铺但高度 ${j.size.h} 不是 64 的倍数`);
    if (j.tile && j.tile.h && j.size.w % 16 !== 0) add(id, `可水平平铺但宽度 ${j.size.w} 不是 16 的倍数`);
    rows.push({ id, w: r.png.width, h: r.png.height, c: r.c, kind: "tile" });
  }
}

/* 2) 精灵 */
const sdir = A("assets", "sprites");
if (existsSync(sdir)) {
  for (const d of readdirSync(sdir, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const id = d.name;
    const r = checkPng(id, join(sdir, id, `${id}.png`), { allowSoft: SOFT.has(id) });
    if (!r) continue;
    rows.push({ id, w: r.png.width, h: r.png.height, c: r.c, kind: "sprite" });
  }
}

/* 3) 切面：5 层齐全 + 分层叠加必须等于 scene.png */
const layers = ["bg", "structure", "elevator", "actors", "fg"];
for (const lv of ["lv1", "lv2"]) {
  const dir = A("assets", "scenes", lv);
  const scenePath = join(dir, "scene.png");
  if (!existsSync(scenePath)) { add(lv, "缺 scene.png"); continue; }
  const scene = PNG.sync.read(readFileSync(scenePath));
  const comp = new PNG({ width: scene.width, height: scene.height });
  for (const name of layers) {
    const p = A("assets", "layers", lv, `${name}.png`);
    if (!existsSync(p)) { add(lv, `缺层 ${name}.png`); continue; }
    const lay = PNG.sync.read(readFileSync(p));
    for (let i = 0; i < lay.data.length; i += 4) {
      if (lay.data[i + 3] === 0) continue;
      comp.data[i] = lay.data[i];
      comp.data[i + 1] = lay.data[i + 1];
      comp.data[i + 2] = lay.data[i + 2];
      comp.data[i + 3] = 255;
    }
  }
  let diff = 0;
  for (let i = 0; i < scene.data.length; i += 4) {
    if (scene.data[i + 3] !== comp.data[i + 3]) { diff++; continue; }
    if (scene.data[i + 3] === 0) continue;
    if (scene.data[i] !== comp.data[i] || scene.data[i + 1] !== comp.data[i + 1] || scene.data[i + 2] !== comp.data[i + 2]) diff++;
  }
  if (diff > 0) add(lv, `分层叠加与 scene.png 不一致：${diff} 个像素`);
  rows.push({ id: `${lv}/scene`, w: scene.width, h: scene.height, c: colors(scene), kind: "scene" });

  for (const f of ["scene-sheet.png", "scene.gif", "scene@2x.png"]) {
    if (!existsSync(join(dir, f))) add(lv, `缺 ${f}`);
  }
}

/* 4) manifest 与磁盘一致 */
if (!existsSync(A("manifest.json"))) add("manifest", "缺 manifest.json");
else {
  const m = JSON.parse(readFileSync(A("manifest.json"), "utf8"));
  if (m.scenes.length !== 2) add("manifest", `scenes 应为 2，实际 ${m.scenes.length}`);
  for (const t of m.tiles) if (!existsSync(A(t.image))) add(t.id, "manifest 指向的图片不存在");
  for (const s of m.sprites) if (!existsSync(A(s.image))) add(s.id, "manifest 指向的图片不存在");
  const tileCount = rows.filter((r) => r.kind === "tile").length;
  if (m.tiles.length !== tileCount) add("manifest", `tiles ${m.tiles.length} ≠ 磁盘 ${tileCount}`);
}

/* 输出 */
const pad = (s, n) => String(s).padEnd(n);
console.log(`校验 ${rows.length} 项 · 规则：尺寸 8 倍数 / alpha 二值 / 标注字段 / 分层可还原 / 清单一致\n`);
for (const r of rows) {
  console.log(`  ok  ${pad(r.id, 22)} ${String(r.w).padStart(3)}×${String(r.h).padStart(3)}  ${pad(r.kind, 7)} ${String(r.c).padStart(3)} 色`);
}
if (warns.length) { console.log(`\n提示 ${warns.length} 条`); for (const w of warns) console.log("  ! " + w); }
if (fails.length) { console.log(`\n不通过 ${fails.length} 条`); for (const f of fails) console.log("  x " + f); process.exit(1); }
console.log(`\n全部通过 ${rows.length} 项`);
