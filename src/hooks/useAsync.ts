import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import { isAbort } from '../api/client'

export interface AsyncState<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  /** Re-run the loader. Keeps the current data on screen while reloading. */
  reload: () => void
  setData: (updater: T | ((current: T | undefined) => T | undefined)) => void
}

/**
 * Runs `loader` on mount and whenever `deps` change. The previous request is
 * aborted, and late responses from superseded requests are dropped.
 */
export function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined)
  const [error, setError] = useState<unknown>(undefined)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (!active) return
        setDataState(result)
        setError(undefined)
        setLoading(false)
      })
      .catch((err) => {
        if (!active || isAbort(err)) return
        setError(err)
        setLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((n) => n + 1), [])
  const setData = useCallback((updater: T | ((current: T | undefined) => T | undefined)) => {
    setDataState((current) =>
      typeof updater === 'function' ? (updater as (c: T | undefined) => T | undefined)(current) : updater,
    )
  }, [])

  return { data, error, loading, reload, setData }
}
