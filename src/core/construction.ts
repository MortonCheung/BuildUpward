// 复用旧 MVP 的升序 Top-K 口径。一次弹射恰好给 (0, height] 各加一次。
// 仅替换最小元素并移动前缀，保留相同高度，时间和空间均为 O(K)。
export function insertTopK(topK: readonly number[], height: number): number[] {
  const next = [...topK]
  if (height <= next[0]) return next
  let i = 0
  while (i + 1 < next.length && next[i + 1] < height) {
    next[i] = next[i + 1]
    i++
  }
  next[i] = height
  return next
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
