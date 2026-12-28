import { aisleName } from '../lib/aisles.ts'
import { formatAmount, formatLongDate } from '../lib/format.ts'
import { aisleOrderFor, byUrgency, groupByAisle, itemsOf, storeName, useActiveList } from '../state/select.ts'
import { useData, usePrefs } from '../state/store.ts'

/** The paper version of the active list. Hidden on screen. */
export function PrintView() {
  const data = useData()
  const { filter } = usePrefs()
  const list = useActiveList()
  if (!list) return null
  const all = itemsOf(data, list.id)
  const store = filter !== 'all' && all.some((i) => i.storeId === filter) ? filter : 'all'
  const items = all.filter((i) => !i.checked && (store === 'all' || i.storeId === store)).sort(byUrgency)
  return (
    <div className="print-only" aria-hidden>
      <div className="mb-5 border-b border-black pb-2">
        <p className="font-serif text-[26pt] leading-tight font-medium">{list.name}</p>
        <p className="text-[10pt]">{[store !== 'all' && storeName(data, store), formatLongDate()].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="columns-2 gap-10">
        {groupByAisle(items, aisleOrderFor(data, store)).map((g) => (
          <section key={g.aisle} className="mb-5 break-inside-avoid">
            <p className="mb-1.5 text-[10pt] font-bold">{aisleName(g.aisle)}</p>
            {g.rows.map((i) => (
              <div key={i.id} className="flex items-start gap-2.5 py-[3pt] text-[11pt] leading-snug">
                <span className="mt-[2pt] size-[10pt] shrink-0 rounded-[2pt] border border-black" />
                <span>
                  {formatAmount(i.qty, i.unit) && `${formatAmount(i.qty, i.unit)} `}<b className="font-semibold">{i.name}</b>{i.urgent && ' (urgent)'}
                  {(i.note || (store === 'all' && i.storeId)) && <span className="block text-[9pt] text-[#444]">{[store === 'all' && i.storeId && storeName(data, i.storeId), i.note].filter(Boolean).join(' · ')}</span>}
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
