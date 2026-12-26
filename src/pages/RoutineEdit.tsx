import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { patch, remove, restore } from '../lib/db'
import { useRow } from '../lib/hooks'
import type { Routine, RoutineItem } from '../lib/types'
import { ExercisePicker } from '../ui/ExercisePicker'
import { Empty, NumField, TextField, toast } from '../ui/kit'

export default function RoutineEdit() {
  const { id } = useParams(), nav = useNavigate()
  const r = useRow('routines', id)
  const [picking, setPicking] = useState(false)
  if (r === undefined) return null
  if (!r) return <Empty>Esta ficha não existe mais.</Empty>
  const items = (fn: (l: RoutineItem[]) => RoutineItem[]) => patch('routines', r.id, x => ({ items: fn(x.items) }))
  const edit = (key: string, c: Partial<RoutineItem>) => items(l => l.map(i => i.key === key ? { ...i, ...c } : i))
  const move = (n: number, by: number) => items(l => { const c = [...l], [x] = c.splice(n, 1); c.splice(n + by, 0, x); return c })
  return <div className="grid gap-4 max-w-2xl">
    <div className="flex items-center gap-1 -ml-2"><button className="icon-btn" aria-label="Voltar aos treinos" onClick={() => nav('/treinos')}><ArrowLeft /></button><h1 className="flex-1">Editar ficha</h1>
      <button className="icon-btn" aria-label="Excluir ficha" onClick={() => { void remove('routines', r.id); toast('Ficha excluída', () => void restore('routines', r.id)); nav('/treinos') }}><Trash2 size={20} /></button></div>
    <NameField r={r} />
    {!r.items.length && <Empty>Adicione o primeiro exercício. As alterações são salvas automaticamente.</Empty>}
    {r.items.map((it, n) => <section key={it.key} className="card grid gap-3">
      <div className="flex items-center"><div className="flex-1 min-w-0"><h2 className="truncate">{it.exercise}</h2><p className="text-soft text-sm">{it.muscle}</p></div>
        <button className="icon-btn disabled:opacity-30" disabled={!n} aria-label={`Subir ${it.exercise}`} onClick={() => move(n, -1)}><ArrowUp size={18} /></button>
        <button className="icon-btn disabled:opacity-30" disabled={n === r.items.length - 1} aria-label={`Descer ${it.exercise}`} onClick={() => move(n, 1)}><ArrowDown size={18} /></button>
        <button className="icon-btn" aria-label={`Remover ${it.exercise}`} onClick={() => { void items(l => l.filter(i => i.key !== it.key)); toast('Exercício removido', () => void items(l => [...l.slice(0, n), it, ...l.slice(n)])) }}><Trash2 size={18} /></button></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <NumField label="Séries" value={it.sets} onChange={v => v && edit(it.key, { sets: Math.min(20, Math.max(1, Math.round(v))) })} />
        <TextField label="Repetições" value={it.reps} placeholder="8-12" onChange={e => edit(it.key, { reps: e.target.value })} />
        <NumField label="Carga" unit="kg" value={it.load} onChange={v => edit(it.key, { load: v })} />
        <NumField label="Descanso" unit="s" value={it.rest} onChange={v => edit(it.key, { rest: Math.round(v ?? 0) })} />
      </div></section>)}
    <button className="btn btn-main" onClick={() => setPicking(true)}><Plus size={18} />Adicionar exercício</button>
    {picking && <ExercisePicker onClose={() => setPicking(false)} onPick={(exercise, muscle) => { setPicking(false); void items(l => [...l, { key: crypto.randomUUID(), exercise, muscle, sets: 3, reps: '8-12', load: null, rest: 90 }]) }} />}
  </div>
}

function NameField({ r }: { r: Routine }) {
  const [name, setName] = useState(r.name)
  useEffect(() => { if (r.name !== name.trim()) setName(r.name) }, [r.name])
  return <TextField label="Nome da ficha" value={name} onBlur={() => !name.trim() && setName(r.name)} onChange={e => { setName(e.target.value); if (e.target.value.trim()) void patch('routines', r.id, { name: e.target.value.trim() }) }} />
}
