import { useCallback, useEffect, useState } from 'react'

// Loads data for a screen and re-renders when it arrives. reload() fetches again.
// Coming back to the page (its tab or window) also fetches again, quietly, so a change made
// elsewhere (by the other side of the lease) shows without reloading the page.
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps)
  const reload = useCallback(() => {
    let live = true
    setState((s) => ({ ...s, loading: true }))
    Promise.resolve(load())
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((error) => live && setState({ data: null, error, loading: false }))
    return () => { live = false }
  }, [load])
  useEffect(() => reload(), [reload])

  // The quiet refresh: the page keeps what it shows until new data arrives, and a failed refresh keeps
  // the old data. At most one refresh every 2 seconds, however often the window is switched.
  useEffect(() => {
    let live = true
    let last = Date.now()
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 2000) return
      last = Date.now()
      Promise.resolve(load())
        .then((data) => { if (live && data != null) setState({ data, error: null, loading: false }) })
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [load])

  return { ...state, reload }
}