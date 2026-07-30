import { useEffect, useState } from 'react'
import { fetchUsage } from '../api'

export default function UsagePage() {
  const [usage, setUsage] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    fetchUsage().then(setUsage).catch((e) => setError(e.message))
  }, [])

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}m ${s}s`
  }

  return (
    <div className="page">
      <h1>Usage</h1>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Agent</th>
            <th>DID</th>
            <th>Total Calls</th>
            <th>Total Talk Time</th>
          </tr>
        </thead>
        <tbody>
          {usage.map((u) => (
            <tr key={u.agent_id}>
              <td>{u.name}</td>
              <td>{u.did}</td>
              <td>{u.total_calls}</td>
              <td>{formatDuration(u.total_duration_seconds)}</td>
            </tr>
          ))}
          {usage.length === 0 && (
            <tr><td colSpan={4}>No usage data yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}