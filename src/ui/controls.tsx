import { Minus, Plus } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { AISLES, aisleColor, isAisle, type AisleId } from '../lib/aisles.ts'
import { formatQty } from '../lib/format.ts'
import type { MemberId } from '../lib/types.ts'
import { sortedStores } from '../state/select.ts'
import { useData } from '../state/store.ts'
import { stepFor, unitOptionLabel } from '../lib/units.ts'
import { useDismiss, useDraft } from './hooks.ts'
import { icon } from './icon.ts'

export function Tick({ on, size = 22 }: { on: boolean; size?: number }) {
  return (
    <span className="tick" data-on={on} style={{ width: size, height: size }}>
      <svg viewBox="0 0 16 16" width={size * 0.68} height={size * 0.68} fill="none" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m3.6 8.4 3 3 5.8-6.4" />
      </svg>
    </span>
  )
}

export const AisleDot = ({ aisle, size = 7 }: { aisle: AisleId; size?: number }) => (
  <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: aisleColor(aisle) }} />
)

/** A member's initial. `solid` marks the person currently shopping. */
export function Initial({ id, size = 20, solid = false, title }: { id: MemberId; size?: number; solid?: boolean; title?: string }) {
  const name = useData().members[id]?.name ?? id
  const tone = id === 'laura'
    ? solid ? 'bg-terracotta text-white dark:text-canvas' : 'bg-terracotta-tint text-terracotta-text'
    : solid ? 'bg-sage text-on-sage' : 'bg-sage-tint text-sage-text'
  return (
    <span title={title} className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tone}`} style={{ width: size, height: size, fontSize: size * 0.5 }}>
      <span aria-hidden>{(name[0] ?? '').toUpperCase()}</span>
      {title && <span className="sr-only">{title}</span>}
    </span>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label, full = false }: {
  value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; full?: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-[10px] bg-well p-[3px] ${full ? 'w-full' : ''}`}>
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={o.value === value} aria-label={o.title} onClick={() => onChange(o.value)}
          className={`relative inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[8px] px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors before:absolute before:-inset-y-[3px] before:inset-x-0 lg:h-[34px] ${full ? 'flex-1' : ''} ${o.value === value ? 'bg-paper text-ink shadow-[0_0_0_1px_var(--line)]' : 'text-ink-2 hover:text-ink'}`}
        >{o.label}</button>
      ))}
    </div>
  )
}

export function Field({ label, hint, children, className = '' }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 cursor-default ${className}`}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12.5px] text-ink-2">{hint}</span>}
    </label>
  )
}

export function QtyStepper({ qty, unit, onChange }: { qty: number; unit: string; onChange: (qty: number) => void }) {
  const step = stepFor(unit)
  const draft = useDraft(formatQty(qty), (text) => {
    const n = Number(text)
    if (n > 0 && n < 10000) onChange(n)
  })
  const nudge = (dir: 1 | -1) => {
    // Land on whole steps: 1.3 lb goes to 1.5, then 2.
    const next = dir > 0 ? Math.floor(qty / step + 1e-6) + 1 : Math.ceil(qty / step - 1e-6) - 1
    onChange(Math.max(step, Math.round(next * step * 1000) / 1000))
  }
  return (
    <div className="flex h-11 items-center rounded-[10px] bg-paper shadow-[inset_0_0_0_1px_var(--line-strong)] focus-within:shadow-[inset_0_0_0_2px_var(--sage)] lg:h-10">
      <button type="button" className="flex h-full w-11 shrink-0 items-center justify-center text-ink-2 enabled:hover:text-ink disabled:opacity-30" disabled={qty <= step} onClick={() => nudge(-1)} aria-label="Less"><Minus {...icon(16)} /></button>
      <input {...draft} inputMode="decimal" aria-label="Quantity" className="h-full w-full min-w-0 bg-transparent text-center text-[16px] font-medium tabular-nums outline-none lg:text-[15px]" />
      <button type="button" className="flex h-full w-11 shrink-0 items-center justify-center text-ink-2 hover:text-ink" onClick={() => nudge(1)} aria-label="More"><Plus {...icon(16)} /></button>
    </div>
  )
}

export function UnitSelect({ value, options, onChange }: { value: string; options: string[]; onChange: (u: string) => void }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Unit">
      {(options.includes(value) ? options : [...options, value]).map((u) => <option key={u} value={u}>{unitOptionLabel(u)}</option>)}
    </select>
  )
}

export function AisleSelect({ value, onChange, ...rest }: { value: AisleId; onChange: (a: AisleId) => void; 'aria-label'?: string }) {
  return (
    <select {...rest} className="field" value={value} onChange={(e) => isAisle(e.target.value) && onChange(e.target.value)}>
      {AISLES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  )
}

export function StoreSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const stores = sortedStores(useData())
  return (
    <select className="field" value={stores.some((s) => s.id === value) ? value : ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">Any store</option>
      {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}

export function PriceInput({ value, onChange }: { value: number | null; onChange: (p: number | null) => void }) {
  const draft = useDraft(value === null ? '' : value.toFixed(2), (text) => {
    const clean = text.replace(/[$,\s]/g, '')
    if (!clean) onChange(null)
    else if (/^\d{0,5}(\.\d{0,2})?$/.test(clean) && clean !== '.') onChange(Number(clean))
  })
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2">$</span>
      <input {...draft} inputMode="decimal" placeholder="0.00" className="field pl-6.5 tabular-nums" />
    </div>
  )
}

export function Switch({ on, onChange, label, hint, icon: lead }: { on: boolean; onChange: (on: boolean) => void; label: string; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-ink-2">{hint}</span>}
      </span>
      <span className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-sage' : 'bg-line-strong'}`}>
        <span className={`absolute top-[3px] left-[3px] size-5 rounded-full bg-white transition-transform duration-200 ease-calm ${on ? 'translate-x-[18px]' : ''}`} />
      </span>
    </button>
  )
}

export interface MenuItem { label: string; icon: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean; checked?: boolean; detail?: ReactNode }

/** A button that opens a short list of choices. `null` draws a divider. */
export function Menu({ trigger, items, label, align = 'right', className = 'icon-btn' }: {
  trigger: ReactNode; items: (MenuItem | null)[]; label: string; align?: 'left' | 'right'; className?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const ref = useDismiss(open, () => {
    setOpen(false)
    button.current?.focus()
  })
  const move = (dir: number) => {
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('[role^=menuitem]:not(:disabled)') ?? [])]
    const at = all.indexOf(document.activeElement as HTMLElement)
    all[(at + dir + all.length) % all.length]?.focus()
  }
  return (
    <div ref={ref} className="relative min-w-0" onKeyDown={(e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      e.preventDefault()
      if (open) move(e.key === 'ArrowDown' ? 1 : -1)
      else setOpen(true)
    }}>
      <button ref={button} type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen(!open)}>{trigger}</button>
      {open && (
        <div id={id} role="menu" aria-label={label} className={`sheet-center absolute top-full z-30 mt-1.5 max-h-[70vh] w-max max-w-[min(300px,calc(100vw-32px))] min-w-[216px] overflow-y-auto rounded-xl border border-line bg-paper p-1.5 shadow-pop ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {items.map((it, i) => it === null ? <div key={i} role="separator" className="mx-2.5 my-1.5 h-px bg-line" /> : (
            <button
              key={i} type="button" role={it.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={it.checked} disabled={it.disabled}
              onClick={() => {
                setOpen(false)
                button.current?.focus()
                it.onSelect()
              }}
              className={`flex h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-[14px] font-medium outline-offset-[-2px] transition-colors enabled:hover:bg-well disabled:opacity-40 lg:h-10 ${it.danger ? 'text-terracotta-text' : ''}`}
            >
              <span className={it.danger ? '' : 'text-ink-2'}>{it.icon}</span>
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
              {it.detail}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[400px] flex-col items-center px-4 py-16 text-center">
      <p className="font-serif text-[24px] leading-snug text-balance italic">{title}</p>
      <p className="mt-2 text-[14.5px] text-pretty text-ink-2">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, lede, actions }: { title: string; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:mb-8">
      <div className="min-w-0">
        <h1 className="font-serif text-[30px] leading-[1.15] font-medium tracking-[-0.01em] lg:text-[38px]">{title}</h1>
        {lede && <p className="mt-1.5 text-[14.5px] text-ink-2">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function AisleHeading({ aisle, name, count }: { aisle: AisleId; name: string; count?: number }) {
  return (
    <h2 className="flex items-center gap-2.5 border-b border-line pb-2 text-[13px] font-semibold">
      <AisleDot aisle={aisle} />
      {name}
      {count !== undefined && <span className="font-normal text-ink-2 tabular-nums">{count}</span>}
    </h2>
  )
}
