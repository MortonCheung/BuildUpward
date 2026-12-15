import { rules } from './config'
import { countAt, insertTopK, progress } from './construction'
import { duration, position } from './motion'

// 消除分帧累加在顶点、落地与 QTE 闭区间边界的浮点误差。
const epsilon = 1e-9

export class Game {
  phase: 'idle' | 'drag' | 'up' | 'down' = 'idle'
  y = 0
  charge = 0
  coins = 0
  earnedCoins = 0
  earnedXP = 0
  xp = 0
  combo = 0
  topK: number[] = [...rules.initialTopK]
  levels = [1, 1, 1]
  landingAge = Infinity
  success = false
  flightAge = 0
  releaseCharge = 0

  private growth = 0
  private flightSeconds = 0
  private target = 0
  private gain = 0
  private multiplier = 1
  private baseline = this.topK
  private reached = 0
  private descended = 0
  private pendingTap = false

  constructor(private readonly random: () => number = Math.random) {}

  get height() {
    return this.topK[this.topK.length - 1]
  }
  get progress() {
    return progress(this.topK, rules.floors)
  }
  get timeToLand() {
    return Math.max(0, this.flightSeconds - this.flightAge)
  }
  private get power() {
    return rules.initialPower + this.growth + (this.levels[0] - 1) * rules.powerPerLevel
  }
  get maxHeight() {
    return Math.min(rules.floors, this.power)
  }

  count(floor: number) {
    return countAt(this.topK, floor)
  }

  cost(index: number) {
    return Math.ceil(rules.baseCosts[index] * rules.costFactor ** (this.levels[index] - 1))
  }

  buy(index: number) {
    const price = this.cost(index)
    if (!(price <= this.coins)) return false
    this.coins -= price
    this.levels[index]++
    return true
  }

  begin() {
    if (this.phase !== 'idle') return false
    this.tap()
    this.phase = 'drag'
    return true
  }

  drag(ratio: number) {
    if (this.phase === 'drag' && Number.isFinite(ratio)) this.charge = Math.max(0, Math.min(1, ratio))
  }

  cancel() {
    if (this.phase !== 'drag') return
    this.charge = 0
    this.phase = 'idle'
  }

  release() {
    if (this.phase !== 'drag') return false
    if (this.charge < rules.minCharge) {
      this.cancel()
      return false
    }
    // 运动、收益与成长在发射时锁定，途中升级留给下一次。
    this.releaseCharge = this.charge
    this.charge = 0
    this.target = Math.max(1, Math.round(this.maxHeight * this.releaseCharge))
    this.flightSeconds = duration(this.target, this.levels[1])
    this.gain = rules.growthPerFlight + rules.growthPerLevel * (this.levels[2] - 1)
    const overflow = Math.min(
      rules.overflowCap,
      Math.max(1, (this.power * this.releaseCharge) / rules.floors),
    )
    this.multiplier = overflow * (1 + this.combo * rules.comboStep)
    this.baseline = this.topK
    this.reached = this.descended = this.flightAge = 0
    this.earnedCoins = this.earnedXP = 0
    this.landingAge = Infinity
    this.pendingTap = this.success = false
    this.phase = 'up'
    return true
  }

  get qteOpen() {
    return (
      !this.pendingTap &&
      !this.success &&
      ((this.phase === 'down' && this.timeToLand <= rules.earlyWindow + epsilon) ||
        (this.phase === 'idle' && this.landingAge <= rules.lateWindow + epsilon))
    )
  }

  tap() {
    if (!this.qteOpen) return false
    if (this.phase === 'down') this.pendingTap = true
    else this.rewardLanding()
    return true
  }

  private rewardLanding() {
    this.pendingTap = false
    this.success = true
    this.combo++
    this.coins += rules.bonusCoins * this.combo
  }

  private reward(floor: number, base: number) {
    const remaining = this.baseline.length - countAt(this.baseline, floor)
    if (!remaining) return 0
    const amount = Math.ceil((base * remaining) / this.baseline.length)
    return Math.round(amount * this.multiplier) + Number(this.random() < rules.extraChance)
  }

  tick(dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt)) return
    if (this.phase === 'up' || this.phase === 'down') {
      this.flightAge += dt
      if (this.timeToLand <= epsilon) this.flightAge = Math.max(this.flightAge, this.flightSeconds)
      this.y = position(this.target, this.flightAge, this.flightSeconds)
      const falling = this.flightAge + epsilon >= this.flightSeconds / 2
      const covered = falling ? this.target : Math.floor(this.y)
      if (covered > this.reached) {
        // 始终从发射前快照生成预览，同一次上升不会对低层重复加次数。
        this.topK = insertTopK(this.baseline, covered)
        while (this.reached < covered) {
          const delta = this.reward(++this.reached, rules.coinsPerFloor)
          this.coins += delta
          this.earnedCoins += delta
        }
      }
      if (!falling) return
      if (this.phase === 'up') {
        this.phase = 'down'
        this.growth += this.gain
      }
      const passed = Math.floor(this.target - this.y)
      while (this.descended < passed) {
        const delta = this.reward(this.target - this.descended++, rules.xpPerFloor)
        this.xp += delta
        this.earnedXP += delta
      }
      if (this.timeToLand > 0) return
      this.phase = 'idle'
      this.landingAge = this.flightAge - this.flightSeconds
      if (this.pendingTap) this.rewardLanding()
    } else {
      this.landingAge += dt
    }
    if (!this.success && this.landingAge > rules.lateWindow + epsilon) this.combo = 0
  }
}
