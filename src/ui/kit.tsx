import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { parseNum } from '../lib/format'

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose() }}
      onClick={e => { if (e.target === ref.current) onClose() }}>
      <header className="flex items-center gap-2 pl-4 pr-2 pt-2 pb-1">
        <h2 id={id} className="flex-1 min-w-0 truncate">{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={20} /></button>
      </header>
      <div className="overflow-y-auto px-4 pb-4 flex-1 min-h-0">{children}</div>
      {footer && <footer className="p-4 pt-2 flex gap-2" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>{footer}</footer>}
    </dialog>
  )
}

/** Campo numérico que aceita vírgula. onChange só recebe valores válidos (ou null se vazio). */
export function NumField({ value, onChange, label, unit, compact, placeholder, autoFocus }: {
  value: number | null; onChange: (n: number | null) => void; label: string; unit?: string; compact?: boolean; placeholder?: string; autoFocus?: boolean
}) {
  const show = (n: number | null) => n == null ? '' : String(n).replace('.', ',')
  const [text, setText] = useState(show(value))
  const focused = useRef(false)
  const id = useId()
  useEffect(() => { if (!focused.current || parseNum(text) !== value) setText(t => parseNum(t) === value ? t : show(value)) }, [value])
  const input = <input id={id} className={`field ${compact ? 'text-center px-1!' : ''}`} inputMode="decimal" autoComplete="off" value={text}
    placeholder={placeholder} autoFocus={autoFocus} aria-label={compact ? label : undefined} aria-invalid={parseNum(text) === undefined}
    onFocus={e => { focused.current = true; e.target.select() }}
    onBlur={() => { focused.current = false; if (parseNum(text) === undefined) setText(show(value)) }}
    onChange={e => { setText(e.target.value); const n = parseNum(e.target.value); if (n !== undefined && n !== value) onChange(n) }} />
  if (compact) return input
  return <div><label className="label" htmlFor={id}>{label}{unit && ` (${unit})`}</label>{input}</div>
}

export function TextField({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return <div><label className="label" htmlFor={id}>{label}</label><input id={id} className="field" {...p} /></div>
}
export function SelectField({ label, children, ...p }: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return <div><label className="label" htmlFor={id}>{label}</label><select id={id} className="field" {...p}>{children}</select></div>
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="py-6 text-soft flex flex-col items-start gap-3"><p className="max-w-[46ch]">{children}</p>{action}</div>
}

let showToast: (t: { text: string; undo?: () => void }) => void = () => {}
export const toast = (text: string, undo?: () => void) => showToast({ text, undo })
export function Toaster() {
  const [t, setT] = useState<{ text: string; undo?: () => void } | null>(null)
  useEffect(() => { showToast = setT }, [])
  useEffect(() => { if (t) { const h = setTimeout(() => setT(null), 6000); return () => clearTimeout(h) } }, [t])
  return <div role="status" className="fixed z-40 inset-x-4 bottom-24 md:bottom-6 flex justify-center pointer-events-none">
    {t && <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-ink text-bg pl-4 pr-2 min-h-12 max-w-md">
      <span className="py-2">{t.text}</span>
      {t.undo && <button className="px-3 min-h-11 font-semibold underline underline-offset-4" onClick={() => { t.undo!(); setT(null) }}>Desfazer</button>}
      {!t.undo && <span className="w-2" />}
    </div>}
  </div>
}
