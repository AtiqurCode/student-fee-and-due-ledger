import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Payment, StudentDetail } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading, LoadingBar } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { StatMiniCard } from '../components/StatMiniCard'
import { CoursePurchasesTable } from '../components/student/CoursePurchasesTable'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { useLedgerRefresh } from '../hooks/useLedgerRefresh'
import {
  dhakaDateTimeLocalToIso,
  formatDhaka,
  formatReceipt,
  isFutureDhakaDateTimeLocal,
  money,
  nowDhakaDateTimeLocal,
  receiptPrefixLabel,
} from '../utils/dhakaTime'
import { downloadReceiptPdf } from '../utils/receiptPdf'
import { paymentAmountIssues } from '../utils/validation'

export function StudentDetailPage() {
  const { studentId = '' } = useParams()
  const [params] = useSearchParams()
  const { branchId, branch } = useBranch()
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const { feedback, clear, showError, showIssues } = useFeedback()
  const [student, setStudent] = useState<StudentDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [amount, setAmount] = useState<number | ''>('')
  const [receivedAtLocal, setReceivedAtLocal] = useState(nowDhakaDateTimeLocal)
  const [reverseId, setReverseId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [loadingError, setLoadingError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [trackedStudentId, setTrackedStudentId] = useState(studentId)
  if (studentId !== trackedStudentId) {
    setTrackedStudentId(studentId)
    setLoadingError(false)
  }
  const payRef = useRef<HTMLInputElement>(null)

  const applyStudent = useCallback((detail: StudentDetail) => {
    setStudent(detail)
    setLoadingError(false)
    setAmount((prev) => (prev === '' || prev === 0 ? (detail.due > 0 ? detail.due : '') : prev))
  }, [])

  const load = useCallback(async () => {
    if (!studentId) return
    setRefreshing(true)
    try {
      applyStudent(await api.getStudent(studentId))
    } catch (err) {
      setLoadingError(true)
      showError(err, 'Could not load student')
    } finally {
      setRefreshing(false)
    }
  }, [studentId, applyStudent, showError])

  useEffect(() => {
    if (!studentId) return
    let cancelled = false
    api.getStudent(studentId).then(
      (detail) => {
        if (!cancelled) applyStudent(detail)
      },
      (err: unknown) => {
        if (cancelled) return
        setLoadingError(true)
        showError(err, 'Could not load student')
      },
    )
    return () => {
      cancelled = true
    }
  }, [studentId, applyStudent, showError])

  useLedgerRefresh(['student', 'students'], load)

  useEffect(() => {
    if (params.get('pay') === '1') {
      setTimeout(() => {
        payRef.current?.focus()
        document.getElementById('pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 150)
    }
  }, [params, student])

  const due = student?.due ?? 0

  const quickAmounts = useMemo(() => {
    if (due <= 0) {
      return []
    }
    const half = Math.floor(due / 2)
    return Array.from(new Set([1000, 5000, half, due].filter((n) => n > 0 && n <= due)))
  }, [due])

  function printReceipt(payment: Payment, dueAfter?: number) {
    if (!student) return
    downloadReceiptPdf({
      student,
      payment,
      branchName: branch?.name || student.branchName,
      dueAfter: payment.isReversed ? undefined : dueAfter,
    })
  }

  async function takeMoney(payAmount = Number(amount)) {
    const issues: string[] = []
    if (!branchId) issues.push('Select a branch in the header')
    if (student) {
      issues.push(...paymentAmountIssues(payAmount, student.due))
    }
    if (!receivedAtLocal.trim()) {
      issues.push('Select when the payment was received')
    } else if (!dhakaDateTimeLocalToIso(receivedAtLocal)) {
      issues.push('Received date/time is invalid')
    } else if (isFutureDhakaDateTimeLocal(receivedAtLocal)) {
      issues.push('Received date/time cannot be in the future (Asia/Dhaka)')
    }
    if (issues.length) {
      showIssues('Can’t take payment', issues)
      return
    }
    if (!student) return

    const receivedAt = dhakaDateTimeLocalToIso(receivedAtLocal)!
    setBusy(true)
    try {
      const payment = await api.takePayment(studentId, {
        branchId,
        amount: payAmount,
        receivedAt,
      })
      const dueAfter = Math.max(0, student.due - payAmount)
      printReceipt(payment, dueAfter)
      setToast(`Received ${money(payAmount)} · receipt ${formatReceipt(payment.receiptNumber)}`)
      setAmount('')
      setReceivedAtLocal(nowDhakaDateTimeLocal())
      await load()
    } catch (err) {
      showError(err, 'Payment failed')
    } finally {
      setBusy(false)
    }
  }

  async function confirmReverse() {
    if (!reverseId) return
    if (!reason.trim()) {
      showIssues('Can’t reverse payment', ['Enter a reason for the reversal'])
      return
    }
    setBusy(true)
    try {
      await api.reversePayment(reverseId, reason.trim())
      setReverseId(null)
      setReason('')
      setToast('Payment reversed')
      await load()
    } catch (err) {
      showError(err, 'Reversal failed')
    } finally {
      setBusy(false)
    }
  }

  if (student?.id !== studentId) {
    return (
      <Stack spacing={2}>
        <FeedbackDialog feedback={feedback} onClose={clear} />
        {loadingError ? (
          <Typography>Unable to load student.</Typography>
        ) : (
          <ListLoading label="Loading student…" />
        )}
      </Stack>
    )
  }

  return (
    <Stack spacing={2} sx={{ pb: { xs: student.due > 0 ? 2 : 0, sm: 0 } }}>
      {refreshing && <LoadingBar />}
      <PageHeader
        title={student.name}
        subtitle={
          <>
            <Link href={`tel:${student.mobile}`} underline="hover" color="inherit">
              {student.mobile}
            </Link>
            {` · ${student.branchName} · ${student.programName}`}
          </>
        }
        actions={
          <>
            <Chip
              color={student.due > 0 ? 'warning' : 'success'}
              label={student.due > 0 ? `Due ${money(student.due)}` : 'Paid'}
            />
            <Button component={RouterLink} to="/students">
              Back
            </Button>
          </>
        }
      />

      <FeedbackDialog feedback={feedback} onClose={clear} />

      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
        }}
      >
        <StatMiniCard label="Total fee" value={money(student.totalFee)} />
        <StatMiniCard label="Total discount" value={money(student.totalDiscount)} />
        <StatMiniCard label="Payable" value={money(student.totalPayable)} />
        <StatMiniCard label="Paid" value={money(student.totalPaid)} />
      </Box>

      <Card id="pay" variant="outlined">
        <CardContent>
          <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
            Take money
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mb: 1 }}
          >
            Branch: {branch?.name || 'select in header'}
            {branch ? ` · receipts ${receiptPrefixLabel(branch.receiptPrefix)}######` : ''}
          </Typography>

          {student.due <= 0 ? (
            <Alert severity="success">Nothing due on this student.</Alert>
          ) : (
            <Stack spacing={1.5}>
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
                {quickAmounts.map((n) => (
                  <Chip
                    key={n}
                    label={n === due ? `Full due · ${money(n)}` : money(n)}
                    color={amount === n ? 'primary' : 'default'}
                    onClick={() => setAmount(n)}
                  />
                ))}
              </Stack>
              <TextField
                label="Received (Dhaka)"
                type="datetime-local"
                value={receivedAtLocal}
                onChange={(e) => setReceivedAtLocal(e.target.value)}
                helperText="Defaults to now · Asia/Dhaka"
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ maxWidth: { sm: 280 } }}
              />
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ alignItems: { sm: 'flex-start' } }}
              >
                <TextField
                  inputRef={payRef}
                  label="Amount (BDT)"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void takeMoney()
                    }
                  }}
                  fullWidth
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                />
                <Button
                  variant="contained"
                  disabled={busy}
                  onClick={() => void takeMoney()}
                  sx={{
                    minWidth: { sm: 140 },
                    width: { xs: '100%', sm: 'auto' },
                    mt: { sm: 0.25 },
                  }}
                >
                  {busy ? 'Saving…' : 'Take money'}
                </Button>
              </Stack>
            </Stack>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ overflowX: 'auto' }}>
          <Typography sx={{ fontWeight: 600, mb: 0.5 }}>
            Course purchases
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
            Fee and discount locked when each course was enrolled
          </Typography>
          <CoursePurchasesTable
            compact={compact}
            courses={student.courses}
            totals={{
              totalFee: student.totalFee,
              totalDiscount: student.totalDiscount,
              totalPayable: student.totalPayable,
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ overflowX: 'auto' }}>
          <Typography sx={{ fontWeight: 600, mb: 1 }}>
            Payment history
          </Typography>
          {compact ? (
            <Stack spacing={1}>
              {student.payments.map((p) => (
                <Box
                  key={p.id}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    p: 1.25,
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', gap: 1, mb: 0.5 }}
                  >
                    <Typography sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                      {formatReceipt(p.receiptNumber)}
                    </Typography>
                    <Typography sx={{ fontWeight: 700 }}>{money(p.amount)}</Typography>
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block' }}
                  >
                    {p.branchName} · {formatDhaka(p.receivedAt)}
                  </Typography>
                  <Stack
                    direction="row"
                    useFlexGap
                    spacing={1}
                    sx={{ justifyContent: 'space-between', alignItems: 'center', mt: 1, flexWrap: 'wrap' }}
                  >
                    {p.isReversed ? (
                      <Chip size="small" label={`Reversed: ${p.reversalReason || ''}`} />
                    ) : (
                      <Chip size="small" color="success" label="Active" />
                    )}
                    <Stack direction="row" spacing={0.5}>
                      <Button size="small" onClick={() => printReceipt(p, student.due)}>
                        PDF
                      </Button>
                      {!p.isReversed && (
                        <Button size="small" color="warning" onClick={() => setReverseId(p.id)}>
                          Reverse
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Box>
              ))}
              {student.payments.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No payments yet.
                </Typography>
              )}
            </Stack>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Receipt</TableCell>
                  <TableCell>Branch</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Received (Dhaka)</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {student.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>
                      {formatReceipt(p.receiptNumber)}
                    </TableCell>
                    <TableCell>{p.branchName}</TableCell>
                    <TableCell align="right">{money(p.amount)}</TableCell>
                    <TableCell>{formatDhaka(p.receivedAt)}</TableCell>
                    <TableCell>
                      {p.isReversed ? (
                        <Chip
                          size="small"
                          color="default"
                          label={`Reversed: ${p.reversalReason || ''}`}
                        />
                      ) : (
                        <Chip size="small" color="success" label="Active" />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                        <Button size="small" onClick={() => printReceipt(p, student.due)}>
                          PDF
                        </Button>
                        {!p.isReversed && (
                          <Button size="small" color="warning" onClick={() => setReverseId(p.id)}>
                            Reverse
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
                {student.payments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>No payments yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!reverseId}
        onClose={() => !busy && setReverseId(null)}
        fullWidth
        maxWidth="xs"
        fullScreen={compact}
      >
        <DialogTitle>Reverse payment</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Reason (required)"
            fullWidth
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 2 }}>
          <Button disabled={busy} onClick={() => setReverseId(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            disabled={busy}
            onClick={() => void confirmReverse()}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!toast}
        autoHideDuration={3500}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Stack>
  )
}

