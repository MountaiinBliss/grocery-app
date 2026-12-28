import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { guessAisle } from '../lib/dictionary.ts'
import type { Staple, StockStatus } from '../lib/types.ts'
import { PICKER_UNITS, priceLabel } from '../lib/units.ts'
import { deleteStaple, saveStaple } from '../state/actions.ts'
import { randomId } from '../state/signal.ts'
import { useData } from '../state/store.ts'
import { AisleSelect, Field, PriceInput, QtyStepper, Segmented, StoreSelect, UnitSelect } from '../ui/controls.tsx'
import { onSubmit } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import type { SheetProps } from './index.tsx'

const blank = (): Staple => ({ id: randomId(), name: '', qty: 1, unit: '', aisle: 'other', storeId: '', note: '', price: null, status: 'in' })

function Form({ existing }: { existing?: Staple }) {
  const close = useCloseSheet()
  const [s, setS] = useState<Staple>(existing ?? blank)
  const [aisleChosen, setAisleChosen] = useState(Boolean(existing))
  const set = (fields: Partial<Staple>) => setS((prev) => ({ ...prev, ...fields }))
  const save = () => {
    const name = s.name.trim()
    if (!name) return
    saveStaple({ ...s, name })
    close()
  }
  return (
    <form className="space-y-5 pt-1" onSubmit={onSubmit(save)}>
      <Field label="Name"><input className="field" data-autofocus={!existing || undefined} value={s.name} maxLength={200} placeholder="Whole bean coffee" onChange={(e) => set({ name: e.target.value, ...(!aisleChosen && { aisle: guessAisle(e.target.value) }) })} /></Field>
      <div className="grid grid-cols-[1.25fr_1fr] gap-3">
        <Field label="Usual quantity"><QtyStepper qty={s.qty} unit={s.unit} onChange={(qty) => set({ qty })} /></Field>
        <Field label="Unit"><UnitSelect value={s.unit} options={PICKER_UNITS} onChange={(unit) => set({ unit })} /></Field>
      </div>
      <Field label="Aisle"><AisleSelect value={s.aisle} onChange={(aisle) => {
        setAisleChosen(true)
        set({ aisle })
      }} /></Field>
      <Field label="Usual store"><StoreSelect value={s.storeId} onChange={(storeId) => set({ storeId })} /></Field>
      <Field label="Brand or notes"><input className="field" value={s.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} /></Field>
      <Field label={priceLabel(s.unit)}><PriceInput value={s.price} onChange={(price) => set({ price })} /></Field>
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink-2">At home</span>
        <Segmented<StockStatus> full label="At home" value={s.status} onChange={(status) => set({ status })} options={[{ value: 'in', label: 'In stock' }, { value: 'low', label: 'Running low' }, { value: 'out', label: 'Out' }]} />
      </div>
      <div className="flex gap-2 border-t border-line pt-5">
        {existing && <button type="button" className="btn btn-danger" onClick={() => {
          close()
          deleteStaple(existing)
        }}><Trash2 {...icon()} />Delete</button>}
        <button type="submit" className="btn btn-primary ml-auto" disabled={!s.name.trim()}>{existing ? 'Save changes' : 'Add staple'}</button>
      </div>
    </form>
  )
}

export function StapleSheet({ id, ...sheet }: { id: string | null } & SheetProps) {
  const existing = useData().staples[id ?? '']
  return <Sheet title={id ? 'Edit staple' : 'New staple'} variant="drawer" width={420} {...sheet}><Form existing={existing} /></Sheet>
}
