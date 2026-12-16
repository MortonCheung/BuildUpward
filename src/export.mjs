// 导出工具：一件资产 = 目录 + 1x png + 放大 png + json 标注
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { scaleUp } from "./lib/draw.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const A = (...p) => join(ROOT, ...p);

export function saveAsset(img, { dir, id, kind, pivot, tile, note, meta = {} }) {
  const out = A("assets", dir, id);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${id}.png`), PNG.sync.write(img));
  writeFileSync(join(out, `${id}@4x.png`), PNG.sync.write(scaleUp(img, 4)));
  const json = {
    app: "《向上施工》core-kit",
    id,
    kind,
    image: `${id}.png`,
    size: { w: img.width, h: img.height },
    pivot: pivot ?? { x: 0.5, y: 0.5 },
    tile: tile ?? null,
    note: note ?? "",
    ...meta,
  };
  writeFileSync(join(out, `${id}.json`), JSON.stringify(json, null, 2));
  return out;
}
