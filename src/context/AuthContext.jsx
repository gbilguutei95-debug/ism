import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileFor, setProfileFor] = useState(null) // аль хэрэглэгчийн profile ачаалагдсан
  const [loading, setLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id
  const loadProfile = () => {
    if (!supabase || !userId) { setProfile(null); setProfileFor(null); return Promise.resolve() }
    return supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      .then(({ data }) => { setProfile(data); setProfileFor(userId) })
  }
  useEffect(() => { loadProfile() }, [userId])

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    isAdmin: profile?.role === 'admin',
    // session ирсэн ч profile хараахан ачаалагдаагүй үед админ хуудас "эрхгүй" гэж буруу харуулахгүй
    loading: loading || (Boolean(userId) && profileFor !== userId),
    refreshProfile: loadProfile,
    signUp: (email, password, display_name) =>
      supabase?.auth.signUp({ email, password, options: { data: { display_name } } }),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
