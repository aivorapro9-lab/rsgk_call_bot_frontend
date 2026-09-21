import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { login } from './api'
import { clearAuth, loadAuth, saveAuth } from './auth'
import Sidebar from './components/Sidebar'
import DashboardPage from './pages/DashboardPage'
import AgentsPage from './pages/AgentsPage'
import CallsPage from './pages/CallsPage'
import CallbacksPage from './pages/CallbacksPage'
import LoginPage from './pages/LoginPage'
import UsagePage from './pages/UsagePage'
import './App.css'

export default function App() {
  const [auth, setAuth] = useState(loadAuth)

  const handleLogin = (next) => {
    saveAuth(next)
    setAuth(next)
  }

  const logout = () => {
    clearAuth()
    setAuth(null)
  }

  // A stored login is re-checked once per page load. Without this, changing a
  // password in .env would leave everyone who logged in before still looking
  // logged in, until the first delete failed. Only a 401 logs out — a backend
  // that is briefly down must not throw everyone back to the login screen.
  useEffect(() => {
    const stored = loadAuth()
    if (!stored) return
    login(stored.username, stored.password)
      .then(({ role }) => {
        if (role !== stored.role) handleLogin({ ...stored, role })
      })
      .catch((err) => {
        if (err.status === 401) logout()
      })
  }, [])

  if (!auth) return <LoginPage onLogin={handleLogin} />

  return (
    <BrowserRouter>
      <div className="layout">
        <Sidebar auth={auth} onLogout={logout} />
        <main className="content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/calls" element={<CallsPage auth={auth} onUnauthorized={logout} />} />
            <Route path="/callbacks" element={<CallbacksPage />} />
            <Route path="/usage" element={<UsagePage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
