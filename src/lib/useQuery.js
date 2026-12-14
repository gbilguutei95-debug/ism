import { useEffect, useState } from 'react'
import { isConfigured } from './supabaseClient'

const NOT_CONFIGURED = 'Supabase тохируулагдаагүй байна (.env файлыг шалгана уу).'

// Нэг удаагийн async ачаалалт: { data, loading, error }
export function useQuery(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: isConfigured, error: isConfigured ? null : NOT_CONFIGURED })
  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    // fn() дотор синхрон алдаа гарсан ч апп бүхэлдээ унахгүй
    Promise.resolve()
      .then(fn)
      .then(({ data, error }) => {
        if (!alive) return
        setState({ data: data ?? null, loading: false, error: error?.message ?? null })
      })
      .catch((e) => alive && setState({ data: null, loading: false, error: e.message }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
