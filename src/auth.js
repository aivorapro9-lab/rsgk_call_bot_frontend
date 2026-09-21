// The dashboard login, kept in the browser until logout. The password is kept
// too, not just the role: there is no session on the server, so anything that
// needs a role (deleting a call) sends the credentials again and is re-checked
// there. The role stored here only decides what the screen shows.

const STORAGE_KEY = 'rsgk_auth'

export const ROLE_LABELS = { super_admin: 'Super admin', admin: 'Admin' }

export const isSuperAdmin = (auth) => auth?.role === 'super_admin'

// localStorage throws outright in some private-browsing modes and when site data
// is blocked. Every access is guarded so that means "not logged in", not a crash.
export function loadAuth() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
    const valid =
      stored &&
      typeof stored.username === 'string' &&
      typeof stored.password === 'string' &&
      stored.role in ROLE_LABELS
    return valid ? stored : null
  } catch {
    return null
  }
}

export function saveAuth(auth) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
  } catch {
    // Still logged in for this visit; it just won't survive a reload.
  }
}

export function clearAuth() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing stored that could be cleared.
  }
}
