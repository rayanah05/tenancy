// Talks to the Tenancy API. The access token lives only in memory; the refresh token is an
// httpOnly cookie the browser sends to /api/auth/refresh by itself.
// When VITE_API_URL is not set, the app runs on the sample data in data/mock.js (the prototype).
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const apiEnabled = Boolean(BASE)

let accessToken = null
export const setAccessToken = (t) => { accessToken = t }

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || 'Something went wrong. Please try again.')
    this.status = status
    this.code = body?.error?.code
    this.details = body?.error?.details || {}
  }
}

async function raw(path, { method = 'GET', body } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  let res
  try {
    res = await fetch(BASE + path, { method, headers, credentials: 'include', body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, { error: { code: 'offline', message: 'Cannot reach the server. Check your connection and try again.' } })
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

let refreshing = null
export async function refreshSession() {
  refreshing ||= raw('/api/auth/refresh', { method: 'POST' }).finally(() => { refreshing = null })
  const data = await refreshing
  setAccessToken(data.accessToken)
  return data
}

// Every call: if the access token expired, renew it once and try again
export async function api(path, opts) {
  try {
    return await raw(path, opts)
  } catch (err) {
    if (err.status !== 401 || path.startsWith('/api/auth/')) throw err
    await refreshSession()
    return raw(path, opts)
  }
}
