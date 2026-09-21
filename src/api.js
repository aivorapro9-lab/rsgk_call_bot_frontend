const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const error = new Error(body.detail || `Request failed: ${res.status}`)
    // Callers need to tell a wrong login (401) from a missing permission (403).
    error.status = res.status
    throw error
  }
  if (res.status === 204) return null
  return res.json()
}

// btoa alone throws on anything outside Latin-1, so a password with a Hindi or
// Telugu character could never be sent. Encoding to UTF-8 bytes first avoids that.
const basicAuth = ({ username, password }) => {
  const bytes = new TextEncoder().encode(`${username}:${password}`)
  return `Basic ${btoa(String.fromCharCode(...bytes))}`
}

export const login = (username, password) =>
  request('/login', { method: 'POST', body: JSON.stringify({ username, password }) })

export const fetchAgents = () => request('/agents')

export const fetchAvailableDids = (excludeAgentId) =>
  request(`/agents/available-dids${excludeAgentId ? `?exclude_agent_id=${excludeAgentId}` : ''}`)

export const createAgent = (agent) =>
  request('/agents', { method: 'POST', body: JSON.stringify(agent) })

export const updateAgent = (id, agent) =>
  request(`/agents/${id}`, { method: 'PUT', body: JSON.stringify(agent) })

export const deleteAgent = (id) =>
  request(`/agents/${id}`, { method: 'DELETE' })

export const setAgentActive = (id, active) =>
  request(`/agents/${id}/active`, { method: 'PATCH', body: JSON.stringify({ active }) })

export const fetchCalls = (agentId) =>
  request(`/calls${agentId ? `?agent_id=${agentId}` : ''}`)

export const fetchCallTranscript = (callId) =>
  request(`/calls/${callId}/transcript`)

export const startOutboundCall = (agentId, phoneNumber) =>
  request('/calls/outbound', {
    method: 'POST',
    body: JSON.stringify({ agent_id: agentId, phone_number: phoneNumber }),
  })

export const recordingUrl = (callId) => `${API_URL}/calls/${callId}/recording`

// The credentials go with the request itself — the backend re-checks them every
// time, so a hidden button is never the only thing standing in the way.
export const deleteCall = (callId, credentials) =>
  request(`/calls/${callId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth(credentials) },
  })

export const fetchUsage = () => request('/usage')

export const fetchHealth = () => request('/health')

export const fetchCallbacks = (state, agentId) => {
  const params = new URLSearchParams()
  if (state) params.set('state', state)
  if (agentId) params.set('agent_id', agentId)
  const qs = params.toString()
  return request(`/callbacks${qs ? `?${qs}` : ''}`)
}

export const cancelCallback = (id) =>
  request(`/callbacks/${id}`, { method: 'DELETE' })