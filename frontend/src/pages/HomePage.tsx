import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { BranchDuesReport, CollectionReport, StudentListItem } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading, LoadingBar } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { useLedgerRefresh } from '../hooks/useLedgerRefresh'
import { money, todayDhakaDateInput } from '../utils/dhakaTime'

function fetchDashboard(branchId: string) {
  return Promise.all([
    api.listStudents({ pageSize: 500 }),
    api.getCollections(branchId, { date: todayDhakaDateInput() }),
    api.getBranchDues(branchId),
  ])
}

export function HomePage() {
  const { branchId, branch, reloadBranches } = useBranch()
  const navigate = useNavigate()
  const { feedback, clear, showError } = useFeedback()
  const [students, setStudents] = useState<StudentListItem[]>([])
  const [collections, setCollections] = useState<CollectionReport | null>(null)
  const [dues, setDues] = useState<BranchDuesReport | null>(null)
  const [seeding, setSeeding] = useState(false)
  const [readyBranchId, setReadyBranchId] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const dashboardLoading = Boolean(branchId) && readyBranchId !== branchId

  const applyDashboard = useCallback(
    (listPage: { items: StudentListItem[] }, coll: CollectionReport, due: BranchDuesReport) => {
      setStudents(listPage.items)
      setCollections(coll)
      setDues(due)
    },
    [],
  )

  const loadDashboard = useCallback(async () => {
    if (!branchId) return
    setRefreshing(true)
    try {
      const [listPage, coll, due] = await fetchDashboard(branchId)
      applyDashboard(listPage, coll, due)
      setReadyBranchId(branchId)
    } catch (err) {
      showError(err, 'Could not load dashboard')
      setReadyBranchId(branchId)
    } finally {
      setRefreshing(false)
    }
  }, [branchId, applyDashboard, showError])

  useEffect(() => {
    if (!branchId) return
    let cancelled = false
    fetchDashboard(branchId).then(
      ([listPage, coll, due]) => {
        if (cancelled) return
        applyDashboard(listPage, coll, due)
        setReadyBranchId(branchId)
      },
      (err: unknown) => {
        if (cancelled) return
        showError(err, 'Could not load dashboard')
        setReadyBranchId(branchId)
      },
    )
    return () => {
      cancelled = true
    }
  }, [branchId, applyDashboard, showError])

  useLedgerRefresh(['students', 'collections'], loadDashboard)

  const dueStudents = useMemo(
    () => students.filter((s) => s.due > 0).sort((a, b) => b.due - a.due).slice(0, 6),
    [students],
  )

  const stats = useMemo(
    () => ({
      students: students.length,
      withDue: students.filter((s) => s.due > 0).length,
      totalDue: dues?.totalDue ?? students.reduce((s, x) => s + x.due, 0),
      todayNet: collections?.netCollection ?? 0,
    }),
    [students, dues, collections],
  )

  async function loadDemo() {
    setSeeding(true)
    try {
      await api.seedDemo(true)
      await reloadBranches()
    } catch (err) {
      showError(err, 'Could not load demo data')
    } finally {
      setSeeding(false)
    }
  }

  const quickActions = [
    { label: 'Find student', to: '/students', variant: 'contained' as const },
    { label: 'Enroll', to: '/enroll', variant: 'outlined' as const },
    { label: 'Reports', to: '/reports', variant: 'outlined' as const },
  ]

  return (
    <Stack spacing={1.5}>
      <PageHeader
        title={branch ? branch.name : 'Select a branch'}
        subtitle="Payments and dues for this branch"
      />

      <FeedbackDialog feedback={feedback} onClose={clear} />

      {!branchId && (
        <Alert
          severity="info"
          action={
            <Button color="inherit" disabled={seeding} onClick={() => void loadDemo()}>
              Load demo
            </Button>
          }
        >
          Pick a branch in the header, or load demo data.
        </Alert>
      )}

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {quickActions.map((a) => (
          <Button
            key={a.to}
            component={RouterLink}
            to={a.to}
            variant={a.variant}
            disabled={!branchId && a.to !== '/setup'}
            sx={{ flex: { xs: '1 1 calc(50% - 8px)', sm: '0 0 auto' } }}
          >
            {a.label}
          </Button>
        ))}
      </Stack>

      {refreshing && !dashboardLoading && <LoadingBar />}

      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
        }}
      >
        {[
          { label: 'Students', value: dashboardLoading ? '…' : String(stats.students), to: '/students' },
          { label: 'With due', value: dashboardLoading ? '…' : String(stats.withDue), to: '/students' },
          { label: 'Branch due', value: dashboardLoading ? '…' : money(stats.totalDue), to: '/reports' },
          { label: "Today's net", value: dashboardLoading ? '…' : money(stats.todayNet), to: '/reports' },
        ].map((s) => (
          <Card key={s.label} variant="outlined">
            <CardActionArea
              onClick={() => navigate(s.to)}
              disabled={!branchId}
              sx={{ height: '100%' }}
            >
              <CardContent sx={{ py: 1.25 }}>
                <Typography variant="caption" color="text.secondary">
                  {s.label}
                </Typography>
                <Typography sx={{ fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1rem' } }}>
                  {s.value}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1 }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Highest dues
            </Typography>
            <Button component={RouterLink} to="/students" size="small">
              See all
            </Button>
          </Stack>
          {!branchId ? (
            <Typography variant="body2" color="text.secondary">
              Select a branch to see dues.
            </Typography>
          ) : dashboardLoading ? (
            <ListLoading label="Loading dues…" />
          ) : dueStudents.length === 0 ? (
            <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="body2" color="text.secondary">
                No outstanding dues for this branch.
              </Typography>
              <Button component={RouterLink} to="/enroll" variant="outlined">
                Enroll a student
              </Button>
            </Stack>
          ) : (
            <Stack spacing={0.75}>
              {dueStudents.map((s) => (
                <CardActionArea
                  key={s.id}
                  onClick={() => navigate(`/students/${s.id}?pay=1`)}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    px: 1.25,
                    py: 0.85,
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography noWrap variant="body2" sx={{ fontWeight: 600 }}>
                        {s.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        sx={{ display: 'block' }}
                      >
                        {s.branchName} · {s.mobile} · {s.programName}
                      </Typography>
                    </Box>
                    <Chip color="warning" label={money(s.due)} sx={{ flexShrink: 0 }} />
                  </Stack>
                </CardActionArea>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  )
}
