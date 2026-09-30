import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { fetchHealth } from '../api'
import { ROLE_LABELS } from '../auth'

const Icon = ({ children }) => (
  <svg
    className="nav-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const links = [
  {
    to: '/', label: 'Overview', end: true,
    icon: <Icon><path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" /></Icon>,
  },
  {
    to: '/agents', label: 'Agents',
    icon: <Icon><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></Icon>,
  },
  {
    to: '/calls', label: 'Calls',
    icon: <Icon><path d="M6.5 4h-3v3A13.5 13.5 0 0 0 17 20.5h3v-3l-4-1.5-2 2a15 15 0 0 1-5.5-5.5l2-2L6.5 4Z" /></Icon>,
  },
  {
    to: '/callbacks', label: 'Callbacks',
    icon: <Icon><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" /></Icon>,
  },
  {
    to: '/usage', label: 'Usage',
    icon: <Icon><path d="M4 19V5m0 14h16M8 19v-6m4 6V8m4 11v-4" /></Icon>,
  },
]

export default function Sidebar({ auth, onLogout, signingOut, logoutError }) {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    const poll = () => fetchHealth().then(setHealth).catch(() => setHealth(null))
    poll()
    const id = setInterval(poll, 30000)
    return () => clearInterval(id)
  }, [])

  const state = health === null
    ? { tone: 'down', label: 'Backend unreachable' }
    : health.status === 'ok'
      ? { tone: 'ok', label: 'All systems live' }
      : { tone: 'warn', label: 'Degraded' }

  const registered = health?.telephony?.registered

  return (
    <nav className="sidebar">
      <div className="brand">
        <span className="brand-mark">R</span>
        <span className="brand-name">Voice Agents</span>
      </div>

      <ul className="nav">
        {links.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end={link.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {link.icon}
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className="sidebar-footer">
        <div className={`status status-${state.tone}`}>
          <div className="status-main">
            <span className="status-dot" />
            <strong>{state.label}</strong>
          </div>
          <span className="status-sub">
            {registered === true && 'Telephony registered'}
            {registered === false && 'Telephony offline'}
            {registered == null && 'Checking telephony…'}
          </span>
        </div>

        <div className="session">
          <div className="session-user">
            <strong>{auth.username}</strong>
            <span>{ROLE_LABELS[auth.role] || auth.role}</span>
          </div>
          <button
            type="button"
            className="session-logout"
            onClick={onLogout}
            disabled={signingOut}
          >
            {signingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
        {logoutError && <p className="session-error" role="alert">{logoutError}</p>}
      </div>
    </nav>
  )
}









