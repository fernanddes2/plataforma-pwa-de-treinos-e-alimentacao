import Dexie, { type Table } from 'dexie'
import { TABLES, type Base, type TableName, type Tables } from './types'

export class LocalDB extends Dexie {
  meta!: Table<{ key: string; value: number }, string>
  constructor(name: string) {
    super(name)
    this.version(1).stores({
      meta: 'key', profile: 'id, dirty', exercises: 'id, dirty', routines: 'id, dirty, position',
      workouts: 'id, dirty, date', foods: 'id, dirty', food_logs: 'id, dirty, date',
      activities: 'id, dirty, date', daily: 'id, dirty',
    })
  }
  t<K extends TableName>(name: K) { return this.table(name) as Table<Tables[K], string> }
}

export const dbName = (userId: string | null) => `vitalog-${userId ?? 'local'}`

let current: LocalDB | null = null
let onChange: () => void = () => {}

/** Cada conta tem seu próprio banco no aparelho. */
export function openDb(userId: string | null) {
  const name = dbName(userId)
  if (current?.name !== name) { current?.close(); current = new LocalDB(name) }
  return current!
}
export function db() {
  if (!current) throw new Error('Banco local não iniciado')
  return current
}
export function setChangeListener(fn: () => void) { onChange = fn }

type Editable<K extends TableName> = Omit<Tables[K], keyof Base>

/** O relógio dos aparelhos pode divergir: a nova versão é sempre posterior à que ela substitui. */
function nextStamp(prev?: string) {
  const now = Date.now()
  return new Date(prev ? Math.max(now, Date.parse(prev) + 1) : now).toISOString()
}

export async function create<K extends TableName>(name: K, data: Editable<K>, id: string = crypto.randomUUID()) {
  const t = db().t(name)
  await db().transaction('rw', t, async () => {
    const old = await t.get(id)
    await t.put({ ...data, id, deleted: false, dirty: 1, rev: old?.rev ?? 0, updated_at: nextStamp(old?.updated_at) } as unknown as Tables[K])
  })
  onChange()
  return id
}

/** Atualiza a partir da versão gravada, para que toques rápidos em sequência não se sobrescrevam. */
export async function patch<K extends TableName>(name: K, id: string, change: Partial<Editable<K>> | ((row: Tables[K]) => Partial<Editable<K>>)) {
  const t = db().t(name)
  await db().transaction('rw', t, async () => {
    const old = await t.get(id)
    if (!old) return
    const c = typeof change === 'function' ? change(old) : change
    await t.put({ ...old, ...c, dirty: 1, updated_at: nextStamp(old.updated_at) })
  })
  onChange()
}

async function setDeleted(name: TableName, id: string, deleted: boolean) {
  const t = db().table(name)
  await db().transaction('rw', t, async () => {
    const old = await t.get(id)
    if (old) await t.put({ ...old, deleted, dirty: 1, updated_at: nextStamp(old.updated_at) })
  })
  onChange()
}
export const remove = (name: TableName, id: string) => setDeleted(name, id, true)
export const restore = (name: TableName, id: string) => setDeleted(name, id, false)

export async function saveDaily(date: string, change: { steps?: number | null; weight_kg?: number | null }) {
  const row = await db().t('daily').get(date)
  if (row && !row.deleted) await patch('daily', date, change)
  else await create('daily', { steps: null, weight_kg: null, ...change }, date)
}

export type Backup = { app: 'vitalog'; version: 1; exported_at: string; tables: Record<string, Base[]> }

export async function exportBackup(source: LocalDB = db()): Promise<Backup> {
  const tables: Record<string, Base[]> = {}
  for (const n of TABLES) tables[n] = await source.table(n).toArray()
  return { app: 'vitalog', version: 1, exported_at: new Date().toISOString(), tables }
}

/** Mescla o backup: só entra o que não existe aqui ou é mais recente. Retorna quantos registros entraram. */
export async function importBackup(b: Backup) {
  if (b?.app !== 'vitalog' || typeof b.tables !== 'object') throw new Error('Este arquivo não é um backup do Vitalog.')
  let n = 0
  await db().transaction('rw', TABLES.map(t => db().table(t)), async () => {
    for (const name of TABLES) for (const row of b.tables[name] ?? []) {
      const old = await db().table(name).get(row.id)
      if (old && Date.parse(old.updated_at) >= Date.parse(row.updated_at)) continue
      await db().table(name).put({ ...row, dirty: 1, rev: old?.rev ?? 0 }); n++
    }
  })
  onChange()
  return n
}
