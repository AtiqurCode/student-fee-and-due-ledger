import { ApiError } from '../api/client'
import { humanizeApiErrorDetails } from '../utils/humanizeErrors'

export type FeedbackState = {
  open: boolean
  title: string
  message?: string
  issues: string[]
}

export const emptyFeedback: FeedbackState = {
  open: false,
  title: '',
  message: undefined,
  issues: [],
}

export function feedbackFromError(error: unknown, title = 'Something went wrong'): FeedbackState {
  if (error instanceof ApiError) {
    const { summary, issues } = humanizeApiErrorDetails(error.message, error.errors)
    return {
      open: true,
      title,
      message: summary,
      issues,
    }
  }
  return {
    open: true,
    title,
    message: error instanceof Error ? error.message : 'Something went wrong',
    issues: [],
  }
}

export function feedbackFromIssues(title: string, issues: string[], message?: string): FeedbackState {
  return {
    open: true,
    title,
    message: message ?? 'Please fix the following before continuing.',
    issues,
  }
}
