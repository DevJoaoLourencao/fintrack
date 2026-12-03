import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { authService } from '@/services/auth'

/**
 * Subscribes the store to Supabase auth changes.
 *
 * Mount this EXACTLY ONCE (App). It used to live inside `useAuth`, which four
 * different screens call, so the app opened four `getSession()` requests and
 * four `onAuthStateChange` subscriptions that all wrote the same state.
 */
export function useAuthListener() {
  const setUser = useAuthStore((s) => s.setUser)
  const setSession = useAuthStore((s) => s.setSession)
  const setLoading = useAuthStore((s) => s.setLoading)
  const queryClient = useQueryClient()

  useEffect(() => {
    let active = true

    authService
      .getSession()
      .then((s) => {
        if (!active) return
        setSession(s)
        setUser(s?.user ?? null)
        setLoading(false)
      })
      .catch(() => {
        // A failed session lookup must still release the loading gate, or the
        // app is stuck on the spinner forever.
        if (active) setLoading(false)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      setUser(s?.user ?? null)
      setLoading(false)
      // Drop every cached query so the next account never reads the previous
      // one's data out of memory.
      if (event === 'SIGNED_OUT') queryClient.clear()
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [setUser, setSession, setLoading, queryClient])
}

/**
 * Auth state and actions. Reads through selectors so a screen only re-renders
 * for the slice it actually uses.
 */
export function useAuth() {
  const user = useAuthStore((s) => s.user)
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const setUser = useAuthStore((s) => s.setUser)
  const setSession = useAuthStore((s) => s.setSession)
  const reset = useAuthStore((s) => s.reset)
  const queryClient = useQueryClient()

  async function signIn(email: string, password: string) {
    const result = await authService.signIn(email, password)
    setSession(result.session)
    setUser(result.session?.user ?? result.user ?? null)
    return result
  }

  async function signUp(email: string, password: string) {
    return authService.signUp(email, password)
  }

  async function signOut() {
    await authService.signOut()
    reset()
    queryClient.clear()
  }

  return {
    user,
    session,
    loading,
    signIn,
    signUp,
    resetPassword: authService.resetPassword,
    updatePassword: authService.updatePassword,
    signOut,
  }
}
