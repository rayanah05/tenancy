import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import i18n from '../i18n'
import { api, apiEnabled, refreshSession, setAccessToken } from '../lib/api'
import { adaptUser } from '../lib/adapt'

// Holds the signed-in user and the current mode (landlord or tenant).
// One account can be both, so the mode is just a view switch.
const AppContext = createContext(null)

const SAMPLE_USER = adaptUser({ name: 'Khalid Al-Mannai', email: 'khalid@email.com', phone: '+973 3300 0000', reminders: true, whatsappReminders: false, remindDays: 3, startMode: 'landlord', bankIban: '', bankName: '', avatar: '', lastLoginAt: new Date().toISOString(), lastLoginAgent: 'Chrome on Windows' })

export function AppProvider({ children }) {
  const [mode, setMode] = useState('landlord')
  const [user, setUser] = useState(apiEnabled ? null : SAMPLE_USER)
  // 'loading' while we check for an existing session on first load
  const [session, setSession] = useState(apiEnabled ? 'loading' : 'ready')
  const [toast, setToast] = useState(null)
  // Unread notifications. The prototype shows two sample ones; a real account starts at zero
  // until the notifications module is connected. Opening one marks it read and the count goes down.
  const [unreadIds, setUnreadIds] = useState(apiEnabled ? [] : ['n1', 'n2'])
  const markRead = useCallback((id) => setUnreadIds((ids) => ids.filter((x) => x !== id)), [])
  const markAllRead = useCallback(() => setUnreadIds([]), [])
  const notify = (message) => {
    setToast(message)
    window.clearTimeout(notify.t)
    notify.t = window.setTimeout(() => setToast(null), 4000)
  }

  // Called after login, verify-email and any profile change
  const signIn = useCallback(({ user: u, accessToken }) => {
    if (accessToken) setAccessToken(accessToken)
    setUser(adaptUser(u))
    if (u.language && u.language !== i18n.language) i18n.changeLanguage(u.language)
  }, [])

  const signOut = useCallback(async () => {
    if (apiEnabled) await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
    setAccessToken(null)
    setUser(apiEnabled ? null : SAMPLE_USER)
  }, [])

  // Stay logged in across reloads: the refresh cookie gives us a new access token
  useEffect(() => {
    if (!apiEnabled) return
    refreshSession().then(signIn).catch(() => {}).finally(() => setSession('ready'))
  }, [signIn])

  return (
    <AppContext.Provider value={{ mode, setMode, user, setUser: (u) => setUser(adaptUser(u)), signIn, signOut, session, toast, notify, clearToast: () => setToast(null), unread: unreadIds.length, unreadIds, markRead, markAllRead }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
