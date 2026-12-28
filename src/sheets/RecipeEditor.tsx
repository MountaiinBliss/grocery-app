import { ClipboardPaste, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { guessAisle } from '../lib/dictionary.ts'
import { formatQty, plural } from '../lib/format.ts'
import { parseIngredientList } from '../lib/parse.ts'
import type { Ingredient, Recipe } from '../lib/types.ts'
import { RECIPE_UNITS } from '../lib/units.ts'
import { deleteRecipe, saveRecipe } from '../state/actions.ts'
import { randomId } from '../state/signal.ts'
import { useData } from '../state/store.ts'
import { openSheet } from '../state/ui.ts'
import { AisleSelect, Field, UnitSelect } from '../ui/controls.tsx'
import { useDraft, onSubmit } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import type { SheetProps } from './index.tsx'

const emptyIngredient = (): Ingredient => ({ id: randomId(8), name: '', qty: 1, unit: '', note: '', aisle: 'other' })
const blank = (): Recipe => ({ id: randomId(), title: '', description: '', prep: 10, cook: 20, servings: 4, tags: [], ingredients: [], steps: [], createdAt: Date.now() })

function IngredientRow({ value: i, onChange, onRemove }: { value: Ingredient; onChange: (f: Partial<Ingredient>) => void; onRemove: () => void }) {
  const qty = useDraft(i.qty ? formatQty(i.qty) : '', (t) => {
    const n = t.trim() ? parseIngredientList(`${t} x`)[0]?.qty : 0
    if (n !== undefined) onChange({ qty: n })
  })
  return (
    <li className="grid grid-cols-[72px_1fr_44px] gap-2 border-b border-line py-3 lg:grid-cols-[64px_92px_1fr_168px_40px]">
      <input {...qty} className="field px-2! text-center tabular-nums" inputMode="text" aria-label="Quantity" placeholder="–" />
      <UnitSelect value={i.unit} options={RECIPE_UNITS} onChange={(unit) => onChange({ unit })} />
      <button type="button" className="icon-btn lg:order-1" aria-label={`Remove ${i.name || 'ingredient'}`} onClick={onRemove}><X {...icon(16)} /></button>
      <input className="field col-span-3 lg:col-span-1" aria-label="Ingredient" placeholder="Ingredient" value={i.name} maxLength={200} onChange={(e) => onChange({ name: e.target.value, aisle: guessAisle(e.target.value) })} />
      <div className="col-span-3 lg:col-span-1"><AisleSelect aria-label="Aisle" value={i.aisle} onChange={(aisle) => onChange({ aisle })} /></div>
      {i.note && <p className="col-span-3 -mt-0.5 text-[13px] text-ink-2 lg:order-2 lg:col-span-5 lg:pl-[172px]">{i.note}</p>}
    </li>
  )
}

function Form({ existing }: { existing?: Recipe }) {
  const close = useCloseSheet()
  const [r, setR] = useState<Recipe>(existing ?? blank)
  const [tags, setTags] = useState(r.tags.join(', '))
  const [steps, setSteps] = useState(r.steps.join('\n\n'))
  const [pasted, setPasted] = useState('')
  const found = parseIngredientList(pasted)
  const set = (fields: Partial<Recipe>) => setR((prev) => ({ ...prev, ...fields }))
  const setIngredient = (id: string, f: Partial<Ingredient>) => setR((prev) => ({ ...prev, ingredients: prev.ingredients.map((i) => (i.id === id ? { ...i, ...f } : i)) }))
  const withPasted = () => [...r.ingredients, ...found.map((i): Ingredient => ({ ...i, id: randomId(8) }))]
  const count = (key: 'prep' | 'cook' | 'servings') => ({
    className: 'field tabular-nums', type: 'number', inputMode: 'numeric' as const, min: key === 'servings' ? 1 : 0, max: 999,
    value: r[key] || '', onChange: (e: { target: { value: string } }) => set({ [key]: Math.min(999, Math.max(0, Math.round(Number(e.target.value)) || 0)) }),
  })

  const save = () => {
    const title = r.title.trim()
    if (!title) return
    saveRecipe({
      ...r, title, description: r.description.trim(), servings: r.servings || 4,
      tags: [...new Set(tags.split(',').map((t) => t.trim()).filter(Boolean))],
      // Anything still in the paste box counts; people expect Save to keep it.
      ingredients: withPasted().map((i) => ({ ...i, name: i.name.trim() })).filter((i) => i.name),
      steps: steps.split(/\n+/).map((s) => s.replace(/^\s*(?:step\s*)?\d+[.):]\s*/i, '').trim()).filter(Boolean),
    })
    close()
    if (!existing) openSheet({ kind: 'recipe', id: r.id })
  }

  return (
    <form className="space-y-5 pt-1" onSubmit={onSubmit(save)}>
      <Field label="Title"><input className="field" data-autofocus={!existing || undefined} value={r.title} maxLength={200} placeholder="Grandma’s Sunday sauce" onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="Description"><textarea className="field" rows={2} value={r.description} maxLength={2000} placeholder="What makes it worth cooking" onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Prep, min"><input {...count('prep')} /></Field>
        <Field label="Cook, min"><input {...count('cook')} /></Field>
        <Field label="Serves"><input {...count('servings')} /></Field>
      </div>
      <Field label="Tags"><input className="field" value={tags} placeholder="Vegetarian, Quick" onChange={(e) => setTags(e.target.value)} /></Field>

      <section className="border-t border-line pt-6">
        <h3 className="mb-3 font-serif text-[21px] font-medium">Ingredients</h3>
        <Field label="Paste Ingredient List" hint="One per line. Amounts, units and aisles are worked out for you.">
          <textarea className="field" rows={4} value={pasted} placeholder={'2 tbsp olive oil\n1.5 lb salmon fillets\n4 cloves garlic, minced'} onChange={(e) => setPasted(e.target.value)} />
        </Field>
        <button type="button" className="btn btn-plain mt-3" disabled={!found.length} onClick={() => {
          set({ ingredients: withPasted() })
          setPasted('')
        }}><ClipboardPaste {...icon()} />{found.length ? `Add ${plural(found.length, 'ingredient')}` : 'Add ingredients'}</button>
        {r.ingredients.length > 0 && (
          <ul className="mt-5 border-t border-line">
            {r.ingredients.map((i) => <IngredientRow key={i.id} value={i} onChange={(f) => setIngredient(i.id, f)} onRemove={() => set({ ingredients: r.ingredients.filter((x) => x.id !== i.id) })} />)}
          </ul>
        )}
        <button type="button" className="btn btn-quiet mt-2 -ml-3" onClick={() => set({ ingredients: [...r.ingredients, emptyIngredient()] })}><Plus {...icon()} />Add one by hand</button>
      </section>

      <section className="border-t border-line pt-6">
        <h3 className="mb-3 font-serif text-[21px] font-medium">Method</h3>
        <Field label="Steps" hint="Start a new line for each step."><textarea className="field" rows={7} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
      </section>

      <div className="sticky -bottom-6 -mx-5 -mb-6 flex gap-2 border-t border-line bg-paper px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:-mx-7 lg:px-7 lg:py-4">
        {existing && <button type="button" className="btn btn-danger" onClick={() => {
          close()
          deleteRecipe(existing)
        }}><Trash2 {...icon()} />Delete</button>}
        <button type="submit" className="btn btn-primary ml-auto" disabled={!r.title.trim()}>{existing ? 'Save changes' : 'Save recipe'}</button>
      </div>
    </form>
  )
}

export function RecipeEditor({ id, ...sheet }: { id: string | null } & SheetProps) {
  const existing = useData().recipes[id ?? '']
  return <Sheet title={id ? 'Edit recipe' : 'New recipe'} width={720} {...sheet}><Form existing={existing} /></Sheet>
}
