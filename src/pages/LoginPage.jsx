import { useEffect, useState } from 'react'
import { login, register } from '../api'

const USERNAME_PATTERN = '[A-Za-z0-9][A-Za-z0-9._-]{2,63}'

export default function LoginPage({ onAuthenticated, initialMessage = '' }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(initialMessage)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => setNotice(initialMessage), [initialMessage])

  const changeMode = (nextMode) => {
    if (submitting || nextMode === mode) return
    setMode(nextMode)
    setError('')
    setNotice('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)

    const name = username.trim()
    let accountCreated = false
    try {
      if (mode === 'register') {
        await register({
          username: name,
          email: email.trim(),
          phone: phone.trim(),
          password,
        })
        accountCreated = true
      }

      const principal = await login(name, password)
      onAuthenticated(principal)
    } catch (err) {
      if (accountCreated) {
        setMode('login')
        setPassword('')
        setNotice('Your account was created. Please sign in to continue.')
        setError(err.message)
      } else if (err.status === 401) {
        setError('Wrong username or password.')
      } else {
        setError(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const registering = mode === 'register'

  return (
    <main className="login-screen">
      <section className="login-card" aria-labelledby="auth-title">
        <div className="login-brand">
          <span className="brand-mark">R</span>
          <div>
            <h1 id="auth-title">Voice Agents</h1>
            <p className="login-subtitle">
              {registering ? 'Create your dashboard account' : 'Sign in to the dashboard'}
            </p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={!registering}
            className={!registering ? 'active' : ''}
            onClick={() => changeMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={registering}
            className={registering ? 'active' : ''}
            onClick={() => changeMode('register')}
          >
            Register
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="auth-feedback" aria-live="polite">
            {notice && <p className="notice">{notice}</p>}
            {error && <p className="error" role="alert">{error}</p>}
          </div>

          <label>
            Username
            <input
              required
              autoFocus
              name="username"
              autoComplete="username"
              minLength={registering ? 3 : 1}
              maxLength={64}
              pattern={registering ? USERNAME_PATTERN : undefined}
              title={registering
                ? 'Use 3-64 letters, numbers, dots, underscores, or hyphens.'
                : undefined}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>

          {registering && (
            <>
              <label>
                Email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={320}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>

              <label>
                Phone number
                <input
                  required
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </label>
            </>
          )}

          <label>
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 8 : 1}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {registering && <span className="field-help">Use at least 8 characters.</span>}
          </label>

          <button type="submit" className="primary login-submit" disabled={submitting}>
            {submitting
              ? registering ? 'Creating account…' : 'Signing in…'
              : registering ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
