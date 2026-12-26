import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRows } from '../lib/hooks'
import { num, shortDate } from '../lib/format'
import { exerciseHistory } from '../lib/training'
import { LineChart } from '../ui/charts'
import { Empty, SelectField } from '../ui/kit'

export default function Progress() {
  const workouts = useRows('workouts'), daily = useRows('daily')
  const [ex, setEx] = useState('')
  if (!workouts || !daily) return null
  const done = workouts.filter(w => w.finished_at).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const names = [...new Set(done.flatMap(w => w.entries.map(e => e.exercise)))]
  const cur = names.includes(ex) ? ex : names[0]
  const hist = cur ? exerciseHistory(cur, workouts) : []
  const weights = daily.filter(d => d.weight_kg).sort((a, b) => a.id.localeCompare(b.id)).map(d => ({ date: d.id, value: d.weight_kg! }))
  return <div className="grid gap-4"><h1>Evolução</h1><div className="grid gap-4 md:grid-cols-2 items-start">
    <section className="card"><h2 className="mb-2">Carga por exercício</h2>
      {!cur ? <Empty action={<Link className="btn" to="/treinos">Ir para treinos</Link>}>Conclua um treino para acompanhar suas cargas.</Empty> : <>
        <SelectField label="Exercício" value={cur} onChange={e => setEx(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</SelectField>
        <p className="text-soft text-sm mt-4">Maior carga de cada treino</p>
        <LineChart key={cur} data={hist.map(h => ({ date: h.date, value: h.load }))} unit="kg" label={`Carga em ${cur}`} />
        {[...hist].reverse().slice(0, 8).map(h => <Link key={h.id} to={`/treinos/sessao/${h.id}`} className="row"><span className="text-soft w-12">{shortDate(h.date)}</span><span className="flex-1">{h.sets.map(s => `${num(s.load, 2)}×${num(s.reps)}`).join(', ')}</span></Link>)}
      </>}</section>
    <section className="card"><h2 className="mb-2">Peso corporal</h2>{!weights.length ? <Empty action={<Link className="btn" to="/">Registrar peso</Link>}>Registre seu peso na tela Hoje, de preferência no mesmo horário.</Empty> : <LineChart data={weights} unit="kg" label="Peso corporal" />}</section>
  </div></div>
}
