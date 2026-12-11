import type {
  ApiErrorBody,
  Branch,
  BranchDuesReport,
  CollectionReport,
  Course,
  Payment,
  Program,
  StudentDetail,
  PagedResult,
  StudentListItem,
  StudentListQuery,
} from './types'
import { notifyLedger } from '../lib/ledgerEvents'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, body: ApiErrorBody) {
    super(body.message || body.title || `Request failed (${status})`)
    this.status = status
    this.errors = body.errors
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    })
  } catch {
    throw new ApiError(0, { message: 'Cannot reach the server. Is the API running?' })
  }

  if (!response.ok) {
    let body: ApiErrorBody = { message: `Request failed (${response.status})` }
    try {
      body = await response.json()
    } catch {
      // ignore
    }
    throw new ApiError(response.status, body)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

function idemKey() {
  return crypto.randomUUID()
}

async function mutate<T>(path: string, init: RequestInit, ...topics: Parameters<typeof notifyLedger>) {
  const result = await request<T>(path, init)
  notifyLedger(...topics)
  return result
}

export const api = {
  apiUrl: API_URL,
  listBranches: () => request<Branch[]>('/branches'),
  createBranch: (body: { name: string }) =>
    mutate<Branch>('/branches', { method: 'POST', body: JSON.stringify(body) }, 'branches'),
  listPrograms: () => request<Program[]>('/programs'),
  createProgram: (body: {
    branchId: string
    name: string
    courses: { name: string; fee: number }[]
  }) =>
    mutate<Program>('/programs', { method: 'POST', body: JSON.stringify(body) }, 'programs'),
  addCourse: (programId: string, body: { name: string; fee: number }) =>
    mutate<Course>(
      `/programs/${programId}/courses`,
      { method: 'POST', body: JSON.stringify(body) },
      'programs',
    ),
  updateCourseFee: (courseId: string, fee: number) =>
    mutate<Course>(
      `/courses/${courseId}`,
      { method: 'PATCH', body: JSON.stringify({ fee }) },
      'programs',
    ),
  enrollStudent: (body: {
    branchId: string
    programId: string
    name: string
    mobile: string
    discountPercent: number
    courseIds: string[]
  }) =>
    mutate<StudentDetail>('/students', { method: 'POST', body: JSON.stringify(body) }, 'students', 'student', 'collections'),
  getStudentByMobile: (mobile: string) =>
    request<StudentDetail>(`/students/by-mobile?mobile=${encodeURIComponent(mobile)}`),
  addStudentCourses: (
    studentId: string,
    body: { courseIds: string[]; discountPercent?: number },
  ) =>
    mutate<StudentDetail>(
      `/students/${studentId}/courses`,
      { method: 'POST', body: JSON.stringify(body) },
      'students',
      'student',
    ),
  listStudents: (query: StudentListQuery = {}) => {
    const params = new URLSearchParams()
    if (query.q?.trim()) params.set('q', query.q.trim())
    if (query.page != null) params.set('page', String(query.page))
    if (query.pageSize != null) params.set('pageSize', String(query.pageSize))
    if (query.due && query.due !== 'all') params.set('due', query.due)
    const qs = params.toString()
    return request<PagedResult<StudentListItem>>(`/students${qs ? `?${qs}` : ''}`)
  },
  getStudent: (id: string) => request<StudentDetail>(`/students/${id}`),
  takePayment: (
    studentId: string,
    body: { branchId: string; amount: number; receivedAt?: string },
  ) =>
    mutate<Payment>(
      `/students/${studentId}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Idempotency-Key': idemKey() },
      },
      'students',
      'student',
      'collections',
    ),
  reversePayment: (paymentId: string, reason: string) =>
    mutate<Payment>(
      `/payments/${paymentId}/reversal`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
        headers: { 'Idempotency-Key': idemKey() },
      },
      'students',
      'student',
      'collections',
    ),
  getCollections: (branchId: string, query: CollectionsQuery) => {
    const params = new URLSearchParams()
    if (query.date) params.set('date', query.date)
    if (query.from) params.set('from', query.from)
    if (query.to) params.set('to', query.to)
    if (query.month) params.set('month', query.month)
    if (query.year != null) params.set('year', String(query.year))
    return request<CollectionReport>(`/branches/${branchId}/collections?${params}`)
  },
  getBranchDues: (branchId: string) =>
    request<BranchDuesReport>(`/branches/${branchId}/dues`),
  seedDemo: (force = false) =>
    mutate<{ seeded: boolean; message: string; students?: number; wiped?: boolean }>(
      `/demo/seed?force=${force ? 'true' : 'false'}`,
      { method: 'POST' },
      'branches',
      'programs',
      'students',
      'collections',
    ),
}

export type CollectionsQuery = {
  date?: string
  from?: string
  to?: string
  month?: string
  year?: number
}
