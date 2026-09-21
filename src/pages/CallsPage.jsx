import { useEffect, useState } from 'react'
import {
  deleteCall, fetchAgents, fetchCallTranscript, fetchCalls, recordingUrl, startOutboundCall,
} from '../api'
import { isSuperAdmin } from '../auth'
import StatusBadge from '../components/StatusBadge'

export default function CallsPage({ auth, onUnauthorized }) {
  const [calls, setCalls] = useState([])
  const [agents, setAgents] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // The id, not the row. Holding the row itself would freeze the modal on the
  // snapshot taken when it was opened, so a call still in progress would keep
  // showing no duration and no analysis even after the poll below refreshed it.
  const [detailId, setDetailId] = useState(null)
  const [transcript, setTranscript] = useState(null)

  const [outboundAgentId, setOutboundAgentId] = useState('')
  const [outboundNumber, setOutboundNumber] = useState('')
  const [calling, setCalling] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = () => {
    fetchCalls().then(setCalls).catch((e) => setError(e.message))
  }

  useEffect(() => {
    load()
    fetchAgents().then(setAgents).catch((e) => setError(e.message))

    const interval = setInterval(load, 5000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)

    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const placeCall = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setCalling(true)
    try {
      await startOutboundCall(Number(outboundAgentId), outboundNumber)
      setNotice(`Calling ${outboundNumber}…`)
      setOutboundNumber('')
      setTimeout(load, 3000)
    } catch (err) {
      setError(err.message)
    } finally {
      setCalling(false)
    }
  }

  const removeCall = async (call) => {
    const confirmed = confirm(
      `Permanently delete call #${call.id}?\n\n` +
      'This removes the call, its transcript and its recording for good. ' +
      'It cannot be undone.'
    )
    if (!confirmed) return

    setError('')
    setNotice('')
    setDeleting(true)
    try {
      await deleteCall(call.id, auth)
      setDetailId(null)
      // Dropped from the list straight away rather than waiting up to five
      // seconds for the next poll to notice it has gone.
      setCalls((prev) => prev.filter((c) => c.id !== call.id))
      setNotice(`Call #${call.id} was permanently deleted.`)
    } catch (err) {
      // The saved password no longer matches .env — the login is stale, not
      // just this request, so the only useful next step is logging in again.
      if (err.status === 401) {
        onUnauthorized()
        return
      }
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const detail = detailId === null ? null : calls.find((c) => c.id === detailId) || null

  // Re-fetched on status change as well as on open: the transcript is only written
  // once the call has ended, so a modal opened mid-call gets a 404 and would sit on
  // "no transcript" forever otherwise.
  const detailStatus = detail?.status
  useEffect(() => {
    if (detailId === null) return undefined

    let cancelled = false
    setTranscript(null)
    fetchCallTranscript(detailId)
      .then((turns) => { if (!cancelled) setTranscript(turns) })
      .catch(() => { if (!cancelled) setTranscript([]) })

    return () => { cancelled = true }
  }, [detailId, detailStatus])

  const formatDuration = (seconds) => {
    if (!seconds) return '-'
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  }

  const activeAgents = agents.filter((a) => a.active)

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Calls</h1>
          <p className="page-subtitle">
            Every inbound and outbound call, with transcripts and recordings.
          </p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <form className="outbound-bar" onSubmit={placeCall}>
        <select
          required
          value={outboundAgentId}
          onChange={(e) => setOutboundAgentId(e.target.value)}
        >
          <option value="" disabled>Choose an agent</option>
          {activeAgents.map((a) => (
            <option key={a.id} value={a.id}>{a.name} ({a.did})</option>
          ))}
        </select>
        <input
          required
          placeholder="Phone number to call"
          value={outboundNumber}
          onChange={(e) => setOutboundNumber(e.target.value)}
        />
        <button type="submit" disabled={calling}>
          {calling ? 'Calling…' : 'Call'}
        </button>
      </form>

      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Phone Number</th>
            <th>Type</th>
            <th>Other party</th>
            <th>Status</th>
            <th>Started</th>
            <th>Duration</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {calls.map((c) => (
            <tr key={c.id}>
              <td className="cell-mono">{c.id}</td>
              <td className="cell-mono">{c.did}</td>
              <td>
                {c.callback_of_call_id
                  ? `↩ Callback of #${c.callback_of_call_id}`
                  : c.direction === 'inbound' ? 'Inbound' : 'Outbound'}
              </td>
              <td>{c.caller_number || '-'}</td>
              <td><StatusBadge status={c.status} /></td>
              <td className="cell-mono">{new Date(c.started_at).toLocaleString()}</td>
              <td>{formatDuration(c.duration_seconds)}</td>
              <td><button onClick={() => setDetailId(c.id)}>Details</button></td>
            </tr>
          ))}
          {calls.length === 0 && (
            <tr><td colSpan={8}>No calls yet — place an outbound call above, or wait for one to come in.</td></tr>
          )}
        </tbody>
      </table>
      </div>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetailId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Call {detail.id}</h2>

            {detail.recording_id && (
              <div>
                <label className="detail-label">Recording</label>
                <audio controls src={recordingUrl(detail.id)} style={{ width: '100%' }} />
              </div>
            )}

            {detail.webhook_status && (
              <div>
                <label className="detail-label">Webhook</label>
                <span className={`pill ${detail.webhook_status === 'sent' ? 'pill-live' : 'pill-fail'}`}>
                  {detail.webhook_status}
                </span>
              </div>
            )}

            {detail.analysis && Object.keys(detail.analysis).length > 0 && (
              <div>
                <label className="detail-label">Extracted</label>
                <table className="analysis-table">
                  <tbody>
                    {Object.entries(detail.analysis).map(([key, value]) => (
                      <tr key={key}>
                        <th>{key}</th>
                        <td>{value === null ? <em>not found</em> : String(value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div>
              <label className="detail-label">Transcript</label>
              <div className="transcript">
                {transcript === null && <p>Loading…</p>}
                {transcript?.length === 0 && <p>No transcript recorded for this call.</p>}
                {transcript?.map((turn) => (
                  <p key={turn.index} className={`turn turn-${turn.role}`}>
                    <strong>{turn.role === 'user' ? 'Caller' : 'Agent'}:</strong> {turn.text}
                  </p>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              {isSuperAdmin(auth) && (
                <button
                  type="button"
                  className="danger modal-action-start"
                  disabled={deleting}
                  onClick={() => removeCall(detail)}
                >
                  {deleting ? 'Deleting…' : 'Delete call'}
                </button>
              )}
              <button onClick={() => setDetailId(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}