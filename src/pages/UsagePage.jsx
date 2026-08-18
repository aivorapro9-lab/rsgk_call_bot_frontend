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
      <div className="page-header">
        <div>
          <h1>Usage</h1>
          <p className="page-subtitle">Call volume and talk time, broken down by agent.</p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Agent</th>
            <th>Phone Number</th>
            <th>Total Calls</th>
            <th>Total Talk Time</th>
          </tr>
        </thead>
        <tbody>
          {usage.map((u) => (
            <tr key={u.agent_id}>
              <td>{u.name}</td>
              <td className="cell-mono">{u.did}</td>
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
    </div>
  )
}