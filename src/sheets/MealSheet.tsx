import { ArrowRight, X } from 'lucide-react'
import { useState } from 'react'
import { formatMonthDay, formatWeekday, minutes } from '../lib/format.ts'
import { clearMeal, setMeal } from '../state/actions.ts'
import { useData } from '../state/store.ts'
import { openSheet } from '../state/ui.ts'
import { Segmented } from '../ui/controls.tsx'
import { onSubmit } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import type { SheetProps } from './index.tsx'

const NOTES = ['Leftovers', 'Dinner out', 'Takeout', 'Pantry night']

function Body({ date }: { date: string }) {
  const data = useData()
  const close = useCloseSheet()
  const meal = data.meals[date]
  const recipe = data.recipes[meal?.recipeId ?? '']
  const [note, setNote] = useState(recipe ? '' : meal?.note ?? '')
  const recipes = Object.values(data.recipes).sort((a, b) => a.createdAt - b.createdAt)
  const saveNote = (text: string) => {
    if (!text.trim()) return
    setMeal(date, { note: text.trim() })
    close()
  }
  return (
    <>
      {recipe && (
        <section className="mb-7 rounded-xl border border-line bg-canvas p-4">
          <p className="font-serif text-[20px] leading-snug font-medium text-balance">{recipe.title}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] text-ink-2">
            Serves <Segmented label="Servings" value={meal.servings || recipe.servings} onChange={(servings) => setMeal(date, { recipeId: recipe.id, servings })}
              options={[...new Set([2, 4, 6, recipe.servings])].sort((a, b) => a - b).map((n) => ({ value: n, label: n, title: `${n} servings` }))} />
            <button type="button" className="btn btn-quiet ml-auto" onClick={() => openSheet({ kind: 'recipe', id: recipe.id, servings: meal.servings })}>View recipe<ArrowRight {...icon(16)} /></button>
          </div>
        </section>
      )}
      <h3 className="mb-2.5 text-[14px] font-semibold">A quick note</h3>
      <form className="flex gap-2" onSubmit={onSubmit(() => saveNote(note))}>
        <input className="field" aria-label="Note" value={note} maxLength={100} placeholder="Anything you like" onChange={(e) => setNote(e.target.value)} />
        <button type="submit" className="btn btn-plain" disabled={!note.trim()}>Save</button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {NOTES.map((n) => <button key={n} type="button" onClick={() => saveNote(n)} className="h-11 rounded-full border border-line-strong px-4 text-[13.5px] font-medium text-ink-2 transition-colors hover:border-ink-3 hover:text-ink lg:h-9">{n}</button>)}
      </div>

      {recipes.length > 0 && <>
        <h3 className="mt-7 mb-2.5 text-[14px] font-semibold">From the Recipe Box</h3>
        <ul className="border-t border-line">
          {recipes.map((r) => (
            <li key={r.id} className="border-b border-line">
              <button type="button" aria-pressed={r.id === recipe?.id} className="flex min-h-14 w-full items-center gap-4 rounded-lg py-2.5 text-left outline-offset-[-3px] hover:text-sage" onClick={() => {
                setMeal(date, { recipeId: r.id, servings: r.servings })
                close()
              }}>
                <span className="min-w-0 flex-1 font-serif text-[18px] leading-snug">{r.title}</span>
                <span className="shrink-0 text-[13px] text-ink-2 tabular-nums">{r.id === recipe?.id ? 'Planned' : minutes(r.prep + r.cook)}</span>
              </button>
            </li>
          ))}
        </ul>
      </>}
      {meal && <button type="button" className="btn btn-danger mt-5 -ml-4" onClick={() => {
        close()
        clearMeal(date)
      }}><X {...icon()} />Clear this night</button>}
    </>
  )
}

export function MealSheet({ date, ...sheet }: { date: string } & SheetProps) {
  return <Sheet title={`${formatWeekday(date)}, ${formatMonthDay(date)}`} variant="drawer" width={460} {...sheet}><Body date={date} /></Sheet>
}
