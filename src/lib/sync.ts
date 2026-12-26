import type { SupabaseClient } from '@supabase/supabase-js'
import { type LocalDB } from './db'
import { TABLES, type Base } from './types'

const PAGE = 500
/** Transações simultâneas podem ficar visíveis fora da ordem de rev: relemos um trecho recente. */
const OVERLAP = 50

export type SyncState = { status: 'local' | 'idle' | 'syncing' | 'offline' | 'error'; lastAt: number | null; error?: string }
let state: SyncState = { status: 'local', lastAt: null }
const subs = new Set<() => void>()
export const getSyncState = () => state
export const subscribeSync = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const set = (s: Partial<SyncState>) => { state = { ...state, error: undefined, ...s }; subs.forEach(f => f()) }

async function pull(client: SupabaseClient, db: LocalDB, name: string) {
  const start = (await db.meta.get(name))?.value ?? 0
  let from = Math.max(0, start - OVERLAP)
  for (;;) {
    const { data, error } = await client.from(name).select('*').gt('rev', from).order('rev').limit(PAGE)
    if (error) throw error
    if (!data.length) return
    const last = data[data.length - 1].rev as number
    await db.transaction('rw', db.table(name), db.meta, async () => {
      for (const { user_id: _, ...remote } of data) {
        const local = await db.table(name).get(remote.id) as Base | undefined
        const newer = local && Date.parse(local.updated_at) > Date.parse(remote.updated_at)
        if (newer || (local && !local.dirty && local.rev === remote.rev)) continue
        await db.table(name).put({ ...remote, dirty: 0 })
      }
      await db.meta.put({ key: name, value: Math.max(start, last) })
    })
    from = last
    if (data.length < PAGE) return
  }
}

async function push(client: SupabaseClient, db: LocalDB, name: string, userId: string) {
  const rows = await db.table(name).where('dirty').equals(1).toArray() as Base[]
  for (let i = 0; i < rows.length; i += PAGE) {
    const part = rows.slice(i, i + PAGE)
    const { error } = await client.from(name).upsert(part.map(({ dirty: _, rev: __, ...r }) => ({ ...r, user_id: userId })), { onConflict: 'user_id,id' })
    if (error) throw error
    await db.transaction('rw', db.table(name), async () => {
      for (const r of part) {
        const now = await db.table(name).get(r.id)
        // Editado durante o envio: continua pendente.
        if (now?.updated_at === r.updated_at) await db.table(name).update(r.id, { dirty: 0 })
      }
    })
  }
}

export async function syncOnce(client: SupabaseClient, db: LocalDB, userId: string) {
  for (const n of TABLES) await pull(client, db, n)
  for (const n of TABLES) await push(client, db, n, userId)
}

export async function pendingCount(db: LocalDB) {
  let n = 0
  for (const t of TABLES) n += await db.table(t).where('dirty').equals(1).count()
  return n
}

/** Mantém o aparelho sincronizado enquanto o app estiver aberto. */
export function startSync(client: SupabaseClient, db: LocalDB, userId: string) {
  let running: Promise<void> | null = null, again = false, stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  set({ status: 'idle', lastAt: null })

  const run = (): Promise<void> => {
    if (stopped) return Promise.resolve()
    if (running) { again = true; return running }
    if (!navigator.onLine) { set({ status: 'offline' }); return Promise.resolve() }
    set({ status: 'syncing' })
    running = syncOnce(client, db, userId)
      .then(() => { if (!stopped) set({ status: 'idle', lastAt: Date.now() }) })
      .catch(e => { if (!stopped) set(navigator.onLine ? { status: 'error', error: e?.message ?? String(e) } : { status: 'offline' }) })
      .finally(() => { running = null; if (again) { again = false; schedule(300) } })
    return running
  }
  const schedule = (ms = 800) => { clearTimeout(timer); if (!stopped) timer = setTimeout(run, ms) }
  const now = () => { void run() }
  const visible = () => { if (document.visibilityState === 'visible') now() }

  addEventListener('online', now)
  addEventListener('offline', now)
  document.addEventListener('visibilitychange', visible)
  const poll = setInterval(visible, 60_000)
  const channel = client.channel('mudancas')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => schedule(400))
    .subscribe()
  now()

  return {
    schedule, run,
    stop() {
      stopped = true; clearTimeout(timer); clearInterval(poll)
      removeEventListener('online', now); removeEventListener('offline', now)
      document.removeEventListener('visibilitychange', visible)
      void client.removeChannel(channel)
      set({ status: 'local', lastAt: null })
    },
  }
}
