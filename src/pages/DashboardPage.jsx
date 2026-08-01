import { useEffect, useState } from 'react'
import { fetchAgents, fetchCalls, fetchUsage } from '../api'

export default function DashboardPage() {
  const [agents, setAgents] = useState([])
  const [calls, setCalls] = useState([])
  const [usage, setUsage] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([fetchAgents(), fetchCalls(), fetchUsage()])
      .then(([a, c, u]) => {
        setAgents(a)
        setCalls(c)
        setUsage(u)
      })
      .catch((e) => setError(e.message))
  }, [])

  const totalDurationSeconds = usage.reduce((sum, u) => sum + (u.total_duration_seconds || 0), 0)
  const recentCalls = calls.slice(0, 5)

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Overview</h1>
          <p className="page-subtitle">How your agents are performing today.</p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-value">{agents.length}</div>
          <div className="stat-label">Active Agents</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{calls.length}</div>
          <div className="stat-label">Total Calls</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{Math.round(totalDurationSeconds / 60)}m</div>
          <div className="stat-label">Total Talk Time</div>
        </div>
      </div>

      <h2>Recent calls</h2>
      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Call ID</th>
            <th>DID</th>
            <th>Direction</th>
            <th>Status</th>
            <th>Started</th>
          </tr>
        </thead>
        <tbody>
          {recentCalls.map((c) => (
            <tr key={c.id}>
              <td>{c.id}</td>
              <td>{c.did}</td>
              <td>{c.direction}</td>
              <td>{c.status}</td>
              <td>{new Date(c.started_at).toLocaleString()}</td>
            </tr>
          ))}
          {recentCalls.length === 0 && (
            <tr><td colSpan={5}>No calls yet.</td></tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  )
}