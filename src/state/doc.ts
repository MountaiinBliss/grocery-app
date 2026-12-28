/**
 * The household document: plain records plus a clock.
 *
 * Merging is last-writer-wins per field, so one person can check an item off
 * while the other edits its note and neither change is lost. Applying the same
 * change twice, or in a different order, gives the same result.
 */
import { completeAisleOrder, isAisle, type AisleId } from '../lib/aisles.ts'
import { COLLECTIONS, type Collection, type Data, type Ingredient, type MemberId, type TripItem } from '../lib/types.ts'

export interface Doc {
  data: Data
  /** `coll/id` → when the record was last written whole; `coll/id/field` → later single-field edits. Absent means untouched starter data. */
  clock: Record<string, number>
  /** `coll/id` → when it was deleted. */
  tombs: Record<string, number>
}

export interface Change {
  c: Collection
  id: string
  /** Field values. With `full`, this is the entire record. */
  set?: Record<string, unknown>
  full?: true
  del?: true
}

type Rec = { id: string } & Record<string, unknown>
type Table = Record<string, Rec>

const table = (data: Data, c: Collection) => data[c] as unknown as Table
export const emptyData = (): Data => ({ members: {}, stores: {}, lists: {}, items: {}, staples: {}, recipes: {}, meals: {}, trips: {} })

// ---------------------------------------------------------------------------
// Sanitizing. Anything from the relay, a backup file or localStorage goes
// through here, so views can rely on every field having the right type.

const str = (v: unknown, max = 200): string => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e15 ? v : fallback)
const price = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
const member = (v: unknown): MemberId | null => (v === 'brian' || v === 'laura' ? v : null)
const aisle = (v: unknown): AisleId => (isAisle(v) ? v : 'other')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 500) : [])
const strings = (v: unknown, max?: number): string[] => list(v).map((s) => str(s, max)).filter(Boolean)
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const obj = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {})

const tripItem = (v: unknown): TripItem => {
  const o = obj(v)
  return { name: str(o.name), qty: num(o.qty, 1), unit: str(o.unit, 20), aisle: aisle(o.aisle), storeId: str(o.storeId), note: str(o.note, 1000), price: price(o.price) }
}
const ingredient = (v: unknown, i: number): Ingredient => {
  const o = obj(v)
  return { id: str(o.id) || `i${i}`, name: str(o.name), qty: num(o.qty), unit: str(o.unit, 20), note: str(o.note, 500), aisle: aisle(o.aisle) }
}

const FIELDS: { [C in Collection]: { [F in Exclude<keyof Data[C][string], 'id'>]: (v: unknown) => Data[C][string][F] } } = {
  members: { name: (v) => str(v, 40) },
  stores: { name: (v) => str(v, 60), order: (v) => num(v), aisleOrder: (v) => completeAisleOrder(list(v)) },
  lists: { name: (v) => str(v, 80), order: (v) => num(v) },
  items: {
    listId: (v) => str(v), name: (v) => str(v), qty: (v) => num(v, 1), unit: (v) => str(v, 20), aisle, storeId: (v) => str(v), note: (v) => str(v, 1000),
    price, urgent: (v) => v === true, source: (v) => str(v), checked: (v) => v === true, checkedBy: member, addedBy: member, createdAt: (v) => num(v),
  },
  staples: {
    name: (v) => str(v), qty: (v) => num(v, 1), unit: (v) => str(v, 20), aisle, storeId: (v) => str(v), note: (v) => str(v, 1000), price,
    status: (v) => (v === 'low' || v === 'out' ? v : 'in'),
  },
  recipes: {
    title: (v) => str(v), description: (v) => str(v, 2000), prep: (v) => num(v), cook: (v) => num(v), servings: (v) => Math.max(1, num(v, 4)),
    tags: (v) => strings(v, 40), ingredients: (v) => list(v).map(ingredient), steps: (v) => strings(v, 3000), createdAt: (v) => num(v),
  },
  meals: { recipeId: (v) => str(v), note: (v) => str(v), servings: (v) => num(v), shopped: (v) => v === true },
  trips: {
    date: (v) => num(v), listName: (v) => str(v), storeName: (v) => str(v), shopper: member, total: (v) => num(v), items: (v) => list(v).map(tripItem),
  },
}

const readers = (c: Collection) => FIELDS[c] as Record<string, (v: unknown) => unknown>
const isCollection = (v: unknown): v is Collection => typeof v === 'string' && (COLLECTIONS as string[]).includes(v)
/** "/" separates clock keys, and "__proto__" must never become one. */
const validId = (id: unknown): id is string => typeof id === 'string' && /^[\w.-]{1,120}$/.test(id) && !id.startsWith('__')

function cleanRecord(c: Collection, id: string, raw: Record<string, unknown>): Rec {
  const rec: Rec = { id }
  for (const [f, read] of Object.entries(readers(c))) rec[f] = read(raw[f])
  return rec
}

export function cleanData(raw: unknown): Data {
  const data = emptyData()
  for (const c of COLLECTIONS) {
    for (const [id, rec] of Object.entries(obj(obj(raw)[c]))) {
      if (validId(id) && isRecord(rec)) table(data, c)[id] = cleanRecord(c, id, rec)
    }
  }
  return data
}

function cleanTimes(raw: unknown): Record<string, number> {
  return Object.fromEntries(Object.entries(obj(raw)).filter(([k, v]) => !k.startsWith('__') && num(v) > 0)) as Record<string, number>
}

export const cleanDoc = (raw: unknown): Doc => {
  const o = obj(raw)
  return { data: cleanData(o.data), clock: cleanTimes(o.clock), tombs: cleanTimes(o.tombs) }
}

// ---------------------------------------------------------------------------
// Local edits

const same = (a: unknown, b: unknown): boolean => a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b))

/** What changed between two versions of the data, as the smallest set of changes. */
export function diff(prev: Data, next: Data): Change[] {
  const changes: Change[] = []
  for (const c of COLLECTIONS) {
    const a = table(prev, c)
    const b = table(next, c)
    if (a === b) continue
    for (const id of Object.keys(a)) if (!(id in b)) changes.push({ c, id, del: true })
    for (const [id, rec] of Object.entries(b)) {
      const old = a[id]
      if (old === rec) continue
      if (!old) {
        changes.push({ c, id, full: true, set: withoutId(rec) })
        continue
      }
      const set: Record<string, unknown> = {}
      for (const f of Object.keys(rec)) if (!same(old[f], rec[f])) set[f] = rec[f]
      if (Object.keys(set).length) changes.push({ c, id, set })
    }
  }
  return changes
}

function withoutId(rec: Rec): Record<string, unknown> {
  const { id: _, ...rest } = rec
  return rest
}

// ---------------------------------------------------------------------------
// Merging

interface Draft { doc: Doc; touched: Set<Collection>; changed: boolean }

const draftOf = (doc: Doc): Draft => ({
  doc: { data: { ...doc.data }, clock: { ...doc.clock }, tombs: { ...doc.tombs } }, touched: new Set(), changed: false,
})

/** Copy-on-write access, so untouched records keep their identity. */
function writable(d: Draft, c: Collection): Table {
  if (!d.touched.has(c)) {
    ;(d.doc.data as unknown as Record<string, Table>)[c] = { ...table(d.doc.data, c) }
    d.touched.add(c)
  }
  d.changed = true
  return table(d.doc.data, c)
}

const fieldTime = (doc: Doc, key: string, f: string) => Math.max(doc.clock[key] ?? 0, doc.clock[`${key}/${f}`] ?? 0)

function forgetClock(doc: Doc, c: Collection, id: string) {
  delete doc.clock[`${c}/${id}`]
  for (const f of Object.keys(readers(c))) delete doc.clock[`${c}/${id}/${f}`]
}

function applyDelete(d: Draft, c: Collection, id: string, ts: number) {
  const key = `${c}/${id}`
  if (ts > (d.doc.tombs[key] ?? 0)) d.doc.tombs[key] = ts
  if (table(d.doc.data, c)[id] && ts > (d.doc.clock[key] ?? 0)) {
    delete writable(d, c)[id]
    forgetClock(d.doc, c, id)
  }
}

/** Applies one change. Returns false if it edits a record this device never received. */
function applyChange(d: Draft, ch: Change, ts: number): boolean {
  const { c, id } = ch
  const key = `${c}/${id}`
  if (ch.del) {
    applyDelete(d, c, id, ts)
    return true
  }
  const current = table(d.doc.data, c)[id] as Rec | undefined
  const tomb = d.doc.tombs[key] ?? 0
  if (ch.full && tomb >= ts) return true
  if (!current) {
    if (!ch.full) return tomb > 0
    writable(d, c)[id] = cleanRecord(c, id, ch.set ?? {})
    d.doc.clock[key] = ts
    delete d.doc.tombs[key]
    return true
  }
  const next = { ...current }
  let dirty = false
  for (const [f, read] of Object.entries(readers(c))) {
    if (!ch.set || !Object.hasOwn(ch.set, f) || ts <= fieldTime(d.doc, key, f)) continue
    const value = read(ch.set[f])
    if (!same(next[f], value)) {
      next[f] = value
      dirty = true
    }
    if (!ch.full) d.doc.clock[`${key}/${f}`] = ts
  }
  if (dirty) writable(d, c)[id] = next
  if (ch.full && ts > (d.doc.clock[key] ?? 0)) d.doc.clock[key] = ts
  return true
}

/** Applies changes stamped `ts`. `missed` is true when an earlier create never arrived. */
export function applyChanges(doc: Doc, changes: unknown, ts: number): { doc: Doc; missed: boolean } {
  const d = draftOf(doc)
  let missed = false
  for (const raw of list(changes)) {
    const ch = obj(raw)
    if (!isCollection(ch.c) || !validId(ch.id)) continue
    const ok = applyChange(d, { c: ch.c, id: ch.id, set: isRecord(ch.set) ? ch.set : undefined, full: ch.full === true || undefined, del: ch.del === true || undefined }, ts)
    if (!ok) missed = true
  }
  return { doc: { ...d.doc, data: d.changed ? d.doc.data : doc.data }, missed }
}

/** Stamps a local edit onto the clock. `data` already contains the changes. */
export function stamp(doc: Doc, data: Data, changes: Change[], ts: number): Doc {
  const next: Doc = { data, clock: { ...doc.clock }, tombs: { ...doc.tombs } }
  for (const { c, id, set, full, del } of changes) {
    const key = `${c}/${id}`
    if (del) {
      forgetClock(next, c, id)
      next.tombs[key] = ts
    } else if (full) {
      forgetClock(next, c, id)
      next.clock[key] = ts
      delete next.tombs[key]
    } else for (const f of Object.keys(set ?? {})) next.clock[`${key}/${f}`] = ts
  }
  return next
}

/**
 * Merges another device's full document into ours. With `joining`, starter
 * records we never touched give way to whatever the household really has.
 */
export function mergeDoc(local: Doc, remote: Doc, joining = false): Doc {
  const d = draftOf(local)
  const touchedKeys = new Set(Object.keys(local.clock).map((k) => k.split('/', 2).join('/')))

  for (const [key, ts] of Object.entries(remote.tombs)) {
    const [c, id] = key.split('/')
    if (isCollection(c) && validId(id)) applyDelete(d, c, id, ts)
  }

  for (const c of COLLECTIONS) {
    for (const [id, theirs] of Object.entries(table(remote.data, c))) {
      const key = `${c}/${id}`
      const theirBase = remote.clock[key] ?? 0
      const tomb = d.doc.tombs[key] ?? 0
      const ours = table(d.doc.data, c)[id] as Rec | undefined
      // A tombstone beats any record written before it.
      if (tomb && tomb >= theirBase) continue
      const next: Rec = ours ? { ...ours } : { ...theirs }
      let dirty = !ours
      const times: Record<string, number> = {}
      for (const f of Object.keys(readers(c))) {
        const lt = ours ? fieldTime(d.doc, key, f) : -1
        const rt = fieldTime(remote, key, f)
        const takeTheirs = rt > lt || (rt === lt && joining && !touchedKeys.has(key))
        if (takeTheirs && !same(next[f], theirs[f])) {
          next[f] = theirs[f]
          dirty = true
        }
        times[f] = Math.max(lt, rt)
      }
      const base = Math.max(d.doc.clock[key] ?? 0, theirBase)
      if (base) d.doc.clock[key] = base
      for (const [f, t] of Object.entries(times)) if (t > base) d.doc.clock[`${key}/${f}`] = t
      if (dirty) writable(d, c)[id] = next
      delete d.doc.tombs[key]
    }
  }

  if (joining) {
    const drop = (c: Collection, keep: (id: string) => boolean = () => false) => {
      for (const id of Object.keys(table(d.doc.data, c))) {
        if (!table(remote.data, c)[id] && !touchedKeys.has(`${c}/${id}`) && !keep(id)) delete writable(d, c)[id]
      }
    }
    for (const c of ['items', 'staples', 'recipes', 'meals', 'trips', 'stores'] as const) drop(c)
    const inUse = new Set(Object.values(d.doc.data.items).map((i) => i.listId))
    drop('lists', (id) => inUse.has(id))
  }
  return { ...d.doc, data: d.changed ? d.doc.data : local.data }
}

const TOMB_TTL = 60 * 24 * 3600 * 1000
/** Drops old tombstones, and clocks belonging to records that no longer exist. */
export function prune(doc: Doc, now: number): Doc {
  const tombs = Object.fromEntries(Object.entries(doc.tombs).filter(([, t]) => now - t < TOMB_TTL))
  const clock = Object.fromEntries(Object.entries(doc.clock).filter(([k]) => {
    const [c, id] = k.split('/')
    return isCollection(c) && Boolean(table(doc.data, c)[id])
  }))
  return { data: doc.data, clock, tombs }
}

export const latestTime = (doc: Doc): number =>
  Object.values(doc.clock).concat(Object.values(doc.tombs)).reduce((max, t) => Math.max(max, t), 0)
