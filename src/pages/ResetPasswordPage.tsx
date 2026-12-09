import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/stores/toastStore'
import { useAuth } from '@/hooks/useAuth'
import { AuthShell } from '@/components/ui/AuthShell'
import { Button } from '@/components/ui/Button'
import { Field, FieldGroup, Input } from '@/components/ui/Form'

export function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)
  // Read once at mount from the URL hash — this is render-time derivable data,
  // not something to resync in an effect.
  const [linkError] = useState<string | null>(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    if (!hash.get('error')) return null
    return hash.get('error_description')?.replace(/\+/g, ' ') ?? 'Link inválido ou expirado.'
  })
  const navigate = useNavigate()
  const { toast } = useToast()
  const { updatePassword, signOut } = useAuth()

  useEffect(() => {
    // Supabase processes the recovery token from the URL hash automatically
    // (detectSessionInUrl); this only subscribes to the outcome.
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setReady(true)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      toast({
        title: 'As senhas não coincidem',
        description: 'Digite a mesma senha nos dois campos.',
        variant: 'destructive',
      })
      return
    }
    setLoading(true)
    try {
      await updatePassword(password)
      toast({ title: 'Senha redefinida', description: 'Faça login com sua nova senha.' })
      await signOut()
      navigate('/login')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido'
      toast({ title: 'Não foi possível redefinir', description: message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  if (linkError) {
    return (
      <AuthShell title="Link expirado" subtitle={linkError}>
        <Button size="lg" block onClick={() => navigate('/login')}>
          Voltar ao login
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Nova senha"
      subtitle="Defina uma nova senha para sua conta"
      footer={
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="font-medium text-primary hover:text-primary/80"
        >
          Voltar ao login
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FieldGroup footer={!ready ? 'Verificando o link de recuperação…' : undefined}>
          <Field label="Nova senha">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="••••••••"
            />
          </Field>
          <Field label="Confirmar">
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="••••••••"
            />
          </Field>
        </FieldGroup>

        <Button type="submit" size="lg" block loading={loading} disabled={!ready}>
          Redefinir senha
        </Button>
      </form>
    </AuthShell>
  )
}
