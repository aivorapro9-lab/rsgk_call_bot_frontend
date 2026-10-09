import { useEffect, useState } from 'react'
import {
  createAgent, deleteAgent, disconnectGoogleCalendar, fetchAgents, fetchAvailableDids,
  fetchGoogleCalendars, fetchGoogleCalendarStatus, selectGoogleCalendar,
  setAgentActive, setAgentCalendarEnabled, startGoogleCalendarConnection, updateAgent,
} from '../api'
import CopyableCode from '../components/CopyableCode'

const LANGUAGES = [
  { value: 'en-IN', label: 'English' },
  { value: 'te-IN', label: 'Telugu' },
  { value: 'hi-IN', label: 'Hindi' },
  { value: 'dynamic', label: 'Dynamic — auto-detect', tag: 'less accurate' },
]

const VOICES = [
  { value: 'shubh', label: 'Male' },
  { value: 'simran', label: 'Female' },
]

const languageLabel = (value) =>
  LANGUAGES.find((l) => l.value === value)?.label || value

const voiceLabel = (value) =>
  VOICES.find((v) => v.value === value)?.label || value

const CALENDAR_MESSAGES = {
  google_access_denied: 'Google Calendar connection was cancelled. No permissions were saved.',
  google_account_already_connected: 'That Google account is already connected to another account.',
  google_calendar_unavailable: 'Google Calendar is temporarily unavailable. Please try again.',
  google_code_missing: 'Google did not return an authorization code. Please try again.',
  calendar_permission_missing: 'All requested Google Calendar permissions are required. Please reconnect and approve each permission.',
  google_failed: 'Google Calendar connection was not completed. Please try again.',
  google_offline_access_missing: 'Google did not grant offline access. Please reconnect and approve access.',
  google_session_expired: 'Your dashboard session expired during connection. Sign in and try again.',
  google_verification_failed: 'Google Calendar authorization could not be verified. Please try again.',
}

// Every field the agent API accepts has to be present here and in openEdit below.
// PUT /agents/{id} rewrites the whole row and fills anything the body omits with
// its default, so a key missing from the form is silently cleared on every save.
const emptyForm = {
  name: '', clinic_name: '', system_prompt: '', greeting: '', did: '', language: 'en-IN', voice: 'shubh',
  active: true, analysis_fields: [], webhook_enabled: false, webhook_url: '',
  voicemail_detection_enabled: true, voicemail_message: '',
  notify_phone: '',
}

export default function AgentsPage() {
  const [agents, setAgents] = useState([])
  const [availableDids, setAvailableDids] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [editingCode, setEditingCode] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [calendarStatus, setCalendarStatus] = useState(null)
  const [calendars, setCalendars] = useState([])
  const [selectedCalendarId, setSelectedCalendarId] = useState('')
  const [showCalendarPicker, setShowCalendarPicker] = useState(false)
  const [calendarBusy, setCalendarBusy] = useState(false)
  const [calendarAgentBusy, setCalendarAgentBusy] = useState(null)

  const load = () => {
    fetchAgents().then(setAgents).catch((e) => setError(e.message))
  }

  const loadCalendarStatus = async () => {
    try {
      const nextStatus = await fetchGoogleCalendarStatus()
      setCalendarStatus(nextStatus)
      setSelectedCalendarId(nextStatus.calendar_id || '')
      if (nextStatus.status === 'awaiting_calendar') {
        const choices = await fetchGoogleCalendars()
        setCalendars(choices)
        setSelectedCalendarId((current) => current || choices.find((c) => c.primary)?.id || choices[0]?.id || '')
        setShowCalendarPicker(true)
      }
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
    loadCalendarStatus()

    const parameters = new URLSearchParams(window.location.search)
    const calendarSuccess = parameters.get('calendar_success')
    const calendarError = parameters.get('calendar_error')
    if (calendarSuccess) {
      setNotice(
        calendarSuccess === 'connected'
          ? 'Google Calendar was reconnected successfully.'
          : 'Google Calendar was authorized. Choose the calendar to use.',
      )
    }
    if (calendarError) {
      setError(CALENDAR_MESSAGES[calendarError] || 'Google Calendar connection failed. Please try again.')
    }
    if (calendarSuccess || calendarError) {
      parameters.delete('calendar_success')
      parameters.delete('calendar_error')
      const query = parameters.toString()
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
    }
  }, [])

  const connectCalendar = async () => {
    setError('')
    setNotice('')
    setCalendarBusy(true)
    try {
      const result = await startGoogleCalendarConnection()
      const target = new URL(result.authorization_url)
      if (target.protocol !== 'https:' || target.hostname !== 'accounts.google.com') {
        throw new Error('The server returned an invalid Google authorization address.')
      }
      window.location.assign(target.toString())
    } catch (e) {
      setError(e.message)
      setCalendarBusy(false)
    }
  }

  const openCalendarPicker = async () => {
    setError('')
    setCalendarBusy(true)
    try {
      const choices = await fetchGoogleCalendars()
      setCalendars(choices)
      setSelectedCalendarId((current) => current || choices.find((c) => c.primary)?.id || choices[0]?.id || '')
      setShowCalendarPicker(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setCalendarBusy(false)
    }
  }

  const saveCalendarSelection = async () => {
    if (!selectedCalendarId) return
    setError('')
    setNotice('')
    setCalendarBusy(true)
    try {
      const nextStatus = await selectGoogleCalendar(selectedCalendarId)
      setCalendarStatus(nextStatus)
      setShowCalendarPicker(false)
      setNotice(`Appointments will use ${nextStatus.calendar_name}.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setCalendarBusy(false)
    }
  }

  const disconnectCalendar = async () => {
    if (!confirm('Disconnect Google Calendar? Existing events will remain, but future appointments will not sync.')) return
    setError('')
    setNotice('')
    setCalendarBusy(true)
    try {
      await disconnectGoogleCalendar()
      await loadCalendarStatus()
      setCalendars([])
      setShowCalendarPicker(false)
      setNotice('Google Calendar was disconnected. Existing events were not removed.')
    } catch (e) {
      setError(e.message)
    } finally {
      setCalendarBusy(false)
    }
  }

  const toggleAgentCalendar = async (agent) => {
    if (calendarAgentBusy != null) return
    const enabled = !agent.calendar_connection_id
    setError('')
    setNotice('')
    setCalendarAgentBusy(agent.id)
    try {
      const updated = await setAgentCalendarEnabled(agent.id, enabled)
      setAgents((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setNotice(enabled ? `Calendar enabled for ${agent.name}.` : `Calendar disabled for ${agent.name}.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setCalendarAgentBusy(null)
    }
  }

  const openCreate = () => {
    setEditingId(null)
    setEditingCode(null)
    setForm(emptyForm)
    fetchAvailableDids().then(setAvailableDids).catch((e) => setError(e.message))
    setShowForm(true)
  }

  const openEdit = (agent) => {
    setEditingId(agent.id)
    setEditingCode(agent.agent_code)
    setForm({
      name: agent.name,
      clinic_name: agent.clinic_name || agent.name,
      system_prompt: agent.system_prompt,
      greeting: agent.greeting,
      did: agent.did,
      language: agent.language || 'en-IN',
      voice: agent.voice || 'shubh',
      active: agent.active ?? true,
      analysis_fields: agent.analysis_fields || [],
      webhook_enabled: agent.webhook_enabled ?? false,
      webhook_url: agent.webhook_url || '',
      voicemail_detection_enabled: agent.voicemail_detection_enabled ?? true,
      voicemail_message: agent.voicemail_message || '',
      notify_phone: agent.notify_phone || '',
    })
    fetchAvailableDids(agent.id).then((dids) => setAvailableDids([agent.did, ...dids])).catch((e) => setError(e.message))
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (editingId) {
        await updateAgent(editingId, form)
      } else {
        await createAgent(form)
      }
      setShowForm(false)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const addField = () =>
    setForm({ ...form, analysis_fields: [...form.analysis_fields, { name: '', description: '' }] })

  const updateField = (index, key, value) => {
    const fields = form.analysis_fields.map((f, i) =>
      i === index ? { ...f, [key]: value } : f
    )
    setForm({ ...form, analysis_fields: fields })
  }

  const removeField = (index) =>
    setForm({ ...form, analysis_fields: form.analysis_fields.filter((_, i) => i !== index) })

  const toggleActive = async (agent) => {
    try {
      await setAgentActive(agent.id, !agent.active)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const remove = async (id) => {
    if (!confirm('Delete this agent? Its phone number will become available again.')) return
    await deleteAgent(id)
    load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Agents</h1>
          <p className="page-subtitle">
            Each agent is a system prompt bound to one phone number.
          </p>
        </div>
        <button onClick={openCreate}>Create agent</button>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="calendar-card" aria-labelledby="calendar-heading">
        <div className="calendar-card-header">
          <div>
            <h2 id="calendar-heading">Google Calendar</h2>
            <p>
              Connect the doctor&apos;s account, choose a calendar, then assign it to
              any agents that book appointments.
            </p>
          </div>
          {calendarStatus?.connected && (
            <span className="pill pill-live">Connected</span>
          )}
          {calendarStatus?.needs_reauthorization && (
            <span className="pill pill-fail">Reconnect required</span>
          )}
        </div>

        {calendarStatus == null && (
          <p className="calendar-muted">Checking Calendar connection…</p>
        )}

        {calendarStatus != null && !calendarStatus.can_manage && (
          <p className="calendar-muted">
            Calendar connections are managed from individual doctor accounts.
          </p>
        )}

        {calendarStatus?.can_manage && !calendarStatus.authorized && !calendarStatus.connected && (
          <div className="calendar-row">
            <div>
              <strong>
                {calendarStatus.needs_reauthorization
                  ? 'Google permission has expired'
                  : 'No Google Calendar connected'}
              </strong>
              <span>
                {calendarStatus.needs_reauthorization
                  ? 'Reconnect to resume access. Agent assignments will be preserved.'
                  : 'Existing bookings continue to work even when Calendar is not connected.'}
              </span>
            </div>
            <button className="primary" type="button" disabled={calendarBusy} onClick={connectCalendar}>
              {calendarBusy ? 'Opening Google…' : calendarStatus.needs_reauthorization ? 'Reconnect' : 'Connect Google Calendar'}
            </button>
          </div>
        )}

        {calendarStatus?.authorized && (
          <>
            <div className="calendar-row">
              <div>
                <strong>{calendarStatus.email}</strong>
                <span>
                  {calendarStatus.connected
                    ? `${calendarStatus.calendar_name}${calendarStatus.calendar_time_zone ? ` · ${calendarStatus.calendar_time_zone}` : ''}`
                    : 'Authorization complete. Select a writable calendar.'}
                </span>
              </div>
              <div className="calendar-actions">
                <button
                  type="button"
                  className={calendarStatus.connected ? undefined : 'primary'}
                  disabled={calendarBusy}
                  onClick={openCalendarPicker}
                >
                  {calendarStatus.connected ? 'Change calendar' : 'Choose calendar'}
                </button>
                <button type="button" disabled={calendarBusy} onClick={connectCalendar}>
                  Reconnect account
                </button>
                <button className="danger" type="button" disabled={calendarBusy} onClick={disconnectCalendar}>
                  Disconnect
                </button>
              </div>
            </div>

            {showCalendarPicker && (
              <div className="calendar-picker">
                <label htmlFor="google-calendar-select">Calendar used for appointments</label>
                <div>
                  <select
                    id="google-calendar-select"
                    value={selectedCalendarId}
                    disabled={calendarBusy || calendars.length === 0}
                    onChange={(e) => setSelectedCalendarId(e.target.value)}
                  >
                    {calendars.map((calendar) => (
                      <option key={calendar.id} value={calendar.id}>
                        {calendar.name}{calendar.primary ? ' (Primary)' : ''}
                        {calendar.time_zone ? ` — ${calendar.time_zone}` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    className="primary"
                    type="button"
                    disabled={calendarBusy || !selectedCalendarId}
                    onClick={saveCalendarSelection}
                  >
                    {calendarBusy ? 'Saving…' : 'Use this calendar'}
                  </button>
                </div>
                {calendars.length === 0 && (
                  <span>No writable calendars were found in this Google account.</span>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <div className="table-scroll">
      <table className="agents-table">
        <colgroup>
          <col style={{ width: '25%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '14%' }} />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th>Agent</th>
            <th>Phone number</th>
            <th>Language</th>
            <th>Voice</th>
            <th>Status</th>
            <th>Calendar</th>
            <th className="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.id}>
              <td>
                <div className="cell-stack">
                  <span className="cell-title">{a.name}</span>
                  <CopyableCode value={a.agent_code} />
                </div>
              </td>
              <td className="cell-number">{a.did}</td>
              <td>{languageLabel(a.language)}</td>
              <td>{voiceLabel(a.voice)}</td>
              <td>
                <span className={`pill ${a.active ? 'pill-live' : 'pill-off'}`}>
                  {a.active ? 'Live' : 'Disabled'}
                </span>
              </td>
              <td>
                <div className="calendar-agent-cell">
                  <span className={`pill ${a.calendar_connection_id ? (calendarStatus?.connected ? 'pill-live' : 'pill-fail') : 'pill-off'}`}>
                    {a.calendar_connection_id
                      ? calendarStatus?.connected ? 'Assigned' : 'Paused'
                      : 'Not assigned'}
                  </span>
                  <button
                    type="button"
                    disabled={calendarAgentBusy != null || !calendarStatus?.can_manage || (!a.calendar_connection_id && !calendarStatus?.connected)}
                    onClick={() => toggleAgentCalendar(a)}
                  >
                    {calendarAgentBusy === a.id ? 'Saving…' : a.calendar_connection_id ? 'Unassign' : 'Assign'}
                  </button>
                </div>
              </td>
              <td className="col-actions">
                <button onClick={() => toggleActive(a)}>{a.active ? 'Disable' : 'Enable'}</button>
                <button onClick={() => openEdit(a)}>Edit</button>
                <button onClick={() => remove(a.id)} className="danger">Delete</button>
              </td>
            </tr>
          ))}
          {agents.length === 0 && (
            <tr>
              <td colSpan={7} className="empty-cell">
                No agents yet — create one to link a phone number.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <div className="modal-title">
              <h2>{editingId ? 'Edit agent' : 'Create agent'}</h2>
              {editingCode && <CopyableCode value={editingCode} />}
            </div>

            <label>
              Agent Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>

            <label>
              Clinic / Hospital Name
              <span className="field-hint">
                Used in patient WhatsApp messages sent by this agent.
              </span>
              <input
                required
                maxLength={200}
                placeholder="Akshaya Dental Clinic"
                value={form.clinic_name}
                onChange={(e) => setForm({ ...form, clinic_name: e.target.value })}
              />
            </label>

            <label>
              Phone Number
              <select
                required
                value={form.did}
                onChange={(e) => setForm({ ...form, did: e.target.value })}
              >
                <option value="" disabled>Select a number</option>
                {availableDids.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>

            <label>
              Language
              <select
                required
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}{l.tag ? ` (${l.tag})` : ''}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Voice
              <select
                required
                value={form.voice}
                onChange={(e) => setForm({ ...form, voice: e.target.value })}
              >
                {VOICES.map((v) => (
                  <option key={v.value} value={v.value}>{v.label}</option>
                ))}
              </select>
            </label>

            <label>
              Greeting (first thing the agent says)
              <input
                required
                value={form.greeting}
                onChange={(e) => setForm({ ...form, greeting: e.target.value })}
              />
            </label>

            <label>
              System Prompt
              <span className="field-hint">
                Describe who this agent is and what it should do. Voice rules — short replies,
                no markdown or emojis, language handling — are applied automatically to every agent.
              </span>
              <textarea
                required
                rows={10}
                placeholder={"You are Priya, a front desk assistant at Skanda Dental Clinic.\n\nYour job is to book appointments and answer questions about timings and location.\n\nCLINIC DETAILS:\n- Open Monday to Saturday, 9 am to 7 pm\n- Closed on Sundays\n- Located in Jubilee Hills, Hyderabad\n\nTo book an appointment, collect the caller's name, preferred day, and preferred time."}
                value={form.system_prompt}
                onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
              />
            </label>

            <div className="field-group">
              <div className="field-group-header">
                <span>Extract after each call</span>
                <button type="button" onClick={addField}>+ Add field</button>
              </div>
              <span className="field-hint">
                Details to pull out of every conversation with this agent — for example
                "appointment_date" or "budget". Leave empty to skip analysis.
              </span>

              {form.analysis_fields.map((field, i) => (
                <div className="field-row" key={i}>
                  <input
                    placeholder="field_name"
                    value={field.name}
                    onChange={(e) => updateField(i, 'name', e.target.value)}
                  />
                  <input
                    placeholder="What it means, to guide extraction"
                    value={field.description}
                    onChange={(e) => updateField(i, 'description', e.target.value)}
                  />
                  <button type="button" className="danger" onClick={() => removeField(i)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <label>
              WhatsApp Notification Number
              <span className="field-hint">
                Who gets a WhatsApp message when this agent books an appointment —
                usually the doctor or the front desk, not the caller. Enter a
                ten-digit mobile number, for example 9876543210.
              </span>
              <input
                required
                placeholder="9876543210"
                value={form.notify_phone}
                onChange={(e) => setForm({ ...form, notify_phone: e.target.value })}
              />
            </label>

            <div className="field-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.webhook_enabled}
                  onChange={(e) => setForm({ ...form, webhook_enabled: e.target.checked })}
                />
                Send the extracted details to a webhook after each call
              </label>

              {form.webhook_enabled && (
                <>
                  <input
                    required
                    placeholder="https://your-automation.example.com/webhook/..."
                    value={form.webhook_url}
                    onChange={(e) => setForm({ ...form, webhook_url: e.target.value })}
                  />
                  <div className="callout">
                    <strong>The extraction fields above are what gets posted.</strong>
                    <ul>
                      <li>
                        Name each field exactly as your webhook expects it — for example
                        <code>Patient_Name</code>, not <code>patient name</code>.
                      </li>
                      <li>
                        Your system prompt must actually make the agent <em>ask</em> for every
                        one of them during the call. Anything the caller never says cannot be
                        extracted, and will be sent as null.
                      </li>
                      <li>
                        Confirm details back to the caller before ending — a misheard phone
                        number goes straight through to your webhook.
                      </li>
                    </ul>
                  </div>
                </>
              )}
            </div>

            <div className="field-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.voicemail_detection_enabled}
                  onChange={(e) => setForm({
                    ...form, voicemail_detection_enabled: e.target.checked,
                  })}
                />
                Leave a message when an outbound call reaches voicemail
              </label>

              {form.voicemail_detection_enabled && (
                <>
                  <textarea
                    required
                    rows={4}
                    placeholder={"Hello, this is Priya from Skanda Dental Clinic, calling about your appointment. Please call us back on 0 4 0 1 2 3 4 5 6 7 when you get this. Thank you."}
                    value={form.voicemail_message}
                    onChange={(e) => setForm({ ...form, voicemail_message: e.target.value })}
                  />
                  <div className="callout">
                    <strong>This applies to outbound calls only.</strong>
                    <ul>
                      <li>
                        The agent waits to hear the other side before it speaks, so answered
                        outbound calls start with a short pause. Inbound calls are unaffected.
                      </li>
                      <li>
                        The message is spoken once into the recording and then the call ends.
                        There is no conversation, so write it as a complete standalone message.
                      </li>
                      <li>
                        Write phone numbers digit by digit with spaces —
                        <code>0 4 0 1 2 3 4 5 6 7</code>, not <code>04012345 67</code> — or they
                        are read out as lakhs and crores.
                      </li>
                      <li>
                        Voicemail calls are logged with status <code>voicemail</code>, and
                        extraction and the webhook are skipped so a recorded announcement never
                        reaches your systems as a lead.
                      </li>
                    </ul>
                  </div>
                </>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit">{editingId ? 'Save' : 'Create'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
