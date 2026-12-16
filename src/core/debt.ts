// Candidate amounts. Only required pairs activate a note.
export const notes = [1000, 1500, 2000, 2500, 3000]
export class Debt {
  principal = 10000
  paid = 0
  due = 0
  checkpoints: string[] = []
  get outstanding() {
    return this.principal - this.paid
  }
  mark(run: number, stage: number) {
    if (!Number.isSafeInteger(run) || run < 1 || !Number.isInteger(stage)) return
    const id = run + '/' + stage
    if (!this.outstanding || this.checkpoints.includes(id) || !notes[stage]) return
    this.checkpoints.push(id)
    this.due = Math.min(this.outstanding, this.due + notes[stage])
  }
  pay(amount: number) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > this.outstanding) return false
    this.paid += amount
    this.due = Math.max(0, this.due - amount)
    return true
  }
  static restore(d: Debt) {
    if (
      ![d.principal, d.paid, d.due].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      d.due > d.principal - d.paid ||
      !Array.isArray(d.checkpoints) ||
      new Set(d.checkpoints).size !== d.checkpoints.length ||
      !d.checkpoints.every(
        (s) =>
          typeof s === 'string' &&
          /^[1-9]\d*\/\d+$/.test(s) &&
          Number.isSafeInteger(Number(s.split('/')[0])) &&
          notes[Number(s.split('/')[1])] &&
          String(Number(s.split('/')[1])) === s.split('/')[1],
      )
    )
      throw Error('债务记录无效')
    const ledger = new Debt()
    ledger.principal = d.principal
    ledger.paid = d.paid
    ledger.due = d.due
    ledger.checkpoints = [...d.checkpoints]
    return ledger
  }
}
