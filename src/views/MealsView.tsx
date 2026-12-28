import { ChevronLeft, ChevronRight, Plus, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { formatMonthDay, formatWeekday, minutes, plural, today as todayIso, weekDates } from '../lib/format.ts'
import type { Recipe } from '../lib/types.ts'
import { useData } from '../state/store.ts'
import { openSheet } from '../state/ui.ts'
import { Empty, PageHeader, Segmented } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'

const recipeMeta = (r: Recipe) => [r.prep + r.cook > 0 && minutes(r.prep + r.cook), ...r.tags].filter(Boolean).join(' · ')

function Week() {
  const data = useData()
  const [offset, setOffset] = useState(0)
  const dates = weekDates(offset)
  const today = todayIso()
  const cooking = dates.filter((d) => data.recipes[data.meals[d]?.recipeId])
  const title = offset === 0 ? 'This Week’s Dinners' : offset === 1 ? 'Next Week’s Dinners' : offset === -1 ? 'Last Week’s Dinners' : 'Dinners'
  return (
    <section aria-label={title}>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-3">
        <div className="mr-auto">
          <h2 className="font-serif text-[23px] leading-tight font-medium">{title}</h2>
          <p className="text-[13.5px] text-ink-2">{formatMonthDay(dates[0])} to {formatMonthDay(dates[6])}</p>
        </div>
        <div className="flex">
          <button type="button" className="icon-btn" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft {...icon(20)} /></button>
          <button type="button" className="icon-btn" aria-label="Next week" onClick={() => setOffset(offset + 1)}><ChevronRight {...icon(20)} /></button>
        </div>
        <button type="button" className="btn btn-primary w-full lg:w-auto" disabled={!cooking.length} onClick={() => openSheet({ kind: 'week', dates: cooking })}><ShoppingBasket {...icon()} />Add Week’s Ingredients</button>
      </div>
      <ol className="border-t border-line">
        {dates.map((date) => {
          const meal = data.meals[date]
          const recipe = data.recipes[meal?.recipeId ?? '']
          const isToday = date === today
          return (
            <li key={date} className="border-b border-line">
              <button type="button" onClick={() => openSheet({ kind: 'meal', date })} className="group flex min-h-[72px] w-full items-center gap-4 rounded-lg py-3 text-left outline-offset-[-3px] lg:gap-6">
                <span className="w-[84px] shrink-0 lg:w-[104px]">
                  <span className={`block text-[14px] font-semibold ${isToday ? 'text-sage' : ''}`}>{formatWeekday(date)}</span>
                  <span className="block text-[13px] text-ink-2">{isToday ? 'Today' : formatMonthDay(date)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  {recipe ? <>
                    <span className="block font-serif text-[19px] leading-snug text-pretty">{recipe.title}</span>
                    <span className="mt-0.5 block text-[13px] text-ink-2">{[minutes(recipe.prep + recipe.cook), `serves ${meal.servings || recipe.servings}`, meal.shopped && 'on the list'].filter(Boolean).join(' · ')}</span>
                  </> : meal?.note ? <span className="block font-serif text-[19px] leading-snug text-ink-2 italic">{meal.note}</span>
                    : <span className="inline-flex items-center gap-1.5 text-[14px] text-ink-2 transition-colors group-hover:text-ink"><Plus {...icon(16)} />Plan dinner</span>}
                </span>
                <ChevronRight {...icon()} className="shrink-0 text-ink-3" />
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function RecipeBox() {
  const recipes = Object.values(useData().recipes).sort((a, b) => a.createdAt - b.createdAt)
  const create = <button type="button" className="btn btn-plain" onClick={() => openSheet({ kind: 'recipe-edit', id: null })}><Plus {...icon()} />New recipe</button>
  if (!recipes.length) return <Empty title="No recipes yet" action={create}>Paste an ingredient list from anywhere and Larder will sort it into aisles for you.</Empty>
  return (
    <section aria-label="Recipe Box">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-[23px] leading-tight font-medium">Recipe Box</h2>
          <p className="text-[13.5px] text-ink-2">{plural(recipes.length, 'recipe')}</p>
        </div>
        {create}
      </div>
      <ul className="grid gap-x-10 border-t border-line lg:grid-cols-2">
        {recipes.map((r) => (
          <li key={r.id} className="flex border-b border-line">
            <button type="button" onClick={() => openSheet({ kind: 'recipe', id: r.id })} className="group w-full rounded-lg py-5 text-left outline-offset-[-3px]">
              <span className="block font-serif text-[21px] leading-[1.25] font-medium text-balance decoration-line-strong decoration-1 underline-offset-4 group-hover:underline">{r.title}</span>
              {r.description && <span className="mt-1.5 line-clamp-2 block text-[14px] text-pretty text-ink-2">{r.description}</span>}
              <span className="mt-2.5 block text-[13px] text-ink-2">{recipeMeta(r)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function MealsView() {
  const [view, setView] = useState<'week' | 'recipes'>('week')
  return (
    <>
      <PageHeader title="Meals & Recipes" actions={
        <Segmented label="View" value={view} onChange={setView} options={[{ value: 'week', label: 'This Week' }, { value: 'recipes', label: 'Recipe Box' }]} />} />
      <div key={view} className="tab-pane">{view === 'week' ? <Week /> : <RecipeBox />}</div>
    </>
  )
}
