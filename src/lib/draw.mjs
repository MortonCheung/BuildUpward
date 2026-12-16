// 像素绘制原语：只有整数坐标、只有 1px 笔触、不做抗锯齿。
import { readFileSync, existsSync } from "node:fs";
import { PNG } from "pngjs";

const cache = new Map();

export function hex2rgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** 新建透明画布 */
export function canvas(w, h) {
  return new PNG({ width: w, height: h });
}

/** 单像素 */
export function px(img, x, y, hex, a = 255) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  const i = (y * img.width + x) * 4;
  const [r, g, b] = hex2rgb(hex);
  img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
}

/** 读取单像素 */
export function get(img, x, y) {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return null;
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}

/** 实心矩形 */
export function rect(img, x, y, w, h, hex, a = 255) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) px(img, xx, yy, hex, a);
}

/** 水平线 */
export function hline(img, x, y, w, hex, a = 255) { rect(img, x, y, w, 1, hex, a); }

/** 垂直线 */
export function vline(img, x, y, h, hex, a = 255) { rect(img, x, y, 1, h, hex, a); }

/** 1px 描边（不含抗锯齿） */
export function outline(img, x, y, w, h, hex, a = 255) {
  hline(img, x, y, w, hex, a);
  hline(img, x, y + h - 1, w, hex, a);
  vline(img, x, y, h, hex, a);
  vline(img, x + w - 1, y, h, hex, a);
}

/**
 * 3-2-1 弧角：像素圆角的标准做法（与标准文件图 4 一致）
 * 每个角按 r,r-1,...,1 的阶梯削掉三角区，填充 hex（传 null 表示挖空为透明）
 */
export function roundCorners(img, x, y, w, h, hex, r = 3) {
  const put = (cx, cy) => {
    if (hex === null) {
      const i = (cy * img.width + cx) * 4;
      if (cx >= 0 && cy >= 0 && cx < img.width && cy < img.height) {
        img.data[i] = 0; img.data[i + 1] = 0; img.data[i + 2] = 0; img.data[i + 3] = 0;
      }
    } else px(img, cx, cy, hex);
  };
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < r - i; j++) {
      put(x + i, y + j);                          // 左上
      put(x + w - 1 - i, y + j);                  // 右上
      put(x + i, y + h - 1 - j);                  // 左下
      put(x + w - 1 - i, y + h - 1 - j);          // 右下
    }
  }
}

/** 竖向分段渐变（硬边色带，bands = [[hex, 高度], ...]） */
export function bandsV(img, x, y, w, bands) {
  let cy = y;
  for (const [hex, h] of bands) { rect(img, x, cy, w, h, hex); cy += h; }
  return cy;
}

/** 确定性伪随机（同一坐标永远同一结果，保证构建可复现） */
export function hash(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695040888963407) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 撒点：在矩形内按概率撒单像素（用于石材/木纹，不用抖动） */
export function speckle(img, x, y, w, h, hex, prob, seed = 1, a = 255) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (hash(xx, yy, seed) < prob) px(img, xx, yy, hex, a);
    }
  }
}

/** 把整张贴图贴到目标（要求整数倍缩放，保证像素不糊） */
export function blit(dst, src, ox, oy, scale = 1) {
  for (let y = 0; y < src.height * scale; y++) {
    for (let x = 0; x < src.width * scale; x++) {
      const si = (Math.floor(y / scale) * src.width + Math.floor(x / scale)) * 4;
      if (src.data[si + 3] === 0) continue;
      const dx = ox + x, dy = oy + y;
      if (dx < 0 || dy < 0 || dx >= dst.width || dy >= dst.height) continue;
      const di = (dy * dst.width + dx) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = src.data[si + 3];
    }
  }
}

/** 只贴不透明像素之外的“乘色”贴图（用于夜景压暗） */
export function blitTint(dst, src, ox, oy, scale = 1, mul = 1) {
  for (let y = 0; y < src.height * scale; y++) {
    for (let x = 0; x < src.width * scale; x++) {
      const si = (Math.floor(y / scale) * src.width + Math.floor(x / scale)) * 4;
      if (src.data[si + 3] === 0) continue;
      const dx = ox + x, dy = oy + y;
      if (dx < 0 || dy < 0 || dx >= dst.width || dy >= dst.height) continue;
      const di = (dy * dst.width + dx) * 4;
      dst.data[di] = Math.min(255, Math.round(src.data[si] * mul));
      dst.data[di + 1] = Math.min(255, Math.round(src.data[si + 1] * mul));
      dst.data[di + 2] = Math.min(255, Math.round(src.data[si + 2] * mul));
      dst.data[di + 3] = 255;
    }
  }
}

/** 合成两层：把 top 叠到 base 上（只做 0/255 二值） */
export function over(base, top) {
  const out = new PNG({ width: base.width, height: base.height });
  out.data.set(base.data);
  for (let i = 0; i < top.data.length; i += 4) {
    if (top.data[i + 3] === 0) continue;
    out.data[i] = top.data[i];
    out.data[i + 1] = top.data[i + 1];
    out.data[i + 2] = top.data[i + 2];
    out.data[i + 3] = 255;
  }
  return out;
}

/** 整数倍放大（最近邻） */
export function scaleUp(img, s) {
  const out = new PNG({ width: img.width * s, height: img.height * s });
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const si = ((y / s | 0) * img.width + (x / s | 0)) * 4;
      const di = (y * out.width + x) * 4;
      out.data[di] = img.data[si];
      out.data[di + 1] = img.data[si + 1];
      out.data[di + 2] = img.data[si + 2];
      out.data[di + 3] = img.data[si + 3];
    }
  }
  return out;
}

/** 载入既有 PNG（带缓存） */
export function load(path) {
  if (!existsSync(path)) return null;
  if (cache.has(path)) return cache.get(path);
  const img = PNG.sync.read(readFileSync(path));
  cache.set(path, img);
  return img;
}

/** 3x5 点阵字（只用于尺寸/层号标注，不参与游戏美术） */
const FONT = {
  "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "001", "001", "001"],
  "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"],
  L: ["100", "100", "100", "100", "111"], V: ["101", "101", "101", "101", "010"],
};
export function text3x5(img, str, x, y, s, hex) {
  let cx = x;
  for (const ch of str) {
    const g = FONT[ch];
    if (g) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === "1") rect(img, cx + c * s, y + r * s, s, s, hex);
    cx += 4 * s;
  }
  return cx;
}
