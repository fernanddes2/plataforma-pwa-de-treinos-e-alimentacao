import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { create, db, exportBackup, importBackup, openDb, patch, remove } from './db'
import { ageOn, bmr, dayBurn, portion, weightOn } from './energy'
import { addDays, parseNum } from './format'
import { exerciseHistory, startFrom, volume } from './training'
import { niceStep } from '../ui/charts'
import type { Activity, Daily, Profile, Routine, Workout } from './types'

const b = { updated_at: '2026-01-01T00:00:00.000Z', deleted: false, dirty: 0 as const, rev: 0 }
const profile: Profile = { ...b, id: 'me', sex: 'm', birth_date: '1996-06-15', height_cm: 180, weight_kg: 80, goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null, steps_base: 3000 }
const act = (o: Partial<Activity>): Activity => ({ ...b, id: 'a', date: '2026-06-20', type: 'corrida', minutes: 30, distance_km: null, kcal: 300, avg_hr: null, notes: null, source: 'manual', ...o })
const day = (id: string, o: Partial<Daily>): Daily => ({ ...b, id, steps: null, weight_kg: null, ...o })

describe('energia', () => {
  it('idade considera o aniversário', () => { expect(ageOn('1996-06-15', '2026-06-14')).toBe(29); expect(ageOn('1996-06-15', '2026-06-15')).toBe(30) })
  it('basal segue Mifflin-St Jeor', () => { expect(bmr('m', 80, 180, 30)).toBe(1780); expect(bmr('f', 60, 165, 30)).toBeCloseTo(1320.25) })
  it('sem perfil completo não inventa um gasto', () => { expect(dayBurn('2026-06-20', { ...profile, sex: null }, [], [], [])).toBeNull() })
  it('desconta do treino o gasto que já está no dia a dia', () => {
    const r = dayBurn('2026-06-20', profile, [], [act({})], [])!
    expect(r.rest).toBeCloseTo(2136); expect(r.training).toBeCloseTo(300 - 2136 / 48); expect(r.total).toBeCloseTo(r.rest + r.training)
  })
  it('passos da corrida não contam duas vezes', () => {
    const d = [day('2026-06-20', { steps: 7800 })]
    expect(dayBurn('2026-06-20', profile, d, [act({})], [])!.steps).toBeCloseTo(0)
    expect(dayBurn('2026-06-20', profile, d, [], [])!.steps).toBeCloseTo(4800 * 0.0007452 * 40)
  })
  it('usa o peso mais recente até a data', () => {
    const d = [day('2026-06-10', { weight_kg: 78 }), day('2026-06-25', { weight_kg: 76 })]
    expect(weightOn('2026-06-20', profile, d)).toBe(78); expect(weightOn('2026-06-01', profile, d)).toBe(80)
  })
  it('calcula porção', () => { expect(portion({ kcal: 128.3, protein: 2.5, carbs: 28.1, fat: .2, fiber: 1.6 }, 150).kcal).toBeCloseTo(192.45) })
})

describe('utilidades', () => {
  it('lê decimais com vírgula', () => { expect(parseNum('72,5')).toBe(72.5); expect(parseNum('')).toBeNull(); expect(parseNum('abc')).toBeUndefined() })
  it('soma dias atravessando o ano', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'))
  it('passos de eixo redondos', () => { expect(niceStep(2800)).toBe(1000); expect(niceStep(5, 3)).toBe(2) })
})

describe('treino', () => {
  const r: Routine = { ...b, id: 'r', name: 'A', notes: null, position: 0, items: [{ key: 'k', exercise: 'Supino', muscle: 'Peito', sets: 3, reps: '8-12', load: 40, rest: 90 }] }
  const w: Workout = { ...b, id: 'w', name: 'A', routine_id: 'r', date: '2026-06-01', started_at: '2026-06-01T10:00:00Z', finished_at: '2026-06-01T11:00:00Z', kcal: null, avg_hr: null,
    entries: [{ key: 'k', exercise: 'Supino', muscle: 'Peito', target: '', rest: 90, sets: [{ load: 50, reps: 10, done: true }, { load: 52.5, reps: 8, done: true }, { load: 99, reps: 9, done: false }] }] }
  it('primeira vez usa a ficha; depois, a última carga feita', () => {
    expect(startFrom(r, []).entries[0].sets[0]).toEqual({ load: 40, reps: 8, done: false })
    expect(startFrom(r, [w]).entries[0].sets.map(s => s.load)).toEqual([50, 52.5, 52.5])
  })
  it('séries não feitas não entram no volume nem no histórico', () => { expect(volume(w)).toBe(920); expect(exerciseHistory('Supino', [w])[0].load).toBe(52.5) })
})

describe('banco local', () => {
  beforeEach(async () => { openDb('t'); await db().delete(); await db().open() })
  it('edições em sequência não se perdem e avançam a versão', async () => {
    const id = await create('exercises', { name: 'x', muscle: 'Core' })
    const v1 = (await db().t('exercises').get(id))!.updated_at
    await Promise.all([patch('exercises', id, { name: 'y' }), patch('exercises', id, { muscle: 'Peito' })])
    const r = (await db().t('exercises').get(id))!
    expect([r.name, r.muscle]).toEqual(['y', 'Peito']); expect(r.updated_at > v1).toBe(true)
  })
  it('importar backup antigo não desfaz edição nem ressuscita excluídos', async () => {
    const id = await create('exercises', { name: 'x', muscle: 'Core' }), old = await exportBackup()
    await remove('exercises', id)
    expect(await importBackup(old)).toBe(0); expect((await db().t('exercises').get(id))!.deleted).toBe(true)
    await expect(importBackup({} as never)).rejects.toThrow(/backup/)
  })
})
