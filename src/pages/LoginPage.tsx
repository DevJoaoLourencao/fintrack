import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '@/stores/toastStore'
import { useAuth } from '@/hooks/useAuth'
import { AuthShell } from '@/components/ui/AuthShell'
import { Button } from '@/components/ui/Button'
import { Field, FieldGroup, Input } from '@/components/ui/Form'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

type Mode = 'login' | 'signup' | 'forgot'

const SUBTITLES: Record<Mode, string> = {
  login: 'Bem-vindo de volta',
  signup: 'Crie sua conta gratuitamente',
  forgot: 'Recupere o acesso à sua conta',
}

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { toast } = useToast()
  const { signIn, signUp, resetPassword } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else if (mode === 'forgot') {
        await resetPassword(email)
        toast({
          title: 'E-mail enviado',
          description: 'Verifique sua caixa de entrada para redefinir a senha.',
        })
        setMode('login')
        return
      } else {
        await signUp(email, password)
        toast({
          title: 'Conta criada',
          description: 'Verifique seu e-mail para confirmar o cadastro.',
        })
        setMode('login')
        return
      }
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido'
      toast({ title: 'Não foi possível entrar', description: message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="fintrack"
      subtitle={SUBTITLES[mode]}
      footer={
        mode === 'login' ? (
          <>
            Não tem conta?{' '}
            <button
              type="button"
              onClick={() => setMode('signup')}
              className="font-medium text-primary hover:text-primary/80"
            >
              Criar conta
            </button>
          </>
        ) : (
          <>
            {mode === 'forgot' ? 'Lembrou a senha?' : 'Já tem conta?'}{' '}
            <button
              type="button"
              onClick={() => setMode('login')}
              className="font-medium text-primary hover:text-primary/80"
            >
              Entrar
            </button>
          </>
        )
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {mode !== 'forgot' && (
          <SegmentedControl
            aria-label="Entrar ou cadastrar"
            value={mode}
            onChange={setMode}
            segments={[
              { value: 'login', label: 'Entrar' },
              { value: 'signup', label: 'Cadastrar' },
            ]}
          />
        )}

        <FieldGroup
          footer={
            mode === 'forgot'
              ? 'Enviaremos um link para redefinir sua senha neste endereço.'
              : undefined
          }
        >
          <Field label="E-mail">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="seu@email.com"
            />
          </Field>

          {mode !== 'forgot' && (
            <Field label="Senha">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
              />
            </Field>
          )}
        </FieldGroup>

        <Button type="submit" size="lg" block loading={loading}>
          {mode === 'login' ? 'Entrar' : mode === 'forgot' ? 'Enviar link' : 'Criar conta'}
        </Button>

        {mode === 'login' && (
          <Button type="button" variant="plain" size="sm" onClick={() => setMode('forgot')}>
            Esqueceu a senha?
          </Button>
        )}
      </form>
    </AuthShell>
  )
}
