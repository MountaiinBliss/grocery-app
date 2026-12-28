import { Pencil, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { formatMonthDay, formatWeekday, minutes, weekDates } from '../lib/format.ts'
import type { Recipe } from '../lib/types.ts'
import { addBatch, markShopped, setMeal } from '../state/actions.ts'
import { addLabel, combineLines, defaultSkips, scaledLines, toggleIn, toWants } from '../state/ingredients.ts'
import { useActiveList } from '../state/select.ts'
import { getData, useData } from '../state/store.ts'
import { openSheet, showToast } from '../state/ui.ts'
import { Segmented } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import type { SheetProps } from './index.tsx'
import { IngredientChecklist } from './Ingredients.tsx'

function AddFooter({ count, onAdd }: { count: number; onAdd: () => void }) {
  const list = useActiveList()
  const close = useCloseSheet()
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="hidden min-w-0 truncate text-[13.5px] text-ink-2 sm:block">{list && <>To <span className="font-medium text-ink">{list.name}</span></>}</p>
      <button type="button" className="btn btn-primary h-12 w-full sm:h-11 sm:w-auto" disabled={!count || !list} onClick={() => {
        close()
        onAdd()
      }}><ShoppingBasket {...icon()} />{addLabel(count)}</button>
    </div>
  )
}

const SERVINGS = [2, 4, 6]

function Detail({ recipe: r, initial, sheet }: { recipe: Recipe; initial?: number; sheet: SheetProps }) {
  const data = useData()
  const [servings, setServings] = useState(initial || r.servings)
  const [skipped, setSkipped] = useState(() => defaultSkips(getData(), scaledLines(r, r.servings)))
  const lines = scaledLines(r, servings)
  const options = [...new Set([...SERVINGS, r.servings])].sort((a, b) => a - b)
  const wants = toWants(lines, skipped)
  return (
    <Sheet title={r.title} width={680} {...sheet}
      heading={<span className="sr-only">{r.title}</span>}
      footer={<AddFooter count={wants.length} onAdd={() => addBatch(wants)} />}>
      <h2 className="font-serif text-[29px] leading-[1.15] font-medium tracking-[-0.01em] text-balance lg:text-[34px]">{r.title}</h2>
      {r.description && <p className="mt-2.5 max-w-[56ch] font-serif text-[18px] leading-snug text-pretty text-ink-2 italic">{r.description}</p>}
      <p className="mt-4 text-[14px] text-ink-2">
        {[r.prep > 0 && `Prep ${minutes(r.prep)}`, r.cook > 0 && `Cook ${minutes(r.cook)}`, ...r.tags].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <select aria-label="Plan for a night" className="field w-auto! text-[14px]! font-semibold" value="" onChange={(e) => {
          const date = e.target.value
          setMeal(date, { recipeId: r.id, servings })
          showToast(`Planned for ${formatWeekday(date)}`)
        }}>
          <option value="" disabled>Plan for a night</option>
          {[...weekDates(0), ...weekDates(1)].map((d) => <option key={d} value={d}>{formatWeekday(d)}, {formatMonthDay(d)}{data.meals[d] ? ' (planned)' : ''}</option>)}
        </select>
        <button type="button" className="btn btn-quiet" onClick={() => openSheet({ kind: 'recipe-edit', id: r.id })}><Pencil {...icon(16)} />Edit</button>
      </div>

      <div className="mt-8 mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-[21px] font-medium">Ingredients</h3>
        <div className="flex items-center gap-2.5 text-[14px] text-ink-2">Serves
          <Segmented label="Servings" value={servings} onChange={setServings} options={options.map((n) => ({ value: n, label: <span className="tabular-nums">{n}</span>, title: `${n} servings` }))} />
        </div>
      </div>
      <IngredientChecklist lines={lines} skipped={skipped} onToggle={(k) => setSkipped(toggleIn(skipped, k))} />

      {r.steps.length > 0 && <>
        <h3 className="mt-9 mb-4 font-serif text-[21px] font-medium">Method</h3>
        <ol className="space-y-5">
          {r.steps.map((s, i) => (
            <li key={i} className="flex gap-4">
              <span aria-hidden className="w-5 shrink-0 font-serif text-[22px] leading-[1.2] text-sage tabular-nums">{i + 1}</span>
              <p className="max-w-[62ch] text-[15.5px] leading-relaxed text-pretty">{s}</p>
            </li>
          ))}
        </ol>
      </>}
    </Sheet>
  )
}

export function RecipeSheet({ id, servings, ...sheet }: { id: string; servings?: number } & SheetProps) {
  const recipe = useData().recipes[id]
  if (!recipe) return <Sheet title="Recipe removed" {...sheet}><p className="text-ink-2">This recipe has been deleted.</p></Sheet>
  // Remount when the ingredients change, so ticks match the edited recipe.
  return <Detail key={recipe.ingredients.map((i) => i.id).join()} recipe={recipe} initial={servings} sheet={sheet} />
}

export function WeekSheet({ dates, ...sheet }: { dates: string[] } & SheetProps) {
  const data = useData()
  const meals = dates.map((d) => data.meals[d]).filter((m) => m && data.recipes[m.recipeId])
  const fresh = meals.filter((m) => !m.shopped)
  const repeat = fresh.length === 0
  const [chosen] = useState(() => (repeat ? meals : fresh).map((m) => m.id))
  const using = chosen.map((d) => data.meals[d]).filter(Boolean)
  const lines = combineLines(using.flatMap((m) => {
    const r = data.recipes[m.recipeId]
    return r ? scaledLines(r, m.servings || r.servings).map((l) => ({ ...l, key: `${m.id}-${l.key}` })) : []
  }))
  const [skipped, setSkipped] = useState(() => defaultSkips(getData(), lines))
  const wants = toWants(lines, skipped)
  const [alreadyShopped] = useState(repeat)
  const partial = !alreadyShopped && chosen.length < dates.length
  return (
    <Sheet title="Week’s ingredients" width={620} {...sheet} footer={<AddFooter count={wants.length} onAdd={() => addBatch(wants, (d) => markShopped(d, chosen))} />}>
      <p className="mb-5 text-[14.5px] text-pretty text-ink-2">
        {alreadyShopped ? 'You’ve added these dinners already. Adding them again will increase the amounts on your list.'
          : partial ? 'Dinners you’ve already added are left out. Untick anything you have at home.'
          : 'Everything for the dinners you’ve planned, added up. Untick anything you have at home.'}
      </p>
      <IngredientChecklist showSource lines={lines} skipped={skipped} onToggle={(k) => setSkipped(toggleIn(skipped, k))} />
    </Sheet>
  )
}
