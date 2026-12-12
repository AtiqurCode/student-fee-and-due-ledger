import { CircularProgress, LinearProgress, Stack, TableCell, TableRow, Typography } from '@mui/material'

export function ListLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', py: 1 }}>
      <CircularProgress size={18} thickness={5} />
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Stack>
  )
}

export function LoadingTableRow({ colSpan, label }: { colSpan: number; label?: string }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan}>
        <ListLoading label={label} />
      </TableCell>
    </TableRow>
  )
}

export function LoadingBar() {
  return <LinearProgress sx={{ borderRadius: 1 }} />
}
