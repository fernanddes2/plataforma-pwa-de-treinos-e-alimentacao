import type { Activity, Daily, Profile, Workout } from './types'

/** MET aproximado (Compendium of Physical Activities), usado quando não há calorias informadas. */
export const ACTIVITY_TYPES = [
  { id: 'caminhada', label: 'Caminhada', met: 3.8, stepsPerMin: 110 },
  { id: 'corrida', label: 'Corrida', met: 9, stepsPerMin: 160 },
  { id: 'esteira', label: 'Esteira', met: 6, stepsPerMin: 130 },
  { id: 'bicicleta', label: 'Bicicleta', met: 7, stepsPerMin: 0 },
  { id: 'eliptico', label: 'Elíptico', met: 5, stepsPerMin: 0 },
  { id: 'natacao', label: 'Natação', met: 6, stepsPerMin: 0 },
  { id: 'futebol', label: 'Futebol', met: 7, stepsPerMin: 110 },
  { id: 'luta', label: 'Luta', met: 7.5, stepsPerMin: 0 },
  { id: 'danca', label: 'Dança', met: 5, stepsPerMin: 0 },
  { id: 'yoga', label: 'Yoga / alongamento', met: 2.5, stepsPerMin: 0 },
  { id: 'outro', label: 'Outra', met: 4, stepsPerMin: 0 },
] as const
export const activityType = (id: string) => ACTIVITY_TYPES.find(t => t.id === id) ?? ACTIVITY_TYPES[ACTIVITY_TYPES.length - 1]

const LIFT_MET = 5
/** Basal × 1,2 cobre digestão e o movimento leve de um dia sem exercício. */
export const REST_FACTOR = 1.2
/** Sessão esquecida aberta não pode virar um gasto absurdo. */
const MAX_WORKOUT_MIN = 240

export function ageOn(birth: string, date: string) {
  const [by, bm, bd] = birth.split('-').map(Number), [y, m, d] = date.split('-').map(Number)
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0)
}

/** Mifflin-St Jeor */
export function bmr(sex: 'm' | 'f', kg: number, cm: number, age: number) {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161)
}

/** Peso mais recente até a data; sem registro, o do perfil. */
export function weightOn(date: string, profile: Profile | undefined, daily: Daily[]) {
  let best: Daily | undefined
  for (const d of daily) if (d.weight_kg && !d.deleted && d.id <= date && (!best || d.id > best.id)) best = d
  return best?.weight_kg ?? profile?.weight_kg ?? null
}

export const workoutMinutes = (w: Pick<Workout, 'started_at' | 'finished_at'>) =>
  w.finished_at ? Math.min(MAX_WORKOUT_MIN, Math.max(0, (Date.parse(w.finished_at) - Date.parse(w.started_at)) / 60000)) : 0

const metKcal = (met: number, kg: number, min: number) => met * kg * min / 60
export const activityKcal = (a: Activity, kg: number) => a.kcal ?? metKcal(activityType(a.type).met, kg, a.minutes)
export const workoutKcal = (w: Workout, kg: number) => w.kcal ?? metKcal(LIFT_MET, kg, workoutMinutes(w))

export interface Burn { rest: number; training: number; steps: number; total: number }

/** null quando falta algum dado do perfil. */
export function dayBurn(date: string, profile: Profile | undefined, daily: Daily[], activities: Activity[], workouts: Workout[]): Burn | null {
  const kg = weightOn(date, profile, daily)
  if (!profile?.sex || !profile.birth_date || !profile.height_cm || !kg) return null
  const rest = bmr(profile.sex, kg, profile.height_cm, ageOn(profile.birth_date, date)) * REST_FACTOR
  // As calorias de um treino incluem o que se gastaria parado; esse trecho já está em `rest`.
  const net = (kcal: number, min: number) => Math.max(0, kcal - rest / 1440 * min)
  const acts = activities.filter(a => a.date === date && !a.deleted)
  const lifts = workouts.filter(w => w.date === date && w.finished_at && !w.deleted)
  const training = acts.reduce((s, a) => s + net(activityKcal(a, kg), a.minutes), 0)
    + lifts.reduce((s, w) => s + net(workoutKcal(w, kg), workoutMinutes(w)), 0)

  const strideKm = profile.height_cm * 0.414 / 100_000
  const counted = acts.reduce((s, a) => {
    const t = activityType(a.type)
    return s + (t.stepsPerMin === 0 ? 0 : a.type !== 'futebol' && a.distance_km ? a.distance_km / strideKm : t.stepsPerMin * a.minutes)
  }, 0)
  const extra = Math.max(0, (daily.find(d => d.id === date && !d.deleted)?.steps ?? 0) - counted - profile.steps_base)
  const steps = extra * strideKm * 0.5 * kg  // ~0,5 kcal líquida por kg por km
  return { rest, training, steps, total: rest + training + steps }
}

export interface Macros { kcal: number; protein: number; carbs: number; fat: number; fiber: number }
export const sumMacros = (rows: Macros[]): Macros => rows.reduce((s, r) => ({
  kcal: s.kcal + r.kcal, protein: s.protein + r.protein, carbs: s.carbs + r.carbs, fat: s.fat + r.fat, fiber: s.fiber + r.fiber,
}), { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 })
export const portion = (per100: Macros, g: number): Macros => ({
  kcal: per100.kcal * g / 100, protein: per100.protein * g / 100, carbs: per100.carbs * g / 100, fat: per100.fat * g / 100, fiber: per100.fiber * g / 100,
})
