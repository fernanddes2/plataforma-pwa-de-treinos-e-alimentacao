import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity as ActivityIcon, Dumbbell, Home, LineChart, UserRound, Utensils } from 'lucide-react'
import { useAuth, type User } from './lib/auth'
import { openDb, setChangeListener } from './lib/db'
import { supabase } from './lib/supabase'
import { getSyncState, startSync, subscribeSync } from './lib/sync'
import { Toaster } from './ui/kit'
import { Login, NewPassword } from './pages/Login'
import Today from './pages/Today'
import Training from './pages/Training'
import RoutineEdit from './pages/RoutineEdit'
import WorkoutPage from './pages/WorkoutPage'
import Food from './pages/Food'
import Activities from './pages/Activities'
import Progress from './pages/Progress'
import Account from './pages/Account'

export default function App() {
  const { user, ready, recovery, endRecovery } = useAuth()
  if (!ready) return null
  if (recovery) return <NewPassword onDone={endRecovery} />
  if (supabase && !user) return <Login />
  return <Shell key={user?.id ?? 'local'} user={user} />
}

const NAV = [
  { to: '/', label: 'Hoje', icon: Home }, { to: '/treinos', label: 'Treinos', icon: Dumbbell },
  { to: '/alimentacao', label: 'Alimentação', icon: Utensils }, { to: '/atividades', label: 'Atividades', icon: ActivityIcon },
  { to: '/evolucao', label: 'Evolução', icon: LineChart },
]

function SyncLabel() {
  const s = useSyncExternalStore(subscribeSync, getSyncState)
  const text = { local: 'Só neste aparelho', idle: 'Sincronizado', syncing: 'Sincronizando', offline: 'Sem internet', error: 'Falha ao sincronizar' }[s.status]
  return <span className={s.status === 'error' ? 'text-bad' : 'text-soft'}>{text}</span>
}

function Shell({ user }: { user: User | null }) {
  // O banco precisa estar aberto antes de as páginas fazerem a primeira leitura.
  const local = useMemo(() => openDb(supabase ? user!.id : null), [user?.id])
  useEffect(() => {
    if (!supabase || !user) return
    const sync = startSync(supabase, local, user.id)
    setChangeListener(() => sync.schedule())
    return () => { setChangeListener(() => {}); sync.stop() }
  }, [local, user?.id])
  const { pathname } = useLocation()
  useEffect(() => { scrollTo(0, 0) }, [pathname])

  return <div className="md:grid md:grid-cols-[220px_1fr] min-h-dvh">
    <nav aria-label="Principal" className="fixed z-30 bottom-0 inset-x-0 bg-card border-t border-line flex md:sticky md:top-0 md:h-dvh md:flex-col md:border-t-0 md:border-r md:p-3 md:gap-1" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="hidden md:block px-3 py-4 text-xl font-bold" style={{ fontStretch: '118%' }}>Vitalog</div>
      {NAV.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
        `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-15 text-[11px] rounded-xl md:flex-none md:flex-row md:justify-start md:gap-3 md:px-3 md:min-h-11 md:text-base ${isActive ? 'text-accent font-semibold md:bg-tint' : 'text-soft'}`}>
        <Icon size={21} aria-hidden /><span>{label}</span></NavLink>)}
    </nav>
    <div className="min-w-0">
      <div className="flex items-center justify-end gap-1 px-4 pt-2 text-sm max-w-5xl mx-auto" style={{ paddingTop: 'max(8px, env(safe-area-inset-top))' }}>
        <SyncLabel /><NavLink to="/conta" className="icon-btn" aria-label="Perfil e conta"><UserRound size={20} /></NavLink>
      </div>
      <main className="px-4 pb-40 md:pb-16 max-w-5xl mx-auto">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/treinos" element={<Training />} />
          <Route path="/treinos/ficha/:id" element={<RoutineEdit />} />
          <Route path="/treinos/sessao/:id" element={<WorkoutPage />} />
          <Route path="/alimentacao" element={<Food />} />
          <Route path="/atividades" element={<Activities />} />
          <Route path="/evolucao" element={<Progress />} />
          <Route path="/conta" element={<Account user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
    <Toaster />
  </div>
}
