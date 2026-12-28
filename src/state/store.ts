import type { Collection, Data, MemberId } from '../lib/types.ts'
import { cleanDoc, diff, latestTime, mergeDoc, prune, stamp, type Change, type Doc } from './doc.ts'
import { LIST_WEEKLY, starterData } from './seed.ts'
import { readJson, signal, writeJson } from './signal.ts'

const DOC_KEY = 'larder.doc'
const PREFS_KEY = 'larder.prefs'

// ---------------------------------------------------------------------------
// Household document (shared between devices)

function loadDoc(): Doc {
  const saved = readJson(DOC_KEY)
  if (saved === null) return { data: starterData(), clock: {}, tombs: {} }
  return prune(cleanDoc(saved), Date.now())
}

const doc = signal<Doc>(loadDoc())
export const getDoc = doc.get
export const getData = (): Data => doc.get().data
export const useData = (): Data => doc.use().data

let lastTick = latestTime(doc.get())
/** Monotonic time, always later than any change this device has seen. */
export function tick(): number {
  lastTick = Math.max(Date.now(), lastTick + 1)
  return lastTick
}

export const storageFull = signal(false)
let saveTimer: ReturnType<typeof setTimeout> | undefined
function saveSoon() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveNow, 150)
}
export function saveNow() {
  clearTimeout(saveTimer)
  storageFull.set(!writeJson(DOC_KEY, doc.get()))
}

/** Takes in a document from another device, tab, or backup. */
export function receiveDoc(next: Doc, persist = true) {
  lastTick = Math.max(lastTick, latestTime(next))
  doc.set(next)
  if (persist) saveSoon()
}

const editListeners = new Set<(changes: Change[]) => void>()
export const onEdit = (fn: (changes: Change[]) => void) => void editListeners.add(fn)

export type Undo = () => void

/** Every local edit goes through here: it is stamped, saved, synced, undoable. */
export function edit(fn: (data: Data) => Data): Undo {
  const before = doc.get()
  const after = fn(before.data)
  const changes = diff(before.data, after)
  if (!changes.length) return () => {}
  doc.set(stamp(before, after, changes, tick()))
  saveSoon()
  for (const listen of editListeners) listen(changes)
  return () => void edit((data) => revert(data, before.data, changes))
}

/** Puts back only what `changes` touched, leaving any later edits alone. */
function revert(data: Data, before: Data, changes: Change[]): Data {
  const next = { ...data } as unknown as Record<Collection, Record<string, Record<string, unknown>>>
  const old = before as unknown as typeof next
  for (const { c, id, set, full, del } of changes) {
    next[c] = { ...next[c] }
    if (del) next[c][id] = old[c][id]
    else if (full) delete next[c][id]
    else if (next[c][id]) {
      next[c][id] = { ...next[c][id], ...Object.fromEntries(Object.keys(set ?? {}).map((f) => [f, old[c][id][f]])) }
    }
  }
  return next as unknown as Data
}

/** Updates one record in a collection; a no-op if it has since been deleted. */
export function patch<C extends Collection>(data: Data, c: C, id: string, fields: Partial<Data[C][string]>): Data {
  const current = data[c][id]
  return current ? { ...data, [c]: { ...data[c], [id]: { ...current, ...fields } } } : data
}
export const put = <C extends Collection>(data: Data, c: C, ...records: Data[C][string][]): Data =>
  ({ ...data, [c]: { ...data[c], ...Object.fromEntries(records.map((r) => [r.id, r])) } })
export function remove(data: Data, c: Collection, ...ids: string[]): Data {
  const gone = new Set(ids)
  return { ...data, [c]: Object.fromEntries(Object.entries(data[c]).filter(([id]) => !gone.has(id))) }
}

// ---------------------------------------------------------------------------
// Preferences (this device only)

export type Tab = 'list' | 'staples' | 'meals' | 'history' | 'settings' | 'more'
export interface Prefs {
  me: MemberId
  theme: 'light' | 'dark'
  tab: Tab
  listId: string
  /** Store the list is filtered to: 'all', '' for Any Store, or a store id. */
  filter: string
  shopping: boolean
  /** Store being walked in Shop Mode, or 'all'. */
  shopStore: string
  cartOpen: boolean
}

const TABS: Tab[] = ['list', 'staples', 'meals', 'history', 'settings', 'more']
function loadPrefs(): Prefs {
  const p = (readJson(PREFS_KEY) ?? {}) as Partial<Prefs>
  return {
    me: p.me === 'laura' ? 'laura' : 'brian',
    theme: p.theme === 'dark' ? 'dark' : 'light',
    tab: p.tab && TABS.includes(p.tab) ? p.tab : 'list',
    listId: typeof p.listId === 'string' ? p.listId : LIST_WEEKLY,
    filter: typeof p.filter === 'string' ? p.filter : 'all',
    shopping: p.shopping === true,
    shopStore: typeof p.shopStore === 'string' ? p.shopStore : 'all',
    cartOpen: p.cartOpen !== false,
  }
}

const prefs = signal<Prefs>(loadPrefs())
export const getPrefs = prefs.get
export const usePrefs = prefs.use
export function setPrefs(fields: Partial<Prefs>) {
  prefs.set((p) => ({ ...p, ...fields }))
  writeJson(PREFS_KEY, prefs.get())
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveNow)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow())
  // Two tabs on one device share storage; merge rather than overwrite.
  window.addEventListener('storage', (e) => {
    if (e.key !== DOC_KEY || !e.newValue) return
    try {
      receiveDoc(mergeDoc(doc.get(), cleanDoc(JSON.parse(e.newValue))), false)
    } catch { /* a half-written value; the next save will replace it */ }
  })
}
