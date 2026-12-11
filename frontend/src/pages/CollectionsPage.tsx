import {
  Button,
  Card,
  CardContent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { api } from '../api/client'
import type { CollectionReport } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { formatDhaka, money, todayDhakaDateInput } from '../utils/dhakaTime'

export function CollectionsPage() {
  const { branchId, branch } = useBranch()
  const { feedback, clear, showError, showIssues } = useFeedback()
  const [date, setDate] = useState(todayDhakaDateInput())
  const [report, setReport] = useState<CollectionReport | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const issues: string[] = []
    if (!branchId) issues.push('Select a branch in the header')
    if (!date) issues.push('Pick a date')
    if (issues.length) {
      showIssues('Can’t load report', issues)
      return
    }
    setBusy(true)
    try {
      setReport(await api.getCollections(branchId, { date }))
    } catch (err) {
      showError(err, 'Could not load collections')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Daily collection</Typography>
      <FeedbackDialog feedback={feedback} onClose={clear} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="Branch"
          value={branch?.name || ''}
          disabled
          helperText="Uses header branch"
        />
        <TextField
          label="Date (Dhaka)"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button variant="contained" disabled={busy} onClick={() => void load()}>
          Load report
        </Button>
      </Stack>

      {report && (
        <>
          <Card>
            <CardContent>
              <Typography>
                {report.branchName} · {report.date}
              </Typography>
              <Typography>Payments: {money(report.paymentsTotal)}</Typography>
              <Typography>Reversals: {money(report.reversalsTotal)}</Typography>
              <Typography sx={{ fontWeight: 700 }}>Net: {money(report.netCollection)}</Typography>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ overflowX: 'auto' }}>
              <Typography variant="h6" gutterBottom>
                Payments that day
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Receipt</TableCell>
                    <TableCell>Student</TableCell>
                    <TableCell>Branch</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell>Received</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.payments.map((p) => (
                    <TableRow key={p.paymentId}>
                      <TableCell>{p.receiptNumber}</TableCell>
                      <TableCell>{p.studentName}</TableCell>
                      <TableCell>{p.branchName}</TableCell>
                      <TableCell align="right">{money(p.amount)}</TableCell>
                      <TableCell>{formatDhaka(p.receivedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ overflowX: 'auto' }}>
              <Typography variant="h6" gutterBottom>
                Reversals that day
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Receipt</TableCell>
                    <TableCell>Student</TableCell>
                    <TableCell>Branch</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell>Reversed</TableCell>
                    <TableCell>Reason</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.reversals.map((r) => (
                    <TableRow key={`${r.paymentId}-${r.reversedAt}`}>
                      <TableCell>{r.receiptNumber}</TableCell>
                      <TableCell>{r.studentName}</TableCell>
                      <TableCell>{r.branchName}</TableCell>
                      <TableCell align="right">{money(r.amount)}</TableCell>
                      <TableCell>{formatDhaka(r.reversedAt)}</TableCell>
                      <TableCell>{r.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </Stack>
  )
}
