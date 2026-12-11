import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import type { StudentCourse, StudentDetail } from '../../api/types'
import { formatDhaka, money } from '../../utils/dhakaTime'
import { formatPercent } from '../../utils/validation'

type Props = {
  compact: boolean
  courses: StudentCourse[]
  totals: Pick<StudentDetail, 'totalFee' | 'totalDiscount' | 'totalPayable'>
}

export function CoursePurchasesTable({ compact, courses, totals }: Props) {
  if (courses.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No courses enrolled.
      </Typography>
    )
  }

  if (compact) {
    return (
      <Stack spacing={1}>
        {courses.map((c) => (
          <Box
            key={c.courseId}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              p: 1.25,
            }}
          >
            <Typography sx={{ fontWeight: 700 }}>{c.courseName}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {c.programName} · {formatDhaka(c.enrolledAt)}
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Fee taken
                </Typography>
                <Typography sx={{ fontWeight: 600 }}>{money(c.feeSnapshot)}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Discount
                </Typography>
                <Typography sx={{ fontWeight: 600 }}>
                  {c.discountAmount > 0
                    ? `${money(c.discountAmount)} (${formatPercent(c.discountPercent)})`
                    : '—'}
                </Typography>
              </Box>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography variant="caption" color="text.secondary">
                  Net for course
                </Typography>
                <Typography color="primary.main" sx={{ fontWeight: 700 }}>
                  {money(c.payableSnapshot)}
                </Typography>
              </Box>
            </Box>
          </Box>
        ))}
      </Stack>
    )
  }

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Course</TableCell>
          <TableCell>Program</TableCell>
          <TableCell>Enrolled</TableCell>
          <TableCell align="right">Fee taken</TableCell>
          <TableCell align="right">Discount</TableCell>
          <TableCell align="right">Net</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {courses.map((c) => (
          <TableRow key={c.courseId}>
            <TableCell sx={{ fontWeight: 600 }}>{c.courseName}</TableCell>
            <TableCell>{c.programName}</TableCell>
            <TableCell>{formatDhaka(c.enrolledAt)}</TableCell>
            <TableCell align="right">{money(c.feeSnapshot)}</TableCell>
            <TableCell align="right">
              {c.discountAmount > 0 ? (
                <>
                  {money(c.discountAmount)}
                  <Typography
                    component="span"
                    variant="caption"
                    color="text.secondary"
                    sx={{ ml: 0.75 }}
                  >
                    ({formatPercent(c.discountPercent)})
                  </Typography>
                </>
              ) : (
                '—'
              )}
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 700 }}>
              {money(c.payableSnapshot)}
            </TableCell>
          </TableRow>
        ))}
        <TableRow>
          <TableCell colSpan={3} sx={{ fontWeight: 700, borderBottom: 0 }}>
            Totals
          </TableCell>
          <TableCell align="right" sx={{ fontWeight: 700, borderBottom: 0 }}>
            {money(totals.totalFee)}
          </TableCell>
          <TableCell align="right" sx={{ fontWeight: 700, borderBottom: 0 }}>
            {money(totals.totalDiscount)}
          </TableCell>
          <TableCell align="right" sx={{ fontWeight: 700, borderBottom: 0 }}>
            {money(totals.totalPayable)}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}