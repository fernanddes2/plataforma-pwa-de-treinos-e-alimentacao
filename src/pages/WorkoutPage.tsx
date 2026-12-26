import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Plus, Trash2, X } from 'lucide-react'
import { patch, remove, restore } from '../lib/db'
import { clock, dayLabel, num } from '../lib/format'
import { useRow, useRows } from '../lib/hooks'
import { doneSets, lastEntry, newEntry, setsLabel, volume } from '../lib/training'
import { workoutMinutes } from '../lib/energy'
import type { WorkoutEntry, WorkoutSet } from '../lib/types'
import { ExercisePicker } from '../ui/ExercisePicker'
import { Empty, NumField, Sheet, toast } from '../ui/kit'

let audio: AudioContext | null = null
/** Navegadores só liberam som após um toque: preparado ao concluir a série. */
const armSound = () => { try { audio ??= new AudioContext(); void audio.resume() } catch { /* sem áudio */ } }
function alarm() {
  navigator.vibrate?.([250, 120, 250])
  if (!audio) return
  for (const t of [0, .25]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .15) }
}

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { if (!on) return; setNow(Date.now()); const h = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(h) }, [on])
  return now
}

function useScreenOn(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined, off = false
    const get = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { if (off) void l.release(); else lock = l }, () => {}) }
    get(); document.addEventListener('visibilitychange', get)
    return () => { off = true; void lock?.release(); document.removeEventListener('visibilitychange', get) }
  }, [on])
}

export default function WorkoutPage() {
  const { id } = useParams(), nav = useNavigate()
  const w = useRow('workouts', id), all = useRows('workouts')
  const [picking, setPicking] = useState(false), [finishing, setFinishing] = useState(false)
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null)
  const live = !!w && !w.finished_at
  const now = useNow(live)
  const rang = useRef(0)
  useScreenOn(live)
  useEffect(() => { if (rest && now >= rest.end && rang.current !== rest.end) { rang.current = rest.end; alarm() } }, [now, rest])
  if (w === undefined || !all) return null
  if (!w) return <Empty>Este treino não existe mais.</Empty>
  const history = all.filter(x => x.id !== w.id && x.started_at < w.started_at)
  const entries = (fn: (l: WorkoutEntry[]) => WorkoutEntry[]) => patch('workouts', w.id, x => ({ entries: fn(x.entries) }))
  const editSets = (key: string, fn: (s: WorkoutSet[]) => WorkoutSet[]) => entries(l => l.map(e => e.key === key ? { ...e, sets: fn(e.sets) } : e))
  const editSet = (key: string, i: number, c: Partial<WorkoutSet>) => editSets(key, s => s.map((x, k) => k === i ? { ...x, ...c } : x))
  const toggle = (e: WorkoutEntry, i: number) => {
    const done = !e.sets[i].done
    void editSet(e.key, i, { done })
    if (done && live && e.rest) { armSound(); setRest({ end: Date.now() + e.rest * 1000, total: e.rest }) }
  }
  const drop = () => { void remove('workouts', w.id); toast(live ? 'Treino descartado' : 'Treino excluído', () => void restore('workouts', w.id)); nav('/treinos') }
  const left = rest ? Math.min(rest.total, (rest.end - now) / 1000) : 0

  return <div className="grid gap-4 max-w-2xl">
    <div className="flex items-center gap-1 -ml-2"><button className="icon-btn" aria-label="Voltar aos treinos" onClick={() => nav('/treinos')}><ArrowLeft /></button>
      <div className="flex-1 min-w-0"><h1 className="truncate">{w.name}</h1><p className="text-soft">{live ? clock((now - Date.parse(w.started_at)) / 1000) : `${dayLabel(w.date)}, ${num(workoutMinutes(w))} min`}, {setsLabel(doneSets(w))}, {num(volume(w))} kg</p></div>
      <button className="icon-btn" aria-label={live ? 'Descartar treino' : 'Excluir treino'} onClick={drop}><Trash2 size={20} /></button></div>
    {!live && <section className="card grid grid-cols-2 gap-3"><NumField label="Calorias do relógio" value={w.kcal} onChange={v => patch('workouts', w.id, { kcal: v })} /><NumField label="Batimento médio" value={w.avg_hr} onChange={v => patch('workouts', w.id, { avg_hr: v })} /></section>}
    {!w.entries.length && <Empty>Adicione um exercício para começar.</Empty>}
    {w.entries.map(e => { const prev = lastEntry(e.exercise, history)?.sets.filter(s => s.done); return <section key={e.key} className="card">
      <div className="flex items-start mb-2"><div className="flex-1 min-w-0"><h2>{e.exercise}</h2><p className="text-soft text-sm">{e.target && `Meta ${e.target}. `}{prev?.length ? `Última vez: ${prev.map(s => `${num(s.load, 2)}×${num(s.reps)}`).join(', ')}` : 'Primeira vez'}</p></div>
        <button className="icon-btn -mt-2 -mr-2" aria-label={`Remover ${e.exercise}`} onClick={() => { const n = w.entries.indexOf(e); void entries(l => l.filter(x => x.key !== e.key)); toast('Exercício removido', () => void entries(l => [...l.slice(0, n), e, ...l.slice(n)])) }}><X size={18} /></button></div>
      <div className="grid grid-cols-[28px_1fr_1fr_52px] gap-2 items-center">
        <span className="text-soft text-sm text-center">Nº</span><span className="text-soft text-sm text-center">Carga (kg)</span><span className="text-soft text-sm text-center">Repetições</span><span className="text-soft text-sm text-center">Feita</span>
        {e.sets.map((s, i) => <SetRow key={i} n={i + 1} s={s} name={e.exercise} onEdit={c => editSet(e.key, i, c)} onToggle={() => toggle(e, i)} />)}
      </div>
      <div className="flex gap-2 mt-3"><button className="btn flex-1" onClick={() => editSets(e.key, s => [...s, { load: s.at(-1)?.load ?? null, reps: s.at(-1)?.reps ?? null, done: false }])}><Plus size={18} />Série</button>
        <button className="btn flex-1" disabled={e.sets.length < 2} onClick={() => editSets(e.key, s => s.slice(0, -1))}>Tirar última</button></div>
    </section> })}
    <button className="btn" onClick={() => setPicking(true)}><Plus size={18} />Adicionar exercício</button>
    {live && <button className="btn btn-main" onClick={() => setFinishing(true)}>Concluir treino</button>}

    {live && rest && <div role="timer" className="fixed z-30 inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] md:bottom-4 md:left-[236px] md:right-4 px-3 pb-2">
      <div className="max-w-2xl rounded-2xl bg-ink text-bg p-2 pl-4 flex items-center gap-2">
        <span className="flex-1"><b className="text-2xl">{left > 0 ? clock(Math.ceil(left)) : 'Próxima série'}</b>{left > 0 && <span className="opacity-75"> de descanso</span>}</span>
        {left > 0 && <button className="min-h-11 px-3 font-semibold" onClick={() => setRest({ end: rest.end + 30000, total: rest.total + 30 })}>+30 s</button>}
        <button className="min-h-11 px-3 font-semibold" onClick={() => setRest(null)}>{left > 0 ? 'Pular' : 'Ok'}</button></div></div>}
    {picking && <ExercisePicker onClose={() => setPicking(false)} onPick={(n, m) => { setPicking(false); void entries(l => [...l, newEntry(n, m, history)]) }} />}
    {finishing && <Finish pending={w.entries.reduce((s, e) => s + e.sets.filter(x => !x.done).length, 0)} empty={!doneSets(w)} onClose={() => setFinishing(false)} onDrop={drop}
      onDone={async (kcal, avg_hr) => { await patch('workouts', w.id, x => ({ finished_at: new Date().toISOString(), kcal, avg_hr, entries: x.entries.map(e => ({ ...e, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length) })); setFinishing(false); setRest(null); toast('Treino salvo') }} />}
  </div>
}

function SetRow({ n, s, name, onEdit, onToggle }: { n: number; s: WorkoutSet; name: string; onEdit: (c: Partial<WorkoutSet>) => void; onToggle: () => void }) {
  return <><span className="text-center text-soft">{n}</span>
    <NumField compact label={`${name}, série ${n}, carga em kg`} value={s.load} onChange={load => onEdit({ load })} />
    <NumField compact label={`${name}, série ${n}, repetições`} value={s.reps} onChange={reps => onEdit({ reps })} />
    <button className={`h-11 rounded-xl grid place-items-center ${s.done ? 'bg-accent text-on-accent' : 'bg-fill text-soft'}`} aria-pressed={s.done} aria-label={`${name}, série ${n} feita`} onClick={onToggle}><Check size={20} /></button></>
}

function Finish({ pending, empty, onClose, onDone, onDrop }: { pending: number; empty: boolean; onClose: () => void; onDone: (kcal: number | null, hr: number | null) => void; onDrop: () => void }) {
  const [kcal, setKcal] = useState<number | null>(null), [hr, setHr] = useState<number | null>(null)
  if (empty) return <Sheet title="Nenhuma série feita" onClose={onClose} footer={<><button className="btn btn-bad flex-1" onClick={onDrop}>Descartar treino</button><button className="btn btn-main flex-1" onClick={onClose}>Voltar</button></>}><p>Marque ao menos uma série como feita para salvar este treino.</p></Sheet>
  return <Sheet title="Concluir treino" onClose={onClose} footer={<button className="btn btn-main flex-1" onClick={() => onDone(kcal, hr)}>Salvar treino</button>}>
    {pending > 0 && <p className="mb-3">{pending === 1 ? '1 série não marcada será descartada.' : `${pending} séries não marcadas serão descartadas.`}</p>}
    <p className="text-soft mb-3">Se você registrou o treino no relógio, copie os números abaixo. Em branco, as calorias são estimadas pela duração.</p>
    <div className="grid grid-cols-2 gap-3"><NumField label="Calorias" value={kcal} onChange={setKcal} /><NumField label="Batimento médio" value={hr} onChange={setHr} /></div></Sheet>
}
