import { useState } from 'react'
import { Plus } from 'lucide-react'
import { create, patch, remove, restore } from '../lib/db'
import { ACTIVITY_TYPES, activityKcal, activityType, weightOn } from '../lib/energy'
import { addDays, dayLabel, isoDate, num } from '../lib/format'
import { useProfile, useRows } from '../lib/hooks'
import type { Activity } from '../lib/types'
import { Empty, NumField, SelectField, Sheet, TextField, toast } from '../ui/kit'

export default function Activities() {
  const acts = useRows('activities'), daily = useRows('daily'), profile = useProfile()
  const [form, setForm] = useState<Activity | 'new' | null>(null)
  if (!acts || !daily || profile === undefined) return null
  const from = addDays(isoDate(), -6), week = acts.filter(a => a.date >= from)
  const kcal = (a: Activity) => { const kg = weightOn(a.date, profile ?? undefined, daily); return a.kcal ?? (kg ? activityKcal(a, kg) : null) }
  const sum = (f: (a: Activity) => number | null) => week.reduce((s, a) => s + (f(a) ?? 0), 0)
  return <div className="grid gap-4 max-w-2xl">
    <div className="flex items-center justify-between gap-2"><h1>Atividades</h1><button className="btn btn-main" onClick={() => setForm('new')}><Plus size={18} />Registrar</button></div>
    <section className="card"><p className="text-soft text-sm mb-1">Últimos 7 dias</p><div className="grid grid-cols-3 gap-2">
      {([[num(sum(a => a.minutes)), 'minutos'], [num(sum(a => a.distance_km), 1), 'km'], [num(sum(kcal)), 'kcal']]).map(([v, l]) => <p key={l}><b className="text-2xl">{v}</b> <span className="text-soft">{l}</span></p>)}</div></section>
    <section className="card">{!acts.length ? <Empty>Registre caminhada, corrida, bicicleta e outras atividades. A musculação é registrada em Treinos.</Empty>
      : [...acts].sort((a, b) => b.date.localeCompare(a.date) || b.updated_at.localeCompare(a.updated_at)).slice(0, 100).map(a => { const k = kcal(a); return <button key={a.id} className="row" onClick={() => setForm(a)}>
        <span className="flex-1 min-w-0"><b className="font-semibold">{activityType(a.type).label}</b><span className="block text-soft text-sm">{dayLabel(a.date)}, {num(a.minutes)} min{a.distance_km ? `, ${num(a.distance_km, 2)} km` : ''}{a.avg_hr ? `, ${num(a.avg_hr)} bpm` : ''}</span></span>
        {k != null && <span>{a.kcal == null && '≈ '}{num(k)} kcal</span>}</button> })}</section>
    {form && <Form a={form === 'new' ? null : form} onClose={() => setForm(null)} />}
  </div>
}

function Form({ a, onClose }: { a: Activity | null; onClose: () => void }) {
  const [f, setF] = useState({ date: a?.date ?? isoDate(), type: a?.type ?? 'caminhada', minutes: a?.minutes ?? null as number | null, distance_km: a?.distance_km ?? null, kcal: a?.kcal ?? null, avg_hr: a?.avg_hr ?? null, notes: a?.notes ?? null })
  const set = (c: Partial<typeof f>) => setF(x => ({ ...x, ...c }))
  const save = async () => { const d = { ...f, minutes: f.minutes! }; if (a) await patch('activities', a.id, d); else await create('activities', { ...d, source: 'manual' }); onClose() }
  return <Sheet title={a ? 'Editar atividade' : 'Registrar atividade'} onClose={onClose} footer={<>
    {a && <button className="btn btn-bad flex-1" onClick={() => { void remove('activities', a.id); toast('Atividade excluída', () => void restore('activities', a.id)); onClose() }}>Excluir</button>}
    <button className="btn btn-main flex-1" disabled={!f.minutes || !f.date} onClick={save}>Salvar</button></>}>
    <div className="grid grid-cols-2 gap-3">
      <SelectField label="Atividade" value={f.type} onChange={e => set({ type: e.target.value })}>{ACTIVITY_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</SelectField>
      <TextField label="Data" type="date" max={isoDate()} value={f.date} onChange={e => set({ date: e.target.value })} />
      <NumField label="Duração" unit="min" value={f.minutes} onChange={minutes => set({ minutes })} />
      <NumField label="Distância" unit="km" value={f.distance_km} onChange={distance_km => set({ distance_km })} />
      <NumField label="Calorias" value={f.kcal} onChange={kcal => set({ kcal })} placeholder="Estimar" />
      <NumField label="Batimento médio" value={f.avg_hr} onChange={avg_hr => set({ avg_hr })} />
    </div><p className="text-soft text-sm mt-3">Sem as calorias do relógio, o valor é estimado pelo tipo, duração e seu peso.</p></Sheet>
}
