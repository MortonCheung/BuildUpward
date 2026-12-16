// 场景几何：所有图块与切面共用一套坐标，改这里等于改全局
//
// 比例基准（先定尺子，再画东西）：
//   1 米 ≈ 20 px；一层 64 高 ≈ 3.2 米
//   工人 36 高 ≈ 1.8 米 · 轿厢 30×48 ≈ 1.5×2.4 米 · 层门 40 高 ≈ 2 米
//   窗 28×36 ≈ 1.4×1.8 米 · 房间净宽 80 ≈ 4 米
//   —— 轿厢因此比房间窄一半多、比整层矮，绝不会「和房间一样大」。

export const SCENE_W = 288;
export const SCENE_H = 448;
export const FLOOR_H = 64;

/** 建筑在切面里的横向定位（贴图局部坐标 + BUILD_X = 切面坐标） */
export const BUILD_X = 32;
export const BUILD_W = 224;

/** 楼层贴图局部坐标（相对贴图左上角，宽 224） */
export const T = {
  W: 224,
  H: 64,
  // 剖面横向：外墙 | 左房间 | 井道壁 | 井道 | 井道壁 | 右房间 | 外墙
  EW_W: 6,                   // 外墙厚
  RM_W: 80,                  // 单侧房间净宽
  PT_W: 8,                   // 井道壁厚（剖切后能看到层门）
  SH_W: 36,                  // 井道净宽
  X_EWL: 0,
  X_RML: 6,
  X_PTL: 86,
  X_SH: 94,
  X_PTR: 130,
  X_RMR: 138,
  X_EWR: 218,
  // 剖面竖向
  SLAB_H: 6,                 // 楼板厚
  SURFACE: 58,               // 本层地面（角色脚底）
  DOOR_Y: 18, DOOR_H: 40,    // 层门洞口
  WIN_Y: 12, WIN_W: 28, WIN_H: 36,
  CAB_W: 30, CAB_H: 48,
};

/** 切面竖向布局：楼层 1 在最下，地面在 y=384 */
export const GROUND_Y = 384;
export const FLOORS = 5;
export const floorY = (n) => GROUND_Y - n * FLOOR_H;   // n=1..5 → 320,256,192,128,64

/** 轿厢 / 井道 / 层门 在切面里的绝对坐标 */
export const SHAFT_X = BUILD_X + T.X_SH;                       // 126
export const SHAFT_MID = SHAFT_X + (T.SH_W >> 1);              // 144
export const CAB_X = BUILD_X + T.X_SH + ((T.SH_W - T.CAB_W) >> 1);  // 129
export const DOOR_L_X = BUILD_X + T.X_PTL;                     // 118
export const DOOR_R_X = BUILD_X + T.X_PTR;                     // 162
export const SILL = (n) => floorY(n) + T.SURFACE;              // 第 n 层地面绝对 y
export const CAB_Y = (n) => floorY(n) + T.SURFACE - T.CAB_H;   // 轿厢底部坐在地面上
