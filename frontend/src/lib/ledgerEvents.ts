/** Cross-page refresh signals after mutations (no WebSocket — explicit invalidation). */
export type LedgerTopic = 'students' | 'student' | 'programs' | 'branches' | 'collections'

const listeners = new Map<LedgerTopic, Set<() => void>>()

export function subscribeLedger(topic: LedgerTopic, listener: () => void) {
  let set = listeners.get(topic)
  if (!set) {
    set = new Set()
    listeners.set(topic, set)
  }
  set.add(listener)
  return () => {
    set!.delete(listener)
  }
}

export function notifyLedger(...topics: LedgerTopic[]) {
  for (const topic of topics) {
    listeners.get(topic)?.forEach((fn) => {
      fn()
    })
  }
}