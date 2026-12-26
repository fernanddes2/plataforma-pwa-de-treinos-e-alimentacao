import type { Routine, Workout, WorkoutEntry, WorkoutSet } from './types'
import { isoDate } from './format'

/** Último treino concluído em que o exercício teve séries feitas. */
export function lastEntry(exercise: string, history: Workout[]): WorkoutEntry | undefined {
  let best: Workout | undefined
  for (const w of history)
    if (w.finished_at && !w.deleted && (!best || w.started_at > best.started_at)
      && w.entries.some(e => e.exercise === exercise && e.sets.some(s => s.done))) best = w
  return best?.entries.find(e => e.exercise === exercise && e.sets.some(s => s.done))
}

/** Monta a sessão já com as cargas da última vez (ou as da ficha). */
export function startFrom(r: Routine | null, history: Workout[], now = new Date()) {
  return {
    date: isoDate(now), name: r?.name ?? 'Treino livre', routine_id: r?.id ?? null,
    started_at: now.toISOString(), finished_at: null, kcal: null, avg_hr: null,
    entries: (r?.items ?? []).map(i => newEntry(i.exercise, i.muscle, history, i)),
  }
}

export function newEntry(exercise: string, muscle: string, history: Workout[], plan?: { sets: number; reps: string; load: number | null; rest: number }): WorkoutEntry {
  const last = lastEntry(exercise, history)?.sets.filter(s => s.done)
  const planned = plan ? parseInt(plan.reps) || null : null
  const count = plan?.sets ?? last?.length ?? 3
  return {
    key: crypto.randomUUID(), exercise, muscle, rest: plan?.rest ?? 90,
    target: plan ? `${plan.sets} × ${plan.reps}` : '',
    sets: Array.from({ length: count }, (_, i): WorkoutSet => {
      const p = last?.[Math.min(i, last.length - 1)]
      return { reps: p?.reps ?? planned, load: p?.load ?? plan?.load ?? null, done: false }
    }),
  }
}

export const volume = (w: Workout) => w.entries.reduce((s, e) => s + e.sets.reduce((v, x) => v + (x.done ? (x.load ?? 0) * (x.reps ?? 0) : 0), 0), 0)
export const doneSets = (w: Workout) => w.entries.reduce((s, e) => s + e.sets.filter(x => x.done).length, 0)

export function exerciseHistory(exercise: string, history: Workout[]) {
  return history.filter(w => w.finished_at && !w.deleted).sort((a, b) => a.started_at.localeCompare(b.started_at)).flatMap(w => {
    const sets = w.entries.filter(e => e.exercise === exercise).flatMap(e => e.sets).filter(s => s.done)
    if (!sets.length) return []
    return [{ id: w.id, date: w.date, load: Math.max(...sets.map(s => s.load ?? 0)), sets }]
  })
}
export const setsLabel = (n: number) => n === 1 ? '1 série' : `${n} séries`
