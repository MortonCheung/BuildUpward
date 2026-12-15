// V0.0.3 统一世界坐标。1 世界单位 = 1 层层高，所有世界物体尺寸以层高为基准。
// 同一栋楼无论施工多少层，几何比例恒定；镜头缩放是唯一的世界→屏幕缩放来源。
export const world = {
  floor: 1, // 单层层高（世界单位）
  width: 4.8, // 建筑宽度
  shaft: 1.5, // 电梯井宽（≈轿厢宽×1.36）
  cabW: 1.1, // 轿厢宽
  cabH: 0.9, // 轿厢高
  springL: 1.2, // 弹簧自然长度
  springC: 1.1, // 弹簧最大压缩距离（蓄力下拉行程）
  pit: 1.6, // 弹簧井深
  worker: 0.5, // 工人身高
  craneW: 2.2, // 起重机臂长
  craneH: 0.8, // 起重机高度
  railing: 0.32, // 楼顶护栏高
  districtX: [0, 14], // 建筑群各楼的世界 x 位置（中心间距 = 楼宽 + 街区）
  districtGap: 14,
} as const

// 建筑的世界包围盒（层单位），frontier 为施工/轿厢当前最高点。
export const buildingSpan = (frontier: number) => Math.max(0.5, frontier)
