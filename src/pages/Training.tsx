import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Pencil, Play, Plus } from 'lucide-react'
import { create } from '../lib/db'
import { dayLabel, num } from '../lib/format'
import { useRows } from '../lib/hooks'
import { doneSets, setsLabel, startFrom, volume } from '../lib/training'
import { workoutMinutes } from '../lib/energy'
import type { Routine } from '../lib/types'
import { Empty } from '../ui/kit'

export default function Training() {
  const nav = useNavigate()
  const routines = useRows('routines'), workouts = useRows('workouts')
  if (!routines || !workouts) return null
  const active = workouts.find(w => !w.finished_at)
  const past = workouts.filter(w => w.finished_at).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const newRoutine = async () => nav(`/treinos/ficha/${await create('routines', { name: `Treino ${String.fromCharCode(65 + routines.length % 26)}`, notes: null, position: Math.max(-1, ...routines.map(r => r.position)) + 1, items: [] })}`)
  const begin = async (r: Routine | null) => nav(`/treinos/sessao/${active ? active.id : await create('workouts', startFrom(r, workouts))}`)
  return <div className="grid gap-4">
    <div className="flex items-center justify-between gap-2"><h1>Treinos</h1><button className="btn" onClick={newRoutine}><Plus size={18} />Nova ficha</button></div>
    {active && <Link className="card flex items-center gap-3 bg-tint!" to={`/treinos/sessao/${active.id}`}><span className="flex-1"><b>{active.name}</b> em andamento</span><span className="font-semibold text-accent">Continuar</span></Link>}
    {!routines.length ? <div className="card"><h2>Suas fichas</h2><Empty>Crie uma ficha com exercícios, séries, repetições, carga e descanso. Ao treinar, o app já traz as cargas da última vez.</Empty></div>
      : <div className="grid gap-3 sm:grid-cols-2">{[...routines].sort((a, b) => a.position - b.position).map(r => <section key={r.id} className="card flex flex-col gap-3">
        <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><h2 className="truncate">{r.name}</h2>
          <p className="text-soft text-sm line-clamp-2">{r.items.length ? r.items.map(i => i.exercise).join(', ') : 'Sem exercícios ainda'}</p></div>
          <Link className="icon-btn -mt-2 -mr-2" to={`/treinos/ficha/${r.id}`} aria-label={`Editar ${r.name}`}><Pencil size={18} /></Link></div>
        {!active && <button className="btn btn-main mt-auto" disabled={!r.items.length} onClick={() => begin(r)}><Play size={18} />Iniciar</button>}
      </section>)}</div>}
    {!active && <button className="btn justify-self-start" onClick={() => begin(null)}>Treinar sem ficha</button>}
    <section className="card"><h2>Histórico</h2>
      {!past.length ? <Empty>Os treinos concluídos aparecem aqui.</Empty> : past.slice(0, 60).map(w => <Link key={w.id} className="row" to={`/treinos/sessao/${w.id}`}>
        <span className="flex-1 min-w-0"><b className="block truncate font-semibold">{w.name}</b><span className="text-soft text-sm">{dayLabel(w.date)}, {num(workoutMinutes(w))} min, {setsLabel(doneSets(w))}, {num(volume(w))} kg no total</span></span><ChevronRight size={18} className="text-soft" /></Link>)}
    </section>
  </div>
}
