import { createContext } from 'react'
import type { Branch } from '../api/types'

export type BranchContextValue = {
  branches: Branch[]
  branchId: string
  branch: Branch | null
  setBranchId: (id: string) => void
  reloadBranches: () => Promise<void>
  loading: boolean
  error: string | null
}

export const BranchContext = createContext<BranchContextValue | null>(null)
