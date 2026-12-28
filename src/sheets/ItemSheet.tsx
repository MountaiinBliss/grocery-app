import { BookMarked, Check, Trash2 } from 'lucide-react'
import { money } from '../lib/format.ts'
import type { Item } from '../lib/types.ts'
import { PICKER_UNITS, lineTotal, priceLabel } from '../lib/units.ts'
import { deleteItem, saveItemAsStaple, updateItem } from '../state/actions.ts'
import { findStaple } from '../state/select.ts'
import { useData } from '../state/store.ts'
import { AisleSelect, Field, PriceInput, QtyStepper, StoreSelect, Switch, UnitSelect } from '../ui/controls.tsx'
import { useDraft } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import type { SheetProps } from './index.tsx'

function Footer({ item }: { item: Item }) {
  const close = useCloseSheet()
  const saved = Boolean(findStaple(useData(), item.name))
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" className={`btn ${saved ? 'btn-quiet' : 'btn-plain'}`} disabled={saved} onClick={() => saveItemAsStaple(item)}>
        {saved ? <><Check {...icon()} />In your staples</> : <><BookMarked {...icon()} />Save to Usual Staples</>}
      </button>
      <button type="button" className="btn btn-danger" onClick={() => {
        close()
        deleteItem(item)
      }}><Trash2 {...icon()} />Delete</button>
    </div>
  )
}

export function ItemSheet({ id, ...sheet }: { id: string } & SheetProps) {
  const data = useData()
  // Hold the sheet open through its exit once the item is gone.
  const item = data.items[id]
  const name = useDraft(item?.name ?? '', (t) => t.trim() && updateItem(id, { name: t.trim() }))
  if (!item) return <Sheet title="Item removed" variant="drawer" width={420} {...sheet}><p className="text-ink-2">This item is no longer on the list.</p></Sheet>

  const set = (fields: Partial<Item>) => updateItem(id, fields)
  const who = (m: Item['addedBy']) => m && (data.members[m]?.name ?? m)
  const facts = [
    item.addedBy && `Added by ${who(item.addedBy)}`,
    item.checked && item.checkedBy && `Checked off by ${who(item.checkedBy)}`,
  ].filter(Boolean).join('. ')

  return (
    <Sheet title={`Edit ${item.name}`} variant="drawer" width={420} {...sheet} footer={<Footer item={item} />}
      heading={<input {...name} aria-label="Name" enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="-ml-2 h-11 w-full rounded-lg bg-transparent px-2 font-serif text-[23px] font-medium outline-none focus:bg-well lg:text-[25px]" />}>
      <div className="space-y-5 pt-1">
        <div className="grid grid-cols-[1.25fr_1fr] gap-3">
          <Field label="Quantity"><QtyStepper qty={item.qty} unit={item.unit} onChange={(qty) => set({ qty })} /></Field>
          <Field label="Unit"><UnitSelect value={item.unit} options={PICKER_UNITS} onChange={(unit) => set({ unit })} /></Field>
        </div>
        <Field label="Aisle"><AisleSelect value={item.aisle} onChange={(aisle) => set({ aisle })} /></Field>
        <Field label="Store"><StoreSelect value={item.storeId} onChange={(storeId) => set({ storeId })} /></Field>
        <Field label="Brand or notes"><textarea className="field" rows={2} value={item.note} maxLength={1000} placeholder="Brand, size, how ripe" onChange={(e) => set({ note: e.target.value })} /></Field>
        <Field label={priceLabel(item.unit)} hint={item.price !== null && lineTotal(item) !== item.price && `${money(lineTotal(item))} in total`}>
          <PriceInput value={item.price} onChange={(price) => set({ price })} />
        </Field>
        <div className="border-y border-line py-1"><Switch label="Urgent" hint="Moves to the top of its aisle" on={item.urgent} onChange={(urgent) => set({ urgent })} /></div>
        <p className="text-[13px] text-pretty text-ink-2">{facts && `${facts}.`}{item.source && <> For {item.source}.</>}</p>
      </div>
    </Sheet>
  )
}
