import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import type { Program } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading, LoadingBar, LoadingTableRow } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { money } from '../utils/dhakaTime'
import { feeValidationIssue } from '../utils/humanizeErrors'

type CourseDraft = { name: string; fee: number | '' }

const feeAmountFieldSx = {
  minWidth: 112,
  '& .MuiInputBase-input': {
    textAlign: 'right',
    fontVariantNumeric: 'tabular-nums',
    py: 0.75,
    px: 1.25,
  },
  '& input[type=number]': {
    MozAppearance: 'textfield',
  },
  '& input[type=number]::-webkit-outer-spin-button, & input[type=number]::-webkit-inner-spin-button':
    {
      WebkitAppearance: 'none',
      margin: 0,
    },
} as const

function sameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function feeEditsFromPrograms(list: Program[]) {
  const fees: Record<string, number> = {}
  list.forEach((p) => p.courses.forEach((c) => (fees[c.id] = c.currentFee)))
  return fees
}

export function SetupPage() {
  const { branches, branchId, reloadBranches, loading: branchesLoading } = useBranch()
  const { feedback, clear, showError, showIssues } = useFeedback()
  const [tab, setTab] = useState(0)
  const [programs, setPrograms] = useState<Program[]>([])
  const [programsLoaded, setProgramsLoaded] = useState(false)
  const [programsRefreshing, setProgramsRefreshing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [branchName, setBranchName] = useState('')

  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [programBranchId, setProgramBranchId] = useState(branchId)
  const [programName, setProgramName] = useState('')
  const [existingProgramId, setExistingProgramId] = useState('')
  const [courses, setCourses] = useState<CourseDraft[]>([{ name: '', fee: '' }])
  const [addCourseName, setAddCourseName] = useState('')
  const [addCourseFee, setAddCourseFee] = useState<number | ''>('')

  const [feeEdits, setFeeEdits] = useState<Record<string, number>>({})
  const [feeFilterBranch, setFeeFilterBranch] = useState(branchId)
  const [trackedBranchId, setTrackedBranchId] = useState(branchId)

  if (branchId !== trackedBranchId) {
    setTrackedBranchId(branchId)
    if (branchId) {
      setProgramBranchId(branchId)
      setFeeFilterBranch(branchId)
    }
  }

  const branchPrograms = useMemo(
    () => programs.filter((p) => p.branchId === programBranchId),
    [programs, programBranchId],
  )

  const resolvedProgramId =
    existingProgramId && branchPrograms.some((p) => p.id === existingProgramId)
      ? existingProgramId
      : (branchPrograms[0]?.id ?? '')
  if (resolvedProgramId !== existingProgramId) {
    setExistingProgramId(resolvedProgramId)
  }

  const visiblePrograms = useMemo(
    () => (feeFilterBranch ? programs.filter((p) => p.branchId === feeFilterBranch) : programs),
    [programs, feeFilterBranch],
  )

  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === existingProgramId),
    [programs, existingProgramId],
  )

  const branchNameConflict = useMemo(
    () =>
      branchName.trim()
        ? branches.some((b) => sameName(b.name, branchName))
        : false,
    [branches, branchName],
  )

  const programNameConflict = useMemo(
    () =>
      programName.trim()
        ? branchPrograms.some((p) => sameName(p.name, programName))
        : false,
    [branchPrograms, programName],
  )

  const addCourseConflict = useMemo(
    () =>
      addCourseName.trim() && selectedProgram
        ? selectedProgram.courses.some((c) => sameName(c.name, addCourseName))
        : false,
    [addCourseName, selectedProgram],
  )

  async function reload() {
    setProgramsRefreshing(true)
    try {
      const list = await api.listPrograms()
      setPrograms(list)
      setFeeEdits(feeEditsFromPrograms(list))
      setProgramsLoaded(true)
    } catch (err) {
      showError(err, 'Could not load programs')
      setProgramsLoaded(true)
    } finally {
      setProgramsRefreshing(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    api.listPrograms().then(
      (list) => {
        if (cancelled) return
        setPrograms(list)
        setFeeEdits(feeEditsFromPrograms(list))
        setProgramsLoaded(true)
      },
      (err: unknown) => {
        if (cancelled) return
        showError(err, 'Could not load programs')
        setProgramsLoaded(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [showError])

  async function createBranch() {
    const issues: string[] = []
    if (!branchName.trim()) issues.push('Enter a branch name')
    if (branchNameConflict) issues.push(`A branch named “${branchName.trim()}” already exists`)
    if (issues.length) {
      showIssues('Can’t add branch', issues)
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const created = await api.createBranch({ name: branchName.trim() })
      setBranchName('')
      await reloadBranches()
      const prefix = String(created.receiptPrefix).padStart(4, '0')
      setNotice(
        `Branch “${created.name}” · code ${created.code} · receipts start ${prefix}000001`,
      )
    } catch (err) {
      showError(err, 'Could not create branch')
    } finally {
      setBusy(false)
    }
  }

  async function createProgram() {
    const namedCourses = courses.filter((c) => c.name.trim())
    const issues: string[] = []
    if (!programBranchId) issues.push('Select a branch for the program')
    if (!programName.trim()) issues.push('Enter a program name')
    if (programNameConflict) {
      issues.push(`A program named “${programName.trim()}” already exists in this branch`)
    }
    if (namedCourses.length === 0) issues.push('Add at least one course with a name')
    for (const c of namedCourses) {
      const feeIssue = feeValidationIssue(`Course “${c.name.trim()}”`, c.fee)
      if (feeIssue) issues.push(feeIssue)
    }
    if (issues.length) {
      showIssues('Can’t create program', issues)
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await api.createProgram({
        branchId: programBranchId,
        name: programName.trim(),
        courses: namedCourses.map((c) => ({ name: c.name.trim(), fee: Number(c.fee) || 0 })),
      })
      setProgramName('')
      setCourses([{ name: '', fee: '' }])
      await reload()
      setNotice('Program created')
      setMode('existing')
    } catch (err) {
      showError(err, 'Could not create program')
    } finally {
      setBusy(false)
    }
  }

  async function addCourseToExisting() {
    const issues: string[] = []
    if (!existingProgramId) issues.push('Select a program')
    if (!addCourseName.trim()) issues.push('Enter a course name')
    const feeIssue = feeValidationIssue('Fee', addCourseFee)
    if (feeIssue) issues.push(feeIssue)
    if (addCourseConflict) {
      issues.push(`Course “${addCourseName.trim()}” already exists on this program`)
    }
    if (issues.length) {
      showIssues('Can’t add course', issues)
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await api.addCourse(existingProgramId, {
        name: addCourseName.trim(),
        fee: Number(addCourseFee) || 0,
      })
      setAddCourseName('')
      setAddCourseFee('')
      await reload()
      setNotice('Course added')
    } catch (err) {
      showError(err, 'Could not add course')
    } finally {
      setBusy(false)
    }
  }

  async function saveFee(courseId: string) {
    const fee = feeEdits[courseId] ?? 0
    const feeIssue = feeValidationIssue('Fee', fee)
    if (feeIssue) {
      showIssues('Can’t update fee', [feeIssue])
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await api.updateCourseFee(courseId, fee)
      await reload()
      setNotice('Fee updated (existing students keep old fee)')
    } catch (err) {
      showError(err, 'Could not update fee')
    } finally {
      setBusy(false)
    }
  }

  async function loadDemo() {
    setBusy(true)
    setNotice(null)
    try {
      const res = await api.seedDemo(true)
      await reloadBranches()
      await reload()
      setNotice(res.message || 'Demo data loaded')
    } catch (err) {
      showError(err, 'Could not load demo data')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={1.5}>
      <PageHeader
        title="Setup"
        subtitle="Branches → programs → fees"
        actions={
          <Button size="small" variant="text" disabled={busy} onClick={() => void loadDemo()}>
            Load demo
          </Button>
        }
      />

      <FeedbackDialog feedback={feedback} onClose={clear} />
      {notice && (
        <Alert severity="success" onClose={() => setNotice(null)} sx={{ py: 0 }}>
          {notice}
        </Alert>
      )}

      <Card variant="outlined">
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 40, px: 1 }}
        >
          <Tab label="Branches" />
          <Tab label="Programs" />
          <Tab label="Fees" />
        </Tabs>

        <CardContent sx={{ pt: 2 }}>
          {tab === 0 && (
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                Campus name only — code + receipt prefix are auto-assigned.
              </Typography>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ alignItems: { sm: 'flex-start' } }}
              >
                <TextField
                  label="Branch name"
                  placeholder="Dhaka Gulshan"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  error={branchNameConflict}
                  helperText={branchNameConflict ? 'This name is already used' : ' '}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && branchName.trim() && !branchNameConflict) {
                      void createBranch()
                    }
                  }}
                  sx={{ flex: 1 }}
                />
                <Button
                  variant="contained"
                  disabled={busy}
                  onClick={() => void createBranch()}
                  sx={{ mt: { sm: 0.25 } }}
                >
                  Add branch
                </Button>
              </Stack>

              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell width={90}>Code</TableCell>
                    <TableCell width={120}>Receipt prefix</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {branchesLoading ? (
                    <LoadingTableRow colSpan={3} label="Loading branches…" />
                  ) : (
                    branches.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3}>No branches yet.</TableCell>
                      </TableRow>
                    )
                  )}
                  {branches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>{b.name}</TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ fontFamily: 'monospace' }}
                        >
                          {b.code}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                          {String(b.receiptPrefix).padStart(4, '0')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Stack>
          )}

          {tab === 1 && (
            <Stack spacing={2}>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={mode}
                onChange={(_, v) => {
                  if (v) setMode(v)
                }}
                sx={{
                  alignSelf: 'flex-start',
                  '& .MuiToggleButton-root': {
                    px: 1.5,
                    py: 0.75,
                    textTransform: 'none',
                    fontWeight: 600,
                  },
                }}
              >
                <ToggleButton value="new">New program</ToggleButton>
                <ToggleButton value="existing">Add course</ToggleButton>
              </ToggleButtonGroup>

              <TextField
                select
                label="Branch"
                value={programBranchId}
                onChange={(e) => setProgramBranchId(e.target.value)}
                sx={{ maxWidth: 360 }}
              >
                {branches.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name}
                  </MenuItem>
                ))}
              </TextField>

              {mode === 'new' ? (
                <Stack spacing={1.5}>
                  <TextField
                    label="Program name"
                    placeholder="Web Development - Spring 2027"
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    error={programNameConflict}
                    helperText={
                      programNameConflict
                        ? 'This program name already exists on this branch'
                        : 'Must be unique within the branch'
                    }
                  />

                  <Typography variant="subtitle2">Courses</Typography>
                  {courses.map((c, idx) => (
                    <Stack
                      key={idx}
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1}
                      sx={{ alignItems: { sm: 'flex-start' } }}
                    >
                      <TextField
                        label="Course"
                        placeholder="Frontend"
                        value={c.name}
                        onChange={(e) => {
                          const next = [...courses]
                          next[idx] = { ...next[idx], name: e.target.value }
                          setCourses(next)
                        }}
                      />
                      <TextField
                        label="Fee (BDT)"
                        type="number"
                        value={c.fee}
                        onChange={(e) => {
                          const next = [...courses]
                          next[idx] = {
                            ...next[idx],
                            fee: e.target.value === '' ? '' : Number(e.target.value),
                          }
                          setCourses(next)
                        }}
                        helperText="Whole taka only"
                        slotProps={{ htmlInput: { step: 1, min: 1 } }}
                        sx={{ ...feeAmountFieldSx, maxWidth: { sm: 160 } }}
                      />
                      <Button
                        variant="outlined"
                        color="inherit"
                        disabled={courses.length <= 1}
                        onClick={() => setCourses(courses.filter((_, i) => i !== idx))}
                        sx={{ mt: { sm: 0.25 } }}
                      >
                        Remove
                      </Button>
                    </Stack>
                  ))}

                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ justifyContent: 'space-between', flexWrap: 'wrap' }}
                  >
                    <Button
                      variant="outlined"
                      onClick={() => setCourses([...courses, { name: '', fee: '' }])}
                    >
                      + Course
                    </Button>
                    <Button
                      variant="contained"
                      disabled={busy}
                      onClick={() => void createProgram()}
                    >
                      Save program
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Stack spacing={1.75}>
                  {programsRefreshing && <LoadingBar />}
                  {!programsLoaded ? (
                    <ListLoading label="Loading programs…" />
                  ) : branchPrograms.length === 0 ? (
                    <Alert
                      severity="info"
                      action={
                        <Button color="inherit" size="small" onClick={() => setMode('new')}>
                          New program
                        </Button>
                      }
                    >
                      No programs on this branch yet.
                    </Alert>
                  ) : (
                    <>
                      <TextField
                        select
                        label="Program"
                        value={existingProgramId}
                        onChange={(e) => setExistingProgramId(e.target.value)}
                      >
                        {branchPrograms.map((p) => (
                          <MenuItem key={p.id} value={p.id}>
                            {p.name}
                          </MenuItem>
                        ))}
                      </TextField>

                      {selectedProgram && (
                        <Box>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', mb: 0.75 }}
                          >
                            Current courses
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            useFlexGap
                            sx={{ flexWrap: 'wrap' }}
                          >
                            {selectedProgram.courses.map((c) => (
                              <Chip
                                key={c.id}
                                label={`${c.name} · ${money(c.currentFee)}`}
                                variant="outlined"
                              />
                            ))}
                          </Stack>
                        </Box>
                      )}

                      <Divider />

                      <Typography variant="subtitle2">Add a course</Typography>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ alignItems: { sm: 'flex-start' } }}
                      >
                        <TextField
                          label="Course name"
                          placeholder="Backend"
                          value={addCourseName}
                          onChange={(e) => setAddCourseName(e.target.value)}
                          error={!!addCourseConflict}
                          helperText={addCourseConflict ? 'Already on this program' : ' '}
                          onKeyDown={(e) => {
                            if (
                              e.key === 'Enter' &&
                              existingProgramId &&
                              addCourseName.trim() &&
                              !addCourseConflict
                            ) {
                              void addCourseToExisting()
                            }
                          }}
                          sx={{ flex: 1 }}
                        />
                        <TextField
                          label="Fee (BDT)"
                          type="number"
                          value={addCourseFee}
                          onChange={(e) =>
                            setAddCourseFee(e.target.value === '' ? '' : Number(e.target.value))
                          }
                          helperText="Whole taka only"
                          slotProps={{ htmlInput: { step: 1, min: 1 } }}
                          sx={{ ...feeAmountFieldSx, width: { sm: 160 }, flexShrink: 0 }}
                        />
                        <Button
                          variant="contained"
                          color="primary"
                          disabled={busy}
                          onClick={() => void addCourseToExisting()}
                          sx={{
                            mt: { sm: 0.25 },
                            minWidth: 120,
                            flexShrink: 0,
                          }}
                        >
                          Add course
                        </Button>
                      </Stack>
                    </>
                  )}
                </Stack>
              )}
            </Stack>
          )}

          {tab === 2 && (
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                Fee changes apply to new enrollments only.
              </Typography>
              <TextField
                select
                label="Branch"
                value={feeFilterBranch}
                onChange={(e) => setFeeFilterBranch(e.target.value)}
                sx={{ maxWidth: 280 }}
              >
                <MenuItem value="">All</MenuItem>
                {branches.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name}
                  </MenuItem>
                ))}
              </TextField>

              {programsRefreshing && <LoadingBar />}
              {!programsLoaded ? (
                <ListLoading label="Loading programs…" />
              ) : visiblePrograms.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No programs yet.
                </Typography>
              ) : (
                visiblePrograms.map((p, idx) => (
                  <Box key={p.id}>
                    {idx > 0 && <Divider sx={{ mb: 1.5 }} />}
                    <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                      {p.name}
                      <Typography component="span" variant="caption" color="text.secondary">
                        {' '}
                        · {branches.find((b) => b.id === p.branchId)?.name}
                      </Typography>
                    </Typography>
                    <Table
                      size="small"
                      sx={{ tableLayout: 'fixed', width: '100%', maxWidth: 560 }}
                    >
                      <TableHead>
                        <TableRow>
                          <TableCell>Course</TableCell>
                          <TableCell align="right" sx={{ width: '34%' }}>
                            Current
                          </TableCell>
                          <TableCell sx={{ width: '9.5rem' }}>New (BDT)</TableCell>
                          <TableCell align="right" sx={{ width: '4.5rem' }} />
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {p.courses.map((c) => {
                          const dirty = Number(feeEdits[c.id]) !== c.currentFee
                          return (
                            <TableRow key={c.id}>
                              <TableCell sx={{ verticalAlign: 'middle' }}>{c.name}</TableCell>
                              <TableCell align="right" sx={{ verticalAlign: 'middle' }}>
                                {money(c.currentFee)}
                              </TableCell>
                              <TableCell sx={{ verticalAlign: 'middle', overflow: 'visible' }}>
                                <TextField
                                  size="small"
                                  fullWidth
                                  type="number"
                                  value={feeEdits[c.id] ?? c.currentFee}
                                  onChange={(e) =>
                                    setFeeEdits((prev) => ({
                                      ...prev,
                                      [c.id]: Number(e.target.value),
                                    }))
                                  }
                                  slotProps={{ htmlInput: { step: 1, min: 1 } }}
                                  sx={feeAmountFieldSx}
                                />
                              </TableCell>
                              <TableCell align="right" sx={{ verticalAlign: 'middle' }}>
                                <Button
                                  size="small"
                                  variant={dirty ? 'contained' : 'text'}
                                  disabled={busy || !dirty}
                                  onClick={() => void saveFee(c.id)}
                                  sx={{ minWidth: 0, px: 1 }}
                                >
                                  Save
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </Box>
                ))
              )}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  )
}
