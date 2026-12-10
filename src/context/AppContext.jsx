import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import i18n from '../i18n'
import { api, apiEnabled, refreshSession, setAccessToken } from '../lib/api'
import { adaptUser } from '../lib/adapt'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/notifications'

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
  // Notifications. The prototype shows sample ones (the page holds them); a real account loads its own
  // from the API, refreshed on every page change and every minute while the tab is open.
  const [notifs, setNotifs] = useState([])
  const [unreadIds, setUnreadIds] = useState(apiEnabled ? [] : ['n1', 'n2'])
  const refreshNotifications = useCallback(async () => {
    if (!apiEnabled) return
    try {
      const { notifications } = await listNotifications()
      setNotifs(notifications)
      setUnreadIds(notifications.filter((n) => !n.read).map((n) => n.id))
    } catch { /* keep what we have; the next refresh tries again */ }
  }, [])
  const markRead = useCallback((id) => {
    setUnreadIds((ids) => ids.filter((x) => x !== id))
    if (apiEnabled) markNotificationRead(id).catch(() => {})
  }, [])
  const markAllRead = useCallback(() => {
    setUnreadIds([])
    if (apiEnabled) markAllNotificationsRead().catch(() => {})
  }, [])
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

  const { pathname } = useLocation()
   useEffect(() => {
    // The prototype keeps its sample unread count while you move between pages
    if (!apiEnabled) return
    if (!user) { setNotifs([]); setUnreadIds([]); return }
    refreshNotifications()
  }, [user?.email, pathname, refreshNotifications]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!apiEnabled || !user) return
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') refreshNotifications() }, 60000)
    return () => window.clearInterval(id)
  }, [user, refreshNotifications])

  // Stay logged in across reloads: the refresh cookie gives us a new access token
  useEffect(() => {
    if (!apiEnabled) return
    refreshSession().then(signIn).catch(() => {}).finally(() => setSession('ready'))
  }, [signIn])

  return (
    <AppContext.Provider value={{ mode, setMode, user, setUser: (u) => setUser(adaptUser(u)), signIn, signOut, session, toast, notify, clearToast: () => setToast(null), unread: unreadIds.length, unreadIds, markRead, markAllRead, notifs, refreshNotifications }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
