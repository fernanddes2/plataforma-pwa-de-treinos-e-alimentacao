import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { TableName, Tables } from './types'

/** Lista viva da tabela, sem os itens excluídos. undefined enquanto carrega. */
export const useRows = <K extends TableName>(name: K): Tables[K][] | undefined =>
  useLiveQuery(() => db().t(name).filter(r => !r.deleted).toArray(), [name])
export const useRow = <K extends TableName>(name: K, id: string | undefined): Tables[K] | null | undefined =>
  useLiveQuery(async () => { const r = id ? await db().t(name).get(id) : undefined; return r && !r.deleted ? r : null }, [name, id])
export const useProfile = () => useRow('profile', 'me')
