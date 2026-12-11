/** Mirrors backend MoneyMath.IsValidDiscountPercent */
export function isValidDiscountPercent(value: number) {
  if (Number.isNaN(value) || value < 0 || value > 100) return false
  const scaled = value * 100
  return scaled === Math.trunc(scaled)
}

export function discountPercentIssues(raw: number | ''): string[] {
  if (raw === '') return []
  const n = Number(raw)
  if (Number.isNaN(n)) return ['Discount must be a number']
  if (!isValidDiscountPercent(n)) {
    return ['Discount must be 0–100 with at most 2 decimal places']
  }
  return []
}

export function formatPercent(value: number) {
  const rounded = Math.round(value * 100) / 100
  return `${rounded % 1 === 0 ? String(rounded) : rounded.toFixed(2)}%`
}

export function paymentAmountIssues(amount: number, due: number): string[] {
  const issues: string[] = []
  if (!amount || amount <= 0) issues.push('Enter a payment amount greater than zero')
  if (!Number.isInteger(amount)) issues.push('Amount must be a whole number of BDT')
  if (amount > due) issues.push(`Amount cannot exceed due (${due} BDT)`)
  return issues
}