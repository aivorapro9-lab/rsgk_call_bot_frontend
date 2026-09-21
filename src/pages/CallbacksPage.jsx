import { useEffect, useState } from 'react'
import { cancelCallback, fetchCallbacks } from '../api'

const TABS = [
  { value: 'pending', label: 'Queue' },
  { value: 'exhausted', label: 'Gave up' },
]

const formatCountdown = (runAfter) => {
  const ms = new Date(runAfter).getTime() - Date.now()
  if (ms <= 0) return 'Due now'
  const mins = Math.round(ms / 60000)
  if (mins < 60) return `in ${mins}m`
  const hours = Math.floor(mins / 60)
  return `in ${hours}h ${mins % 60}m`
}

export default function CallbacksPage() {
  const [tab, setTab] = useState('pending')
  const [callbacks, setCallbacks] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = (state) => {
    fetchCallbacks(state).then(setCallbacks).catch((e) => setError(e.message))
  }

  useEffect(() => {
    setCallbacks([])
    load(tab)
    const interval = setInterval(() => load(tab), 10000)
    return () => clearInterval(interval)
  }, [tab])

  const cancel = async (cb) => {
    if (!confirm(`Cancel the callback to ${cb.phone_number}? It stays visible as cancelled.`)) return
    setError('')
    setNotice('')
    try {
      await cancelCallback(cb.id)
      setNotice(`Cancelled callback to ${cb.phone_number}.`)
      load(tab)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Callbacks</h1>
          <p className="page-subtitle">
            Automatic retries for dropped or incomplete calls, before they ever reach Calls.
          </p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <div className="tab-bar">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={tab === t.value ? 'tab-active' : ''}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Phone Number</th>
            <th>Agent</th>
            <th>Try</th>
            <th>Missing fields</th>
            {tab === 'pending' && <th>Retrying</th>}
            {tab === 'pending' && <th></th>}
          </tr>
        </thead>
        <tbody>
          {callbacks.map((cb) => (
            <tr key={cb.id}>
              <td className="cell-mono">{cb.phone_number}</td>
              <td>
                <div className="cell-stack">
                  <span className="cell-title">{cb.agent_name || '—'}</span>
                  {cb.agent_did && <span className="cell-mono">{cb.agent_did}</span>}
                </div>
              </td>
              <td>try {cb.attempts + 1} of {cb.max_attempts}</td>
              <td>
                {cb.missing_fields?.length > 0 ? (
                  <div className="tag-row">
                    {cb.missing_fields.map((f) => (
                      <span key={f} className="tag-chip">{f}</span>
                    ))}
                  </div>
                ) : '—'}
              </td>
              {tab === 'pending' && <td className="cell-mono">{formatCountdown(cb.run_after)}</td>}
              {tab === 'pending' && (
                <td className="col-actions">
                  <button className="danger" onClick={() => cancel(cb)}>Cancel</button>
                </td>
              )}
            </tr>
          ))}
          {callbacks.length === 0 && (
            <tr>
              <td colSpan={tab === 'pending' ? 6 : 4} className="empty-cell">
                {tab === 'pending' ? 'No callbacks queued.' : 'No callbacks have been given up on.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  )
}





