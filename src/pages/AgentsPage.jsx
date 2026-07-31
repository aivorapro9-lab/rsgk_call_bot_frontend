import { useEffect, useState } from 'react'
import { createAgent, deleteAgent, fetchAgents, fetchAvailableDids, updateAgent } from '../api'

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

const emptyForm = {
  name: '', system_prompt: '', greeting: '', did: '', language: 'en-IN', voice: 'shubh',
}

export default function AgentsPage() {
  const [agents, setAgents] = useState([])
  const [availableDids, setAvailableDids] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')

  const load = () => {
    fetchAgents().then(setAgents).catch((e) => setError(e.message))
  }

  useEffect(load, [])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    fetchAvailableDids().then(setAvailableDids).catch((e) => setError(e.message))
    setShowForm(true)
  }

  const openEdit = (agent) => {
    setEditingId(agent.id)
    setForm({
      name: agent.name,
      system_prompt: agent.system_prompt,
      greeting: agent.greeting,
      did: agent.did,
      language: agent.language || 'en-IN',
      voice: agent.voice || 'shubh',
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

  const remove = async (id) => {
    if (!confirm('Delete this agent? Its DID will become available again.')) return
    await deleteAgent(id)
    load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Agents</h1>
        <button onClick={openCreate}>+ Create Agent</button>
      </div>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>DID</th>
            <th>Language</th>
            <th>Voice</th>
            <th>Greeting</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>{a.did}</td>
              <td>{languageLabel(a.language)}</td>
              <td>{voiceLabel(a.voice)}</td>
              <td className="truncate">{a.greeting}</td>
              <td>
                <button onClick={() => openEdit(a)}>Edit</button>
                <button onClick={() => remove(a.id)} className="danger">Delete</button>
              </td>
            </tr>
          ))}
          {agents.length === 0 && (
            <tr><td colSpan={6}>No agents yet — create one to link a phone number.</td></tr>
          )}
        </tbody>
      </table>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <h2>{editingId ? 'Edit Agent' : 'Create Agent'}</h2>

            <label>
              Agent Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>

            <label>
              Phone Number (DID)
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