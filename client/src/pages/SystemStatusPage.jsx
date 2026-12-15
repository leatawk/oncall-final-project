// Milestone 1 integration page: confirms every layer of the stack responds.
import { useCallback, useEffect, useState } from 'react'
import { fetchHealth } from '../api/health.api.js'
import { ApiError } from '../api/client.js'
import ConnectionStep from '../components/ConnectionStep.jsx'

export default function SystemStatusPage() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const runCheck = useCallback(async (signal) => {
    setLoading(true)
    setError(null)
    try {
      setHealth(await fetchHealth(signal))
    } catch (err) {
      if (err.name === 'AbortError') return
      // HTTP 503 still carries a useful body: the API is up but the database is not.
      if (err instanceof ApiError && err.data?.database) {
        setHealth(err.data)
      } else {
        setHealth(null)
        setError(err.message)
      }
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    runCheck(controller.signal)
    return () => controller.abort()
  }, [runCheck])

  const db = health?.database
  const pending = loading && !health
  const apiState = pending ? 'loading' : health ? 'ok' : 'error'
  const dbState = pending ? 'loading' : db?.connected ? 'ok' : 'error'
  const gisState = pending ? 'loading' : db?.postgis_version ? 'ok' : 'error'

  return (
    <main className="status-page">
      <header className="status-header">
        <p className="brand-mark">OnCall</p>
        <h1>System check</h1>
        <p className="lede">
          Each step below must connect before we build features on top of it.
        </p>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <ol className="connection-chain" aria-busy={loading}>
        <ConnectionStep
          name="React app"
          role="What customers and providers see"
          state="ok"
          detail="Served by Vite on port 5173"
        />
        <ConnectionStep
          name="Express API"
          role="Business rules, authentication, bookings"
          state={apiState}
          detail={health ? `Running for ${health.api?.uptimeSeconds ?? 0} s in ${health.api?.environment} mode` : null}
        />
        <ConnectionStep
          name="PostgreSQL"
          role="Users, requests, quotations, bookings, messages"
          state={dbState}
          detail={
            db?.connected
              ? `Database "${db.database}", version ${db.postgres_version}, answered in ${db.latencyMs} ms`
              : db?.error
          }
        />
        <ConnectionStep
          name="PostGIS"
          role="Distances and nearby-provider search"
          state={gisState}
          detail={db?.postgis_version ? `Version ${db.postgis_version}` : null}
        />
      </ol>

      <button type="button" className="button button-primary" onClick={() => runCheck()} disabled={loading}>
        {loading ? 'Checking…' : 'Run the check again'}
      </button>

      {health?.timestamp && (
        <p className="status-footnote">
          Last checked {new Date(health.timestamp).toLocaleTimeString('en-GB', { timeZone: 'Asia/Beirut' })} Beirut time
        </p>
      )}
    </main>
  )
}
