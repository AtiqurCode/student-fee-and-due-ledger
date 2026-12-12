import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { StudentListItem } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading, LoadingBar, LoadingTableRow } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { useLedgerRefresh } from '../hooks/useLedgerRefresh'
import { money } from '../utils/dhakaTime'

const PAGE_SIZE_OPTIONS = [10, 20, 50]

const tableCell = {
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  py: 1,
  px: 1,
  fontSize: '0.8125rem',
  maxWidth: 0,
} as const

const headCell = { ...tableCell, fontWeight: 600, fontSize: '0.75rem' } as const

export function StudentsPage() {
  const { branch } = useBranch()
  const navigate = useNavigate()
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('sm'))
  const showPaidCol = useMediaQuery(theme.breakpoints.up('lg'))
  const showBranchCol = useMediaQuery(theme.breakpoints.up('xl'))
  const wideActionLabel = useMediaQuery(theme.breakpoints.up('lg'))

  const tableColCount = 5 + (showBranchCol ? 1 : 0) + (showPaidCol ? 1 : 0) + 1
  const { feedback, clear, showError } = useFeedback()
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<StudentListItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [filter, setFilter] = useState<'all' | 'due' | 'clear'>('all')
  const [loading, setLoading] = useState(true)
  const requestId = useRef(0)
  const listKey = `${q}\0${page}\0${pageSize}\0${filter}`
  const [seenKey, setSeenKey] = useState(listKey)
  if (listKey !== seenKey) {
    setSeenKey(listKey)
    setLoading(true)
  }

  const load = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    try {
      const result = await api.listStudents({
        q: q.trim() || undefined,
        page: page + 1,
        pageSize,
        due: filter,
      })
      if (id !== requestId.current) return
      setRows(result.items)
      setTotalCount(result.totalCount)
    } catch (err) {
      if (id !== requestId.current) return
      showError(err, 'Could not load students')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [q, page, pageSize, filter, showError])

  useEffect(() => {
    const handle = setTimeout(() => {
      void load()
    }, 250)
    return () => clearTimeout(handle)
  }, [load])

  useLedgerRefresh(['students'], load)

  function onSearchChange(value: string) {
    setQ(value)
    setPage(0)
  }

  function onFilterChange(next: typeof filter) {
    setFilter(next)
    setPage(0)
  }

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Students"
        subtitle={
          branch
            ? `All students · collecting as ${branch.name}`
            : 'All students · pick a header branch before taking money'
        }
      />

      <FeedbackDialog feedback={feedback} onClose={clear} />

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ alignItems: { sm: 'center' } }}
      >
        <TextField
          autoFocus={!compact}
          placeholder="Search name or mobile…"
          value={q}
          onChange={(e) => onSearchChange(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start">⌕</InputAdornment>,
            },
          }}
          sx={{ flex: 1 }}
        />
        <Button
          variant="contained"
          component={RouterLink}
          to="/enroll"
          sx={{ flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}
        >
          Enroll
        </Button>
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Chip
          label="All"
          color={filter === 'all' ? 'primary' : 'default'}
          onClick={() => onFilterChange('all')}
        />
        <Chip
          label="Has due"
          color={filter === 'due' ? 'warning' : 'default'}
          onClick={() => onFilterChange('due')}
        />
        <Chip
          label="Cleared"
          color={filter === 'clear' ? 'success' : 'default'}
          onClick={() => onFilterChange('clear')}
        />
        <Chip label={loading && rows.length === 0 ? 'Loading…' : `${totalCount} total`} variant="outlined" />
      </Stack>

      {loading && rows.length > 0 && <LoadingBar />}

      {compact ? (
        <Stack spacing={1}>
          {loading && rows.length === 0 ? (
            <Card variant="outlined">
              <CardContent>
                <ListLoading label="Loading students…" />
              </CardContent>
            </Card>
          ) : (
            rows.map((s) => (
            <Card key={s.id} variant="outlined">
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack spacing={1.25}>
                  <Stack
                    direction="row"
                    onClick={() => navigate(`/students/${s.id}`)}
                    sx={{ justifyContent: 'space-between', gap: 1, cursor: 'pointer' }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 700 }}>
                        {s.name}
                      </Typography>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        component="a"
                        href={`tel:${s.mobile}`}
                        onClick={(e) => e.stopPropagation()}
                        sx={{ textDecoration: 'none', color: 'inherit' }}
                      >
                        {s.mobile}
                      </Typography>
                      <Typography variant="body2" noWrap>
                        {s.branchName} · {s.programName}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      color={s.due > 0 ? 'warning' : 'success'}
                      label={s.due > 0 ? `Due ${money(s.due)}` : 'Cleared'}
                      sx={{ flexShrink: 0, alignSelf: 'flex-start' }}
                    />
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => navigate(`/students/${s.id}`)}
                    >
                      Open
                    </Button>
                    <Button
                      fullWidth
                      variant="contained"
                      disabled={s.due <= 0}
                      onClick={() => navigate(`/students/${s.id}?pay=1`)}
                    >
                      Take money
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
            ))
          )}
          {!loading && rows.length === 0 && (
            <Card variant="outlined">
              <CardContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  No students match. Clear search or enroll someone.
                </Typography>
                <Button component={RouterLink} to="/enroll" variant="contained">
                  Enroll student
                </Button>
              </CardContent>
            </Card>
          )}
          <TablePagination
            component="div"
            count={totalCount}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(e) => {
              setPageSize(Number(e.target.value))
              setPage(0)
            }}
            rowsPerPageOptions={PAGE_SIZE_OPTIONS}
          />
        </Stack>
      ) : (
        <Card sx={{ maxWidth: '100%', overflow: 'hidden' }}>
          <CardContent sx={{ p: 0, maxWidth: '100%', overflow: 'hidden' }}>
            <Table
              size="small"
              sx={{
                tableLayout: 'fixed',
                width: '100%',
                '& .MuiTableCell-root': tableCell,
              }}
            >
              <colgroup>
                <col style={{ width: showBranchCol ? '14%' : '16%' }} />
                <col style={{ width: '10%' }} />
                {showBranchCol && <col style={{ width: '12%' }} />}
                <col />
                <col style={{ width: '11%' }} />
                {showPaidCol && <col style={{ width: '11%' }} />}
                <col style={{ width: '11%' }} />
                <col style={{ width: wideActionLabel ? '7.5rem' : '3.25rem' }} />
              </colgroup>
              <TableHead>
                <TableRow>
                  <TableCell sx={headCell}>Name</TableCell>
                  <TableCell sx={headCell}>Mobile</TableCell>
                  {showBranchCol && <TableCell sx={headCell}>Branch</TableCell>}
                  <TableCell sx={headCell}>Program</TableCell>
                  <TableCell align="right" sx={headCell}>
                    Payable
                  </TableCell>
                  {showPaidCol && (
                    <TableCell align="right" sx={headCell}>
                      Paid
                    </TableCell>
                  )}
                  <TableCell align="right" sx={headCell}>
                    Due
                  </TableCell>
                  <TableCell align="right" sx={{ ...headCell, maxWidth: 'none', overflow: 'visible' }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {loading && rows.length === 0 && (
                  <LoadingTableRow colSpan={tableColCount} label="Loading students…" />
                )}
                {rows.map((s) => (
                  <TableRow
                    key={s.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/students/${s.id}`)}
                  >
                    <TableCell title={s.name}>
                      <Typography noWrap variant="body2" sx={{ fontWeight: 600 }}>
                        {s.name}
                      </Typography>
                    </TableCell>
                    <TableCell title={s.mobile}>{s.mobile}</TableCell>
                    {showBranchCol && <TableCell title={s.branchName}>{s.branchName}</TableCell>}
                    <TableCell title={s.programName}>{s.programName}</TableCell>
                    <TableCell align="right">{money(s.totalPayable)}</TableCell>
                    {showPaidCol && <TableCell align="right">{money(s.totalPaid)}</TableCell>}
                    <TableCell align="right" sx={{ maxWidth: 'none' }}>
                      <Typography
                        noWrap
                        variant="body2"
                        sx={{
                          fontWeight: 700,
                          color: s.due > 0 ? 'warning.dark' : 'success.dark',
                        }}
                      >
                        {money(s.due)}
                      </Typography>
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ maxWidth: 'none', overflow: 'visible', px: 0.75 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="small"
                        variant="contained"
                        disabled={s.due <= 0}
                        sx={{ minWidth: 0, px: wideActionLabel ? 1.5 : 1, fontSize: '0.75rem' }}
                        onClick={() => navigate(`/students/${s.id}?pay=1`)}
                      >
                        {wideActionLabel ? 'Take money' : 'Pay'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={tableColCount}>
                      No students match. Try clearing search or enroll a student.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TablePagination
                    colSpan={tableColCount}
                    count={totalCount}
                    page={page}
                    onPageChange={(_, p) => setPage(p)}
                    rowsPerPage={pageSize}
                    onRowsPerPageChange={(e) => {
                      setPageSize(Number(e.target.value))
                      setPage(0)
                    }}
                    rowsPerPageOptions={PAGE_SIZE_OPTIONS}
                    sx={{
                      '& .MuiTablePagination-toolbar': {
                        flexWrap: 'wrap',
                        justifyContent: { xs: 'center', sm: 'flex-end' },
                        gap: 0.5,
                        minHeight: 48,
                      },
                    }}
                  />
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>
      )}
    </Stack>
  )
}