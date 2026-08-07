import { useEffect, useState } from 'react'
import {
  fetchAgents, fetchCallTranscript, fetchCalls, recordingUrl, startOutboundCall,
} from '../api'

export default function CallsPage() {
  const [calls, setCalls] = useState([])
  const [agents, setAgents] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [detail, setDetail] = useState(null)
  const [transcript, setTranscript] = useState(null)

  const [outboundAgentId, setOutboundAgentId] = useState('')
  const [outboundNumber, setOutboundNumber] = useState('')
  const [calling, setCalling] = useState(false)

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

  const openDetail = async (call) => {
    setDetail(call)
    setTranscript(null)
    try {
      setTranscript(await fetchCallTranscript(call.id))
    } catch {
      setTranscript([])
    }
  }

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
            <th>DID</th>
            <th>Direction</th>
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
              <td>{c.id}</td>
              <td>{c.did}</td>
              <td>{c.direction}</td>
              <td>{c.caller_number || '-'}</td>
              <td>{c.status}</td>
              <td>{new Date(c.started_at).toLocaleString()}</td>
              <td>{formatDuration(c.duration_seconds)}</td>
              <td><button onClick={() => openDetail(c)}>Details</button></td>
            </tr>
          ))}
          {calls.length === 0 && (
            <tr><td colSpan={8}>No calls yet.</td></tr>
          )}
        </tbody>
      </table>
      </div>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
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
              <button onClick={() => setDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}