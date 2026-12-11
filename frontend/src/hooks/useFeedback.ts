import { useCallback, useState } from 'react'
import {
  emptyFeedback,
  feedbackFromError,
  feedbackFromIssues,
  type FeedbackState,
} from '../components/feedback'

export function useFeedback() {
  const [feedback, setFeedback] = useState<FeedbackState>(emptyFeedback)

  const clear = useCallback(() => setFeedback(emptyFeedback), [])

  const showError = useCallback((error: unknown, title = 'Something went wrong') => {
    setFeedback(feedbackFromError(error, title))
  }, [])

  const showIssues = useCallback((title: string, issues: string[], message?: string) => {
    setFeedback(feedbackFromIssues(title, issues, message))
  }, [])

  return { feedback, clear, showError, showIssues, setFeedback }
}
