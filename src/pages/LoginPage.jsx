import { useState } from 'react'
import { login } from '../api'

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    // Only the username is trimmed: a stray space there is always a typo, but a
    // password is compared exactly as typed.
    const name = username.trim()
    try {
      const { role } = await login(name, password)
      onLogin({ username: name, password, role })
    } catch (err) {
      if (err.status === 401) setError('Wrong username or password.')
      else if (err.status) setError(err.message)
      else setError('Could not reach the server. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <span className="brand-mark">R</span>
          <div>
            <h1>Voice Agents</h1>
            <p className="login-subtitle">Sign in to the dashboard</p>
          </div>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <label>
          Username
          <input
            required
            autoFocus
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <label>
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <button type="submit" className="primary login-submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
