# 向上施工 V0.0.3 运动模型与镜头模型说明

依据 V0.0.3 实验任务书 §5–§8。所有参数在 `src/core/config.ts`、`src/core/world.ts`、`src/camera.ts` 可调。

## 1. 统一世界坐标（src/core/world.ts）

世界单位 **1 = 1 层层高**。所有世界物体以世界单位定义，屏幕坐标仅由一个镜头比例 `s`（px/层）派生：

| 参数 | 值（世界单位） | 说明 |
| --- | ---: | --- |
| floor | 1 | 单层层高（基准） |
| width | 4.8 | 建筑宽度 |
| shaft | 1.5 | 电梯井宽 |
| cabW × cabH | 1.1 × 0.9 | 轿厢 |
| springL / springC | 1.2 / 1.1 | 弹簧自然长 / 最大压缩 |
| pit | 1.6 | 弹簧井深 |
| worker | 0.5 | 工人身高 |
| craneW × craneH | 2.2 × 0.8 | 起重机 |
| districtX | [0, 14] | 建筑群世界 x |

变换：`sx = w*center + (worldX - centerW)*s`，`sy = ground - worldY*s`。中心偏移 `center=52.75%`（+4～+7 带内），地面 `ground=75.8%`。

**不变量**（tests/camera.test.ts 守护）：任意层数下 `width/floor ≡ world.width`、`cab/floor ≡ world.cabW` 等——楼层宽高比、电梯/楼层比、工人/建筑比恒定。建筑增长只表现为纵向扩张，镜头等比拉远。

## 2. 自动构图镜头（src/camera.ts `framing()`）

目标比例 `s = min(宽度封顶, 80% 构图, 井底可见)`：

- 宽度封顶：`w × 0.30 / world.width`（矮楼不爆屏）
- 80% 构图：`0.80 × ground / (frontier + 0.5)`（楼体约占地上高度 80%，+0.5 层顶点飞行余量）
- 井底可见：`(h - ground - 0.07h) / world.pit`

平滑：**对数空间指数平滑** `s ← s·exp((ln s_goal − ln s)(1−e^(−dt/τ)))`，τ=0.35s（突破新高度快速拉远）、τ=1.2s（回落不急拉近）。

滞回：`record = max(frontier)`，仅当 frontier ≤ 92%·record 持续 2.5s 才衰减。**不因电梯回落拉近**（tests 验证回落 2% 内）。旧的 span<7 分段平滑已删除（伪缩放补丁）。

## 3. 伪自由镜头（L1/L2 连续）

状态：`z`（用户缩放乘数，1=当前楼默认构图，0=建筑群全景）+ `centerW`（世界焦点）。L1/L2 只是 z 的滞回标签（L2 进 <0.5 / L1 回 >0.6），**同一世界连续镜头**。

- 滚轮 `zoomBy(-δY×0.0011)`；触控板捏合（ctrl+wheel）×0.006；Safari 双指手势（gesturechange）。
- 键盘 `+`/`-` 缩放，`0`/`Home` 复位，双击空白处复位。
- 点击建筑（`pick()` 世界命中）平滑聚焦；点击当前楼 = 复位。
- 手动缩放后自动镜头不强制拉回（z 由玩家持有）；复位/聚焦时平滑恢复（τ=0.18s z 平滑 + 0.38s 焦点平滑）。
- LOD 阈值（渲染层）：s≥26px/层全细节；12–26 合并纹理；<12 隐藏小件。
- QTE 不受镜头影响：DOM 命中区保留最低范围（lift ≥44×40px、base ≥64px 宽），qteOpen 时 base 任何缩放层级都可点；拉近看不到底座时由 `.qte-edge` 屏幕空间预告兜底。

## 4. 游戏化运动模型（src/core/motion.ts）

**属性分工**：力度→顶点高度（`flightTarget = round(maxHeight × ratio)` 不变）；速度技能→真实速度能力（v0、触底速度）；重力/阻尼→曲线形状。不新增可购买重力。

**上升**：恒减速，顶点精确到目标、速度精确归零。
- `v0 = 2·H / T_up`，`a_up = v0²/(2H)`，`v(y) = v0·√(1−y/H)`
- `T_up = clamp(0.72 + 0.035H, 0.62, 1.85) / speedF`

**顶点停顿** 0.05s（速度为零，方向转换自然，无突变）。

**下落**：两段式（加速段 phi=0.6 + 限速段），越高速度越快且预算饱和（高楼不慢落）。
- `vTerm = H(1+phi)/T_dn`，`g = vTerm²/(2·phi·H)`
- `T_dn = clamp(0.55 + 0.035H, 0.48, 1.35) / speedF`
- 触底速度恒为 vTerm（随 H 与 speedF 增长）

**速度技能**：`speedF = 1 + 0.18(Lv−1)` 同时缩放 v0 与 vTerm（真实速度能力），总时长 ∝ 1/speedF。

### 8.5 验证数据（`node tools/motion.mjs 24`）

| Lv | speedF | v0 | maxUp | maxDown | t_apex | t_total | v_impact |
| --: | --: | --: | --: | --: | --: | --: | --: |
| 1 | 1.00 | 30.8 | 30.8 | 28.4 | 1.56 | 2.96 | 28.4 |
| 2 | 1.18 | 36.3 | 36.3 | 33.6 | 1.32 | 2.52 | 33.6 |
| 3 | 1.36 | 41.9 | 41.9 | 38.7 | 1.15 | 2.19 | 38.7 |
| 5 | 1.72 | 52.9 | 52.9 | 48.9 | 0.91 | 1.74 | 48.9 |
| 8 | 2.26 | 69.5 | 69.5 | 64.3 | 0.69 | 1.34 | 64.3 |

单位：层/秒、秒。断言（tests/motion.test.ts + tools 镜像守护）：apex≡target、v0/触底随 Lv 严格递增、t_total 严格递减、顶点 |v|<1e-9、相位单调、无瞬移。曲线数据 `reports/motion-curve.csv`。

## 5. 速度数据接口（MotionState，src/core/motion.ts）

`Building.motion` 只读 getter 暴露：`height / speed / accel / direction / timeToApex / timeToLand / impactSpeed / charge`。镜头、特效（速度线、残影、冲击波）、音效、QTE 全部读该接口，表现层禁止用 `(y−yPrev)/dt` 反推。

**帧率无关**：闭式采样（`sample(profile, flightAge)`）替代欧拉积分；施工收益沿用绝对 y 逐层结算；tests/core.test.ts 的跨帧等价测试（dt=5/24/14400）守护 60/124/144Hz 收益逐币一致。
