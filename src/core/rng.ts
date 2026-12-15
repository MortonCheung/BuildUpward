// 可序列化的确定性随机流（LCG）。视觉随机不使用这条流。
export class Rng {
  constructor(public state: number) {}
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
    return this.state / 4294967296
  }
}

export function seedFor(runSeed: number, buildingId: number, salt = 0): number {
  return (Math.imul(runSeed ^ Math.imul(buildingId + 1, 2654435761), 2246822519) ^ Math.imul(salt + 7, 3266489917)) >>> 0
}
