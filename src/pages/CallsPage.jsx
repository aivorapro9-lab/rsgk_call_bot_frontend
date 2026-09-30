import { useEffect, useMemo, useState } from 'react'
import {
  deleteCall, fetchAgents, fetchCallTranscript, fetchCalls, recordingUrl, startOutboundCall,
} from '../api'
import { isSuperAdmin } from '../auth'
import StatusBadge from '../components/StatusBadge'

const EMPTY_FILTERS = {
  agent: 'all',
  direction: 'all',
  status: 'all',
  webhook: 'all',
}

const KNOWN_CALL_STATUSES = ['in_progress', 'completed', 'voicemail', 'failed']

const readableLabel = (value) => value
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase())

const callDirection = (call) => {
  if (call.callback_of_call_id != null) return 'callback'
  return call.direction
}

const webhookOutcome = (call) => {
  const value = (call.webhook_status || '').toLowerCase()
  if (!value) return 'none'
  if (value === 'sent') return 'sent'
  if (value.startsWith('failed')) return 'failed'
  return 'other'
}

const validDate = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const exportFileName = () => {
  const now = new Date()
  const part = (value) => String(value).padStart(2, '0')
  return `rsgk-calls-${now.getFullYear()}-${part(now.getMonth() + 1)}-${part(now.getDate())}-${part(now.getHours())}${part(now.getMinutes())}.xlsx`
}

const headerCell = (value) => ({
  value,
  fontWeight: 'bold',
  backgroundColor: '#0F766E',
  textColor: '#FFFFFF',
  align: 'center',
  verticalAlign: 'center',
})

export default function CallsPage({ auth }) {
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
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [exporting, setExporting] = useState(false)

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
      await deleteCall(call.id)
      setDetailId(null)
      // Dropped from the list straight away rather than waiting up to five
      // seconds for the next poll to notice it has gone.
      setCalls((prev) => prev.filter((c) => c.id !== call.id))
      setNotice(`Call #${call.id} was permanently deleted.`)
    } catch (err) {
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

  const statusOptions = useMemo(() => {
    const available = new Set(calls.map((call) => call.status).filter(Boolean))
    return [
      ...KNOWN_CALL_STATUSES.filter((status) => available.has(status)),
      ...[...available]
        .filter((status) => !KNOWN_CALL_STATUSES.includes(status))
        .sort(),
    ]
  }, [calls])

  const hasUnassignedCalls = calls.some((call) => call.agent_id == null)

  const filteredCalls = useMemo(() => calls.filter((call) => {
    if (filters.agent === 'unassigned') {
      if (call.agent_id != null) return false
    } else if (filters.agent !== 'all' && String(call.agent_id) !== filters.agent) {
      return false
    }

    if (filters.direction !== 'all' && callDirection(call) !== filters.direction) {
      return false
    }
    if (filters.status !== 'all' && call.status !== filters.status) {
      return false
    }
    if (filters.webhook !== 'all' && webhookOutcome(call) !== filters.webhook) {
      return false
    }
    return true
  }), [calls, filters])

  const filtersActive = Object.values(filters).some((value) => value !== 'all')

  const updateFilter = (name) => (event) => {
    setFilters((current) => ({ ...current, [name]: event.target.value }))
  }

  const exportCalls = async () => {
    if (exporting || filteredCalls.length === 0) return

    setExporting(true)
    setError('')
    setNotice('')

    // Capture exactly what is visible when Export is clicked. Polling can
    // refresh calls while the XLSX code is loading, but it must not change the
    // contents of an export already in progress.
    const callsToExport = [...filteredCalls]
    const agentsById = new Map(agents.map((agent) => [agent.id, agent]))
    const fileName = exportFileName()

    const agentName = (call) => {
      if (call.agent_id == null) return 'Deleted or unassigned'
      return agentsById.get(call.agent_id)?.name || `Agent #${call.agent_id}`
    }

    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser')
      const columns = [
        {
          header: headerCell('Call ID'),
          cell: (call) => ({ value: call.id, type: Number }),
          width: 10,
        },
        {
          header: headerCell('Agent'),
          cell: (call) => ({ value: agentName(call), type: String }),
          width: 24,
        },
        {
          header: headerCell('DID'),
          cell: (call) => ({ value: call.did || '', type: String }),
          width: 18,
        },
        {
          header: headerCell('Direction'),
          cell: (call) => ({ value: readableLabel(callDirection(call) || 'unknown') }),
          width: 13,
        },
        {
          header: headerCell('Other Party'),
          cell: (call) => ({ value: call.caller_number || '', type: String }),
          width: 18,
        },
        {
          header: headerCell('Call Status'),
          cell: (call) => ({ value: readableLabel(call.status || 'unknown') }),
          width: 15,
        },
        {
          header: headerCell('Started At'),
          cell: (call) => ({
            value: validDate(call.started_at),
            type: Date,
            format: 'dd/mm/yyyy hh:mm',
          }),
          width: 20,
        },
        {
          header: headerCell('Ended At'),
          cell: (call) => ({
            value: validDate(call.ended_at),
            type: Date,
            format: 'dd/mm/yyyy hh:mm',
          }),
          width: 20,
        },
        {
          header: headerCell('Duration (seconds)'),
          cell: (call) => ({ value: call.duration_seconds ?? null, type: Number }),
          width: 19,
        },
        {
          header: headerCell('Webhook Status'),
          cell: (call) => ({ value: call.webhook_status || 'No result', type: String }),
          width: 28,
        },
        {
          header: headerCell('Callback Of'),
          cell: (call) => ({ value: call.callback_of_call_id ?? null, type: Number }),
          width: 13,
        },
        {
          header: headerCell('Recording'),
          cell: (call) => ({ value: call.recording_id ? 'Available' : 'Not available' }),
          width: 15,
        },
        {
          header: headerCell('Extracted Data'),
          cell: (call) => ({
            value: call.analysis ? JSON.stringify(call.analysis) : '',
            type: String,
            wrap: true,
          }),
          width: 40,
        },
      ]

      await writeExcelFile(
        callsToExport,
        {
          columns,
          sheet: 'Calls',
          stickyRowsCount: 1,
          orientation: 'landscape',
        },
        { fontFamily: 'Arial', fontSize: 10 },
      ).toFile(fileName)

      setNotice(`Exported ${callsToExport.length} call${callsToExport.length === 1 ? '' : 's'} to ${fileName}.`)
    } catch (exportError) {
      console.error('Call export failed', exportError)
      setError('The Excel file could not be created. Please try again.')
    } finally {
      setExporting(false)
    }
  }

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

      <section className="call-filters" aria-labelledby="call-filters-title">
        <div className="call-filters-heading">
          <div>
            <h2 id="call-filters-title">Filter calls</h2>
            <p>{filteredCalls.length} of {calls.length} calls shown</p>
          </div>
          <div className="call-filter-actions">
            <button
              type="button"
              className="primary"
              onClick={exportCalls}
              disabled={exporting || filteredCalls.length === 0}
            >
              {exporting ? 'Exporting…' : 'Export Excel'}
            </button>
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              disabled={!filtersActive}
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="call-filter-grid">
          <label>
            Agent
            <select value={filters.agent} onChange={updateFilter('agent')}>
              <option value="all">All agents</option>
              {agents.map((agent) => (
                <option key={agent.id} value={String(agent.id)}>
                  {agent.name} ({agent.did})
                </option>
              ))}
              {hasUnassignedCalls && <option value="unassigned">Deleted or unassigned</option>}
            </select>
          </label>

          <label>
            Direction
            <select value={filters.direction} onChange={updateFilter('direction')}>
              <option value="all">All directions</option>
              <option value="inbound">Inbound</option>
              <option value="outbound">Outbound</option>
              <option value="callback">Callback</option>
            </select>
          </label>

          <label>
            Call status
            <select value={filters.status} onChange={updateFilter('status')}>
              <option value="all">All statuses</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>{readableLabel(status)}</option>
              ))}
            </select>
          </label>

          <label>
            Webhook status
            <select value={filters.webhook} onChange={updateFilter('webhook')}>
              <option value="all">All webhook results</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="none">No result</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
      </section>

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
          {filteredCalls.map((c) => (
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
          {calls.length > 0 && filteredCalls.length === 0 && (
            <tr><td colSpan={8}>No calls match the selected filters.</td></tr>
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
                <audio
                  controls
                  crossOrigin="use-credentials"
                  src={recordingUrl(detail.id)}
                  style={{ width: '100%' }}
                />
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
