import { useState } from 'react'
import { EXERCISES, MUSCLES } from '../data/exercises'
import { create } from '../lib/db'
import { fold } from '../lib/format'
import { useRows } from '../lib/hooks'
import { SelectField, Sheet } from './kit'

export function ExercisePicker({ onPick, onClose }: { onPick: (name: string, muscle: string) => void; onClose: () => void }) {
  const custom = useRows('exercises') ?? []
  const [q, setQ] = useState(''), [muscle, setMuscle] = useState<string | null>(null), [newMuscle, setNewMuscle] = useState(MUSCLES[0])
  const words = fold(q).split(/\s+/).filter(Boolean)
  const all = [...custom, ...EXERCISES]
  const list = all.filter(e => (!muscle || e.muscle === muscle) && words.every(w => fold(e.name).includes(w)))
  const name = q.trim(), exists = all.some(e => fold(e.name) === fold(name))
  return <Sheet title="Adicionar exercício" onClose={onClose}>
    <input className="field" type="search" aria-label="Buscar exercício" placeholder="Buscar ou digitar um novo" value={q} onChange={e => setQ(e.target.value)} />
    <div className="flex gap-2 overflow-x-auto py-3 -mx-4 px-4">{MUSCLES.map(m => <button key={m} className="chip" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>{m}</button>)}</div>
    <div className="min-h-[40dvh]">
      {list.map(e => <button key={e.name} className="row" onClick={() => onPick(e.name, e.muscle)}><span className="flex-1">{e.name}</span><span className="text-soft text-sm">{e.muscle}</span></button>)}
      {name && !exists && <div className="grid gap-3 mt-3 pt-3 border-t border-line">
        <SelectField label={`Criar “${name}” em`} value={newMuscle} onChange={e => setNewMuscle(e.target.value)}>{MUSCLES.map(m => <option key={m}>{m}</option>)}</SelectField>
        <button className="btn btn-main" onClick={async () => { await create('exercises', { name, muscle: newMuscle }); onPick(name, newMuscle) }}>Criar exercício</button></div>}
    </div>
  </Sheet>
}
