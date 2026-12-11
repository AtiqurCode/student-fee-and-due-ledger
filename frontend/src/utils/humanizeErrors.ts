/** Turn ASP.NET / API error payloads into cashier-friendly bullets. */

const FIELD_LABELS: Record<string, string> = {
  fee: 'Fee',
  name: 'Name',
  mobile: 'Mobile',
  amount: 'Amount',
  discountPercent: 'Discount',
  branchId: 'Branch',
  programId: 'Program',
  courseIds: 'Courses',
  reason: 'Reason',
}

function fieldLabel(key: string): string {
  const clean = key.replace(/^\$\./, '').replace(/\[\d+\]/g, '').split('.').pop() || key
  return FIELD_LABELS[clean] || clean
}

function isBindingNoise(key: string, msg: string): boolean {
  const k = key.toLowerCase()
  const m = msg.toLowerCase()
  return k === 'request' && m.includes('required')
}

function humanizeOne(key: string, msg: string): string | null {
  if (isBindingNoise(key, msg)) return null

  const label = fieldLabel(key)
  const lower = msg.toLowerCase()

  if (
    lower.includes('could not be converted') ||
    lower.includes('json value') ||
    lower.includes('is not valid')
  ) {
    if (label === 'Fee' || key.toLowerCase().includes('fee')) {
      return 'Fee must be a whole number in BDT (no decimals). Example: 15000'
    }
    if (label === 'Amount' || key.toLowerCase().includes('amount')) {
      return 'Amount must be a whole number in BDT (no decimals)'
    }
    return `${label} is not a valid value. Check the number and try again.`
  }

  // Already product messages from AppException — keep them readable
  if (msg.length < 160 && !msg.includes('StudentFeeDueLedger') && !msg.includes('Path:')) {
    if (key.startsWith('$.') || key.includes('.')) {
      return `${label}: ${msg}`
    }
    if (FIELD_LABELS[key] || /^[a-z]+$/i.test(key)) {
      return key && key !== 'message' ? `${label}: ${msg}` : msg
    }
    return msg
  }

  return `${label} has an invalid value. Please check and try again.`
}

export function humanizeApiErrorDetails(
  message: string | undefined,
  errors?: Record<string, string[]>,
): { summary: string; issues: string[] } {
  const issues = errors
    ? [...new Set(Object.entries(errors).flatMap(([k, msgs]) =>
        msgs.map((m) => humanizeOne(k, m)).filter((x): x is string => !!x),
      ))]
    : []

  const raw = (message || '').trim()
  const looksTechnical =
    !raw ||
    /^request failed/i.test(raw) ||
    /one or more validation errors/i.test(raw) ||
    raw.includes('StudentFeeDueLedger') ||
    raw.includes('Path:')

  if (issues.length > 0) {
    return {
      summary: 'Please fix the following and try again.',
      issues,
    }
  }

  if (looksTechnical) {
    return {
      summary: 'Something went wrong. Please check your input and try again.',
      issues: [],
    }
  }

  return { summary: raw, issues: [] }
}

export function isWholeBdt(value: number): boolean {
  return Number.isFinite(value) && Number.isInteger(value) && value > 0
}

export function feeValidationIssue(label: string, fee: number | ''): string | null {
  if (fee === '' || fee === null || fee === undefined) {
    return `${label}: enter a fee greater than zero`
  }
  const n = Number(fee)
  if (!Number.isFinite(n) || n <= 0) {
    return `${label}: enter a fee greater than zero`
  }
  if (!Number.isInteger(n)) {
    return `${label}: fee must be a whole number in BDT (no decimals). Example: 15000`
  }
  return null
}
