import { type BuildingSpec, residences, rules } from './config'
import { countAt, insertTopK, progress } from './construction'
import { flight, sample, apexAt, descendAt, type FlightProfile, type MotionState } from './motion'

// 仅消除跨帧累加在时间边界上的浮点误差。
const epsilon = 1e-9
const normalize = (n: number) => Math.max(0, Math.min(1, n))

type Income = 'floor' | 'landing' | 'combo' | 'delivery' | 'operation'
export type GameEvent = {
  kind: 'launch' | 'coin' | 'apex' | 'land' | 'combo' | 'upgrade' | 'delivery'
  index: number
  floor: number
  amount: number
  source?: Income
  impact?: number // land 事件：触底速度（层/秒），驱动冲击表现
}

export class Game {
  coins = 0
  levels = [1, 1, 1]
  landingShare: number = rules.landingShare
  readonly buildings: Building[]
  selected = 0
  view: 'L1' | 'L2' = 'L1'
  crew: number | null = null
  onEvent: (e: GameEvent) => void = () => {}

  // 留给后续一次性天赋选择与主线道具。当前原型直接投入运营。
  onDelivery?: (spec: BuildingSpec) => void

  constructor(random: (index: number) => number = Math.random, stressFloors?: number) {
    const n = stressFloors
    const specs =
      n && Number.isSafeInteger(n) && n > 0
        ? [
            {
              ...residences[0],
              floors: n,
              initialPower: n,
              initialTopK: [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n],
            },
          ]
        : residences
    this.buildings = specs.map((s) => new Building(s, this, () => random(s.id)))
  }

  get current() {
    return this.buildings[this.selected]
  }
  select(index: number) {
    if (!this.buildings[index]?.unlocked) return false
    this.cancel()
    this.selected = index
    this.view = 'L1'
    return true
  }
  overview() {
    this.cancel()
    this.view = 'L2'
  }
  cost(i: number) {
    return Math.ceil(rules.baseCosts[i] * rules.costFactor ** (this.levels[i] - 1))
  }
  cap(i: number): number {
    return this.buildings.some((b) => b.delivered && b.spec.branches.includes(i))
      ? rules.branchCap
      : rules.initialCap
  }
  buy(i: number) {
    const price = this.cost(i)
    if (!(price <= this.coins) || this.levels[i] >= this.cap(i)) return false
    this.coins -= price
    this.levels[i]++
    this.onEvent({ kind: 'upgrade', index: this.selected, floor: 0, amount: i })
    return true
  }
  begin() {
    return this.current.begin()
  }
  drag(ratio: number) {
    this.current.drag(ratio)
  }
  cancel() {
    this.current.cancel()
  }
  release() {
    return this.current.release()
  }
  tap() {
    return this.current.tap()
  }
  tick(dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt)) return
    for (const b of this.buildings) b.tick(dt)
  }
}

export class Building {
  phase: 'idle' | 'drag' | 'up' | 'down' | 'land' | 'rebound' = 'idle'
  y = 0
  charge = 0
  earnedCoins = 0
  combo = 0
  topK: number[]
  landingAge = Infinity
  flightAge = 0
  releaseCharge = 0
  flightTarget = 0
  delivering = false
  delivered = false
  autoFlight = false

  private operationAge = 0
  private growth = 0
  private profile: FlightProfile = flight(1, 1)
  private gain = 0
  private multiplier = 1
  private baseline: number[]
  private reached = 0
  private cursor = 0
  private gross = 0
  private share = 0
  private pendingTap = false
  private reboundAge = 0

  constructor(
    readonly spec: BuildingSpec,
    private readonly game: Game,
    private readonly random: () => number,
  ) {
    this.topK = [...spec.initialTopK]
    this.baseline = this.topK
  }
  get unlocked() {
    return this.spec.id === 0 || this.game.buildings[0].height >= rules.secondUnlockHeight
  }
  get auto() {
    return this.game.crew === this.spec.id
  }
  get height() {
    return this.topK[this.topK.length - 1]
  }
  get progress() {
    return progress(this.topK, this.spec.floors)
  }
  get timeToLand() {
    return Math.max(0, this.profile.total - this.flightAge)
  }
  private get power() {
    return this.spec.initialPower + this.growth + (this.game.levels[0] - 1) * rules.powerPerLevel
  }
  get maxHeight() {
    return Math.min(this.spec.floors, this.power)
  }
  count(floor: number) {
    return countAt(this.topK, floor)
  }

  private emit(kind: GameEvent['kind'], floor = 0, amount = 0, source?: Income, impact?: number) {
    this.game.onEvent({ kind, index: this.spec.id, floor, amount, source, impact })
  }
  private credit(source: Income, amount: number, floor = 0) {
    if (amount <= 0) return
    this.game.coins += amount
    if (source === 'floor' || source === 'landing') this.earnedCoins += amount
    this.emit('coin', floor, amount, source)
  }

  begin() {
    if (this.phase !== 'idle' || this.auto) return false
    this.phase = 'drag'
    return true
  }
  drag(ratio: number) {
    if (this.phase === 'drag' && Number.isFinite(ratio)) this.charge = normalize(ratio)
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
    this.launch(this.charge)
    return true
  }

  // 运动、成长及分成在发射时锁定，中途升级从下一趟生效。
  private launch(ratio: number) {
    this.releaseCharge = ratio
    this.charge = 0
    this.flightTarget = Math.max(1, Math.round(this.maxHeight * ratio))
    this.profile = flight(this.flightTarget, this.game.levels[1])
    this.gain = rules.growthPerFlight + rules.growthPerLevel * (this.game.levels[2] - 1)
    const overflow = Math.min(rules.overflowCap, Math.max(1, (this.power * ratio) / this.spec.floors))
    this.multiplier = overflow * (1 + this.combo * rules.comboStep)
    this.share = normalize(this.game.landingShare)
    this.baseline = this.topK
    this.gross = this.earnedCoins = this.reached = this.cursor = this.flightAge = 0
    this.landingAge = Infinity
    this.pendingTap = false
    this.phase = 'up'
    this.emit('launch')
  }

  get qteOpen() {
    return (
      !this.delivering &&
      !this.pendingTap &&
      (this.phase === 'land' || (this.phase === 'down' && this.timeToLand <= rules.earlyWindow + epsilon))
    )
  }
  get qteSoon() {
    return (
      this.phase === 'down' &&
      !this.delivering &&
      !this.pendingTap &&
      !this.qteOpen &&
      this.timeToLand <= rules.previewSeconds
    )
  }
  tap() {
    if (!this.qteOpen) return false
    if (this.phase === 'down') this.pendingTap = true
    else this.rebound()
    return true
  }
  private rebound() {
    this.pendingTap = false
    this.phase = 'rebound'
    this.reboundAge = 0
    this.combo++
    this.emit('combo', 0, this.combo)
    this.credit('combo', this.delivered ? rules.deliveredComboCoins : rules.bonusCoins * this.combo)
  }

  private cover(covered: number) {
    if (covered <= this.reached) return
    // 上升中的施工快照总从发射前的 Top-K 推导，不会累计同一趟的预览。
    this.topK = insertTopK(this.baseline, covered)
    const k = this.baseline.length
    // 饱和层整段跳过。游标跨越每个边界至多一次，每个有效楼层仍独立抽取额外金币。
    for (let f = Math.max(this.reached, this.baseline[0]) + 1; f <= covered; f++) {
      while (this.cursor < k && this.baseline[this.cursor] < f) this.cursor++
      const base = Math.ceil((rules.coinsPerFloor * this.cursor) / k)
      this.gross += Math.round(base * this.multiplier) + Number(this.random() < rules.extraChance)
      // 累计取整，避免给每层分别取整导致低额收益永远没有落地分成。
      const due = this.gross - Math.floor(this.gross * this.share)
      this.credit('floor', due - this.earnedCoins, f)
    }
    this.reached = covered
  }

  // 速度数据接口：镜头、特效、音效、QTE 统一从这里读真实运动状态。
  get motion(): MotionState {
    if (this.phase !== 'up' && this.phase !== 'down') {
      return {
        height: this.y, speed: 0, accel: 0, direction: 0,
        timeToApex: 0, timeToLand: 0, impactSpeed: 0,
        charge: this.phase === 'drag' ? this.charge : this.releaseCharge,
      }
    }
    const s = sample(this.profile, this.flightAge)
    return {
      height: s.y, speed: s.v, accel: s.a,
      direction: s.v > 0 ? 1 : s.v < 0 ? -1 : 0,
      timeToApex: Math.max(0, apexAt(this.profile) - this.flightAge),
      timeToLand: this.timeToLand,
      impactSpeed: this.profile.fallTerminal,
      charge: this.releaseCharge,
    }
  }

  private advanceFlight(dt: number) {
    this.flightAge += dt
    if (this.timeToLand <= epsilon) this.flightAge = this.profile.total
    // 触底钳制到 0，避免浮点残余穿透底座。
    this.y = Math.max(0, sample(this.profile, this.flightAge).y)
    if (this.phase === 'up') {
      // 顶点停顿后才算下落：方向转换自然，不突变。
      const falling = this.flightAge + epsilon >= descendAt(this.profile)
      this.cover(falling ? this.flightTarget : Math.floor(this.y + epsilon))
      if (!falling) return
      this.phase = 'down'
      this.growth += this.gain
      this.delivering = !this.delivered && this.topK[0] === this.spec.floors
      this.emit('apex', this.flightTarget, this.height - this.baseline.at(-1)!)
    }
    if (this.timeToLand > 0) return
    this.phase = 'land'
    this.landingAge = 0
    this.emit('land', 0, 0, undefined, this.profile.fallTerminal)
    this.credit('landing', this.gross - this.earnedCoins)
    if (this.delivering) {
      this.delivering = false
      this.delivered = true
      this.phase = 'idle'
      this.combo = 0
      this.credit('delivery', this.spec.deliveryReward)
      this.emit('delivery')
      this.game.onDelivery?.(this.spec)
    } else if (this.pendingTap) this.rebound()
  }

  private operate(dt: number) {
    this.operationAge += dt
    const coins = Math.floor((this.operationAge + epsilon) / rules.operationSeconds)
    this.operationAge -= coins * rules.operationSeconds
    this.credit('operation', coins)
  }

  // 同一帧可能跨过触底、回弹和下一趟起飞，余时不能舍弃。
  tick(dt: number) {
    if (this.delivered) this.operate(dt)
    while (dt > 0) {
      if (this.phase === 'up' || this.phase === 'down') {
        const step = Math.min(dt, this.timeToLand)
        const operating = this.delivered
        this.advanceFlight(step)
        dt -= step
        if (!operating && this.delivered) this.operate(dt) // 只累计交付当帧的剩余时间
      } else if (this.phase === 'rebound') {
        const step = Math.min(dt, rules.reboundSeconds - this.reboundAge)
        this.landingAge += step
        this.reboundAge += step
        this.charge =
          normalize(this.releaseCharge + rules.reboundBoost) *
          Math.sin(((Math.PI / 2) * this.reboundAge) / rules.reboundSeconds)
        if (this.reboundAge + epsilon >= rules.reboundSeconds)
          this.launch(normalize(this.releaseCharge + rules.reboundBoost))
        dt -= step
      } else {
        this.landingAge += dt
        if (this.phase === 'land' && this.landingAge > rules.lateWindow + epsilon) {
          this.combo = 0
          this.phase = 'idle'
        }
        return
      }
    }
  }
}
