import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { TextField } from '../ui/kit'

const MSG: [RegExp, string][] = [
  [/invalid login/i, 'E-mail ou senha incorretos.'],
  [/not confirmed/i, 'Confirme seu e-mail pelo link que enviamos antes de entrar.'],
  [/already registered/i, 'Já existe uma conta com este e-mail.'],
  [/signups? not allowed|signup.*disabled/i, 'A criação de contas está desativada.'],
  [/password should|weak/i, 'Senha fraca. Use ao menos 8 caracteres, com letras e números.'],
  [/rate limit|security purposes/i, 'Muitas tentativas. Aguarde alguns minutos.'],
  [/fetch|network/i, 'Sem conexão com o servidor. Verifique sua internet.'],
]
const translate = (m: string) => MSG.find(([r]) => r.test(m))?.[1] ?? `Não foi possível concluir: ${m}`
const home = () => location.origin + location.pathname

const Frame = ({ title, children }: { title: string; children: React.ReactNode }) =>
  <main className="min-h-dvh grid place-items-center p-4"><div className="w-full max-w-sm">
    <p className="text-2xl font-bold mb-8" style={{ fontStretch: '118%' }}>Vitalog</p>
    <h1 className="mb-4">{title}</h1>{children}</div></main>

export function Login() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [info, setInfo] = useState('')
  const go = (m: typeof mode) => { setMode(m); setError(''); setInfo('') }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setInfo('')
    const auth = supabase!.auth
    if (mode === 'reset') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: home() })
      if (error) setError(translate(error.message)); else setInfo('Se houver uma conta com este e-mail, você receberá um link. Abra-o neste mesmo navegador.')
    } else if (mode === 'up') {
      const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: home() } })
      if (error) setError(translate(error.message)); else if (!data.session) setInfo('Conta criada. Confirme pelo link enviado ao seu e-mail.')
    } else {
      const { error } = await auth.signInWithPassword({ email, password })
      if (error) setError(translate(error.message))
    }
    setBusy(false)
  }
  return <Frame title={{ in: 'Entrar', up: 'Criar conta', reset: 'Redefinir senha' }[mode]}>
    <form onSubmit={submit} className="grid gap-4">
      <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
      {mode !== 'reset' && <TextField label={mode === 'up' ? 'Senha (mínimo 8 caracteres)' : 'Senha'} type="password" required minLength={mode === 'up' ? 8 : undefined}
        autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} />}
      {error && <p role="alert" className="text-bad">{error}</p>}{info && <p role="status">{info}</p>}
      <button className="btn btn-main" disabled={busy}>{busy ? 'Aguarde…' : { in: 'Entrar', up: 'Criar conta', reset: 'Enviar link' }[mode]}</button>
    </form>
    <div className="flex flex-wrap gap-x-5 mt-3">
      {mode !== 'in' && <button className="min-h-11 text-accent font-semibold" onClick={() => go('in')}>Já tenho conta</button>}
      {mode !== 'up' && <button className="min-h-11 text-accent font-semibold" onClick={() => go('up')}>Criar conta</button>}
      {mode === 'in' && <button className="min-h-11 text-accent font-semibold" onClick={() => go('reset')}>Esqueci a senha</button>}
    </div>
  </Frame>
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  return <Frame title="Nova senha"><form className="grid gap-4" onSubmit={async e => {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase!.auth.updateUser({ password }); setBusy(false)
    if (error) setError(translate(error.message)); else onDone()
  }}>
    <TextField label="Senha (mínimo 8 caracteres)" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} />
    {error && <p role="alert" className="text-bad">{error}</p>}
    <button className="btn btn-main" disabled={busy}>Salvar senha</button>
  </form></Frame>
}
