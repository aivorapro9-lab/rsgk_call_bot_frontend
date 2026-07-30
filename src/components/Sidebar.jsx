import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/agents', label: 'Agents' },
  { to: '/calls', label: 'Calls' },
  { to: '/usage', label: 'Usage' },
]

export default function Sidebar() {
  return (
    <nav className="sidebar">
      <div className="sidebar-title">Voice Agent Platform</div>
      <ul>
        {links.map((link) => (
          <li key={link.to}>
            <NavLink to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}