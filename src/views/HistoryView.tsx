import { ChevronDown, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { formatAmount, formatLongDate, money, plural } from '../lib/format.ts'
import type { Trip } from '../lib/types.ts'
import { addBatch, deleteTrip } from '../state/actions.ts'
import { useActiveList } from '../state/select.ts'
import { setPrefs, useData } from '../state/store.ts'
import { AisleDot, Empty, Initial, PageHeader } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'
import { lineTotal } from '../lib/units.ts'

function TripEntry({ trip }: { trip: Trip }) {
  const data = useData()
  const list = useActiveList()
  const [open, setOpen] = useState(false)
  const shopper = trip.shopper && (data.members[trip.shopper]?.name ?? trip.shopper)
  return (
    <li className="border-b border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[76px] w-full items-center gap-4 rounded-lg py-3.5 text-left outline-offset-[-3px]">
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-[19px] leading-snug">{formatLongDate(trip.date)}</span>
          <span className="mt-0.5 block text-[13.5px] text-ink-2">{[trip.storeName, trip.listName, plural(trip.items.length, 'item')].filter(Boolean).join(' · ')}</span>
        </span>
        {trip.total > 0 && <span className="text-[15px] font-medium tabular-nums">{money(trip.total)}</span>}
        {trip.shopper && <Initial id={trip.shopper} size={24} title={`Shopped by ${shopper}`} />}
        <ChevronDown {...icon()} className={`shrink-0 text-ink-2 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="tab-pane pb-5">
          <ul className="border-t border-line">
            {trip.items.map((i, n) => (
              <li key={n} className="flex min-h-11 items-center gap-3 border-b border-line text-[14.5px]">
                <AisleDot aisle={i.aisle} />
                <span className="min-w-0 flex-1 break-words">{i.name}<span className="ml-2 text-ink-2 tabular-nums">{formatAmount(i.qty, i.unit)}</span></span>
                {i.price !== null && <span className="text-[13.5px] text-ink-2 tabular-nums">{money(lineTotal(i))}</span>}
                <button type="button" className="icon-btn -mr-2" disabled={!list} aria-label={`Add ${i.name} to list`} title="Add to list" onClick={() => addBatch([i])}><Plus {...icon()} /></button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-plain" disabled={!list} onClick={() => addBatch(trip.items)}><RotateCcw {...icon(16)} />Re-add all to list</button>
            <button type="button" className="btn btn-danger" onClick={() => deleteTrip(trip)}><Trash2 {...icon(16)} />Delete trip</button>
          </div>
        </div>
      )}
    </li>
  )
}

export function HistoryView() {
  const trips = Object.values(useData().trips).sort((a, b) => b.date - a.date)
  return (
    <>
      <PageHeader title="Trip History" lede={trips.length > 0 && 'What you bought, when, and roughly what it cost.'} />
      {trips.length ? <ul className="border-t border-line">{trips.map((t) => <TripEntry key={t.id} trip={t} />)}</ul> : (
        <Empty title="No trips yet" action={<button type="button" className="btn btn-plain" onClick={() => setPrefs({ tab: 'list' })}>Go to your list</button>}>Finish a trip and it’s kept here, ready to add back to a list whenever you need the same things again.</Empty>
      )}
    </>
  )
}
