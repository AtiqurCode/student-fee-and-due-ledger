import { useEffect } from 'react'
import { subscribeLedger, type LedgerTopic } from '../lib/ledgerEvents'

/** Re-run `refresh` when another screen mutates ledger data. */
export function useLedgerRefresh(topics: LedgerTopic[], refresh: () => void | Promise<void>) {
  const topicKey = topics.join('\0')
  useEffect(() => {
    const wrapped = () => {
      void refresh()
    }
    const unsub = topics.map((t) => subscribeLedger(t, wrapped))
    return () => {
      unsub.forEach((off) => off())
    }
    // topicKey replaces topics array reference stability
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicKey, refresh])
}