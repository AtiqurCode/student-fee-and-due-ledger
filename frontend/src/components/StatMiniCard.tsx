import { Card, CardContent, Typography } from '@mui/material'

export function StatMiniCard({ label, value }: { label: string; value: string }) {
  return (
    <Card variant="outlined">
      <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: { xs: '0.9rem', sm: '1rem' },
            wordBreak: 'break-word',
          }}
        >
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}