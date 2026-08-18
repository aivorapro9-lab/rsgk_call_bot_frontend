import { useEffect, useState } from 'react'
import { fetchAgents, fetchCalls, fetchUsage } from '../api'
import StatusBadge from '../components/StatusBadge'

// Local calendar day, not UTC — started_at is a TIMESTAMPTZ, and bucketing by
// toISOString() would shift calls near midnight into the wrong day for anyone
// not in UTC.
const dayKey = (dateInput) => {
  const d = new Date(dateInput)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const lastNDays = (n) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return dayKey(d)
  })

// Solid/duotone-style glyphs — bolder than hairline outlines at the badge's
// larger size, and the clock's hands are punched out in white since it always
// sits on the light purple talk-time badge.
const AgentIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 12.75c2.9 0 5.25-2.35 5.25-5.25S14.9 2.25 12 2.25 6.75 4.6 6.75 7.5 9.1 12.75 12 12.75Z" />
    <path d="M3.75 20.25c0-4.28 3.87-7.5 8.25-7.5s8.25 3.22 8.25 7.5a1.5 1.5 0 0 1-1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5Z" />
  </svg>
)
const CallIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4.9 3.75h2.4a1.6 1.6 0 0 1 1.55 1.2l.85 3.15a1.6 1.6 0 0 1-.42 1.56L7.9 11.05a13.2 13.2 0 0 0 5.85 5.85l1.4-1.38a1.6 1.6 0 0 1 1.56-.42l3.15.85a1.6 1.6 0 0 1 1.2 1.55v2.4a1.85 1.85 0 0 1-2 1.85A18.65 18.65 0 0 1 3.05 5.75a1.85 1.85 0 0 1 1.85-2Z" />
  </svg>
)
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.25" fill="currentColor" />
    <path d="M12 6.8v5.2l3.4 2" stroke="#fff" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
)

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

  const activeAgents = agents.filter((a) => a.active)
  const totalDurationSeconds = usage.reduce((sum, u) => sum + (u.total_duration_seconds || 0), 0)
  const recentCalls = calls.slice(0, 5)

  const days = lastNDays(7)
  const callsByDay = calls.reduce((acc, c) => {
    const key = dayKey(c.started_at)
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})
  const sparkCounts = days.map((key) => callsByDay[key] || 0)
  const maxSpark = Math.max(1, ...sparkCounts)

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
          <div className="stat-top">
            <span className="stat-label">Active Agents</span>
            <div className="stat-icon stat-icon-agents"><AgentIcon /></div>
          </div>
          <div className="stat-value">{activeAgents.length}</div>
          <div className="stat-context">{agents.length} agents total</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Calls</span>
            <div className="stat-icon stat-icon-calls"><CallIcon /></div>
          </div>
          <div className="stat-value">{calls.length}</div>
          <div className="stat-spark" aria-hidden="true">
            {sparkCounts.map((v, i) => (
              <span
                key={days[i]}
                className={`spark-bar${i === sparkCounts.length - 1 ? ' spark-bar-current' : ''}`}
                style={{ height: `${Math.max(10, (v / maxSpark) * 100)}%` }}
              />
            ))}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Talk Time</span>
            <div className="stat-icon stat-icon-talktime"><ClockIcon /></div>
          </div>
          <div className="stat-value">{Math.round(totalDurationSeconds / 60)}m</div>
        </div>
      </div>

      <h2>Recent calls</h2>
      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Call ID</th>
            <th>Phone Number</th>
            <th>Direction</th>
            <th>Status</th>
            <th>Started</th>
          </tr>
        </thead>
        <tbody>
          {recentCalls.map((c) => (
            <tr key={c.id}>
              <td className="cell-mono">{c.id}</td>
              <td className="cell-mono">{c.did}</td>
              <td className="cell-capitalize">{c.direction}</td>
              <td><StatusBadge status={c.status} /></td>
              <td className="cell-mono">{new Date(c.started_at).toLocaleString()}</td>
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
