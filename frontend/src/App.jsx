import { useEffect, useState } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadHealth() {
      setLoading(true)
      setError(null)

      try {
        const response = await fetch(`${API_URL}/api/health`)
        const data = await response.json()
        if (!cancelled) {
          setHealth(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to reach API')
          setHealth(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadHealth()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="page">
      <header className="header">
        <p className="eyebrow">Student Fee Due Ledger</p>
        <h1>Stack status</h1>
        <p className="sub">
          Frontend talks to the API via <code>VITE_API_URL</code>
        </p>
      </header>

      <section className="panel">
        <p>
          <strong>API URL:</strong> <code>{API_URL}</code>
        </p>

        {loading && <p>Checking Postgres + Redis…</p>}
        {error && <p className="error">API unreachable: {error}</p>}

        {health && (
          <ul className="status-list">
            <li>
              <span>Overall</span>
              <strong className={health.status === 'healthy' ? 'ok' : 'bad'}>
                {health.status}
              </strong>
            </li>
            <li>
              <span>PostgreSQL</span>
              <strong className={health.postgres === 'up' ? 'ok' : 'bad'}>
                {health.postgres}
              </strong>
            </li>
            <li>
              <span>Redis</span>
              <strong className={health.redis === 'up' ? 'ok' : 'bad'}>
                {health.redis}
              </strong>
            </li>
            <li>
              <span>Redis ping count</span>
              <strong>{health.redisPingCount ?? '—'}</strong>
            </li>
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
