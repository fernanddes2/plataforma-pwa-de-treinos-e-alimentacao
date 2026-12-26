import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { addDays, dayLabel, isoDate } from '../lib/format'

/** Dia escolhido fica no endereço, então sobrevive a recarregar e a voltar. */
export function useDay() {
  const [q, setQ] = useSearchParams()
  const v = q.get('dia')
  const date = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : isoDate()
  return { date, isToday: date === isoDate(), setDate: (d: string) => setQ(d === isoDate() ? {} : { dia: d }, { replace: true }) }
}
export function DayNav({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  return <div className="flex items-center -mx-2">
    <button className="icon-btn" aria-label="Dia anterior" onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
    <h1 className="relative px-1">{dayLabel(date)}
      <input type="date" aria-label="Escolher data" className="absolute inset-0 opacity-0 w-full cursor-pointer" value={date} max={isoDate()}
        onClick={e => { try { e.currentTarget.showPicker() } catch { /* navegador sem suporte */ } }} onChange={e => e.target.value && setDate(e.target.value)} /></h1>
    <button className="icon-btn disabled:opacity-30" aria-label="Próximo dia" disabled={date >= isoDate()} onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button>
  </div>
}
