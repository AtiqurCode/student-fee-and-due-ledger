import {
  Box,
  Card,
  CardContent,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, type CollectionsQuery } from '../api/client'
import type { BranchDuesReport, CollectionReport } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading, LoadingBar } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { useLedgerRefresh } from '../hooks/useLedgerRefresh'
import { formatDhaka, formatReceipt, money, todayDhakaDateInput } from '../utils/dhakaTime'

type PeriodMode = 'day' | 'month' | 'range' | 'year'

function currentMonthInput() {
  return todayDhakaDateInput().slice(0, 7)
}

function currentYear() {
  return Number(todayDhakaDateInput().slice(0, 4))
}

function fetchReports(branchId: string, query: CollectionsQuery) {
  return Promise.all([
    api.getCollections(branchId, query),
    api.getBranchDues(branchId),
  ])
}

export function ReportsPage() {
  const { branchId, branch } = useBranch()
  const [tab, setTab] = useState(0)
  const [mode, setMode] = useState<PeriodMode>('day')
  const [date, setDate] = useState(todayDhakaDateInput())
  const [month, setMonth] = useState(currentMonthInput())
  const [from, setFrom] = useState(() => {
    const [y, m, d] = todayDhakaDateInput().split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d - 7))
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
  })
  const [to, setTo] = useState(todayDhakaDateInput())
  const [year, setYear] = useState(currentYear())
  const [collections, setCollections] = useState<CollectionReport | null>(null)
  const [dues, setDues] = useState<BranchDuesReport | null>(null)
  const [readyKey, setReadyKey] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const { feedback, clear, showError } = useFeedback()

  const query = useMemo((): CollectionsQuery | null => {
    if (mode === 'day') {
      if (!date) return null
      return { date }
    }
    if (mode === 'month') {
      if (!month) return null
      return { month }
    }
    if (mode === 'range') {
      if (!from || !to) return null
      return { from, to }
    }
    if (!year) return null
    return { year }
  }, [mode, date, month, from, to, year])

  const yearOptions = useMemo(() => {
    const y = currentYear()
    return [y, y - 1, y - 2, y - 3]
  }, [])

  const applyReports = useCallback((c: CollectionReport, d: BranchDuesReport) => {
    setCollections(c)
    setDues(d)
  }, [])

  const requestKey = !branchId || !query ? '' : `${branchId}|${JSON.stringify(query)}`
  const reportsLoading = requestKey !== '' && readyKey !== requestKey

  const loadReports = useCallback(async () => {
    if (!branchId || !query) return
    const key = `${branchId}|${JSON.stringify(query)}`
    setRefreshing(true)
    try {
      const [c, d] = await fetchReports(branchId, query)
      applyReports(c, d)
      setReadyKey(key)
    } catch (err) {
      showError(err, 'Could not load reports')
      setReadyKey(key)
    } finally {
      setRefreshing(false)
    }
  }, [branchId, query, applyReports, showError])

  useEffect(() => {
    if (!branchId || !query) return
    let cancelled = false
    const key = `${branchId}|${JSON.stringify(query)}`
    fetchReports(branchId, query).then(
      ([c, d]) => {
        if (cancelled) return
        applyReports(c, d)
        setReadyKey(key)
      },
      (err: unknown) => {
        if (cancelled) return
        showError(err, 'Could not load reports')
        setReadyKey(key)
      },
    )
    return () => {
      cancelled = true
    }
  }, [branchId, query, applyReports, showError])

  useLedgerRefresh(['collections', 'students'], loadReports)

  const periodHint =
    collections?.date ||
    (mode === 'day'
      ? date
      : mode === 'month'
        ? month
        : mode === 'range'
          ? `${from} → ${to}`
          : String(year))

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Reports"
        subtitle={
          branch
            ? `${branch.name} · filter by day, month, range, or year`
            : 'Select a branch in the header'
        }
      />
      <FeedbackDialog feedback={feedback} onClose={clear} />

      {!branchId && (
        <Typography variant="body2" color="text.secondary">
          Pick a branch to load collections and dues.
        </Typography>
      )}

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 40 }}
      >
        <Tab label="Collections" />
        <Tab label="Branch dues" />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: { sm: 'flex-start' }, flexWrap: 'wrap' }}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mode}
              onChange={(_, v) => {
                if (v) setMode(v)
              }}
              sx={{
                width: { xs: '100%', sm: 'auto' },
                '& .MuiToggleButton-root': {
                  flex: { xs: 1, sm: 'initial' },
                  px: 1.25,
                  py: 0.75,
                  textTransform: 'none',
                  fontWeight: 600,
                },
              }}
            >
              <ToggleButton value="day">Day</ToggleButton>
              <ToggleButton value="month">Month</ToggleButton>
              <ToggleButton value="range">Range</ToggleButton>
              <ToggleButton value="year">Year</ToggleButton>
            </ToggleButtonGroup>

            {mode === 'day' && (
              <TextField
                label="Date (Dhaka)"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ width: { xs: '100%', sm: 200 }, maxWidth: { sm: 200 } }}
              />
            )}
            {mode === 'month' && (
              <TextField
                label="Month"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ width: { xs: '100%', sm: 200 }, maxWidth: { sm: 200 } }}
              />
            )}
            {mode === 'range' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
                <TextField
                  label="From"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1, maxWidth: { sm: 180 } }}
                />
                <TextField
                  label="To"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1, maxWidth: { sm: 180 } }}
                />
              </Stack>
            )}
            {mode === 'year' && (
              <TextField
                select
                label="Year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                sx={{ width: { xs: '100%', sm: 160 }, minWidth: { sm: 120 } }}
              >
                {yearOptions.map((y) => (
                  <MenuItem key={y} value={y}>
                    {y}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Stack>

          {reportsLoading && <ListLoading label="Loading collections…" />}
          {refreshing && !reportsLoading && <LoadingBar />}

          {collections && !reportsLoading && (
            <>
              <Typography variant="body2" color="text.secondary">
                Period: {periodHint}
              </Typography>

              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' },
                }}
              >
                <Stat label="Payments" value={money(collections.paymentsTotal)} />
                <Stat label="Reversals" value={money(collections.reversalsTotal)} />
                <Stat label="Net" value={money(collections.netCollection)} emphasize />
              </Box>

              <Card>
                <CardContent sx={{ overflowX: 'auto' }}>
                  <Typography sx={{ fontWeight: 600, mb: 1 }}>
                    Payments
                  </Typography>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Receipt</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell>Branch</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Time</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {collections.payments.map((p) => (
                        <TableRow key={p.paymentId}>
                          <TableCell sx={{ fontFamily: 'monospace' }}>
                            {formatReceipt(p.receiptNumber)}
                          </TableCell>
                          <TableCell>{p.studentName}</TableCell>
                          <TableCell>{p.branchName}</TableCell>
                          <TableCell align="right">{money(p.amount)}</TableCell>
                          <TableCell>{formatDhaka(p.receivedAt)}</TableCell>
                        </TableRow>
                      ))}
                      {collections.payments.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5}>No payments in this period.</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ overflowX: 'auto' }}>
                  <Typography sx={{ fontWeight: 600, mb: 1 }}>
                    Reversals
                  </Typography>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Receipt</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell>Branch</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Reason</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {collections.reversals.map((r) => (
                        <TableRow key={`${r.paymentId}-${r.reversedAt}`}>
                          <TableCell sx={{ fontFamily: 'monospace' }}>
                            {formatReceipt(r.receiptNumber)}
                          </TableCell>
                          <TableCell>{r.studentName}</TableCell>
                          <TableCell>{r.branchName}</TableCell>
                          <TableCell align="right">{money(r.amount)}</TableCell>
                          <TableCell>{r.reason}</TableCell>
                        </TableRow>
                      ))}
                      {collections.reversals.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5}>No reversals in this period.</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </Stack>
      )}

      {tab === 1 && reportsLoading && <ListLoading label="Loading dues…" />}
      {tab === 1 && refreshing && !reportsLoading && <LoadingBar />}

      {tab === 1 && dues && !reportsLoading && (
        <Card>
          <CardContent sx={{ overflowX: 'auto' }}>
            <Typography sx={{ fontWeight: 700, mb: 2 }}>
              Total due: {money(dues.totalDue)}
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
                {dues.byProgram.map((p) => (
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

function Stat({
  label,
  value,
  emphasize,
}: {
  label: string
  value: string
  emphasize?: boolean
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant={emphasize ? 'h6' : 'subtitle1'} sx={{ fontWeight: 700 }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}
