import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { ApiError, api } from '../api/client'
import type { Program, StudentDetail } from '../api/types'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { ListLoading } from '../components/ListLoading'
import { PageHeader } from '../components/PageHeader'
import { useBranch } from '../context/useBranch'
import { useFeedback } from '../hooks/useFeedback'
import { money } from '../utils/dhakaTime'
import { discountPercentIssues } from '../utils/validation'

function calcDiscount(totalFee: number, discountPercent: number) {
  return Math.floor((totalFee * discountPercent) / 100 + 0.5)
}

export function EnrollPage() {
  const { branches } = useBranch()
  const navigate = useNavigate()
  const { feedback, clear, showError, showIssues } = useFeedback()
  const [programs, setPrograms] = useState<Program[]>([])
  const [programsLoaded, setProgramsLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)

  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [programId, setProgramId] = useState('')
  const [courseIds, setCourseIds] = useState<string[]>([])
  const [discountPercent, setDiscountPercent] = useState<number | ''>(0)
  const [existing, setExisting] = useState<StudentDetail | null>(null)

  useEffect(() => {
    let cancelled = false
    api.listPrograms().then(
      (list) => {
        if (cancelled) return
        setPrograms(list)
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

  const branchNameById = useMemo(() => {
    const map = new Map(branches.map((b) => [b.id, b.name]))
    return map
  }, [branches])

  const sortedPrograms = useMemo(() => {
    return [...programs].sort((a, b) => {
      const ba = branchNameById.get(a.branchId) || ''
      const bb = branchNameById.get(b.branchId) || ''
      return ba.localeCompare(bb) || a.name.localeCompare(b.name)
    })
  }, [programs, branchNameById])

  const selectedProgram = programs.find((p) => p.id === programId)

  const takenCourseIds = useMemo(
    () => new Set(existing?.courses.map((c) => c.courseId) ?? []),
    [existing],
  )

  const mobileReady = mobile.trim().length >= 8
  if (!mobileReady && existing) {
    setExisting(null)
    setName('')
    setProgramId('')
    setCourseIds([])
    setDiscountPercent(0)
  }
  if (!mobileReady && lookingUp) {
    setLookingUp(false)
  }

  useEffect(() => {
    const trimmed = mobile.trim()
    if (trimmed.length < 8) return

    let cancelled = false
    const timer = window.setTimeout(() => {
      setLookingUp(true)
      void api
        .getStudentByMobile(trimmed)
        .then((student) => {
          if (cancelled) return
          setExisting(student)
          setName(student.name)
          setProgramId(student.programId)
          // Fresh rate for newly added courses only — do not reuse prior enroll %.
          setDiscountPercent(0)
          setCourseIds(student.courses.map((c) => c.courseId))
        })
        .catch((err) => {
          if (cancelled) return
          if (err instanceof ApiError && err.status === 404) {
            setExisting((prev) => {
              if (prev) {
                setName('')
                setProgramId('')
                setCourseIds([])
                setDiscountPercent(0)
              }
              return null
            })
            return
          }
          showError(err, 'Mobile lookup failed')
        })
        .finally(() => {
          if (!cancelled) setLookingUp(false)
        })
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [mobile, showError])

  const newCourseIds = useMemo(() => {
    if (!selectedProgram) return []
    return courseIds.filter(
      (id) => !takenCourseIds.has(id) && selectedProgram.courses.some((c) => c.id === id),
    )
  }, [courseIds, takenCourseIds, selectedProgram])

  const preview = useMemo(() => {
    if (!selectedProgram) {
      return { totalFee: 0, totalDiscount: 0, totalPayable: 0, addedFee: 0, addedDiscount: 0 }
    }

    const rate = Number(discountPercent) || 0

    if (existing) {
      // Prior totals stay locked; discount applies only to newly selected courses.
      const addedFee = selectedProgram.courses
        .filter((c) => newCourseIds.includes(c.id))
        .reduce((sum, c) => sum + c.currentFee, 0)
      const addedDiscount = calcDiscount(addedFee, rate)
      return {
        totalFee: existing.totalFee + addedFee,
        totalDiscount: existing.totalDiscount + addedDiscount,
        totalPayable: existing.totalPayable + addedFee - addedDiscount,
        addedFee,
        addedDiscount,
      }
    }

    const totalFee = selectedProgram.courses
      .filter((c) => courseIds.includes(c.id))
      .reduce((sum, c) => sum + c.currentFee, 0)
    const totalDiscount = calcDiscount(totalFee, rate)
    return {
      totalFee,
      totalDiscount,
      totalPayable: totalFee - totalDiscount,
      addedFee: totalFee,
      addedDiscount: totalDiscount,
    }
  }, [selectedProgram, courseIds, discountPercent, existing, newCourseIds])

  function validationIssues(): string[] {
    const issues: string[] = []
    if (!mobile.trim()) issues.push('Enter mobile number')
    if (!name.trim()) issues.push('Enter student name')
    if (!programId) issues.push('Select a program')
    if (existing) {
      if (newCourseIds.length === 0) {
        issues.push('Select at least one new course to add from this program')
      }
    } else if (courseIds.length === 0) {
      issues.push('Select at least one course')
    }
    issues.push(...discountPercentIssues(discountPercent))
    return issues
  }

  async function save() {
    const issues = validationIssues()
    if (issues.length) {
      showIssues('Can’t save enrollment', issues)
      return
    }

    const program = programs.find((p) => p.id === programId)
    if (!program) {
      showIssues('Can’t save enrollment', ['Select a valid program'])
      return
    }

    setBusy(true)
    try {
      if (existing) {
        const student = await api.addStudentCourses(existing.id, {
          courseIds: newCourseIds,
          discountPercent: Number(discountPercent) || 0,
        })
        navigate(`/students/${student.id}`)
        return
      }

      const student = await api.enrollStudent({
        branchId: program.branchId,
        programId,
        name: name.trim(),
        mobile: mobile.trim(),
        discountPercent: Number(discountPercent) || 0,
        courseIds,
      })
      navigate(`/students/${student.id}`)
    } catch (err) {
      showError(err, 'Enrollment failed')
    } finally {
      setBusy(false)
    }
  }

  function clearExisting() {
    setExisting(null)
    setName('')
    setProgramId('')
    setCourseIds([])
    setDiscountPercent(0)
    setMobile('')
  }

  function selectAllCourses() {
    if (!selectedProgram) return
    const ids = selectedProgram.courses.map((c) => c.id)
    setCourseIds((prev) => [...new Set([...prev.filter((id) => takenCourseIds.has(id)), ...ids])])
  }

  function onProgramChange(nextId: string) {
    setProgramId(nextId)
    // Keep already-enrolled course ids; drop unchecked picks from previous program
    setCourseIds((prev) => prev.filter((id) => takenCourseIds.has(id)))
  }

  const saveLabel = existing
    ? busy
      ? 'Saving…'
      : `Add courses · ${money(preview.totalPayable)}`
    : busy
      ? 'Saving…'
      : 'Save enrollment'

  return (
    <Stack spacing={2} sx={{ pb: { xs: 10, sm: 0 } }}>
      <PageHeader
        title="Enroll student"
        subtitle="Mobile loads existing students — pick any branch program"
      />
      <FeedbackDialog feedback={feedback} onClose={clear} />
      {!programsLoaded ? (
        <ListLoading label="Loading programs…" />
      ) : programs.length === 0 ? (
        <Alert
          severity="info"
          action={
            <Button color="inherit" component={RouterLink} to="/setup">
              Setup
            </Button>
          }
        >
          No programs yet — create one in Setup.
        </Alert>
      ) : null}

      <Card>
        <CardContent>
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              {existing ? (
                <Chip
                  color="info"
                  label={`Existing · home ${existing.branchName}`}
                  onDelete={clearExisting}
                />
              ) : (
                <Chip
                  variant="outlined"
                  label={lookingUp ? 'Looking up…' : 'New student'}
                />
              )}
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              }}
            >
              <TextField
                label="Mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                helperText={lookingUp ? 'Looking up…' : 'Unique ID — loads existing student'}
              />
              <TextField
                label="Student name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                disabled={!!existing}
              />
              <TextField
                select
                label="Program"
                value={programId}
                onChange={(e) => onProgramChange(e.target.value)}
                disabled={sortedPrograms.length === 0}
                helperText="Any branch · any program"
                sx={{ gridColumn: { sm: '1 / -1' } }}
              >
                {sortedPrograms.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {(branchNameById.get(p.branchId) || 'Branch') + ' · ' + p.name}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            {existing && existing.courses.length > 0 && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  Already enrolled
                </Typography>
                <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
                  {existing.courses.map((c) => (
                    <Chip
                      key={c.courseId}
                      size="small"
                      variant="outlined"
                      label={`${c.courseName} · ${money(c.feeSnapshot)}`}
                    />
                  ))}
                </Stack>
              </Box>
            )}

            {selectedProgram && (
              <Box>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}
                >
                  <Typography variant="subtitle2">
                    Courses — {branchNameById.get(selectedProgram.branchId) || 'Branch'} ·{' '}
                    {selectedProgram.name}
                  </Typography>
                  <Button size="small" onClick={selectAllCourses}>
                    Select all
                  </Button>
                </Stack>
                <FormGroup
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 0.25,
                  }}
                >
                  {selectedProgram.courses.map((c) => {
                    const taken = takenCourseIds.has(c.id)
                    const feeLabel = taken
                      ? existing?.courses.find((x) => x.courseId === c.id)?.feeSnapshot ??
                        c.currentFee
                      : c.currentFee
                    return (
                      <FormControlLabel
                        key={c.id}
                        control={
                          <Checkbox
                            size="small"
                            checked={courseIds.includes(c.id) || taken}
                            disabled={taken}
                            onChange={(e) => {
                              setCourseIds((prev) =>
                                e.target.checked
                                  ? [...prev, c.id]
                                  : prev.filter((id) => id !== c.id),
                              )
                            }}
                          />
                        }
                        label={`${c.name} (${money(feeLabel)})${taken ? ' · enrolled' : ''}`}
                      />
                    )
                  })}
                </FormGroup>
              </Box>
            )}

            <TextField
              label="Discount %"
              type="number"
              value={discountPercent}
              onChange={(e) =>
                setDiscountPercent(e.target.value === '' ? '' : Number(e.target.value))
              }
              sx={{ maxWidth: { xs: '100%', sm: 180 } }}
              helperText={
                existing
                  ? 'Applies only to newly added courses (prior fees stay locked)'
                  : '0–100, max 2 decimals'
              }
            />

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: existing ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)' },
                gap: 1,
                p: 1.5,
                bgcolor: 'grey.50',
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              {existing && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    New courses
                  </Typography>
                  <Typography sx={{ fontWeight: 600 }}>
                    {money(preview.addedFee)}
                    {preview.addedDiscount > 0 ? ` − ${money(preview.addedDiscount)}` : ''}
                  </Typography>
                </Box>
              )}
              <Box>
                <Typography variant="caption" color="text.secondary">
                  {existing ? 'Total fee' : 'Fee'}
                </Typography>
                <Typography sx={{ fontWeight: 600 }}>{money(preview.totalFee)}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  {existing ? 'Total discount' : 'Discount'}
                </Typography>
                <Typography sx={{ fontWeight: 600 }}>{money(preview.totalDiscount)}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Payable
                </Typography>
                <Typography color="primary.main" sx={{ fontWeight: 700 }}>
                  {money(preview.totalPayable)}
                </Typography>
              </Box>
            </Box>

            <Stack
              direction="row"
              sx={{ justifyContent: 'flex-end', display: { xs: 'none', sm: 'flex' } }}
            >
              <Button variant="contained" disabled={busy} onClick={() => void save()}>
                {existing
                  ? busy
                    ? 'Saving…'
                    : `Add ${newCourseIds.length || ''} course${newCourseIds.length === 1 ? '' : 's'}`
                  : saveLabel}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Box
        sx={{
          display: { xs: 'block', sm: 'none' },
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          p: 1.5,
          bgcolor: 'background.paper',
          borderTop: '1px solid',
          borderColor: 'divider',
          zIndex: 10,
        }}
      >
        <Button fullWidth variant="contained" disabled={busy} onClick={() => void save()}>
          {saveLabel}
        </Button>
      </Box>
    </Stack>
  )
}
