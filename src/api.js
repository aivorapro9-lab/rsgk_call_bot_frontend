const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `Request failed: ${res.status}`)
  }
  if (res.status === 204) return null
  return res.json()
}

export const fetchAgents = () => request('/agents')

export const fetchAvailableDids = (excludeAgentId) =>
  request(`/agents/available-dids${excludeAgentId ? `?exclude_agent_id=${excludeAgentId}` : ''}`)

export const createAgent = (agent) =>
  request('/agents', { method: 'POST', body: JSON.stringify(agent) })

export const updateAgent = (id, agent) =>
  request(`/agents/${id}`, { method: 'PUT', body: JSON.stringify(agent) })

export const deleteAgent = (id) =>
  request(`/agents/${id}`, { method: 'DELETE' })

export const fetchCalls = (agentId) =>
  request(`/calls${agentId ? `?agent_id=${agentId}` : ''}`)

export const fetchCallTranscript = (callId) =>
  request(`/calls/${callId}/transcript`)

export const fetchUsage = () => request('/usage')