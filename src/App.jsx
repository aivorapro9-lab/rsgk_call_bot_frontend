import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import {
  fetchCurrentUser,
  logout as endSession,
  SESSION_EXPIRED_EVENT,
} from './api'
import Sidebar from './components/Sidebar'
import DashboardPage from './pages/DashboardPage'
import AgentsPage from './pages/AgentsPage'
import CallsPage from './pages/CallsPage'
import CallbacksPage from './pages/CallbacksPage'
import LoginPage from './pages/LoginPage'
import UsagePage from './pages/UsagePage'
import './App.css'

export default function App() {
  // undefined means the initial /me request is still running. Keeping it
  // separate from null prevents the sign-in form flashing during page reloads.
  const [auth, setAuth] = useState(undefined)
  const [authMessage, setAuthMessage] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetchCurrentUser()
      .then((principal) => {
        if (!cancelled) {
          setAuth(principal)
          const parameters = new URLSearchParams(window.location.search)
          if (parameters.has('auth_success')) {
            const needsCalendarSelection =
              parameters.get('calendar_success') === 'authorized'
            parameters.delete('auth_success')
            const query = parameters.toString()
            window.history.replaceState(
              {},
              '',
              `${needsCalendarSelection ? '/agents' : window.location.pathname}${query ? `?${query}` : ''}`,
            )
          }
        }
      })
      .catch((error) => {
        if (cancelled) return
        setAuth(null)
        if (error.status !== 401) {
          setAuthMessage('Could not verify your session. You can try signing in again.')
        }
      })

    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const sessionExpired = () => {
      setAuth(null)
      setAuthMessage('Your session expired. Please sign in again.')
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, sessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, sessionExpired)
  }, [])

  const handleAuthenticated = (principal) => {
    setAuthMessage('')
    setLogoutError('')
    setAuth(principal)
  }

  const handleLogout = async () => {
    if (signingOut) return
    setSigningOut(true)
    setLogoutError('')
    try {
      await endSession()
      setAuth(null)
      setAuthMessage('You have been logged out.')
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setSigningOut(false)
    }
  }

  if (auth === undefined) {
    return (
      <main className="login-screen" aria-busy="true">
        <div className="login-card session-check">
          <span className="brand-mark">R</span>
          <p>Checking your session…</p>
        </div>
      </main>
    )
  }

  if (!auth) {
    return <LoginPage onAuthenticated={handleAuthenticated} initialMessage={authMessage} />
  }

  return (
    <BrowserRouter>
      <div className="layout">
        <Sidebar
          auth={auth}
          onLogout={handleLogout}
          signingOut={signingOut}
          logoutError={logoutError}
        />
        <main className="content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/calls" element={<CallsPage auth={auth} />} />
            <Route path="/callbacks" element={<CallbacksPage />} />
            <Route path="/usage" element={<UsagePage auth={auth} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}







