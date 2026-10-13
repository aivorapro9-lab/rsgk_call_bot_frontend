import { useEffect, useMemo, useState } from 'react'
import { fetchUsage, fetchWhatsAppUsage } from '../api'

const DAY_MS = 24 * 60 * 60 * 1000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const MESSAGE_STATUSES = ['sent', 'delivered', 'read', 'failed', 'unknown']
const BROADCAST_STATUSES = ['draft', 'sending', 'completed', 'failed']
const RECIPIENT_STATUSES = ['pending', 'sent', 'delivered', 'read', 'failed']
const DEVELOPER_STATUSES = ['pending', 'sent', 'failed']

const dateInKolkata = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

const defaultWhatsAppRange = () => {
  const today = dateInKolkata()
  return { from: `${today.slice(0, 7)}-01`, to: today }
}

const isValidDateValue = (value) => {
  if (!DATE_PATTERN.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const validateWhatsAppRange = ({ from, to }) => {
  if (!isValidDateValue(from) || !isValidDateValue(to)) {
    return 'Select a valid start and end date.'
  }
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS
  if (days < 0) return 'The end date must be on or after the start date.'
  if (days > 366) return 'The selected date range must not exceed 366 days.'
  return ''
}

const formatNumber = (value) => new Intl.NumberFormat('en-IN').format(value ?? 0)

const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${value}T00:00:00Z`))

const formatGeneratedAt = (value) => new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
}).format(new Date(value))

const readableLabel = (value) => value
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase())

const statusEntries = (statuses = {}, preferred = []) => {
  const known = preferred.map((key) => [key, statuses[key] ?? 0])
  const extra = Object.entries(statuses).filter(([key]) => !preferred.includes(key))
  return [...known, ...extra]
}

function MetricCard({ label, value, context }) {
  return (
    <article className="whatsapp-metric-card" aria-label={label}>
      <span className="whatsapp-metric-label">{label}</span>
      <strong className="whatsapp-metric-value">{formatNumber(value)}</strong>
      <span className="whatsapp-metric-context">{context}</span>
    </article>
  )
}

function StatusBreakdown({ title, statuses, preferred }) {
  return (
    <section className="usage-breakdown-card" aria-label={title}>
      <h3>{title}</h3>
      <dl className="usage-status-list">
        {statusEntries(statuses, preferred).map(([name, value]) => (
          <div key={name}>
            <dt>{readableLabel(name)}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const whatsAppErrorMessage = (error) => {
  if (error?.status === 401) return 'Your session expired. Sign in again to view WhatsApp usage.'
  if (error?.status === 422) return error.message || 'The selected date range is invalid.'
  if (error?.status === 502 || error?.status === 503) {
    return 'WhatsApp usage is temporarily unavailable. Please try again.'
  }
  return error?.message || 'WhatsApp usage could not be loaded.'
}

export default function UsagePage({ auth }) {
  const canViewWhatsApp = auth?.role === 'admin' || auth?.role === 'super_admin'
  const initialRange = useMemo(defaultWhatsAppRange, [])
  const [usage, setUsage] = useState([])
  const [voiceError, setVoiceError] = useState('')
  const [range, setRange] = useState(initialRange)
  const [whatsAppUsage, setWhatsAppUsage] = useState(null)
  const [whatsAppLoading, setWhatsAppLoading] = useState(true)
  const [whatsAppError, setWhatsAppError] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)

  useEffect(() => {
    fetchUsage().then(setUsage).catch((error) => setVoiceError(error.message))
  }, [])

  useEffect(() => {
    if (!canViewWhatsApp) {
      setWhatsAppLoading(false)
      return undefined
    }

    const validationError = validateWhatsAppRange(range)
    if (validationError) {
      setWhatsAppUsage(null)
      setWhatsAppLoading(false)
      setWhatsAppError(validationError)
      return undefined
    }

    let active = true
    setWhatsAppLoading(true)
    setWhatsAppError('')

    fetchWhatsAppUsage(range.from, range.to)
      .then((summary) => {
        if (active) setWhatsAppUsage(summary)
      })
      .catch((error) => {
        if (active) {
          setWhatsAppUsage(null)
          setWhatsAppError(whatsAppErrorMessage(error))
        }
      })
      .finally(() => {
        if (active) setWhatsAppLoading(false)
      })

    return () => { active = false }
  }, [canViewWhatsApp, range, retryVersion])

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}m ${s}s`
  }

  const updateRange = (field) => (event) => {
    setRange((current) => ({ ...current, [field]: event.target.value }))
  }

  const selectedPeriodIsEmpty = whatsAppUsage && (
    whatsAppUsage.messages.total
    + whatsAppUsage.contacts.created_in_period
    + whatsAppUsage.contacts.active_conversations_last_24_hours
    + whatsAppUsage.broadcasts.total
    + whatsAppUsage.developer_api.requests
  ) === 0

  return (
    <div className="page usage-page">
      <div className="page-header">
        <div>
          <h1>Usage &amp; Analytics</h1>
          <p className="page-subtitle">Operational activity for WhatsApp and voice agents.</p>
        </div>
      </div>

      {canViewWhatsApp && <section className="usage-section" aria-labelledby="whatsapp-usage-heading">
        <div className="usage-section-heading">
          <div>
            <h2 id="whatsapp-usage-heading">WhatsApp Usage</h2>
            <p>Activity recorded by the WhatsApp platform for the selected period.</p>
          </div>
          <span className="usage-timezone">Timezone: Asia/Kolkata</span>
        </div>

        <div className="usage-date-filters" aria-label="WhatsApp usage date filters">
          <label>
            From
            <input type="date" value={range.from} onChange={updateRange('from')} />
          </label>
          <label>
            To
            <input type="date" value={range.to} onChange={updateRange('to')} />
          </label>
        </div>

        {whatsAppLoading && (
          <div className="usage-state" role="status" aria-live="polite">
            Loading WhatsApp usage…
          </div>
        )}

        {!whatsAppLoading && whatsAppError && (
          <div className="usage-state usage-state-error" role="alert">
            <p>{whatsAppError}</p>
            <button type="button" onClick={() => setRetryVersion((value) => value + 1)}>
              Retry
            </button>
          </div>
        )}

        {!whatsAppLoading && whatsAppUsage && (
          <>
            <div className="usage-report-meta">
              <span>
                {formatDate(whatsAppUsage.period.from)} to {formatDate(whatsAppUsage.period.to)}
              </span>
              <span>Generated {formatGeneratedAt(whatsAppUsage.generated_at)}</span>
            </div>

            {selectedPeriodIsEmpty && (
              <p className="usage-empty">No WhatsApp activity was recorded for this period.</p>
            )}

            <div className="whatsapp-metric-grid">
              <MetricCard label="Total messages" value={whatsAppUsage.messages.total} context="Selected date range" />
              <MetricCard label="Inbound messages" value={whatsAppUsage.messages.inbound} context="Selected date range" />
              <MetricCard label="Outbound messages" value={whatsAppUsage.messages.outbound} context="Selected date range" />
              <MetricCard label="Total contacts" value={whatsAppUsage.contacts.total} context="Current / lifetime value" />
              <MetricCard label="New contacts" value={whatsAppUsage.contacts.created_in_period} context="Selected date range" />
              <MetricCard label="Contacts with recorded messages" value={whatsAppUsage.contacts.recorded_message_count} context="Current / lifetime value" />
              <MetricCard label="Active conversations" value={whatsAppUsage.contacts.active_conversations_last_24_hours} context="Rolling last 24 hours" />
              <MetricCard label="Broadcasts" value={whatsAppUsage.broadcasts.total} context="Selected date range" />
              <MetricCard label="Broadcast recipients" value={whatsAppUsage.broadcasts.recipients} context="Selected date range" />
              <MetricCard label="Developer API requests" value={whatsAppUsage.developer_api.requests} context="Selected date range" />
            </div>

            <div className="usage-breakdown-grid">
              <StatusBreakdown title="Message statuses" statuses={whatsAppUsage.messages.statuses} preferred={MESSAGE_STATUSES} />
              <StatusBreakdown title="Broadcast statuses" statuses={whatsAppUsage.broadcasts.statuses} preferred={BROADCAST_STATUSES} />
              <StatusBreakdown title="Broadcast recipient statuses" statuses={whatsAppUsage.broadcasts.recipient_statuses} preferred={RECIPIENT_STATUSES} />
              <StatusBreakdown title="Developer API statuses" statuses={whatsAppUsage.developer_api.statuses} preferred={DEVELOPER_STATUSES} />
            </div>

            <p className="usage-disclaimer">
              These figures represent WhatsApp activity currently recorded by the platform. They are operational usage statistics and may not include every custom notification or Meta billing adjustment.
            </p>
          </>
        )}
      </section>}

      <section className="usage-section" aria-labelledby="voice-usage-heading">
        <div className="usage-section-heading">
          <div>
            <h2 id="voice-usage-heading">Voice Agent Usage</h2>
            <p>Call volume and talk time, broken down by agent.</p>
          </div>
        </div>
        {voiceError && <p className="error">{voiceError}</p>}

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
              {usage.map((item) => (
                <tr key={item.agent_id}>
                  <td>{item.name}</td>
                  <td className="cell-mono">{item.did}</td>
                  <td>{item.total_calls}</td>
                  <td>{formatDuration(item.total_duration_seconds)}</td>
                </tr>
              ))}
              {usage.length === 0 && (
                <tr><td colSpan={4}>No voice usage data yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
