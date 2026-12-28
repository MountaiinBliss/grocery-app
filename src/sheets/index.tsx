import { useState } from 'react'
import { createList, renameList } from '../state/actions.ts'
import { getPrefs, useData } from '../state/store.ts'
import { closeSheet, sheets, type SheetSpec } from '../state/ui.ts'
import { Field, Tick } from '../ui/controls.tsx'
import { onSubmit } from '../ui/hooks.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import { QuickAdd } from '../views/QuickAdd.tsx'
import { InviteSheet } from './InviteSheet.tsx'
import { ItemSheet } from './ItemSheet.tsx'
import { MealSheet } from './MealSheet.tsx'
import { RecipeEditor } from './RecipeEditor.tsx'
import { RecipeSheet, WeekSheet } from './RecipeSheet.tsx'
import { StapleSheet } from './StapleSheet.tsx'

export interface SheetProps { top: boolean; onClosed: () => void }

function ListNameForm({ id }: { id: string | null }) {
  const close = useCloseSheet()
  const [name, setName] = useState(useData().lists[id ?? '']?.name ?? '')
  return (
    <form className="space-y-5" onSubmit={onSubmit(() => {
      if (!name.trim()) return
      if (id) renameList(id, name.trim())
      else createList(name.trim())
      close()
    })}>
      <Field label="Name"><input className="field" data-autofocus value={name} maxLength={80} placeholder="Lake house weekend" onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={close}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>{id ? 'Rename' : 'Create list'}</button>
      </div>
    </form>
  )
}

function Confirm({ spec }: { spec: Extract<SheetSpec, { kind: 'confirm' }> }) {
  const close = useCloseSheet()
  const [option, setOption] = useState(true)
  return (
    <>
      <p className="text-[14.5px] text-pretty text-ink-2">{spec.body}</p>
      {spec.option && (
        <button type="button" role="checkbox" aria-checked={option} onClick={() => setOption(!option)} className="mt-3 flex min-h-11 items-center gap-3 text-left text-[14.5px] font-medium"><Tick on={option} size={20} />{spec.option}</button>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" data-autofocus onClick={close}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={() => {
          close()
          spec.onConfirm(option)
        }}>{spec.action}</button>
      </div>
    </>
  )
}

function One({ spec, ...props }: { spec: SheetSpec } & SheetProps) {
  switch (spec.kind) {
    case 'item': return <ItemSheet id={spec.id} {...props} />
    case 'staple': return <StapleSheet id={spec.id} {...props} />
    case 'recipe': return <RecipeSheet id={spec.id} servings={spec.servings} {...props} />
    case 'recipe-edit': return <RecipeEditor id={spec.id} {...props} />
    case 'meal': return <MealSheet date={spec.date} {...props} />
    case 'week': return <WeekSheet dates={spec.dates} {...props} />
    case 'invite': return <InviteSheet {...props} />
    case 'list-name': return <Sheet title={spec.id ? 'Rename list' : 'New list'} width={420} {...props}><ListNameForm id={spec.id} /></Sheet>
    case 'confirm': return <Sheet title={spec.title} width={440} {...props}><Confirm spec={spec} /></Sheet>
    case 'quick-add': {
      const { shopStore } = getPrefs()
      return <Sheet title="Quick item" width={520} {...props}><QuickAdd inline store={shopStore === 'all' ? '' : shopStore} /></Sheet>
    }
  }
}

export function Sheets() {
  const open = sheets.use()
  return open.map((s, i) => <One key={s.key} spec={s.spec} top={i === open.length - 1} onClosed={() => closeSheet(s.key)} />)
}
