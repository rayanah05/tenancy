import { useCallback, useEffect, useState } from 'react'

// Loads data for a screen and re-renders when it arrives. reload() fetches again.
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
  return { ...state, reload }
}
