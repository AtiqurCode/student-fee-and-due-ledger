import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material'
import type { FeedbackState } from './feedback'

export function FeedbackDialog({
  feedback,
  onClose,
}: {
  feedback: FeedbackState
  onClose: () => void
}) {
  return (
    <Dialog open={feedback.open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{feedback.title || 'Notice'}</DialogTitle>
      <DialogContent>
        {feedback.message && (
          <Typography variant="body2" sx={{ mb: feedback.issues.length ? 1.5 : 0 }}>
            {feedback.message}
          </Typography>
        )}
        {feedback.issues.length > 0 && (
          <List dense disablePadding>
            {feedback.issues.map((issue) => (
              <ListItem key={issue} disableGutters sx={{ py: 0.25, alignItems: 'flex-start' }}>
                <Typography component="span" sx={{ mr: 1, color: 'error.main', lineHeight: 1.5 }}>
                  •
                </Typography>
                <ListItemText
                  primary={<Typography variant="body2">{issue}</Typography>}
                />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2 }}>
        <Button variant="contained" onClick={onClose} autoFocus>
          OK
        </Button>
      </DialogActions>
    </Dialog>
  )
}
