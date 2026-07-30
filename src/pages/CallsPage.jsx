import { useEffect, useState } from 'react'
import { fetchCallTranscript, fetchCalls } from '../api'

export default function CallsPage() {
  const [calls, setCalls] = useState([])
  const [error, setError] = useState('')
  const [transcript, setTranscript] = useState(null)
  const [transcriptCallId, setTranscriptCallId] = useState(null)

  useEffect(() => {
    fetchCalls().then(setCalls).catch((e) => setError(e.message))
  }, [])

  const viewTranscript = async (callId) => {
    setTranscriptCallId(callId)
    try {
      setTranscript(await fetchCallTranscript(callId))
    } catch (e) {
      setTranscript([])
      setError(e.message)
    }
  }

  const formatDuration = (seconds) => {
    if (!seconds) return '-'
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}m ${s}s`
  }

  return (
    <div className="page">
      <h1>Calls</h1>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>DID</th>
            <th>Direction</th>
            <th>Caller</th>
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
              <td><button onClick={() => viewTranscript(c.id)}>Transcript</button></td>
            </tr>
          ))}
          {calls.length === 0 && (
            <tr><td colSpan={8}>No calls yet.</td></tr>
          )}
        </tbody>
      </table>

      {transcriptCallId !== null && (
        <div className="modal-backdrop" onClick={() => setTranscriptCallId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Transcript — Call {transcriptCallId}</h2>
            <div className="transcript">
              {transcript === null && <p>Loading...</p>}
              {transcript?.length === 0 && <p>No transcript recorded for this call.</p>}
              {transcript?.map((turn) => (
                <p key={turn.index} className={`turn turn-${turn.role}`}>
                  <strong>{turn.role === 'user' ? 'Caller' : 'Agent'}:</strong> {turn.text}
                </p>
              ))}
            </div>
            <div className="modal-actions">
              <button onClick={() => setTranscriptCallId(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}