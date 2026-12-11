#!/usr/bin/env node
import { randomUUID } from 'crypto'

const API = process.env.API_URL || 'http://localhost:8080'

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

const branch = await req('POST', '/branches', { name: `Smoke Branch ${Date.now().toString().slice(-4)}` })
const bid = branch.data.id
const program = await req('POST', '/programs', {
  branchId: bid,
  name: 'Web Dev Spring',
  courses: [
    { name: 'Frontend', fee: 15000 },
    { name: 'Backend', fee: 20000 },
  ],
})
const cids = program.data.courses.map((c) => c.id)
const student = await req('POST', '/students', {
  branchId: bid,
  programId: program.data.id,
  name: 'Nadia Rahman',
  mobile: '01711112222',
  discountPercent: 15,
  courseIds: cids,
})

console.log('enroll', student.status, student.data.totalFee, student.data.totalDiscount, student.data.totalPayable)
if (student.data.totalFee !== 35000 || student.data.totalDiscount !== 5250 || student.data.totalPayable !== 29750) {
  throw new Error('discount math mismatch')
}

const pay = await req(
  'POST',
  `/students/${student.data.id}/payments`,
  { branchId: bid, amount: 10000 },
  { 'Idempotency-Key': randomUUID() },
)
console.log('pay', pay.status, pay.data.receiptNumber)
if (String(pay.data.receiptNumber).length !== 10) throw new Error('receipt length')

const key = randomUUID()
const p1 = await req('POST', `/students/${student.data.id}/payments`, { branchId: bid, amount: 500 }, { 'Idempotency-Key': key })
const p2 = await req('POST', `/students/${student.data.id}/payments`, { branchId: bid, amount: 500 }, { 'Idempotency-Key': key })
console.log('idem', p1.data.id === p2.data.id, p1.data.receiptNumber === p2.data.receiptNumber)

const detail = await req('GET', `/students/${student.data.id}`)
const over = await req(
  'POST',
  `/students/${student.data.id}/payments`,
  { branchId: bid, amount: detail.data.due + 1 },
  { 'Idempotency-Key': randomUUID() },
)
console.log('overpay', over.status)

const rev = await req('POST', `/payments/${pay.data.id}/reversal`, { reason: 'wrong amount' }, { 'Idempotency-Key': randomUUID() })
const rev2 = await req('POST', `/payments/${pay.data.id}/reversal`, { reason: 'again' }, { 'Idempotency-Key': randomUUID() })
console.log('reverse', rev.status, rev.data.isReversed, 'second', rev2.status)

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const coll = await req('GET', `/branches/${bid}/collections?date=${today}`)
const dues = await req('GET', `/branches/${bid}/dues`)
console.log('collections', coll.status, coll.data.netCollection)
console.log('dues', dues.status, dues.data.totalDue)
console.log('SMOKE OK')
