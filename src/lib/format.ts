const pad = (n: number) => String(n).padStart(2, '0')
/** Data local (não UTC): às 22h no Brasil ainda é hoje. */
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d) }
export const num = (n: number | null | undefined, dec = 0) => n == null ? '–' : n.toLocaleString('pt-BR', { maximumFractionDigits: dec })
export const dayLabel = (s: string) => {
  const t = isoDate()
  if (s === t) return 'Hoje'
  if (s === addDays(t, -1)) return 'Ontem'
  return parseDate(s).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')
}
export const shortDate = (s: string) => parseDate(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
/** Aceita vírgula ou ponto. '' → null; inválido → undefined */
export function parseNum(s: string): number | null | undefined {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}
export const clock = (sec: number) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${pad(s % 60)}` }
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
