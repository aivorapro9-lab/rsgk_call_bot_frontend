const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

export const SESSION_EXPIRED_EVENT = 'rsgk:session-expired'

const detailMessage = (detail, status) => {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (typeof item?.msg === 'string' ? item.msg : ''))
      .filter(Boolean)
    if (messages.length) return messages.join(' ')
  }
  return `Request failed: ${status}`
}

async function request(path, options = {}, { notifyUnauthorized = true } = {}) {
  const headers = new Headers(options.headers)
  if (options.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: 'include',
      cache: 'no-store',
    })
  } catch (cause) {
    const error = new Error('Could not reach the server. Check your connection and try again.')
    error.cause = cause
    throw error
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const error = new Error(detailMessage(body.detail, res.status))
    error.status = res.status

    if (res.status === 401 && notifyUnauthorized && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
    throw error
  }

  if (res.status === 204) return null
  return res.json()
}

export const login = (username, password) =>
  request(
    '/login',
    { method: 'POST', body: JSON.stringify({ username, password }) },
    { notifyUnauthorized: false },
  )

export const register = ({ username, email, phone, password }) =>
  request(
    '/register',
    { method: 'POST', body: JSON.stringify({ username, email, phone, password }) },
    { notifyUnauthorized: false },
  )

export const fetchCurrentUser = () => request('/me', {}, { notifyUnauthorized: false })

export const fetchAuthProviders = () =>
  request('/auth/providers', {}, { notifyUnauthorized: false })

export const googleSignInUrl = () => `${API_URL}/auth/google/start`

export const startGoogleCalendarConnection = () =>
  request('/auth/google/calendar/start', { method: 'POST' })

export const fetchGoogleCalendarStatus = () =>
  request('/calendar/google/status')

export const fetchGoogleCalendars = () =>
  request('/calendar/google/calendars')

export const selectGoogleCalendar = (calendarId) =>
  request('/calendar/google/select', {
    method: 'POST',
    body: JSON.stringify({ calendar_id: calendarId }),
  })

export const disconnectGoogleCalendar = () =>
  request('/calendar/google/disconnect', { method: 'POST' })

export const logout = () =>
  request('/logout', { method: 'POST' }, { notifyUnauthorized: false })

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

export const setAgentCalendarEnabled = (id, enabled) =>
  request(`/agents/${id}/calendar`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  })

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

export const deleteCall = (callId) =>
  request(`/calls/${callId}`, { method: 'DELETE' })

export const fetchUsage = () => request('/usage')

export const fetchWhatsAppUsage = (from, to) => {
  const params = new URLSearchParams({ from, to })
  return request(`/usage/whatsapp?${params.toString()}`)
}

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

















