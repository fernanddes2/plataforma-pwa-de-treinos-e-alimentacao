import { useEffect, useRef, useState } from 'react'
import Dexie from 'dexie'
import { Download, LogOut, Upload } from 'lucide-react'
import type { User } from '../lib/auth'
import { create, db, dbName, exportBackup, importBackup, LocalDB, patch } from '../lib/db'
import { isoDate } from '../lib/format'
import { useProfile } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { getSyncState, pendingCount } from '../lib/sync'
import type { Base, Profile } from '../lib/types'
import { NumField, SelectField, Sheet, TextField, toast } from '../ui/kit'

const blank = { sex: null, birth_date: null, height_cm: null, weight_kg: null, goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null, steps_base: 3000 }

export default function Account({ user }: { user: User | null }) {
  const p = useProfile()
  const file = useRef<HTMLInputElement>(null)
  const [leaving, setLeaving] = useState<number | null>(null), [oldLocal, setOldLocal] = useState(false)
  useEffect(() => { if (user) void hasLocalData().then(setOldLocal) }, [user])
  if (p === undefined) return null
  const v = p ?? blank
  const save = (c: Partial<Omit<Profile, keyof Base>>) => p ? patch('profile', 'me', c) : create('profile', { ...blank, ...c }, 'me')
  const pos = (n: number | null) => n || null

  const download = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportBackup())], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `vitalog-${isoDate()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const upload = async (f?: File) => {
    if (!f) return
    try { const n = await importBackup(JSON.parse(await f.text())); toast(n ? `${n} registros importados` : 'Nada novo no arquivo') }
    catch (e) { toast(e instanceof SyntaxError ? 'O arquivo não é um backup válido.' : (e as Error).message) }
    if (file.current) file.current.value = ''
  }
  const bring = async () => {
    const src = new LocalDB(dbName(null)), n = await importBackup(await exportBackup(src)); src.close()
    toast(`${n} registros trazidos para sua conta`)
  }
  const leave = async () => {
    const mine = db()
    const { error } = await supabase!.auth.signOut({ scope: 'local' })
    if (error) { toast('Não foi possível sair. Verifique a internet.'); return }
    mine.close(); await Dexie.delete(mine.name)
  }
  return <div className="grid gap-4 max-w-2xl"><h1>Perfil e conta</h1>
    <section className="card grid gap-3"><h2>Seus dados</h2><div className="grid grid-cols-2 gap-3">
      <SelectField label="Sexo biológico" value={v.sex ?? ''} onChange={e => save({ sex: (e.target.value || null) as Profile['sex'] })}><option value="">Selecione</option><option value="m">Masculino</option><option value="f">Feminino</option></SelectField>
      <TextField label="Nascimento" type="date" min="1900-01-01" max={isoDate()} defaultValue={v.birth_date ?? ''} key={v.birth_date ?? ''} onBlur={e => { const d = e.target.value; if (!d) { if (v.birth_date) void save({ birth_date: null }) } else if (d >= '1900-01-01' && d <= isoDate() && d !== v.birth_date) void save({ birth_date: d }) }} />
      <NumField label="Altura" unit="cm" value={v.height_cm} onChange={n => save({ height_cm: pos(n) })} /><NumField label="Peso" unit="kg" value={v.weight_kg} onChange={n => save({ weight_kg: pos(n) })} /></div>
      <p className="text-soft text-sm">Usados para estimar o gasto diário (fórmula de Mifflin-St Jeor × 1,2). O peso registrado na tela Hoje tem prioridade.</p></section>
    <section className="card grid gap-3"><h2>Metas diárias</h2><div className="grid grid-cols-2 gap-3">
      <NumField label="Calorias" unit="kcal" value={v.goal_kcal} onChange={n => save({ goal_kcal: pos(n) })} /><NumField label="Proteína" unit="g" value={v.goal_protein} onChange={n => save({ goal_protein: pos(n) })} />
      <NumField label="Carboidrato" unit="g" value={v.goal_carbs} onChange={n => save({ goal_carbs: pos(n) })} /><NumField label="Gordura" unit="g" value={v.goal_fat} onChange={n => save({ goal_fat: pos(n) })} />
      <NumField label="Passos já incluídos no dia a dia" value={v.steps_base} onChange={n => save({ steps_base: Math.round(n ?? 0) })} /></div>
      <p className="text-soft text-sm">Só os passos acima desse número somam gasto extra.</p></section>
    <section className="card grid gap-3"><h2>Backup</h2><p className="text-soft">Baixe um arquivo com todos os seus registros. Importar mescla os dados sem apagar o que já existe.</p>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={download}><Download size={18} />Baixar backup</button><button className="btn" onClick={() => file.current?.click()}><Upload size={18} />Importar</button>
        {oldLocal && <button className="btn" onClick={bring}>Trazer dados de antes do login</button>}</div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => upload(e.target.files?.[0])} /></section>
    <section className="card grid gap-3"><h2>Conta</h2>
      {user ? <><p className="break-all">{user.email}</p>{getSyncState().error && <p className="text-bad">Último erro: {getSyncState().error}</p>}<button className="btn justify-self-start" onClick={async () => { const n = await pendingCount(db()); if (n) setLeaving(n); else void leave() }}><LogOut size={18} />Sair</button></>
        : <p className="text-soft">O login ainda não foi configurado. Seus dados ficam só neste navegador; faça backup antes de limpar os dados do site.</p>}</section>
    {leaving != null && <Sheet title="Há dados não enviados" onClose={() => setLeaving(null)} footer={<><button className="btn btn-bad flex-1" onClick={leave}>Sair e perder</button><button className="btn btn-main flex-1" onClick={() => setLeaving(null)}>Continuar aqui</button></>}>
      <p>{leaving === 1 ? '1 registro ainda não foi' : `${leaving} registros ainda não foram`} para a nuvem. Ao sair, os dados deste aparelho são apagados.</p></Sheet>}
  </div>
}

async function hasLocalData() {
  if (!await Dexie.exists(dbName(null))) return false
  const src = new LocalDB(dbName(null))
  try { return Object.values((await exportBackup(src)).tables).some(t => t.some(r => !r.deleted)) } finally { src.close() }
}
