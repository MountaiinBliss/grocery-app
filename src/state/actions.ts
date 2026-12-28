import { normalizeName } from '../lib/dictionary.ts'
import { formatAmount, plural } from '../lib/format.ts'
import type { ParsedItem } from '../lib/parse.ts'
import type { Data, Item, Meal, MemberId, Recipe, ShopList, Staple, StockStatus, Trip } from '../lib/types.ts'
import { convert, shoppingQty } from '../lib/units.ts'
import { completeAisleOrder, type AisleId } from '../lib/aisles.ts'
import { cleanData, cleanDoc } from './doc.ts'
import { defaultLists, defaultMembers, isSample, starterData } from './seed.ts'
import { activeList, findOnList, itemsOf, knownItems, matchKey, sortedLists, sortedStores, storeName, totalOf, type Known } from './select.ts'
import { randomId } from './signal.ts'
import { edit, getData, getPrefs, patch, put, remove, setPrefs } from './store.ts'
import { flash, settle, showCheckToast, showToast } from './ui.ts'

const currentList = () => activeList(getData(), getPrefs().listId)

// ---------------------------------------------------------------------------
// Adding to a list

export interface Want extends Known { source?: string; urgent?: boolean }

const SMALL_MEASURES = new Set(['tsp', 'tbsp', 'cup', 'pinch', 'clove', 'sprig', 'slice', 'stick', 'ml', 'g', 'oz'])
const CONTAINERS = new Set(['', 'bottle', 'jar', 'box', 'bag', 'pkg', 'head', 'bunch', 'gal', 'qt', 'can'])

export interface AddResult { data: Data; added: string[]; merged: string[]; covered: string[] }

/**
 * Adds things to a list, folding them into rows already there. Comparable
 * units are summed; a bottle of oil already covers two tablespoons; anything
 * else that can't be added up is written in the note instead of guessed at.
 */
export function addWants(data: Data, listId: string, wants: Want[], me: MemberId): AddResult {
  const result: AddResult = { data, added: [], merged: [], covered: [] }
  const known = knownItems(data)
  let order = Date.now()
  for (const w of wants) {
    const qty = shoppingQty(w.qty || 1, w.unit)
    const found = findOnList(itemsOf(result.data, listId), w.name)
    const existing = found && (!w.storeId || !found.storeId || found.storeId === w.storeId) ? found : undefined
    if (!existing) {
      const memory = known.get(normalizeName(w.name))
      const item: Item = {
        id: randomId(), listId, name: w.name, qty, unit: w.unit, aisle: w.aisle, storeId: w.storeId, note: w.note,
        price: w.price ?? (memory && memory.unit === w.unit ? memory.price : null),
        urgent: w.urgent ?? false, source: w.source ?? '', checked: false, checkedBy: null, addedBy: me, createdAt: order++,
      }
      result.data = put(result.data, 'items', item)
      result.added.push(item.id)
      continue
    }
    const fields: Partial<Item> = {}
    if (w.urgent) fields.urgent = true
    if (w.storeId && !existing.storeId) fields.storeId = w.storeId
    if (w.price !== null && existing.price === null && existing.unit === w.unit) fields.price = w.price
    if (w.source && !existing.source.includes(w.source)) fields.source = [existing.source, w.source].filter(Boolean).join(', ')
    const sum = convert(w.qty || 1, w.unit, existing.unit)
    if (sum !== null) {
      fields.qty = shoppingQty(existing.qty + sum, existing.unit)
      result.merged.push(existing.id)
    } else if (SMALL_MEASURES.has(w.unit) && CONTAINERS.has(existing.unit)) {
      result.covered.push(existing.id)
    } else {
      const extra = `plus ${formatAmount(qty, w.unit, true)}`
      fields.note = [existing.note, extra].filter(Boolean).join(', ')
      result.merged.push(existing.id)
    }
    result.data = patch(result.data, 'items', existing.id, fields)
  }
  return result
}

function describe({ added, merged, covered }: AddResult, listName: string): string {
  const parts = [
    added.length && `${plural(added.length, 'item')} added to ${listName}`,
    merged.length && `${merged.length} combined with what was there`,
    covered.length && `${covered.length} already covered`,
  ].filter(Boolean)
  return parts.join(', ')
}

/** Adds a batch to the active list and offers to undo it. */
export function addBatch(wants: Want[], also?: (d: Data) => Data): void {
  const list = currentList()
  if (!list || !wants.length) return
  let message = ''
  const undo = edit((d) => {
    const r = addWants(d, list.id, wants, getPrefs().me)
    message = describe(r, list.name)
    return also ? also(r.data) : r.data
  })
  showToast(message, undo)
}

/** Quick-add. Returns false when there was nothing to add. */
export function quickAdd(p: ParsedItem, fallbackStore = '', memory?: Known): boolean {
  const list = currentList()
  if (!list || !p.name) return false
  const known = memory ?? knownItems(getData()).get(normalizeName(p.name))
  const unit = p.hasQty ? p.unit : memory?.unit ?? p.unit
  const existing = findOnList(itemsOf(getData(), list.id), p.name)
  const sameStore = existing && (!p.storeId || !existing.storeId || existing.storeId === p.storeId) && !p.newStore

  // Retyping something without an amount means "is it on there?", not "one more".
  if (existing && sameStore && !p.hasQty && !p.note && p.price === null && !p.urgent && !(p.storeId && !existing.storeId)) {
    flash(existing.id)
    showToast(`${existing.name} is already on the list`)
    return true
  }
  let landed = ''
  edit((d) => {
    let next = d
    let storeId = p.storeId ?? memory?.storeId ?? fallbackStore
    if (p.newStore) {
      const store = newStore(d, p.newStore)
      next = put(next, 'stores', store)
      storeId = store.id
    }
    if (existing && sameStore && !p.hasQty) {
      landed = existing.id
      return patch(next, 'items', existing.id, {
        ...(p.note && { note: p.note }), ...(p.price !== null && { price: p.price }), ...(p.urgent && { urgent: true }), ...(storeId && { storeId }),
      })
    }
    const r = addWants(next, list.id, [{
      name: memory?.name ?? p.name, qty: p.hasQty ? p.qty : memory?.qty ?? 1, unit, aisle: known?.aisle ?? p.aisle, storeId,
      note: p.note || (memory?.note ?? ''), price: p.price ?? (known && known.unit === unit ? known.price : null), urgent: p.urgent,
    }], getPrefs().me)
    landed = r.added[0] ?? r.merged[0] ?? r.covered[0]
    return r.data
  })
  flash(landed)
  return true
}

// ---------------------------------------------------------------------------
// Items

export const updateItem = (id: string, fields: Partial<Item>) => void edit((d) => patch(d, 'items', id, fields))

export function toggleItem(item: Item): void {
  const checked = !item.checked
  if (checked) settle(item.id)
  const undo = edit((d) => patch(d, 'items', item.id, { checked, checkedBy: checked ? getPrefs().me : null }))
  if (checked) showCheckToast(item.name, undo)
}

export function deleteItem(item: Item): void {
  showToast(`${item.name} deleted`, edit((d) => remove(d, 'items', item.id)))
}

export function uncheckAll(items: Item[]): void {
  const undo = edit((d) => items.reduce((acc, i) => patch(acc, 'items', i.id, { checked: false, checkedBy: null }), d))
  showToast(`${plural(items.length, 'item')} put back on the list`, undo)
}

/** Logs what is in the cart to Trip History and clears it from the list. */
export function finishTrip(list: ShopList, cart: Item[], storeId: string): void {
  if (!cart.length) return
  const data = getData()
  const stores = [...new Set(cart.map((i) => i.storeId).filter(Boolean))]
  const trip: Trip = {
    id: randomId(), date: Date.now(), listName: list.name, shopper: getPrefs().me,
    storeName: storeId && storeId !== 'all' ? storeName(data, storeId) : stores.length === 1 ? storeName(data, stores[0]) : stores.length ? 'Several stores' : 'Any store',
    total: Math.round(totalOf(cart) * 100) / 100,
    items: cart.map(({ name, qty, unit, aisle, storeId: s, note, price }) => ({ name, qty, unit, aisle, storeId: s, note, price })),
  }
  const bought = new Set(cart.map((i) => matchKey(i.name)))
  const undo = edit((d) => {
    let next = put(remove(d, 'items', ...cart.map((i) => i.id)), 'trips', trip)
    // What came home is back in the pantry.
    for (const s of Object.values(d.staples)) if (s.status !== 'in' && bought.has(matchKey(s.name))) next = patch(next, 'staples', s.id, { status: 'in' })
    return next
  })
  showToast(`Trip saved with ${plural(cart.length, 'item')}`, undo)
}

// ---------------------------------------------------------------------------
// Lists

const lastOrder = (rows: { order: number }[]) => rows.reduce((max, r) => Math.max(max, r.order), -1) + 1

export function createList(name: string): void {
  const list: ShopList = { id: randomId(), name, order: lastOrder(sortedLists(getData())) }
  edit((d) => put(d, 'lists', list))
  setPrefs({ listId: list.id, filter: 'all', tab: 'list' })
}
export const renameList = (id: string, name: string) => void edit((d) => patch(d, 'lists', id, { name }))

export function duplicateList(list: ShopList): void {
  const copy: ShopList = { id: randomId(), name: `${list.name} copy`, order: lastOrder(sortedLists(getData())) }
  const undo = edit((d) => put(put(d, 'lists', copy), 'items',
    ...itemsOf(d, list.id).map((i) => ({ ...i, id: randomId(), listId: copy.id, checked: false, checkedBy: null }))))
  const previous = getPrefs().listId
  setPrefs({ listId: copy.id, filter: 'all', tab: 'list' })
  showToast(`Made a copy of ${list.name}`, () => {
    undo()
    setPrefs({ listId: previous })
  })
}

export function deleteList(list: ShopList): void {
  const undo = edit((d) => remove(remove(d, 'lists', list.id), 'items', ...itemsOf(d, list.id).map((i) => i.id)))
  const next = sortedLists(getData())[0]
  setPrefs({ listId: next?.id ?? '', filter: 'all' })
  showToast(`${list.name} deleted`, () => {
    undo()
    setPrefs({ listId: list.id })
  })
}

export const selectList = (id: string) => setPrefs({ listId: id, filter: 'all', shopStore: 'all', tab: 'list' })

// ---------------------------------------------------------------------------
// Staples

export const setStock = (id: string, status: StockStatus) => void edit((d) => patch(d, 'staples', id, { status }))
export const saveStaple = (staple: Staple) => void edit((d) => put(d, 'staples', staple))
export function deleteStaple(s: Staple): void {
  showToast(`${s.name} removed from staples`, edit((d) => remove(d, 'staples', s.id)))
}
export function saveItemAsStaple(i: Item): void {
  const staple: Staple = { id: randomId(), name: i.name, qty: i.qty, unit: i.unit, aisle: i.aisle, storeId: i.storeId, note: i.note, price: i.price, status: 'in' }
  showToast(`${i.name} saved to staples`, edit((d) => put(d, 'staples', staple)))
}

const wantStaple = (s: Staple): Want => ({ name: s.name, qty: s.qty, unit: s.unit, aisle: s.aisle, storeId: s.storeId, note: s.note, price: s.price })

export function toggleStapleOnList(s: Staple): void {
  const list = currentList()
  if (!list) return
  const existing = findOnList(itemsOf(getData(), list.id), s.name)
  if (existing) showToast(`${existing.name} taken off ${list.name}`, edit((d) => remove(d, 'items', existing.id)))
  else edit((d) => addWants(d, list.id, [wantStaple(s)], getPrefs().me).data)
}

export function restock(): void {
  const list = currentList()
  if (!list) return
  const data = getData()
  const onList = itemsOf(data, list.id)
  const needed = Object.values(data.staples).filter((s) => s.status !== 'in' && !findOnList(onList, s.name))
  if (needed.length) addBatch(needed.map(wantStaple))
  else showToast(`Everything low or out is already on ${list.name}`)
}

// ---------------------------------------------------------------------------
// Meals and recipes

export const setMeal = (date: string, fields: Partial<Meal>) =>
  void edit((d) => put(d, 'meals', { id: date, recipeId: '', note: '', servings: 0, shopped: false, ...fields }))
export function clearMeal(date: string): void {
  showToast('Dinner cleared', edit((d) => remove(d, 'meals', date)))
}
export const markShopped = (d: Data, dates: string[]): Data => dates.reduce((acc, id) => patch(acc, 'meals', id, { shopped: true }), d)

export const saveRecipe = (r: Recipe) => void edit((d) => put(d, 'recipes', r))
export function deleteRecipe(r: Recipe): void {
  const undo = edit((d) => {
    const planned = Object.values(d.meals).filter((m) => m.recipeId === r.id)
    // Keep the dinner on the calendar by name, even though the recipe is gone.
    const next = planned.reduce((acc, m) => patch(acc, 'meals', m.id, { recipeId: '', note: r.title }), d)
    return remove(next, 'recipes', r.id)
  })
  showToast(`${r.title} deleted`, undo)
}

// ---------------------------------------------------------------------------
// Trips

export function deleteTrip(t: Trip): void {
  showToast('Trip deleted', edit((d) => remove(d, 'trips', t.id)))
}

// ---------------------------------------------------------------------------
// Settings

export const renameMember = (id: MemberId, name: string) => void edit((d) => put(d, 'members', { id, name }))

function newStore(d: Data, name: string) {
  return { id: randomId(), name, order: lastOrder(sortedStores(d)), aisleOrder: completeAisleOrder([]) }
}
/** Returns false if a store by that name already exists. */
export function addStore(name: string): boolean {
  if (Object.values(getData().stores).some((s) => s.name.toLowerCase() === name.toLowerCase())) return false
  edit((d) => put(d, 'stores', newStore(d, name)))
  return true
}
export function removeStore(id: string): void {
  const { name } = getData().stores[id]
  const undo = edit((d) => {
    let next = remove(d, 'stores', id)
    for (const i of Object.values(d.items)) if (i.storeId === id) next = patch(next, 'items', i.id, { storeId: '' })
    for (const s of Object.values(d.staples)) if (s.storeId === id) next = patch(next, 'staples', s.id, { storeId: '' })
    return next
  })
  if (getPrefs().filter === id) setPrefs({ filter: 'all' })
  if (getPrefs().shopStore === id) setPrefs({ shopStore: 'all' })
  showToast(`${name} removed. Its items moved to Any store`, undo)
}
export const setAisleOrder = (id: string, aisleOrder: AisleId[]) => void edit((d) => patch(d, 'stores', id, { aisleOrder }))

export function clearSampleData(keepOwn: boolean): void {
  const drop = <T,>(rows: Record<string, T>): Record<string, T> =>
    keepOwn ? Object.fromEntries(Object.entries(rows).filter(([id]) => !isSample(id))) : {}
  const undo = edit((d) => ({
    ...d, lists: Object.keys(d.lists).length ? d.lists : defaultLists(),
    items: drop(d.items), staples: drop(d.staples), recipes: drop(d.recipes), trips: drop(d.trips),
    // Meals are keyed by date, so a planned dinner is a sample if its recipe is.
    meals: keepOwn ? Object.fromEntries(Object.entries(d.meals).filter(([, m]) => m.recipeId ? !isSample(m.recipeId) : m.note !== 'Dinner out')) : {},
  }))
  showToast('Sample data cleared', undo)
}
export const ownRecordCount = (d: Data): number =>
  [d.items, d.staples, d.recipes, d.trips].reduce((n, t) => n + Object.keys(t).filter((id) => !isSample(id)).length, 0)

export function resetToStarter(): void {
  const undo = edit(() => starterData())
  setPrefs({ listId: sortedLists(getData())[0].id, filter: 'all' })
  showToast('Starter data restored', undo)
}

export const exportBackup = (): string => JSON.stringify({ app: 'larder', version: 1, exportedAt: new Date().toISOString(), data: getData() }, null, 2)

/** Parses a backup, or returns null if it isn't one. */
export function readBackup(text: string): Data | null {
  try {
    const raw = JSON.parse(text) as { app?: unknown; data?: unknown } | null
    if (raw?.app !== 'larder' || typeof raw.data !== 'object' || raw.data === null) return null
    const data = cleanData(cleanDoc(raw).data)
    if (!Object.keys(data.lists).length) return null
    return { ...data, members: { ...defaultMembers(), ...data.members } }
  } catch {
    return null
  }
}
export function restoreBackup(data: Data): void {
  const undo = edit(() => data)
  setPrefs({ listId: sortedLists(data)[0].id, filter: 'all' })
  showToast('Backup restored', undo)
}
