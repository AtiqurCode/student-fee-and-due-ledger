export type Branch = {
  id: string
  code: string
  name: string
  receiptPrefix: number
}

export type Course = {
  id: string
  programId: string
  name: string
  currentFee: number
}

export type Program = {
  id: string
  branchId: string
  name: string
  courses: Course[]
}

export type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

export type StudentListQuery = {
  q?: string
  page?: number
  pageSize?: number
  /** all | due | clear */
  due?: 'all' | 'due' | 'clear'
}

export type StudentListItem = {
  id: string
  name: string
  mobile: string
  branchId: string
  branchName: string
  programId: string
  programName: string
  totalPayable: number
  totalPaid: number
  due: number
}

export type StudentCourse = {
  courseId: string
  courseName: string
  programName: string
  feeSnapshot: number
  discountPercent: number
  discountAmount: number
  payableSnapshot: number
  enrolledAt: string
}

export type Payment = {
  id: string
  branchId: string
  branchName: string
  amount: number
  receiptNumber: string
  receivedAt: string
  isReversed: boolean
  reversalReason?: string | null
  reversedAt?: string | null
}

export type StudentDetail = {
  id: string
  name: string
  mobile: string
  branchId: string
  branchName: string
  programId: string
  programName: string
  discountPercent: number
  totalFee: number
  totalDiscount: number
  totalPayable: number
  totalPaid: number
  due: number
  courses: StudentCourse[]
  payments: Payment[]
}

export type CollectionReport = {
  branchId: string
  branchName: string
  date: string
  mode: string
  from: string
  to: string
  paymentsTotal: number
  reversalsTotal: number
  netCollection: number
  payments: {
    paymentId: string
    receiptNumber: string
    studentId: string
    studentName: string
    branchId: string
    branchName: string
    amount: number
    receivedAt: string
  }[]
  reversals: {
    paymentId: string
    receiptNumber: string
    studentId: string
    studentName: string
    branchId: string
    branchName: string
    amount: number
    reversedAt: string
    reason: string
  }[]
}

export type BranchDuesReport = {
  branchId: string
  branchName: string
  totalDue: number
  byProgram: {
    programId: string
    programName: string
    studentCount: number
    totalDue: number
  }[]
}

export type ApiErrorBody = {
  message?: string
  /** ASP.NET ProblemDetails title */
  title?: string
  errors?: Record<string, string[]>
}
