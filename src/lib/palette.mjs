// 核心玩法资产包 · 统一调色板
// 规则：只用本文件里的颜色，禁止在绘制代码里写十六进制字面量。
// 六阶黄铜 = 主材质；青 = 能量/交互；钢蓝 = 结构与描边；暖橙 = 室内光。

export const C = {
  // —— 底色 ——
  void: "#0b1017",
  deep: "#0f1622",

  // —— 钢蓝结构（冷，承担墙体/井道/描边）——
  steel0: "#0b0e14", // 最暗：外描边
  steel1: "#141c28", // 墙体暗面
  steel2: "#1e2a3a", // 墙体正色
  steel3: "#2b3a4d", // 墙体亮面
  steel4: "#3f5468", // 边缘高光
  steel5: "#6b849b", // 反光
  steel6: "#9fb6c9", // 顶面高光

  // —— 六阶黄铜（暖，承担电梯/金属构件）——
  brass0: "#2a1a0c",
  brass1: "#553514",
  brass2: "#8a5a1d",
  brass3: "#c1892e",
  brass4: "#e8b04b",
  brass5: "#ffe6a8",

  // —— 电力青（能量/发光/交互）——
  teal0: "#0d2b2c",
  teal1: "#16544f",
  teal2: "#2b9d92",
  teal3: "#4fd1c5",
  teal4: "#a8f5ec",

  // —— 危险红 ——
  red0: "#3d1015",
  red1: "#8f3038",
  red2: "#cf4d57",

  // —— 木（低级阶段的临时结构）——
  wood0: "#26150a",
  wood1: "#3f2712",
  wood2: "#5b3a1c",
  wood3: "#7d5427",
  wood4: "#a0743a",

  // —— 石/混凝土（街面、楼板）——
  stone0: "#171b22",
  stone1: "#232a33",
  stone2: "#333c47",
  stone3: "#4a5563",
  stone4: "#66727f",

  // —— 天空（黄昏，从深到暖，硬边分段着色）——
  sky0: "#0a0f18",
  sky1: "#101a2c",
  sky2: "#182640",
  sky3: "#243a58",
  sky4: "#38546f",
  sky5: "#566f83",
  sky6: "#8a8072",
  sky7: "#b08a5a",
  sky8: "#d9a566",

  // —— 人（只有角色用，不进建筑）——
  skin0: "#8a5636",
  skin1: "#c98f63",

  // —— 室内暖光 ——
  warm0: "#2a1f16",
  warm1: "#5a3a1a",
  warm2: "#8a5a1d",
  warm3: "#e8b04b",
  warm4: "#ffe6a8",
};

// 天空分层：自上而下的硬边色带（不抖动、不抗锯齿）
export const SKY_BANDS = [
  [0, C.sky0],
  [46, C.sky1],
  [92, C.sky2],
  [140, C.sky3],
  [188, C.sky4],
  [232, C.sky5],
  [268, C.sky6],
  [302, C.sky7],
  [344, C.sky8],
];

// 室内背墙渐变（房间从顶到底，微暖）
export const ROOM_BANDS = [
  [C.steel1, 0],
  [C.steel2, 6],
  [C.steel1, 44],
];

// 允许出现 alpha 渐变的资产（其余必须 0/255 二值）
export const SOFT_ALPHA_OK = new Set(["scene_fg", "cloud"]);
