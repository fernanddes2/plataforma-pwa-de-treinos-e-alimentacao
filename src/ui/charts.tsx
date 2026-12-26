import { useEffect, useRef, useState } from 'react'
import { num, parseDate, shortDate } from '../lib/format'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(ref.current!); return () => o.disconnect() }, [])
  return [ref, w] as const
}
export function niceStep(range: number, ticks = 4) {
  const raw = Math.max(range, 1e-6) / ticks, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p
}
const Key = ({ color, children }: { color: string; children: React.ReactNode }) =>
  <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-[3px]" style={{ background: color }} />{children}</span>

export interface DayBar { date: string; eaten: number | null; burned: number | null }
const balance = (d: DayBar) => d.eaten == null || d.burned == null ? null : d.eaten - d.burned
const signed = (n: number | null) => n == null ? '–' : (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(Math.round(n)))

export function BalanceChart({ data }: { data: DayBar[] }) {
  const [ref, w] = useWidth()
  const [sel, setSel] = useState<number | null>(null)
  const H = 190, top = 10, bottom = 24, left = 42
  const max = Math.max(1000, ...data.flatMap(d => [d.eaten ?? 0, d.burned ?? 0]))
  const step = niceStep(max), yMax = Math.ceil(max / step) * step
  const y = (v: number) => top + (1 - v / yMax) * (H - top - bottom)
  const band = (w - left) / data.length, bw = Math.min(18, (band - 10) / 2)
  const bar = (x: number, v: number, c: string) => {
    const h = y(0) - y(v), r = Math.min(4, h, bw / 2)
    return h > 0 && <path fill={c} d={`M${x} ${y(0)}V${y(v) + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z`} />
  }
  const wd = (d: string) => parseDate(d).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)
  const cur = sel == null ? null : data[sel]
  return <div>
    <div className="flex flex-wrap gap-x-4 text-sm text-soft mb-1"><Key color="var(--eat)">Ingeridas</Key><Key color="var(--burn)">Gastas (estimativa)</Key></div>
    <p className="text-sm min-h-6" aria-live="polite">{cur
      ? <><b>{shortDate(cur.date)}</b>: comeu {num(cur.eaten)}, gastou {num(cur.burned)}, saldo {signed(balance(cur))} kcal</>
      : <span className="text-soft">Toque em um dia para ver os valores.</span>}</p>
    <div ref={ref} onMouseLeave={() => setSel(null)}>{w > 0 && <svg width={w} height={H} role="group" aria-label="Calorias ingeridas e gastas por dia">
      {Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step).map(t => <g key={t}>
        <line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke="var(--line)" />
        <text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--soft)">{num(t)}</text></g>)}
      {data.map((d, i) => { const cx = left + band * (i + .5); return <g key={d.date} tabIndex={0} role="img" style={{ outlineOffset: -2 }}
        aria-label={`${shortDate(d.date)}: ingeridas ${num(d.eaten)}, gastas ${num(d.burned)} kcal`}
        onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} onFocus={() => setSel(i)}>
        <rect x={left + band * i} y={0} width={band} height={H} fill={sel === i ? 'var(--fill)' : 'transparent'} rx="8" opacity=".7" />
        {bar(cx - bw - 1, d.eaten ?? 0, 'var(--eat)')}{bar(cx + 1, d.burned ?? 0, 'var(--burn)')}
        <text x={cx} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--soft)">{wd(d.date)}</text></g> })}
    </svg>}</div>
    <details className="text-sm mt-2"><summary className="text-soft py-2 cursor-pointer">Ver em tabela</summary>
      <table className="w-full"><thead><tr className="text-soft text-left"><th className="font-normal">Dia</th><th className="font-normal text-right">Ingeridas</th><th className="font-normal text-right">Gastas</th><th className="font-normal text-right">Saldo</th></tr></thead>
        <tbody>{data.map(d => <tr key={d.date} className="border-t border-line"><td className="py-1.5">{shortDate(d.date)}</td><td className="text-right">{num(d.eaten)}</td><td className="text-right">{num(d.burned)}</td><td className="text-right">{signed(balance(d))}</td></tr>)}</tbody></table>
    </details>
  </div>
}

export function LineChart({ data, unit, label }: { data: { date: string; value: number }[]; unit: string; label: string }) {
  const [ref, w] = useWidth()
  const [sel, setSel] = useState<number | null>(null)
  const H = 180, top = 22, bottom = 24, left = 42, right = 16
  const vs = data.map(d => d.value), lo = Math.min(...vs), hi = Math.max(...vs)
  const step = niceStep(Math.max(hi - lo, hi * .05, 1), 3), y0 = Math.max(0, Math.floor(lo / step) * step - (lo === hi ? step : 0)), y1 = Math.max(y0 + step, Math.ceil(hi / step) * step)
  const t0 = parseDate(data[0].date).getTime(), t1 = parseDate(data[data.length - 1].date).getTime()
  const x = (d: string) => left + 6 + (t1 === t0 ? .5 : (parseDate(d).getTime() - t0) / (t1 - t0)) * (w - left - right - 6)
  const y = (v: number) => top + (1 - (v - y0) / (y1 - y0)) * (H - top - bottom)
  const i = sel ?? data.length - 1, p = data[i]
  const pick = (clientX: number, el: Element) => {
    const px = clientX - el.getBoundingClientRect().left
    setSel(data.reduce((b, d, k) => Math.abs(x(d.date) - px) < Math.abs(x(data[b].date) - px) ? k : b, 0))
  }
  return <div>
    <p className="text-sm min-h-6" aria-live="polite"><b>{num(p.value, 1)} {unit}</b> <span className="text-soft">em {shortDate(p.date)}</span></p>
    <div ref={ref}>{w > 0 && <svg width={w} height={H} role="img" tabIndex={0} aria-label={`${label}: de ${num(data[0].value, 1)} a ${num(data[data.length - 1].value, 1)} ${unit}`} style={{ touchAction: 'pan-y' }}
      onPointerMove={e => pick(e.clientX, e.currentTarget)} onPointerDown={e => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setSel(null)}
      onKeyDown={e => { if (e.key === 'ArrowLeft') setSel(Math.max(0, i - 1)); if (e.key === 'ArrowRight') setSel(Math.min(data.length - 1, i + 1)) }}>
      {Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, k) => y0 + k * step).map(t => <g key={t}>
        <line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--soft)">{num(t, 1)}</text></g>)}
      {sel != null && <line x1={x(p.date)} x2={x(p.date)} y1={top} y2={H - bottom} stroke="var(--soft)" />}
      <polyline fill="none" stroke="var(--burn)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={data.map(d => `${x(d.date)},${y(d.value)}`).join(' ')} />
      {(data.length <= 12 ? data : [p]).map((d, k) => <circle key={k} cx={x(d.date)} cy={y(d.value)} r={d === p ? 5.5 : 4} fill="var(--burn)" stroke="var(--card)" strokeWidth="2" />)}
      {t1 === t0 ? <text x={x(data[0].date)} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--soft)">{shortDate(data[0].date)}</text> : <>
        <text x={left} y={H - 6} fontSize="12" fill="var(--soft)">{shortDate(data[0].date)}</text>
        <text x={w} y={H - 6} textAnchor="end" fontSize="12" fill="var(--soft)">{shortDate(data[data.length - 1].date)}</text></>}
    </svg>}</div>
    <details className="text-sm mt-2"><summary className="text-soft py-2 cursor-pointer">Ver em tabela</summary>
      <table className="w-full"><tbody>{[...data].reverse().map((d, k) => <tr key={k} className="border-t border-line"><td className="py-1.5">{shortDate(d.date)}</td><td className="text-right">{num(d.value, 1)} {unit}</td></tr>)}</tbody></table></details>
  </div>
}
