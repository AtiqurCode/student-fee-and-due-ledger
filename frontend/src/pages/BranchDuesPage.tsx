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
import type { BranchDuesReport } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { money } from '../utils/dhakaTime'

export function BranchDuesPage() {
  const { branchId, branch } = useBranch()
  const { feedback, clear, showError, showIssues } = useFeedback()
  const [report, setReport] = useState<BranchDuesReport | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!branchId) {
      showIssues('Can’t load dues', ['Select a branch in the header'])
      return
    }
    setBusy(true)
    try {
      setReport(await api.getBranchDues(branchId))
    } catch (err) {
      showError(err, 'Could not load dues')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Branch due report</Typography>
      <FeedbackDialog feedback={feedback} onClose={clear} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField label="Branch" value={branch?.name || ''} disabled />
        <Button variant="contained" disabled={busy} onClick={() => void load()}>
          Load dues
        </Button>
      </Stack>

      {report && (
        <Card>
          <CardContent sx={{ overflowX: 'auto' }}>
            <Typography sx={{ fontWeight: 700, mb: 2 }}>
              Total due: {money(report.totalDue)}
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Program</TableCell>
                  <TableCell align="right">Students</TableCell>
                  <TableCell align="right">Due</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {report.byProgram.map((p) => (
                  <TableRow key={p.programId}>
                    <TableCell>{p.programName}</TableCell>
                    <TableCell align="right">{p.studentCount}</TableCell>
                    <TableCell align="right">{money(p.totalDue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Stack>
  )
}
