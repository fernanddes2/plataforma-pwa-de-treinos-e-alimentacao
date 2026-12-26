import { useEffect, useState } from 'react'
import { ChevronLeft, Copy, Plus } from 'lucide-react'
import { create, patch, remove, restore } from '../lib/db'
import { portion, sumMacros, type Macros } from '../lib/energy'
import { addDays, fold, num } from '../lib/format'
import { useProfile, useRows } from '../lib/hooks'
import type { FoodLog } from '../lib/types'
import { DayNav, useDay } from '../ui/DayNav'
import { NumField, Sheet, TextField, toast } from '../ui/kit'

const MEALS = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia']
interface Item extends Macros { id: string; name: string; portion_g: number | null; source: 'TACO' | 'Meu' }

let taco: Item[] | null = null
function useTaco() {
  const [list, setList] = useState(taco ?? [])
  useEffect(() => {
    if (!taco) void import('../data/taco.json').then(m => {
      taco = (m.default as unknown as [number, string, string, number, number, number, number, number][]).map(([id, name, , kcal, protein, carbs, fat, fiber]) =>
        ({ id: `taco:${id}`, name, kcal, protein, carbs, fat, fiber, portion_g: null, source: 'TACO' }))
      setList(taco)
    })
  }, [])
  return list
}

export default function Food() {
  const { date, setDate } = useDay()
  const logs = useRows('food_logs'), profile = useProfile()
  const [adding, setAdding] = useState<string | null>(null), [editing, setEditing] = useState<FoodLog | null>(null)
  if (!logs) return null
  const day = logs.filter(l => l.date === date), total = sumMacros(day)
  const copy = async (meal: string) => {
    const src = logs.filter(l => l.date === addDays(date, -1) && l.meal === meal)
    const ids: string[] = []
    for (const { meal, food_id, name, grams, kcal, protein, carbs, fat, fiber } of src) ids.push(await create('food_logs', { date, meal, food_id, name, grams, kcal, protein, carbs, fat, fiber }))
    toast(`${ids.length} ${ids.length === 1 ? 'item copiado' : 'itens copiados'}`, () => ids.forEach(i => void remove('food_logs', i)))
  }
  return <div className="grid gap-4 max-w-2xl">
    <DayNav date={date} setDate={setDate} />
    <section className="card grid grid-cols-4 gap-2" aria-label="Total do dia">
      {([['kcal', total.kcal, profile?.goal_kcal, ''], ['Proteína', total.protein, profile?.goal_protein, ' g'], ['Carbo', total.carbs, profile?.goal_carbs, ' g'], ['Gordura', total.fat, profile?.goal_fat, ' g']] as const).map(([l, v, g, u]) =>
        <div key={l}><p className="text-soft text-sm">{l}</p><p className="text-xl font-semibold">{num(v)}{u}</p>{!!g && <p className="text-soft text-xs">de {num(g)}</p>}</div>)}
    </section>
    {MEALS.map(meal => { const items = day.filter(l => l.meal === meal), y = !items.length && logs.some(l => l.date === addDays(date, -1) && l.meal === meal); return <section key={meal} className="card">
      <div className="flex items-center gap-2"><h2 className="flex-1">{meal}</h2>{!!items.length && <span className="text-soft">{num(sumMacros(items).kcal)} kcal</span>}
        <button className="icon-btn text-accent! -mr-2" aria-label={`Adicionar em ${meal}`} onClick={() => setAdding(meal)}><Plus /></button></div>
      {items.map(l => <button key={l.id} className="row" onClick={() => setEditing(l)}><span className="flex-1 min-w-0"><span className="block truncate">{l.name}</span><span className="text-soft text-sm">{num(l.grams, 1)} g</span></span><span>{num(l.kcal)}</span></button>)}
      {y && <button className="min-h-11 text-accent font-semibold inline-flex items-center gap-2" onClick={() => copy(meal)}><Copy size={16} />Copiar de ontem</button>}
    </section> })}
    <p className="text-soft text-sm">Valores nutricionais: Tabela Brasileira de Composição de Alimentos (TACO), NEPA/UNICAMP. Marcas variam; para produtos embalados, cadastre os dados do rótulo.</p>
    {adding && <AddFood date={date} meal={adding} logs={logs} onClose={() => setAdding(null)} />}
    {editing && <EditLog log={editing} onClose={() => setEditing(null)} />}
  </div>
}

const MacroLine = ({ m }: { m: Macros }) => <p className="mt-4"><b className="text-2xl">{num(m.kcal)}</b> kcal <span className="text-soft block">Proteína {num(m.protein, 1)} g, carboidrato {num(m.carbs, 1)} g, gordura {num(m.fat, 1)} g</span></p>

function EditLog({ log, onClose }: { log: FoodLog; onClose: () => void }) {
  const [g, setG] = useState<number | null>(log.grams)
  const per100 = log.grams ? portion(log, 10000 / log.grams) : log
  return <Sheet title={log.name} onClose={onClose} footer={<>
    <button className="btn btn-bad flex-1" onClick={() => { void remove('food_logs', log.id); toast('Item excluído', () => void restore('food_logs', log.id)); onClose() }}>Excluir</button>
    <button className="btn btn-main flex-1" disabled={!g} onClick={() => { void patch('food_logs', log.id, { grams: g!, ...portion(per100, g!) }); onClose() }}>Salvar</button></>}>
    <NumField label="Quantidade" unit="g" value={g} onChange={setG} /><MacroLine m={portion(per100, g ?? 0)} /></Sheet>
}

function AddFood({ date, meal, logs, onClose }: { date: string; meal: string; logs: FoodLog[]; onClose: () => void }) {
  const base = useTaco(), mine = useRows('foods') ?? []
  const [q, setQ] = useState(''), [sel, setSel] = useState<Item | null>(null), [creating, setCreating] = useState(false), [g, setG] = useState<number | null>(100)
  const own: Item[] = mine.map(f => ({ ...f, source: 'Meu' })), all = [...own, ...base]
  const words = fold(q).split(/\s+/).filter(Boolean)
  const recentIds = [...new Set([...logs].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(l => l.food_id))]
  const list = words.length
    ? all.filter(f => { const n = fold(f.name); return words.every(w => n.includes(w)) }).sort((a, b) => Number(fold(b.name).startsWith(words[0])) - Number(fold(a.name).startsWith(words[0]))).slice(0, 50)
    : recentIds.flatMap(id => all.find(f => f.id === id) ?? []).slice(0, 15)
  const pick = (f: Item) => { setSel(f); setG(logs.filter(l => l.food_id === f.id).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]?.grams ?? f.portion_g ?? 100) }
  if (creating) return <FoodForm initial={q.trim()} onClose={() => setCreating(false)} onSaved={f => { setCreating(false); pick(f) }} />
  if (sel) return <Sheet title={sel.name} onClose={onClose} footer={<><button className="btn" onClick={() => setSel(null)}><ChevronLeft size={18} />Voltar</button>
    <button className="btn btn-main flex-1" disabled={!g} onClick={async () => { const id = await create('food_logs', { date, meal, food_id: sel.id, name: sel.name, grams: g!, ...portion(sel, g!) }); toast(`${sel.name} em ${meal}`, () => void remove('food_logs', id)); setSel(null); setQ('') }}>Adicionar</button></>}>
    <NumField label="Quantidade" unit="g" value={g} onChange={setG} />
    {sel.portion_g && <div className="flex gap-2 mt-3">{[1, 2, 3].map(n => <button key={n} className="chip" aria-pressed={g === n * sel.portion_g!} onClick={() => setG(n * sel.portion_g!)}>{n} {n === 1 ? 'porção' : 'porções'}</button>)}</div>}
    <MacroLine m={portion(sel, g ?? 0)} />
    {sel.source === 'Meu' && <button className="min-h-11 mt-2 text-bad font-semibold" onClick={() => { void remove('foods', sel.id); toast('Alimento excluído', () => void restore('foods', sel.id)); setSel(null) }}>Excluir dos meus alimentos</button>}</Sheet>
  return <Sheet title={`Adicionar em ${meal}`} onClose={onClose} footer={<button className="btn flex-1" onClick={() => setCreating(true)}><Plus size={18} />Cadastrar alimento</button>}>
    <input className="field" type="search" aria-label="Buscar alimento" placeholder="Buscar, ex.: arroz cozido" value={q} onChange={e => setQ(e.target.value)} />
    <div className="min-h-[45dvh] pt-2">
      {!words.length && <p className="text-soft text-sm py-2">{list.length ? 'Usados recentemente' : 'Digite o nome do alimento. O que você usar aparecerá aqui na próxima vez.'}</p>}
      {list.map(f => <button key={f.id} className="row" onClick={() => pick(f)}><span className="flex-1 min-w-0">{f.name}{f.source === 'Meu' && <span className="text-soft text-sm"> (meu)</span>}</span><span className="text-soft text-sm whitespace-nowrap">{num(f.kcal)} kcal/100 g</span></button>)}
      {!!words.length && !list.length && <p className="text-soft py-3">Nada encontrado para “{q}”. Cadastre com os dados do rótulo.</p>}
    </div></Sheet>
}

function FoodForm({ initial, onClose, onSaved }: { initial: string; onClose: () => void; onSaved: (f: Item) => void }) {
  const [name, setName] = useState(initial), [size, setSize] = useState<number | null>(100)
  const [m, setM] = useState<Record<keyof Macros, number | null>>({ kcal: null, protein: null, carbs: null, fat: null, fiber: null })
  const ok = name.trim() && size && m.kcal != null
  const f = (k: keyof Macros, label: string, unit?: string) => <NumField label={label} unit={unit} value={m[k]} onChange={v => setM(x => ({ ...x, [k]: v }))} />
  return <Sheet title="Cadastrar alimento" onClose={onClose} footer={<button className="btn btn-main flex-1" disabled={!ok} onClick={async () => {
    const per = portion({ kcal: m.kcal!, protein: m.protein ?? 0, carbs: m.carbs ?? 0, fat: m.fat ?? 0, fiber: m.fiber ?? 0 }, 10000 / size!)
    const data = { name: name.trim(), ...per, portion_g: size }
    onSaved({ ...data, id: await create('foods', data), source: 'Meu' })
  }}>Salvar alimento</button>}>
    <div className="grid gap-3"><TextField label="Nome" value={name} onChange={e => setName(e.target.value)} />
      <NumField label="Porção do rótulo" unit="g ou ml" value={size} onChange={setSize} /><p className="text-soft text-sm">Preencha com os valores dessa porção.</p>
      <div className="grid grid-cols-2 gap-3">{f('kcal', 'Calorias', 'kcal')}{f('protein', 'Proteína', 'g')}{f('carbs', 'Carboidrato', 'g')}{f('fat', 'Gordura total', 'g')}{f('fiber', 'Fibra', 'g')}</div></div></Sheet>
}
