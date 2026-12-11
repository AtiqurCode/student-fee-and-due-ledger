import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from '../api/client'
import type { Branch } from '../api/types'
import { BranchContext } from './branchContext'

const STORAGE_KEY = 'sfld.selectedBranchId'

function branchIdFromList(list: Branch[], current: string) {
  if (current && list.some((b) => b.id === current)) {
    return current
  }
  const next = list[0]?.id || ''
  if (next) {
    localStorage.setItem(STORAGE_KEY, next)
  }
  return next
}

function loadError(err: unknown) {
  return err instanceof Error ? err.message : 'Failed to load branches'
}

export function BranchProvider({ children }: { children: ReactNode }) {
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchId, setBranchIdState] = useState(() => localStorage.getItem(STORAGE_KEY) || '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const commitBranches = useCallback((list: Branch[]) => {
    setBranches(list)
    setBranchIdState((current) => branchIdFromList(list, current))
  }, [])

  const reloadBranches = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      commitBranches(await api.listBranches())
    } catch (err) {
      setError(loadError(err))
    } finally {
      setLoading(false)
    }
  }, [commitBranches])

  useEffect(() => {
    let cancelled = false

    api
      .listBranches()
      .then((list) => {
        if (!cancelled) commitBranches(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(loadError(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [commitBranches])

  const setBranchId = (id: string) => {
    setBranchIdState(id)
    localStorage.setItem(STORAGE_KEY, id)
  }

  const value = useMemo(
    () => ({
      branches,
      branchId,
      branch: branches.find((b) => b.id === branchId) || null,
      setBranchId,
      reloadBranches,
      loading,
      error,
    }),
    [branches, branchId, reloadBranches, loading, error],
  )

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}
