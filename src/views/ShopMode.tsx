import { ChevronDown, Flag, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { aisleName } from '../lib/aisles.ts'
import { formatAmount, money } from '../lib/format.ts'
import type { Item } from '../lib/types.ts'
import { finishTrip, toggleItem } from '../state/actions.ts'
import { aisleOrderFor, byUrgency, groupByAisle, itemsOf, sortedStores, storeName, totalOf, useActiveList } from '../state/select.ts'
import { setPrefs, useData, usePrefs } from '../state/store.ts'
import { openSheet, settling } from '../state/ui.ts'
import { AisleHeading, Empty, Tick } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'
import { SyncDot } from './Shell.tsx'

/** Keeps the screen on while walking the aisles, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let done = false
    const request = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      navigator.wakeLock.request('screen').then((l) => {
        if (done) void l.release()
        else lock = l
      }, () => { /* low battery, or not permitted */ })
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}

function BigRow({ item, note, compact = false }: { item: Item; note: string; compact?: boolean }) {
  const leaving = settling.use().has(item.id)
  return (
    <li className="row-fold" data-leaving={leaving}>
      <div>
        <button type="button" role="checkbox" aria-checked={item.checked} onClick={() => toggleItem(item)}
          className={`flex w-full items-center gap-4 border-b border-line px-1 text-left outline-offset-[-3px] active:bg-well ${compact ? 'min-h-13 py-2' : 'min-h-[68px] py-3'}`}>
          <Tick on={item.checked} size={compact ? 22 : 28} />
          <span className="min-w-0 flex-1">
            <span className={`strike break-words ${compact ? 'text-[15px]' : 'text-[18px] font-semibold'}`} data-on={item.checked}>{item.name}</span>
            {!compact && (note || item.urgent) && (
              <span className="mt-0.5 block text-[14px] text-ink-2">
                {item.urgent && <span className="mr-2 inline-flex translate-y-[2px] items-center gap-1 font-medium text-terracotta-text"><Flag {...icon(14)} />Urgent</span>}{note}
              </span>
            )}
          </span>
          <span className={`shrink-0 tabular-nums ${compact ? 'text-[14px] text-ink-2' : 'text-[17px] font-medium'}`}>{formatAmount(item.qty, item.unit)}</span>
        </button>
      </div>
    </li>
  )
}

export function ShopMode() {
  const data = useData()
  const { shopStore } = usePrefs()
  const settlingIds = settling.use()
  const list = useActiveList()
  const [tray, setTray] = useState(false)
  useWakeLock()

  if (!list) return null
  const all = itemsOf(data, list.id)
  const used = new Set(all.map((i) => i.storeId))
  const store = data.stores[shopStore] ? shopStore : 'all'
  // Things with no particular store can be picked up at any of them.
  const scoped = store === 'all' ? all : all.filter((i) => i.storeId === store || !data.stores[i.storeId])
  const open = scoped.filter((i) => !i.checked || settlingIds.has(i.id)).sort(byUrgency)
  const cart = scoped.filter((i) => i.checked)
  const groups = groupByAisle(open, aisleOrderFor(data, store))
  const total = totalOf(scoped)
  const percent = scoped.length ? (cart.length / scoped.length) * 100 : 0

  const exit = () => setPrefs({ shopping: false })
  const finish = () => {
    finishTrip(list, cart, store)
    setTray(false)
    if (cart.length === scoped.length) exit()
  }

  return (
    <div className="screen-only min-h-dvh bg-canvas">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[720px] px-4 pb-4">
          <div className="flex h-15 items-center gap-1.5">
            <button type="button" className="icon-btn -ml-2.5" aria-label="Leave Shop Mode" onClick={exit}><X {...icon(22)} /></button>
            <div className="min-w-0 flex-1"><div className="relative max-w-[280px]">
              <select value={store} aria-label="Store" onChange={(e) => setPrefs({ shopStore: e.target.value })}
                className="h-11 w-full appearance-none truncate rounded-full border border-line-strong bg-paper pr-9 pl-4 text-[15px] font-semibold">
                <option value="all">All stores</option>
                {sortedStores(data).map((s) => <option key={s.id} value={s.id}>{s.name}{used.has(s.id) ? '' : ' (nothing listed)'}</option>)}
              </select>
              <ChevronDown {...icon(16)} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2" />
            </div></div>
            <SyncDot />
            <button type="button" className="btn btn-quiet px-2.5" onClick={() => openSheet({ kind: 'quick-add' })}><Plus {...icon()} />Quick item</button>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-3 tabular-nums">
            <p className="font-serif text-[22px] leading-tight font-medium">{cart.length} of {scoped.length} in cart</p>
            {total > 0 && <p className="text-[14.5px] text-ink-2">~{money(total)} est.</p>}
          </div>
          <div role="progressbar" aria-label="Items in cart" aria-valuenow={cart.length} aria-valuemin={0} aria-valuemax={scoped.length} className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-sage transition-[width] duration-500 ease-calm" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[720px] px-4 pt-6 pb-[calc(150px+env(safe-area-inset-bottom))]">
        <h1 className="sr-only">Shopping {list.name}</h1>
        {groups.length ? (
          <div className="space-y-8">
            {groups.map((g) => (
              <section key={g.aisle} aria-label={aisleName(g.aisle)}>
                <AisleHeading aisle={g.aisle} name={aisleName(g.aisle)} count={g.rows.length} />
                <ul>{g.rows.map((i) => <BigRow key={i.id} item={i} note={[store === 'all' && i.storeId && storeName(data, i.storeId), i.note].filter(Boolean).join(' · ')} />)}</ul>
              </section>
            ))}
          </div>
        ) : (
          <Empty title={cart.length ? 'That’s everything' : 'Nothing to get here'}>
            {cart.length ? 'Finish the trip below when you’ve paid.' : store === 'all' ? 'This list is empty.' : `There is nothing on ${list.name} for ${storeName(data, store)}.`}
          </Empty>
        )}
      </main>

      {cart.length > 0 && (
        <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-[720px] px-4">
            <button type="button" aria-expanded={tray} onClick={() => setTray(!tray)} className="flex h-13 w-full items-center gap-2 text-[15px] font-semibold">
              <ChevronDown {...icon(18)} className={`text-ink-2 transition-transform duration-200 ${tray ? '' : 'rotate-180'}`} />
              In Cart <span className="font-normal text-ink-2 tabular-nums">{cart.length}</span>
              {totalOf(cart) > 0 && <span className="ml-auto font-normal text-ink-2 tabular-nums">{money(totalOf(cart))}</span>}
            </button>
            {tray && <ul className="tab-pane mb-3 max-h-[45dvh] overflow-y-auto border-t border-line">{[...cart].sort(byUrgency).map((i) => <BigRow key={i.id} item={i} note="" compact />)}</ul>}
            <button type="button" className="btn btn-primary h-13 w-full text-[16px] lg:h-13" onClick={finish}>Finish Trip &amp; Clear Cart</button>
          </div>
        </footer>
      )}
    </div>
  )
}
