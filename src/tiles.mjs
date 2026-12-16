// 建筑图块 + 核心玩法专用件（全部由代码绘制，没有一张手工修图）
//
// 设计原则（这一版重写的核心）：
//   1. 房间里不放任何内饰：只有背墙、窗洞、楼板、层门这些东西本身。
//   2. 一切尺寸按 layout.mjs 的「1 米 ≈ 20px」尺子走，小件就是小件。
//   3. 越低级越简陋：Lv1 只有没装玻璃的洞和木模板，Lv2 才装玻璃与女儿墙。
import { C } from "./lib/palette.mjs";
import * as D from "./lib/draw.mjs";
import { T, SCENE_W, BUILD_W } from "./lib/layout.mjs";

/* ============================ 房间结构（无内饰） ============================ */

/** 房间背墙：剖开后看到的暗面，只有浇筑分格，没有任何家具 */
function shell(img, x0, w, fin) {
  D.rect(img, x0, 0, w, T.SURFACE, fin ? C.steel2 : C.steel1);
  D.hline(img, x0, 0, w, C.steel0);                     // 天花板压暗
  D.hline(img, x0, 1, w, fin ? C.steel1 : C.steel0);
  for (let x = x0 + 16; x < x0 + w - 4; x += 16) {
    D.vline(img, x, 2, T.SURFACE - 5, fin ? C.steel1 : C.steel0);
  }
  D.hline(img, x0, T.SURFACE - 3, w, C.steel0);         // 地面阴影
  D.hline(img, x0, T.SURFACE - 2, w, fin ? C.steel1 : C.steel0);
}

/** 窗：洞里就是楼外的黄昏天空；fin=false 是没装玻璃的毛坯洞 */
function windowUnit(img, x, y, w, h, fin, t) {
  const cut = Math.round(h * 0.45);
  D.rect(img, x, y, w, h, C.sky3);
  D.rect(img, x, y + cut, w, h - cut, C.sky4);
  D.hline(img, x, y + h - 4, w, C.sky5);
  D.outline(img, x - 1, y - 1, w + 2, h + 2, C.steel0);

  if (fin) {
    // 玻璃：一道斜向天光 + 竖中挺 + 窗台
    for (let i = 0; i < 9; i++) D.px(img, x + 5 + i, y + 12 - i, C.steel6);
    D.vline(img, x + (w >> 1), y, h, C.steel1);
    D.vline(img, x + (w >> 1) - 1, y, h, C.steel4);
    D.rect(img, x - 2, y + h, w + 4, 2, C.stone3);
    D.hline(img, x - 2, y + h, w + 4, C.stone4);
    D.hline(img, x - 2, y + h + 1, w + 4, C.steel0);
  } else {
    // 毛坯洞：洞口毛糙 + 一根临时斜撑（一眼看出还没装窗）
    for (let i = 0; i < 4; i++) {
      D.px(img, x + 2 + i * 7, y + (i % 2 ? 0 : h - 1), C.steel2);
      D.px(img, x + 2 + i * 7, y + (i % 2 ? 1 : h - 2), C.steel2);
    }
    for (let i = 1; i < h - 1; i++) {
      const bx = x + 1 + Math.round((i * (w - 2)) / (h - 2));
      D.px(img, bx, y + i, C.wood2);
      D.px(img, bx - 1, y + i, C.wood1);
    }
    D.rect(img, x - 1, y + h, w + 2, 2, C.wood2);
    D.hline(img, x - 1, y + h, w + 2, C.wood4);
    D.vline(img, x + 6, y + h - 3, 3, C.brass1);
    D.vline(img, x + w - 8, y + h - 3, 3, C.brass1);
    void t;
  }
}

/** 一层大门：整跨落地开口；fin=true 才是黄铜门套，毛坯只有木框 */
function gateway(img, x, w, fin) {
  const y = 14, h = T.SURFACE - y;
  const cut = Math.round(h * 0.45);
  D.rect(img, x, y, w, h, C.sky3);
  D.rect(img, x, y + cut, w, h - cut, C.sky4);
  D.hline(img, x, T.SURFACE - 4, w, C.sky5);
  D.outline(img, x - 1, y - 1, w + 2, h + 1, C.steel0);
  if (fin) {
    D.rect(img, x - 2, y - 3, w + 4, 3, C.brass2);
    D.hline(img, x - 2, y - 3, w + 4, C.brass4);
    D.vline(img, x - 2, y - 3, h + 2, C.brass1);
    D.vline(img, x + w + 1, y - 3, h + 2, C.brass1);
    D.hline(img, x - 2, T.SURFACE - 1, w + 4, C.brass0);
  } else {
    D.rect(img, x - 2, y - 3, w + 4, 3, C.wood2);          // 木过梁
    D.hline(img, x - 2, y - 3, w + 4, C.wood4);
    D.vline(img, x - 2, y - 3, h + 2, C.wood1);
    D.vline(img, x + w + 1, y - 3, h + 2, C.wood1);
    D.hline(img, x - 2, T.SURFACE - 1, w + 4, C.wood0);
  }
}

/** 井道壁 + 层门（剖切后看到的是门边，所以门扇只有 2px 厚） */
function shaftWall(img, x, fin) {
  D.rect(img, x, 0, T.PT_W, T.SURFACE, fin ? C.steel2 : C.steel1);
  D.vline(img, x, 0, T.SURFACE, C.steel0);
  D.vline(img, x + T.PT_W - 1, 0, T.SURFACE, C.steel0);
  D.vline(img, x + 1, 0, T.SURFACE, fin ? C.steel3 : C.steel1);

  const oy = T.DOOR_Y, oh = T.DOOR_H;
  // 门套
  D.rect(img, x + 1, oy, 6, oh, C.void);
  D.vline(img, x + 1, oy, oh, C.brass1);
  D.vline(img, x + 6, oy, oh, C.brass1);
  // 门扇
  D.rect(img, x + 3, oy, 2, oh, fin ? C.steel1 : C.wood1);
  D.vline(img, x + 3, oy, oh, fin ? C.steel4 : C.wood3);
  // 门楣（受光的黄铜）
  D.hline(img, x + 1, oy - 1, 6, C.brass2);
  D.hline(img, x + 1, oy - 2, 6, C.brass4);
  // 门槛
  D.hline(img, x + 1, T.SURFACE - 2, 6, C.brass1);
}

/** 井道内部：纯暗腔，两侧导轨 */
function shaftWell(img, fin) {
  D.rect(img, T.X_SH, 0, T.SH_W, T.SURFACE, C.void);
  D.rect(img, T.X_SH, 0, 2, T.SURFACE, fin ? C.steel1 : C.wood0);
  D.rect(img, T.X_SH + T.SH_W - 2, 0, 2, T.SURFACE, fin ? C.steel1 : C.wood0);
  if (fin) {
    D.vline(img, T.X_SH + 1, 0, T.SURFACE, C.teal1);
    D.vline(img, T.X_SH + T.SH_W - 2, 0, T.SURFACE, C.teal1);
  }
}

/** 楼板断面 + 外墙 */
function slabAndWalls(img, fin) {
  // 外墙
  for (const x of [T.X_EWL, T.X_EWR]) {
    D.rect(img, x, 0, T.EW_W, T.SURFACE, fin ? C.steel2 : C.steel1);
    D.vline(img, x, 0, T.SURFACE, C.steel0);
    if (fin) {
      D.vline(img, x + 1, 0, T.SURFACE, C.steel4);
      D.vline(img, x + T.EW_W - 2, 0, T.SURFACE, C.steel1);
    } else {
      D.vline(img, x + 1, 0, T.SURFACE, C.wood2);                 // 木夹板条
      for (let y = 4; y < T.SURFACE; y += 8) D.hline(img, x + 2, y, 3, C.steel0);
    }
    D.vline(img, x + T.EW_W - 1, 0, T.SURFACE, C.steel0);
  }
  // 楼板
  D.hline(img, 0, T.SURFACE, T.W, fin ? C.stone4 : C.stone3);
  D.rect(img, 0, T.SURFACE + 1, T.W, T.SLAB_H - 2, fin ? C.stone2 : C.stone1);
  D.speckle(img, 0, T.SURFACE + 1, T.W, T.SLAB_H - 2, fin ? C.stone1 : C.stone0, 0.18, 13);
  D.hline(img, 0, T.H - 1, T.W, C.steel0);
}

/* ============================ 楼层图块 224×64 ============================ */
/** variant: 0 毛坯（Lv1）/ 1 完工（Lv2）；opts.ground = 一层 */
export function floorTile(t = 0, variant = 0, opts = {}) {
  const img = D.canvas(T.W, T.H);
  const fin = variant === 1;
  const ground = !!opts.ground;

  for (const x0 of [T.X_RML, T.X_RMR]) shell(img, x0, T.RM_W, fin);

  for (const x0 of [T.X_RML, T.X_RMR]) {
    if (ground && x0 === T.X_RML) gateway(img, x0 + 8, T.RM_W - 16, fin);
    else {
      windowUnit(img, x0 + 8, T.WIN_Y, T.WIN_W, T.WIN_H, fin, t);
      windowUnit(img, x0 + 44, T.WIN_Y, T.WIN_W, T.WIN_H, fin, t);
    }
  }

  for (const x of [T.X_PTL, T.X_PTR]) shaftWall(img, x, fin);
  shaftWell(img, fin);
  slabAndWalls(img, fin);
  return img;
}

/* ============================ 顶部收头 224×24（Lv2） ============================ */
export function crownTile(t = 0) {
  const img = D.canvas(T.W, 24);
  const on = t % 2 === 0;

  // 屋面板（同时当作顶层天花板）
  D.rect(img, 0, 18, T.W, 6, C.stone2);
  D.hline(img, 0, 18, T.W, C.stone4);
  D.hline(img, 0, 23, T.W, C.steel0);
  D.speckle(img, 0, 19, T.W, 4, C.stone1, 0.2, 17);

  // 女儿墙（左右各一）
  for (const x of [0, T.W - T.EW_W]) {
    D.rect(img, x, 6, T.EW_W, 12, C.steel2);
    D.vline(img, x, 6, 18, C.steel0);
    D.vline(img, x + 1, 6, 12, C.steel4);
    D.hline(img, x, 6, T.EW_W, C.steel3);
    D.vline(img, x + T.EW_W - 1, 6, 18, C.steel0);
  }
  // 檐口压顶
  D.rect(img, 0, 6, T.W, 2, C.steel3);
  D.hline(img, 0, 5, T.W, C.steel5);
  // 栏杆立柱
  for (let x = 8; x < T.W - 8; x += 24) {
    D.vline(img, x, 0, 6, C.steel2);
    D.px(img, x, 0, C.steel4);
  }

  // 井道顶的曳引机房（36 宽，正对井道）
  const mx = T.X_SH;
  D.rect(img, mx, 4, T.SH_W, 14, C.steel2);
  D.outline(img, mx, 4, T.SH_W, 14, C.steel0);
  D.hline(img, mx + 1, 5, T.SH_W - 2, C.steel4);
  for (let x = mx + 4; x < mx + T.SH_W - 4; x += 6) D.vline(img, x, 7, 5, C.steel1);
  // 曳引轮
  D.rect(img, mx + 14, 12, 8, 8, C.brass2);
  D.hline(img, mx + 14, 12, 8, C.brass4);
  D.px(img, mx + 17, 15, C.brass0);
  D.px(img, mx + 18, 16, C.brass0);
  // 航空障碍灯
  D.rect(img, 2, 0, 2, 4, on ? C.red2 : C.red1);
  D.rect(img, T.W - 4, 0, 2, 4, on ? C.red1 : C.red2);
  return img;
}

/* ============================ 街面 288×64 ============================ */
export function groundStrip(t = 0) {
  const img = D.canvas(SCENE_W, 64);
  // 人行道
  D.rect(img, 0, 0, SCENE_W, 20, C.stone2);
  D.hline(img, 0, 0, SCENE_W, C.stone4);
  D.hline(img, 0, 1, SCENE_W, C.stone3);
  D.speckle(img, 0, 2, SCENE_W, 18, C.stone1, 0.07, 7);
  for (let x = 0; x < SCENE_W; x += 16) D.vline(img, x, 2, 18, C.stone1);
  // 路缘
  D.rect(img, 0, 20, SCENE_W, 4, C.stone3);
  D.hline(img, 0, 20, SCENE_W, C.stone4);
  D.hline(img, 0, 23, SCENE_W, C.stone0);
  // 沥青
  D.rect(img, 0, 24, SCENE_W, 40, C.stone0);
  D.speckle(img, 0, 24, SCENE_W, 40, C.stone1, 0.035, 5);
  for (let x = 4; x < SCENE_W; x += 32) D.rect(img, x, 44, 16, 2, C.stone3);
  void t;
  return img;
}

/* ============================ 发射底座 40×16 ============================ */
export function launchPad(t = 0) {
  const img = D.canvas(40, 16);
  const hot = t % 2 === 0;
  // 台面
  D.rect(img, 2, 2, 36, 3, C.brass3);
  D.hline(img, 2, 2, 36, C.brass5);
  // 立面
  D.rect(img, 2, 5, 36, 9, C.brass1);
  // 弹簧圈（两处）
  for (const cx of [6, 28]) {
    for (let i = 0; i < 4; i++) {
      D.px(img, cx + i, 6 + i, C.brass3);
      D.px(img, cx + 3 - i, 6 + i, C.brass3);
    }
    for (let i = 0; i < 3; i++) {
      D.px(img, cx + i, 10 + i, C.brass2);
      D.px(img, cx + 2 - i, 10 + i, C.brass2);
    }
  }
  // 中段警示条
  for (let x = 15; x < 25; x += 2) D.vline(img, x, 6, 8, C.brass4);
  // 能量环
  D.hline(img, 4, 3, 32, hot ? C.teal3 : C.teal2);
  D.hline(img, 4, 4, 32, hot ? C.teal2 : C.teal1);
  // 底沿
  D.hline(img, 2, 14, 36, C.brass0);
  D.hline(img, 2, 15, 36, C.brass0);
  return img;
}

/* ============================ 最低级轿厢 32×48（木板 + 锈铁） ============================ */
export function cabLv1(t = 0) {
  const img = D.canvas(32, 48);
  const ok = t % 2 === 0;
  // 厢体
  D.rect(img, 1, 4, 30, 44, C.wood2);
  for (let y = 12; y < 44; y += 8) D.hline(img, 1, y, 30, C.wood1);   // 板缝
  D.vline(img, 2, 4, 44, C.wood4);                                    // 左受光
  D.vline(img, 3, 4, 44, C.wood3);
  D.rect(img, 1, 44, 30, 4, C.wood1);                                 // 底槛
  D.hline(img, 1, 44, 30, C.wood4);
  // 铁箍
  for (const sy of [10, 34]) {
    D.rect(img, 1, sy, 30, 3, C.steel1);
    D.hline(img, 1, sy, 30, C.steel3);
    D.hline(img, 1, sy + 2, 30, C.steel0);
    D.px(img, 5, sy + 1, C.brass2);
    D.px(img, 26, sy + 1, C.brass2);
  }
  // 单开门缝 + 门把
  D.vline(img, 17, 4, 40, C.wood0);
  D.vline(img, 16, 4, 40, C.wood3);
  D.rect(img, 12, 26, 2, 4, C.brass2);
  // 小观察窗
  D.rect(img, 8, 15, 8, 6, C.teal0);
  D.rect(img, 9, 16, 6, 4, ok ? C.teal2 : C.teal1);
  D.hline(img, 9, 16, 6, ok ? C.teal3 : C.teal2);
  // 顶梁 + 吊钩
  D.rect(img, 1, 0, 30, 4, C.steel2);
  D.hline(img, 1, 0, 30, C.steel4);
  D.hline(img, 1, 3, 30, C.steel0);
  D.rect(img, 14, 0, 4, 3, C.brass2);
  D.px(img, 15, 0, C.brass4);
  // 外描边
  D.vline(img, 1, 0, 48, C.steel0);
  D.vline(img, 30, 0, 48, C.steel0);
  D.hline(img, 1, 47, 30, C.steel0);
  return img;
}

/* ============================ 黄铜轿厢 32×48（Lv2） ============================ */
export function cabLv2(t = 0) {
  const img = D.canvas(32, 48);
  const ok = t % 2 === 0;
  // 厢体
  D.rect(img, 1, 4, 30, 44, C.steel2);
  D.vline(img, 2, 4, 44, C.steel5);      // 左受光
  D.vline(img, 3, 4, 44, C.steel4);
  D.vline(img, 4, 4, 44, C.steel3);
  D.vline(img, 28, 4, 44, C.steel1);
  // 双开门：中缝 + 黄铜包边
  for (const x of [5, 27]) {
    D.vline(img, x, 4, 44, C.brass1);
    D.vline(img, x + (x < 16 ? 1 : -1), 4, 44, C.brass3);
  }
  D.rect(img, 15, 5, 2, 42, C.steel0);
  D.vline(img, 14, 5, 42, C.steel4);
  // 观察窗
  D.rect(img, 7, 14, 6, 5, C.teal0);
  D.rect(img, 8, 15, 4, 3, ok ? C.teal3 : C.teal2);
  D.rect(img, 19, 14, 6, 5, C.teal0);
  D.rect(img, 20, 15, 4, 3, ok ? C.teal2 : C.teal1);
  // 踢脚 + 黄铜腰线
  D.hline(img, 1, 38, 30, C.brass2);
  D.rect(img, 1, 44, 30, 4, C.steel1);
  D.hline(img, 1, 44, 30, C.brass3);
  // 顶梁 + 曳引吊点
  D.rect(img, 1, 0, 30, 4, C.brass1);
  D.hline(img, 1, 0, 30, C.brass4);
  D.hline(img, 1, 3, 30, C.brass0);
  D.rect(img, 14, 0, 4, 3, C.brass3);
  D.px(img, 15, 0, C.brass5);
  // 外描边
  D.vline(img, 1, 0, 48, C.steel0);
  D.vline(img, 30, 0, 48, C.steel0);
  D.hline(img, 1, 47, 30, C.steel0);
  return img;
}

/* ============================ 一级卷扬架 40×24（木头 + 手摇轮） ============================ */
export function hoistFrame(t = 0) {
  const img = D.canvas(40, 24);
  // 左右木柱
  for (const x of [2, 32]) {
    D.rect(img, x, 0, 6, 24, C.wood2);
    D.vline(img, x, 0, 24, C.wood4);
    D.vline(img, x + 5, 0, 24, C.wood0);
  }
  // 顶梁
  D.rect(img, 0, 0, 40, 5, C.wood3);
  D.hline(img, 0, 0, 40, C.wood4);
  D.hline(img, 0, 4, 40, C.wood0);
  // 卷扬滚筒
  D.rect(img, 8, 3, 24, 7, C.steel2);
  D.hline(img, 8, 3, 24, C.steel4);
  D.hline(img, 8, 9, 24, C.steel0);
  for (let x = 10; x < 30; x += 4) D.vline(img, x, 4, 5, C.steel1);
  // 手摇轮
  D.rect(img, 34, 8, 3, 3, C.brass2);
  const a = t % 4;
  D.px(img, 35 + [0, 1, 0, -1][a], 8 + [1, 0, -1, 0][a], C.brass4);
  // 底脚
  D.hline(img, 2, 23, 6, C.wood1);
  D.hline(img, 32, 23, 6, C.wood1);
  return img;
}

/* ============================ 人 24×40（脚底压在画布最下一行） ============================ */
const PERSON = {
  worker: { hat0: C.brass4, hat1: C.brass5, hat2: C.brass3, brim: C.brass2, body: C.steel3, body2: C.steel2, belt: C.brass4 },
  resident: { hat0: C.steel4, hat1: C.steel6, hat2: C.steel3, brim: C.steel2, body: C.red1, body2: C.red0, belt: C.teal3 },
};

export function person(t = 0, kind = "worker") {
  const p = PERSON[kind] ?? PERSON.worker;
  const img = D.canvas(24, 40);

  // 安全帽：顶 8 宽 → 帽檐 12 宽
  D.rect(img, 8, 4, 8, 2, p.hat0);
  D.hline(img, 9, 4, 5, p.hat1);
  D.rect(img, 7, 6, 10, 1, p.hat2);
  D.rect(img, 6, 7, 12, 1, p.brim);

  // 头
  D.rect(img, 8, 8, 8, 5, C.skin1);
  D.hline(img, 8, 8, 8, C.skin0);
  D.px(img, 9, 10, C.steel0);
  D.px(img, 14, 10, C.steel0);
  D.rect(img, 9, 13, 6, 1, C.skin0);
  D.rect(img, 10, 14, 4, 1, C.skin0);

  // 上身
  D.rect(img, 7, 15, 10, 11, p.body);
  D.vline(img, 7, 15, 11, p.body2);
  D.vline(img, 16, 15, 11, p.body2);
  D.hline(img, 7, 15, 10, p.hat2);
  D.hline(img, 7, 18, 10, p.belt);
  D.hline(img, 7, 19, 10, p.belt);
  D.hline(img, 7, 25, 10, C.steel0);

  // 手臂 + 手
  D.rect(img, 5, 16, 2, 9, p.body2);
  D.rect(img, 17, 16, 2, 9, p.body2);
  D.rect(img, 5, 25, 2, 2, C.skin0);
  D.rect(img, 17, 25, 2, 2, C.skin0);

  // 腿
  D.rect(img, 7, 26, 3, 9, C.steel2);
  D.rect(img, 14, 26, 3, 9, C.steel2);
  D.vline(img, 7, 26, 9, C.steel1);
  D.vline(img, 14, 26, 9, C.steel1);

  // 鞋
  D.rect(img, 6, 35, 5, 4, C.wood2);
  D.rect(img, 13, 35, 5, 4, C.wood2);
  D.hline(img, 6, 35, 5, C.wood3);
  D.hline(img, 13, 35, 5, C.wood3);
  D.hline(img, 6, 39, 5, C.wood1);
  D.hline(img, 13, 39, 5, C.wood1);
  void t;
  return img;
}

/* ============================ 交通锥 16×16 ============================ */
export function cone(t = 0) {
  const img = D.canvas(16, 16);
  D.rect(img, 6, 2, 4, 2, C.brass4);
  for (let y = 4; y < 13; y++) {
    const w = 2 + Math.round((y - 4) * 0.5);
    D.rect(img, 8 - w, y, w * 2, 1, y > 6 && y < 9 ? C.stone4 : C.brass3);
  }
  D.rect(img, 2, 13, 12, 3, C.brass2);
  D.hline(img, 2, 13, 12, C.brass4);
  D.hline(img, 2, 15, 12, C.brass0);
  void t;
  return img;
}

/* ============================ 远景剪影（全部代码生成，不引用外部图） ============================ */

/** 320×56 城市天际线：只做体量，切面里会被压暗到 16%–22% */
export function skyline(t = 0) {
  const img = D.canvas(320, 56);
  let x = 0, i = 0;
  while (x < 320) {
    let w = 14 + Math.round(D.hash(i, 1, 3) * 3) * 6;
    if (x + w > 320) w = 320 - x;
    const h = 8 + Math.round(D.hash(i, 2, 5) * 20);
    D.rect(img, x, 56 - h, w, h, C.steel1);
    D.hline(img, x, 56 - h, w, C.steel2);
    for (let yy = 56 - h + 3; yy < 53; yy += 5) {
      for (let xx = x + 3; xx < x + w - 3; xx += 4) {
        const r = D.hash(xx, yy, 11 + t);
        if (r > 0.86) D.rect(img, xx, yy, 2, 2, r > 0.95 ? C.brass2 : C.steel3);
      }
    }
    if (D.hash(i, 9, 7) > 0.72) D.vline(img, x + (w >> 1), Math.max(0, 56 - h - 6), Math.min(6, h + 6), C.steel1);
    x += w + Math.round(D.hash(i, 4, 8) * 3) * 2;
    i++;
  }
  return img;
}

/** 64×160 远处高层板楼 */
export function towerBlock(t = 0) {
  const img = D.canvas(64, 160);
  D.rect(img, 0, 0, 64, 160, C.steel1);
  D.hline(img, 0, 0, 64, C.steel2);
  D.vline(img, 0, 0, 160, C.steel0);
  for (let y = 6; y < 154; y += 10) {
    for (let x = 4; x < 58; x += 8) {
      const r = D.hash(x, y, 21 + t);
      D.rect(img, x, y, 4, 5, r > 0.84 ? C.steel3 : C.steel2);
    }
  }
  return img;
}

/** 240×40 云带：硬边像素云，两端收窄，切面里只压到 50% */
export function cloud(t = 0) {
  const img = D.canvas(240, 40);
  for (let x = 0; x < 240; x++) {
    const win = Math.pow(Math.sin((x / 240) * Math.PI), 0.7);
    const a = Math.sin((x / 240) * Math.PI * 2.6 + 0.4);
    const b = Math.sin((x / 240) * Math.PI * 6.1 + 1.9 + t * 0.4);
    const h = Math.round((9 + a * 4 + b * 2) * win);
    if (h <= 0) continue;
    D.rect(img, x, 37 - h, 1, h, C.steel5);
    D.px(img, x, 37 - h, C.steel6);
  }
  return img;
}

export { BUILD_W };
