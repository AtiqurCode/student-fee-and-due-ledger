import { jsPDF } from 'jspdf'
import type { Branch, Payment, StudentDetail } from '../api/types'
import { formatDhaka, formatReceipt, money } from './dhakaTime'

export type ReceiptPdfInput = {
  student: Pick<StudentDetail, 'name' | 'mobile' | 'programName' | 'due' | 'totalPaid'>
  payment: Pick<Payment, 'receiptNumber' | 'amount' | 'receivedAt' | 'isReversed' | 'reversalReason'>
  branchName: string
  /** Due remaining after this payment, if known. */
  dueAfter?: number
}

/** Clean A5 cashier slip — downloads as receipt-{number}.pdf */
export function downloadReceiptPdf(input: ReceiptPdfInput) {
  const { student, payment, branchName, dueAfter } = input
  const receipt = formatReceipt(payment.receiptNumber)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14
  const contentW = pageW - margin * 2
  let y = 16

  // Header bar
  doc.setFillColor(15, 76, 129)
  doc.rect(0, 0, pageW, 28, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Fee Ledger', margin, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Payment receipt', margin, 19)
  doc.setFontSize(9)
  doc.text(branchName, pageW - margin, 12, { align: 'right' })

  y = 38

  if (payment.isReversed) {
    doc.setTextColor(180, 40, 40)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text('REVERSED', pageW / 2, y, { align: 'center' })
    y += 6
    if (payment.reversalReason) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(`Reason: ${payment.reversalReason}`, pageW / 2, y, { align: 'center' })
      y += 6
    }
    y += 2
  }

  doc.setTextColor(40, 40, 40)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Receipt number', margin, y)
  doc.setFont('courier', 'bold')
  doc.setFontSize(14)
  doc.text(receipt, margin, y + 7)
  y += 16

  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(margin, y, pageW - margin, y)
  y += 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 100, 100)
  doc.text('Received (Asia/Dhaka)', margin, y)
  doc.setTextColor(40, 40, 40)
  doc.setFontSize(11)
  doc.text(formatDhaka(payment.receivedAt), margin, y + 6)
  y += 16

  const rows: [string, string][] = [
    ['Student', student.name],
    ['Mobile', student.mobile],
    ['Program', student.programName],
  ]

  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(100, 100, 100)
    doc.text(label, margin, y)
    doc.setTextColor(40, 40, 40)
    doc.setFontSize(11)
    const lines = doc.splitTextToSize(value, contentW)
    doc.text(lines, margin, y + 6)
    y += 6 + lines.length * 5 + 4
  }

  doc.setDrawColor(200, 200, 200)
  doc.line(margin, y, pageW - margin, y)
  y += 10

  // Amount box
  doc.setFillColor(238, 242, 246)
  doc.roundedRect(margin, y, contentW, 22, 2, 2, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 100, 100)
  doc.text('Amount paid', margin + 4, y + 8)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(15, 76, 129)
  doc.text(money(payment.amount), margin + 4, y + 17)
  y += 30

  if (dueAfter != null && !payment.isReversed) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(40, 40, 40)
    doc.text(`Remaining due: ${money(dueAfter)}`, margin, y)
    y += 10
  }

  y = Math.max(y, doc.internal.pageSize.getHeight() - 24)
  doc.setDrawColor(200, 200, 200)
  doc.line(margin, y - 6, pageW - margin, y - 6)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(120, 120, 120)
  doc.text('Keep this receipt for your records.', pageW / 2, y, { align: 'center' })
  doc.text('Fee Ledger · amounts in BDT', pageW / 2, y + 5, { align: 'center' })

  doc.save(`receipt-${receipt}.pdf`)
}

export function downloadPaymentReceipt(opts: {
  student: StudentDetail
  payment: Payment
  branch: Branch | null | undefined
}) {
  const { student, payment, branch } = opts
  const dueAfter = payment.isReversed
    ? undefined
    : Math.max(0, student.due)
  downloadReceiptPdf({
    student,
    payment,
    branchName: branch?.name || student.branchName,
    dueAfter,
  })
}
