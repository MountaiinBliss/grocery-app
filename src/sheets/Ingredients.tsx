import type { ReactNode } from 'react'
import { formatAmount } from '../lib/format.ts'
import { findOnList, findStaple, itemsOf, useActiveList } from '../state/select.ts'
import type { Line } from '../state/ingredients.ts'
import { useData } from '../state/store.ts'
import { AisleDot, Tick } from '../ui/controls.tsx'

const Badge = ({ children, tone }: { children: ReactNode; tone: string }) => (
  <span className={`inline-flex h-6 shrink-0 items-center rounded-md px-2 text-[12px] font-medium tabular-nums ${tone}`}>{children}</span>
)

export function IngredientChecklist({ lines, skipped, onToggle, showSource = false }: { lines: Line[]; skipped: Set<string>; onToggle: (key: string) => void; showSource?: boolean }) {
  const data = useData()
  const list = useActiveList()
  const items = itemsOf(data, list?.id)
  return (
    <ul className="border-t border-line">
      {lines.map((l) => {
        const listed = findOnList(items, l.name)
        const status = findStaple(data, l.name)?.status
        const on = !skipped.has(l.key)
        const amount = formatAmount(l.qty, l.unit, true)
        const detail = showSource ? l.source : l.note
        return (
          <li key={l.key} className="border-b border-line">
            <button type="button" role="checkbox" aria-checked={on} onClick={() => onToggle(l.key)} className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left outline-offset-[-3px]">
              <Tick on={on} size={20} />
              <AisleDot aisle={l.aisle} />
              <span className={`min-w-0 flex-1 text-[15px] transition-colors ${on ? '' : 'text-ink-2'}`}>
                {amount && <span className="font-semibold tabular-nums">{amount} </span>}{l.name}
                {detail && <span className={`text-ink-2 ${showSource ? 'block truncate text-[13px]' : ''}`}>{showSource ? detail : `, ${detail}`}</span>}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row">
                {listed && <Badge tone="bg-sage-tint text-sage-text">On list{formatAmount(listed.qty, listed.unit) && `: ${formatAmount(listed.qty, listed.unit)}`}</Badge>}
                {status === 'in' && <Badge tone="bg-well text-ink-2">In stock</Badge>}
                {status === 'low' && <Badge tone="bg-ochre-tint text-ochre-text">Running low</Badge>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
