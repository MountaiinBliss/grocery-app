import { ChevronDown, Copy, CopyPlus, Ellipsis, Flag, Pencil, Plus, Printer, ShoppingBasket, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { aisleName } from '../lib/aisles.ts'
import { formatAmount, money } from '../lib/format.ts'
import { lineTotal } from '../lib/units.ts'
import type { Item } from '../lib/types.ts'
import { deleteList, duplicateList, finishTrip, toggleItem, uncheckAll } from '../state/actions.ts'
import { aisleOrderFor, byUrgency, groupByAisle, itemsOf, sortedLists, sortedStores, storeName, totalOf, useActiveList } from '../state/select.ts'
import { listAsText } from '../state/share.ts'
import { setPrefs, useData, usePrefs } from '../state/store.ts'
import { flashed, openSheet, settling, showToast } from '../state/ui.ts'
import { AisleHeading, Empty, Initial, Menu, Tick } from '../ui/controls.tsx'
import { copyText } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { QuickAdd } from './QuickAdd.tsx'

function Row({ item, showStore }: { item: Item; showStore: boolean }) {
  const data = useData()
  const leaving = settling.use().has(item.id)
  const flash = flashed.use()
  const ref = useRef<HTMLLIElement>(null)
  const hit = flash?.id === item.id ? flash.n : 0
  useEffect(() => {
    if (hit) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [hit])

  const by = item.checked ? item.checkedBy : item.addedBy
  const amount = formatAmount(item.qty, item.unit)
  const meta = [showStore && item.storeId && storeName(data, item.storeId), item.note].filter(Boolean)
  return (
    <li ref={ref} className="row-fold scroll-my-32" data-leaving={leaving}>
      <div>
        <div key={hit} className={`relative -mx-3 flex items-center rounded-lg transition-colors after:absolute after:inset-x-3 after:bottom-0 after:left-12 after:h-px after:bg-line hover:bg-paper ${hit ? 'row-flash' : ''}`}>
          <button type="button" role="checkbox" aria-checked={item.checked} aria-label={item.name} onClick={() => toggleItem(item)} className="flex w-12 shrink-0 items-center justify-center self-stretch rounded-lg outline-offset-[-4px]"><Tick on={item.checked} /></button>
          <button type="button" onClick={() => openSheet({ kind: 'item', id: item.id })} aria-label={`Edit ${item.name}`} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-3 text-left outline-offset-[-3px]">
            <span className="min-w-0 flex-1">
              <span className="break-words">
                <span className="strike font-medium" data-on={item.checked}>{item.name}</span>
                {amount && <span className="ml-2 text-ink-2 tabular-nums">{amount}</span>}
                {item.urgent && !item.checked && <span className="ml-2 inline-flex translate-y-[2px] items-center gap-1 text-[12.5px] font-medium text-terracotta-text"><Flag {...icon(13)} />Urgent</span>}
              </span>
              {meta.length > 0 && !item.checked && <span className="mt-px block truncate text-[13px] text-ink-2">{meta.join(' · ')}</span>}
            </span>
            {item.price !== null && <span className="shrink-0 text-[13.5px] text-ink-2 tabular-nums">{money(lineTotal(item))}</span>}
            {by && <Initial id={by} size={20} title={`${item.checked ? 'Checked off' : 'Added'} by ${data.members[by]?.name ?? by}`} />}
          </button>
        </div>
      </div>
    </li>
  )
}

export function ListView() {
  const data = useData()
  const { filter, cartOpen } = usePrefs()
  const settlingIds = settling.use()
  const list = useActiveList()

  if (!list) {
    return <Empty title="No lists yet" action={<button type="button" className="btn btn-primary" onClick={() => openSheet({ kind: 'list-name', id: null })}><Plus {...icon()} />New list</button>}>Make one for the week, for a store, or for a weekend away.</Empty>
  }

  const all = itemsOf(data, list.id)
  const used = new Set(all.map((i) => i.storeId))
  const pills = [
    { id: 'all', name: 'All stores' },
    ...sortedStores(data).filter((s) => used.has(s.id)),
    ...(used.has('') || [...used].some((id) => id && !data.stores[id]) ? [{ id: '', name: 'Any store' }] : []),
  ]
  const current = pills.some((p) => p.id === filter) ? filter : 'all'
  const inStore = (i: Item, id: string) => id === 'all' || i.storeId === id || (id === '' && !data.stores[i.storeId])
  const scoped = all.filter((i) => inStore(i, current))
  const open = scoped.filter((i) => !i.checked || settlingIds.has(i.id)).sort(byUrgency)
  const cart = scoped.filter((i) => i.checked && !settlingIds.has(i.id)).sort(byUrgency)
  const left = scoped.filter((i) => !i.checked)
  const checked = scoped.filter((i) => i.checked)
  const groups = groupByAisle(open, aisleOrderFor(data, current))
  const real = current !== 'all' && current !== '' ? current : ''

  return (
    <>
      <header className="mb-5 lg:mb-7">
        <div className="flex items-center gap-3 lg:items-end">
          <div className="min-w-0 flex-1">
            <h1 className="mb-1.5 hidden font-serif text-[38px] leading-[1.15] font-medium tracking-[-0.01em] break-words lg:block">{list.name}</h1>
            <p className="text-[14.5px] text-ink-2 tabular-nums">
              {left.length ? `${left.length} to get` : checked.length ? 'Everything is in the cart' : 'Nothing to get'}
              {totalOf(left) > 0 && `, about ${money(totalOf(left))}`}
              {totalOf(checked) > 0 && <span className="whitespace-nowrap"> · {money(totalOf(checked))} in cart</span>}
            </p>
          </div>
          <button type="button" className="btn btn-primary hidden lg:inline-flex" disabled={!all.length} onClick={() => setPrefs({ shopping: true, shopStore: real || 'all' })}><ShoppingBasket {...icon()} />Shop Mode</button>
          <Menu label="List options" trigger={<Ellipsis {...icon(20)} />} items={[
            { label: 'Copy as text', icon: <Copy {...icon()} />, disabled: !left.length, onSelect: () => void copyText(listAsText(data, list, left, current)).then((ok) => showToast(ok ? 'List copied, ready to paste into a message' : 'Copying is blocked in this browser')) },
            { label: 'Print', icon: <Printer {...icon()} />, disabled: !left.length, onSelect: () => window.print() },
            null,
            { label: 'Rename', icon: <Pencil {...icon()} />, onSelect: () => openSheet({ kind: 'list-name', id: list.id }) },
            { label: 'Duplicate', icon: <CopyPlus {...icon()} />, onSelect: () => duplicateList(list) },
            { label: 'New list', icon: <Plus {...icon()} />, onSelect: () => openSheet({ kind: 'list-name', id: null }) },
            { label: 'Delete list', icon: <Trash2 {...icon()} />, danger: true, disabled: sortedLists(data).length < 2, onSelect: () => deleteList(list) },
          ]} />
        </div>
        {pills.length > 2 && (
          <div role="radiogroup" aria-label="Filter by store" className="no-bar -mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5 py-0.5 lg:mx-0 lg:mt-5 lg:flex-wrap lg:px-0">
            {pills.map((p) => {
              const n = all.filter((i) => !i.checked && inStore(i, p.id)).length
              const on = p.id === current
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setPrefs({ filter: p.id })}
                  className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-[5px] lg:h-8 lg:px-3 ${on ? 'border-ink bg-ink text-canvas' : 'border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink'}`}>
                  {p.name}<span className={`tabular-nums ${on ? 'opacity-70' : ''}`}>{n}</span>
                </button>
              )
            })}
          </div>
        )}
      </header>

      <QuickAdd store={real} />

      {groups.length > 0 ? (
        <div className="mt-7 space-y-7 lg:mt-9 lg:space-y-8">
          {groups.map((g) => (
            <section key={g.aisle} aria-label={aisleName(g.aisle)}>
              <AisleHeading aisle={g.aisle} name={aisleName(g.aisle)} count={g.rows.length} />
              <ul>{g.rows.map((i) => <Row key={i.id} item={i} showStore={current === 'all'} />)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <Empty title={cart.length ? 'That’s everything' : 'A clean slate'}>
          {cart.length ? 'Finish the trip to save it to your history and clear the cart.' : 'Type above to add something, or fill up from your usual staples.'}
        </Empty>
      )}

      {cart.length > 0 && (
        <section aria-label="In cart" className="mt-10">
          <div className="flex items-center justify-between gap-2 border-b border-line">
            <button type="button" aria-expanded={cartOpen} onClick={() => setPrefs({ cartOpen: !cartOpen })} className="flex h-11 items-center gap-2 text-[14px] font-semibold">
              <ChevronDown {...icon(16)} className={`text-ink-2 transition-transform duration-200 ${cartOpen ? '' : '-rotate-90'}`} />
              In Cart <span className="font-normal text-ink-2 tabular-nums">{cart.length}</span>
            </button>
            <div className="-mr-2 flex">
              <button type="button" className="btn btn-quiet px-2.5 text-[13.5px] font-medium" onClick={() => uncheckAll(cart)}>Uncheck all</button>
              <button type="button" className="btn px-2.5 text-[13.5px] text-sage-text hover:bg-sage-tint" onClick={() => finishTrip(list, cart, real)}>Finish trip</button>
            </div>
          </div>
          {cartOpen && <ul className="tab-pane">{cart.map((i) => <Row key={i.id} item={i} showStore={false} />)}</ul>}
        </section>
      )}
    </>
  )
}
