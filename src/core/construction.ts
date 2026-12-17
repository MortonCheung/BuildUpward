// Experimental. A legacy four-slot flight keeps its original semantics until landing.
export const workRules = { units: 20, stages: 4, perFlight: 4, firstCosts: [4, 4, 6] } as const

export function workBudget(k: number, requested: number, spent = 0) {
  if (![k, requested, spent].every(Number.isSafeInteger) || k < 1 || requested < 0 || spent < 0)
    throw new RangeError('非法施工预算')
  return Math.min(requested, Math.max(0, Math.min(k, workRules.perFlight) - spent))
}

// Merge equal-height prefixes in one O(K) pass. Always preview from the launch snapshot.
// The suffix >= height remains untouched, including ties at the boundary.
export function insertTopK(topK: readonly number[], height: number, units = 1): number[] {
  if (!Number.isSafeInteger(height) || height < 0 || !Number.isSafeInteger(units) || units < 0)
    throw new RangeError('非法施工前缀')
  let below = 0
  while (below < topK.length && topK[below] < height) below++
  return topK.map((h, i) => (i >= below ? h : i + units >= below ? height : topK[i + units]))
}

export function countAt(topK: readonly number[], floor: number): number {
  if (floor < 1) return 0
  let count = 0
  for (const h of topK) if (h >= floor) count++
  return count
}

export function progress(topK: readonly number[], floors: number): number {
  return topK.reduce((sum, h) => sum + h, 0) / (topK.length * floors)
}

// Unit zero is an empty site. Unit 20 is ready for inspection, not powered on.
export function workState(count: number, k: number) {
  if ((k !== 4 && k !== workRules.units) || !Number.isInteger(count) || count < 0 || count > k)
    throw new RangeError('施工进度越界')
  const progressUnits = (count * workRules.units) / k
  return {
    progressUnits,
    majorPhase: Math.ceil((progressUnits * workRules.stages) / workRules.units),
    materialKey: 'building.work.' + progressUnits,
  }
}
