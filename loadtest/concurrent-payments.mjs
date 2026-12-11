#!/usr/bin/env node
const API = process.env.API_URL || 'http://localhost:8080'
const CONCURRENCY = Number(process.env.CONCURRENCY || 20)
const AMOUNT = Number(process.env.AMOUNT || 1)

async function req(method, path, body, headers = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  return { status: res.status, data }
}

const suffix = String(Date.now()).slice(-5)
const branch = await req('POST', '/branches', { code: `L${suffix}`, name: 'Load Test Branch' })
if (branch.status >= 400) throw new Error(JSON.stringify(branch))
const branchId = branch.data.id

const program = await req('POST', '/programs', {
  branchId,
  name: 'Load Program',
  courses: [{ name: 'Course A', fee: 1000 }],
})
const programId = program.data.id
const courseId = program.data.courses[0].id

const student = await req('POST', '/students', {
  branchId,
  programId,
  name: 'Load Student',
  mobile: '01700000000',
  discountPercent: 0,
  courseIds: [courseId],
})
const studentId = student.data.id

console.log(`API=${API}`)
console.log(`Branch=${branchId}`)
console.log(`Student=${studentId} payable=${student.data.totalPayable}`)

const results = await Promise.all(
  Array.from({ length: CONCURRENCY }, (_, i) =>
    req(
      'POST',
      `/students/${studentId}/payments`,
      { branchId, amount: AMOUNT },
      { 'Idempotency-Key': `load-${studentId}-${i}` },
    ),
  ),
)

const success = results.filter((r) => r.status === 200 || r.status === 201)
const fail = results.length - success.length
const receipts = success.map((r) => r.data.receiptNumber)
const unique = new Set(receipts).size

const detail = await req('GET', `/students/${studentId}`)
const paid = detail.data.totalPaid
const due = detail.data.due

console.log('---- results ----')
console.log(`concurrency=${CONCURRENCY} amount=${AMOUNT}`)
console.log(`http_success=${success.length} http_fail=${fail}`)
console.log(`unique_receipts=${unique}`)
console.log(`totalPaid=${paid} due=${due}`)
console.log(`expected_paid=${success.length * AMOUNT}`)

if (unique !== success.length) {
  console.error('FAIL: duplicate receipts detected')
  process.exit(1)
}
if (paid > student.data.totalPayable) {
  console.error('FAIL: overpay detected')
  process.exit(1)
}
console.log('PASS: no duplicate receipts; paid did not exceed payable')
