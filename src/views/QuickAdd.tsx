import { CornerDownLeft, Plus } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { aisleName } from '../lib/aisles.ts'
import { normalizeName } from '../lib/dictionary.ts'
import { formatAmount, money, plural } from '../lib/format.ts'
import { parseQuickAdd } from '../lib/parse.ts'
import { quickAdd } from '../state/actions.ts'
import { knownItems, sortedStores, storeName, suggest } from '../state/select.ts'
import { useData } from '../state/store.ts'
import { showToast } from '../state/ui.ts'
import { AisleDot } from '../ui/controls.tsx'
import { useDismiss, useIsDesktop } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'

const Chip = ({ children, tone = '' }: { children: React.ReactNode; tone?: string }) => (
  <span className={`inline-flex h-6 max-w-[180px] items-center gap-1.5 rounded-md border border-line px-2 text-[12px] font-medium text-ink-2 tabular-nums ${tone}`}><span className="contents truncate">{children}</span></span>
)

/** One line in, one tidy item out, with a preview of what was understood. */
export function QuickAdd({ store, inline = false }: { store: string; inline?: boolean }) {
  const data = useData()
  const desktop = useIsDesktop()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const box = useDismiss(open && !inline, () => setOpen(false))

  const stores = useMemo(() => sortedStores(data), [data])
  const known = useMemo(() => knownItems(data), [data])
  const parsed = useMemo(() => parseQuickAdd(text, stores), [text, stores])
  const memory = known.get(normalizeName(parsed.name))
  const matches = useMemo(() => suggest(known, parsed.name).filter((s) => s.name !== parsed.name), [known, parsed.name])

  useEffect(() => {
    if (inline) return
    const key = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t.closest('input, textarea, select, [role=dialog]') || document.querySelector('[role=dialog]')) return
      e.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [inline])

  const add = (index: number) => {
    const pick = index > 0 ? matches[index - 1] : undefined
    if (!quickAdd(pick ? { ...parsed, name: pick.name } : parsed, store, pick)) return
    setText('')
    setActive(0)
    input.current?.focus()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : matches.length)) % (matches.length + 1))
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      add(active)
    } else if (e.key === 'Escape' && !inline) {
      setText('')
      input.current?.blur()
    }
  }

  // Pasting several lines adds several items.
  const onPaste = (e: ClipboardEvent) => {
    const lines = e.clipboardData.getData('text').split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•☐☑]|\[.?\])\s*/, '').trim()).filter(Boolean)
    if (lines.length < 2) return
    e.preventDefault()
    const n = lines.filter((l) => quickAdd(parseQuickAdd(l, stores), store)).length
    showToast(`${plural(n, 'item')} added from your clipboard`)
  }

  const shown = parsed.name !== '' && (open || inline)
  const amount = formatAmount(parsed.qty, parsed.unit, parsed.hasQty)
  const storeLabel = parsed.newStore ? `${parsed.newStore} (new store)` : parsed.storeId ?? store ? storeName(data, parsed.storeId ?? store) : ''
  const price = parsed.price ?? (memory && memory.unit === parsed.unit ? memory.price : null)
  const aisle = memory?.aisle ?? parsed.aisle

  return (
    <div ref={box} className="relative">
      <div className="flex h-[52px] items-center rounded-xl border border-line-strong bg-paper transition-colors focus-within:border-sage focus-within:shadow-[0_0_0_1px_var(--sage)]">
        <Plus {...icon(20)} className="ml-4 shrink-0 text-ink-2" />
        <input
          ref={input} value={text} data-autofocus={inline || undefined} enterKeyHint="done" autoComplete="off" autoCapitalize="none" spellCheck={false}
          role="combobox" aria-label="Add an item" aria-expanded={shown} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={shown ? `${listId}-${active}` : undefined}
          placeholder={desktop ? 'Add an item, like “2 lb apples @Costco $5”' : 'Add an item'}
          onFocus={() => setOpen(true)} onKeyDown={onKeyDown} onPaste={onPaste}
          onChange={(e) => {
            setText(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] outline-none"
        />
        {parsed.name
          ? <button type="button" className="btn btn-primary mr-1 px-4" onClick={() => add(0)}>Add</button>
          : !inline && <kbd className="mr-4 hidden rounded-md border border-line px-1.5 py-0.5 font-sans text-[12px] text-ink-2 lg:block">/</kbd>}
      </div>
      {shown && (
        <div id={listId} role="listbox" aria-label="Suggestions" className={inline ? 'mt-2' : 'absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-line bg-paper p-1.5 shadow-pop'}>
          <div role="option" id={`${listId}-0`} aria-selected={active === 0} onClick={() => add(0)} onPointerEnter={() => setActive(0)}
            className={`flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg px-2.5 py-2 ${active === 0 ? 'bg-well' : ''}`}>
            <span className="mr-1 text-[14.5px] font-semibold break-words">{parsed.name}</span>
            {amount && <Chip>{amount}</Chip>}
            <Chip><AisleDot aisle={aisle} />{aisleName(aisle)}</Chip>
            {storeLabel && <Chip>{storeLabel}</Chip>}
            {price !== null && <Chip>{money(price)}</Chip>}
            {parsed.note && <Chip><i className="truncate">{parsed.note}</i></Chip>}
            {parsed.urgent && <Chip tone="border-transparent! bg-terracotta-tint text-terracotta-text!">Urgent</Chip>}
            <CornerDownLeft {...icon(14)} className="ml-auto hidden text-ink-3 lg:block" />
          </div>
          {matches.map((s, i) => (
            <div key={s.name} role="option" id={`${listId}-${i + 1}`} aria-selected={active === i + 1} onClick={() => add(i + 1)} onPointerEnter={() => setActive(i + 1)}
              className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[14.5px] lg:min-h-10 ${active === i + 1 ? 'bg-well' : ''}`}>
              <AisleDot aisle={s.aisle} />
              <span className="truncate">{s.name}</span>
              <span className="ml-auto shrink-0 text-[13px] text-ink-2 tabular-nums">
                {[formatAmount(s.qty, s.unit), s.storeId && storeName(data, s.storeId)].filter(Boolean).join(' · ')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
