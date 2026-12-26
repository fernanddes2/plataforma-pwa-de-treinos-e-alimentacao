import { Link, useNavigate } from 'react-router-dom'
import { Play } from 'lucide-react'
import { create, saveDaily } from '../lib/db'
import { dayBurn, sumMacros } from '../lib/energy'
import { addDays, num } from '../lib/format'
import { useProfile, useRows } from '../lib/hooks'
import { startFrom } from '../lib/training'
import { BalanceChart } from '../ui/charts'
import { DayNav, useDay } from '../ui/DayNav'
import { NumField } from '../ui/kit'

export default function Today() {
  const { date, setDate, isToday } = useDay()
  const nav = useNavigate()
  const profile = useProfile(), daily = useRows('daily'), acts = useRows('activities'), workouts = useRows('workouts'), logs = useRows('food_logs'), routines = useRows('routines')
  if (profile === undefined || !daily || !acts || !workouts || !logs || !routines) return null

  const burnOf = (d: string) => dayBurn(d, profile ?? undefined, daily, acts, workouts)
  const eatenOf = (d: string) => { const l = logs.filter(x => x.date === d); return l.length ? sumMacros(l) : null }
  const burn = burnOf(date), eaten = eatenOf(date), food = eaten ?? sumMacros([])
  const today = daily.find(d => d.id === date)
  const bal = burn && eaten ? Math.round(eaten.kcal - burn.total) : null
  // Antes do primeiro registro não há o que comparar.
  const first = [...logs, ...acts, ...workouts].map(x => x.date).concat(daily.map(d => d.id)).sort()[0] ?? date
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map(d => ({ date: d, eaten: eatenOf(d)?.kcal ?? null, burned: d < first ? null : burnOf(d)?.total ?? null }))
  const active = workouts.filter(w => !w.finished_at).sort((a, b) => b.started_at.localeCompare(a.started_at))[0]
  const sorted = [...routines].sort((a, b) => a.position - b.position)
  // Próxima ficha do rodízio: a seguinte à última treinada.
  const last = workouts.filter(w => w.finished_at && w.routine_id).sort((a, b) => b.started_at.localeCompare(a.started_at))[0]
  const next = sorted.length ? sorted[(sorted.findIndex(r => r.id === last?.routine_id) + 1) % sorted.length] : null
  const begin = async () => nav(`/treinos/sessao/${await create('workouts', startFrom(next, workouts))}`)

  return <div className="grid gap-4">
    <DayNav date={date} setDate={setDate} />
    <div className="grid gap-4 md:grid-cols-[1.35fr_1fr] items-start">
      <section className="card" aria-label="Saldo calórico">
        {!burn ? <div className="grid gap-3 justify-items-start">
          <h2>Complete seu perfil para ver o saldo</h2>
          <p className="text-soft">Sexo, nascimento, altura e peso são usados para estimar quanto você gasta por dia.</p>
          <Link className="btn btn-main" to="/conta">Preencher perfil</Link>
        </div> : <>
          <p className="text-soft">{isToday ? 'Saldo previsto para o fim do dia' : 'Saldo do dia'}</p>
          {bal == null ? <p className="text-2xl font-semibold my-2">Registre uma refeição para calcular</p>
            : <p className="my-1 leading-none"><span className="text-6xl font-bold tracking-tight" style={{ fontStretch: '116%' }}>{bal > 0 ? '+' : bal < 0 ? '−' : ''}{num(Math.abs(bal))}</span> <span className="text-soft text-lg">kcal</span></p>}
          {bal != null && <p className="mb-4">{bal < 0 ? 'Déficit: gasto maior que a ingestão.' : bal > 0 ? 'Superávit: ingestão maior que o gasto.' : 'Em equilíbrio.'}</p>}
          <Bars eaten={food.kcal} burn={burn} />
        </>}
      </section>
      <section className="card grid gap-3" aria-label="Refeições">
        <div className="flex items-center justify-between"><h2>Refeições</h2><Link className="btn" to={`/alimentacao?dia=${date}`}>Registrar</Link></div>
        <Meter label="Calorias" value={food.kcal} goal={profile?.goal_kcal} unit="kcal" />
        <Meter label="Proteína" value={food.protein} goal={profile?.goal_protein} unit="g" />
        <Meter label="Carboidrato" value={food.carbs} goal={profile?.goal_carbs} unit="g" />
        <Meter label="Gordura" value={food.fat} goal={profile?.goal_fat} unit="g" />
      </section>
    </div>
    <div className="grid gap-4 md:grid-cols-[1fr_1.35fr] items-start">
      <div className="grid gap-4">
        {isToday && <section className="card flex items-center gap-3">
          <div className="flex-1 min-w-0"><p className="text-soft text-sm">{active ? 'Em andamento' : 'Próximo treino'}</p><h2 className="truncate">{active?.name ?? next?.name ?? 'Nenhuma ficha criada'}</h2></div>
          {active ? <Link className="btn btn-main" to={`/treinos/sessao/${active.id}`}>Continuar</Link>
            : next ? <button className="btn btn-main" onClick={begin}><Play size={18} />Iniciar</button>
              : <Link className="btn btn-main" to="/treinos">Criar ficha</Link>}
        </section>}
        <section className="card grid grid-cols-2 gap-3" key={date}>
          <NumField label="Passos" value={today?.steps ?? null} onChange={n => saveDaily(date, { steps: n == null ? null : Math.round(n) })} />
          <NumField label="Peso" unit="kg" value={today?.weight_kg ?? null} onChange={n => saveDaily(date, { weight_kg: n || null })} />
        </section>
      </div>
      <section className="card"><h2 className="mb-2">Últimos 7 dias</h2><BalanceChart data={week} /></section>
    </div>
  </div>
}

function Bars({ eaten, burn }: { eaten: number; burn: { rest: number; training: number; steps: number; total: number } }) {
  const max = Math.max(eaten, burn.total)
  const Row = ({ label, v, c }: { label: string; v: number; c: string }) => <div>
    <div className="flex justify-between"><span>{label}</span><b>{num(v)}</b></div>
    <div className="h-3 mt-1"><div className="h-full rounded-r-[4px]" style={{ width: `${max ? v / max * 100 : 0}%`, background: c }} /></div></div>
  return <div className="grid gap-2">
    <Row label="Ingeridas" v={eaten} c="var(--eat)" /><Row label="Gastas (estimativa)" v={burn.total} c="var(--burn)" />
    <p className="text-soft text-sm">Dia a dia {num(burn.rest)} + exercícios {num(burn.training)} + passos extras {num(burn.steps)}</p>
  </div>
}

function Meter({ label, value, goal, unit }: { label: string; value: number; goal?: number | null; unit: string }) {
  return <div><div className="flex justify-between gap-2"><span className="text-soft">{label}</span><span><b>{num(value)}</b>{goal ? ` de ${num(goal)}` : ''} {unit}</span></div>
    {!!goal && <div className="h-1.5 mt-1 rounded-full bg-fill overflow-hidden"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, value / goal * 100)}%` }} /></div>}</div>
}
