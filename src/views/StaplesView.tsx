import { Check, PackagePlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { DEFAULT_AISLE_ORDER, aisleName } from '../lib/aisles.ts'
import { formatAmount, money } from '../lib/format.ts'
import type { Staple, StockStatus } from '../lib/types.ts'
import { restock, setStock, toggleStapleOnList } from '../state/actions.ts'
import { findOnList, groupByAisle, itemsOf, storeName, useActiveList } from '../state/select.ts'
import { useData } from '../state/store.ts'
import { openSheet } from '../state/ui.ts'
import { AisleHeading, Empty, PageHeader, Segmented } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'

const STOCK: { value: StockStatus; label: string; title: string; on: string }[] = [
  { value: 'in', label: 'In stock', title: 'In stock', on: 'bg-sage-tint text-sage-text' },
  { value: 'low', label: 'Low', title: 'Running low', on: 'bg-ochre-tint text-ochre-text' },
  { value: 'out', label: 'Out', title: 'Out', on: 'bg-terracotta-tint text-terracotta-text' },
]

function StockPicker({ staple }: { staple: Staple }) {
  return (
    <div role="radiogroup" aria-label={`${staple.name}, stock`} className="flex shrink-0">
      {STOCK.map((s) => (
        <button key={s.value} type="button" role="radio" aria-checked={staple.status === s.value} aria-label={s.title} onClick={() => setStock(staple.id, s.value)}
          className="group flex h-11 items-center rounded-lg px-[1px] text-[13px] font-medium lg:h-9">
          <span className={`rounded-lg px-2.5 py-1.5 transition-colors ${staple.status === s.value ? s.on : 'text-ink-2 group-hover:text-ink'}`}>{s.label}</span>
        </button>
      ))}
    </div>
  )
}

export function StaplesView() {
  const data = useData()
  const list = useActiveList()
  const [show, setShow] = useState<'all' | 'low'>('all')
  const staples = Object.values(data.staples).sort((a, b) => a.name.localeCompare(b.name))
  const needed = staples.filter((s) => s.status !== 'in')
  const onList = itemsOf(data, list?.id)
  const groups = groupByAisle(show === 'all' ? staples : needed, DEFAULT_AISLE_ORDER)
  const newStaple = () => openSheet({ kind: 'staple', id: null })

  return (
    <>
      <PageHeader title="Usual Staples" lede={list ? <>What you always keep around. Adding to <span className="font-medium text-ink">{list.name}</span>.</> : 'What you always keep around.'}
        actions={staples.length > 0 && <>
          <button type="button" className="btn btn-plain" onClick={newStaple}><Plus {...icon()} />New staple</button>
          <button type="button" className="btn btn-primary" disabled={!needed.length || !list} onClick={restock}><PackagePlus {...icon()} />Restock Low &amp; Out</button>
        </>} />
      {!staples.length ? (
        <Empty title="An empty shelf" action={<button type="button" className="btn btn-primary" onClick={newStaple}><Plus {...icon()} />New staple</button>}>
          Add the things you buy every week. Mark them low or out as you notice, then restock in one tap.
        </Empty>
      ) : <>
        <Segmented label="Show" value={show} onChange={setShow} options={[{ value: 'all', label: <>All <span className="tabular-nums opacity-70">{staples.length}</span></> }, { value: 'low', label: <>Low &amp; out <span className="tabular-nums opacity-70">{needed.length}</span></> }]} />
        {!groups.length && <Empty title="Fully stocked">Nothing is running low. Mark a staple Low or Out and it will show up here.</Empty>}
        <div className="mt-7 space-y-8">
          {groups.map((g) => (
            <section key={g.aisle} aria-label={aisleName(g.aisle)}>
              <AisleHeading aisle={g.aisle} name={aisleName(g.aisle)} count={g.rows.length} />
              <ul>
                {g.rows.map((s) => {
                  const added = Boolean(findOnList(onList, s.name))
                  const meta = [formatAmount(s.qty, s.unit, true), s.storeId && storeName(data, s.storeId), s.price !== null && money(s.price)].filter(Boolean).join(' · ')
                  return (
                    <li key={s.id} className="flex flex-wrap items-center gap-x-3 border-b border-line py-2 lg:flex-nowrap lg:py-1.5">
                      <button type="button" className="min-h-11 w-full min-w-0 rounded-lg text-left lg:w-auto lg:flex-1" aria-label={`Edit ${s.name}`} onClick={() => openSheet({ kind: 'staple', id: s.id })}>
                        <span className="block font-medium break-words">{s.name}</span>
                        <span className="block truncate text-[13px] text-ink-2 tabular-nums">{meta}</span>
                      </button>
                      <div className="-ml-2 lg:ml-0"><StockPicker staple={s} /></div>
                      <button type="button" aria-pressed={added} aria-label={added ? `${s.name} is on the list. Remove` : `Add ${s.name} to list`} disabled={!list} onClick={() => toggleStapleOnList(s)}
                        className={`btn ml-auto px-3 text-[13.5px] lg:h-9 lg:w-[122px] ${added ? 'text-sage-text hover:bg-sage-tint' : 'btn-plain'}`}>
                        {added ? <><Check {...icon(16)} />On List</> : <><Plus {...icon(16)} />Add to List</>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </>}
    </>
  )
}
