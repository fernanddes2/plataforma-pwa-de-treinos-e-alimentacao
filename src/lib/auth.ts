import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface User { id: string; email: string }
const KEY = 'vitalog-user'
const remembered = (): User | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }

/** Lembra a última conta para o app abrir sem internet, mesmo com o token vencido. Só sai com logout explícito ou sessão revogada. */
export function useAuth() {
  const [user, setUser] = useState<User | null>(remembered)
  const [ready, setReady] = useState(!supabase || !!remembered())
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    if (!supabase) return
    const apply = (u: User | null) => {
      if (u) localStorage.setItem(KEY, JSON.stringify(u)); else localStorage.removeItem(KEY)
      setUser(old => old?.id === u?.id ? old : u)
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (session) apply({ id: session.user.id, email: session.user.email ?? '' })
      else if (event === 'SIGNED_OUT') apply(null)
    })
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!data.session && !error && navigator.onLine) apply(null)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return { user, ready, recovery, endRecovery: () => setRecovery(false) }
}
