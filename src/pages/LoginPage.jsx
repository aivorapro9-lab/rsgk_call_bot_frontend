import { useEffect, useState } from 'react'
import {
  fetchAuthProviders,
  googleSignInUrl,
  login,
  register,
} from '../api'

const USERNAME_PATTERN = '[A-Za-z0-9][A-Za-z0-9._-]{2,63}'
const GOOGLE_AUTH_ERRORS = {
  google_access_denied: 'Google sign-in was cancelled. No permissions were saved.',
  google_email_conflict: 'An account already uses this email. Sign in with your existing username and password.',
  google_state_expired: 'The Google sign-in request expired. Please try again.',
  google_state_invalid: 'The Google sign-in request could not be verified. Please try again.',
  google_code_missing: 'Google did not return a sign-in code. Please try again.',
  calendar_permission_missing: 'Google Calendar permission is required. Please try again and approve every Calendar permission.',
  google_account_already_connected: 'That Google account is already connected to another RSGK account.',
  google_offline_access_missing: 'Google did not grant the offline Calendar access required for appointment synchronization. Please try again.',
  google_verification_failed: 'Google sign-in could not be verified. Please try again.',
  account_disabled: 'This account has been disabled. Contact an administrator.',
  google_failed: 'Google sign-in was not completed. Please try again.',
}

export default function LoginPage({ onAuthenticated, initialMessage = '' }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(initialMessage)
  const [submitting, setSubmitting] = useState(false)
  const [googleEnabled, setGoogleEnabled] = useState(false)
  const [googleSubmitting, setGoogleSubmitting] = useState(false)

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search)
    const authError = parameters.get('auth_error')
    if (authError) {
      setError(GOOGLE_AUTH_ERRORS[authError] || 'Google sign-in failed. Please try again.')
      parameters.delete('auth_error')
      const query = parameters.toString()
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
    } else {
      setNotice(initialMessage)
    }
  }, [initialMessage])

  useEffect(() => {
    let cancelled = false
    fetchAuthProviders()
      .then((providers) => {
        if (!cancelled) setGoogleEnabled(providers?.google?.enabled === true)
      })
      .catch(() => {
        if (!cancelled) setGoogleEnabled(false)
      })
    return () => { cancelled = true }
  }, [])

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

  const beginGoogleSignIn = () => {
    if (submitting || googleSubmitting) return
    setError('')
    setNotice('')
    setGoogleSubmitting(true)
    window.location.assign(googleSignInUrl())
  }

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

        {googleEnabled && (
          <>
            <button
              type="button"
              className="google-signin"
              onClick={beginGoogleSignIn}
              disabled={submitting || googleSubmitting}
            >
              <span className="google-mark" aria-hidden="true">G</span>
              {googleSubmitting ? 'Opening Google…' : 'Continue with Google'}
            </button>
            <p className="google-consent-note">
              Google Sign-In also connects Calendar for appointment scheduling.
            </p>
            <div className="auth-divider" aria-hidden="true"><span>or</span></div>
          </>
        )}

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
