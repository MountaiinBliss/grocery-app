import { DEFAULT_AISLE_ORDER, type AisleId } from '../lib/aisles.ts'
import { normalizeName } from '../lib/dictionary.ts'
import type { Data, Item, ShopList, Staple, Store, TripItem } from '../lib/types.ts'
import { lineTotal } from '../lib/units.ts'
import { useData, usePrefs } from './store.ts'

const byOrder = (a: { order: number; name: string }, b: { order: number; name: string }) => a.order - b.order || a.name.localeCompare(b.name)

export const sortedLists = (d: Data): ShopList[] => Object.values(d.lists).sort(byOrder)
export const sortedStores = (d: Data): Store[] => Object.values(d.stores).sort(byOrder)
export const activeList = (d: Data, listId: string): ShopList | undefined => d.lists[listId] ?? sortedLists(d)[0]

export function useActiveList(): ShopList | undefined {
  return activeList(useData(), usePrefs().listId)
}

export const storeName = (d: Data, id: string): string => d.stores[id]?.name ?? 'Any store'
export const itemsOf = (d: Data, listId: string | undefined): Item[] => Object.values(d.items).filter((i) => i.listId === listId)
export const totalOf = (items: { price: number | null; qty: number; unit: string }[]): number => items.reduce((sum, i) => sum + lineTotal(i), 0)

export const aisleOrderFor = (d: Data, storeId: string): AisleId[] => d.stores[storeId]?.aisleOrder ?? DEFAULT_AISLE_ORDER

export function groupByAisle<T extends { aisle: AisleId }>(rows: T[], order: AisleId[]): { aisle: AisleId; rows: T[] }[] {
  return order.map((aisle) => ({ aisle, rows: rows.filter((r) => r.aisle === aisle) })).filter((g) => g.rows.length)
}

export const byUrgency = (a: Item, b: Item): number => Number(b.urgent) - Number(a.urgent) || a.createdAt - b.createdAt || a.name.localeCompare(b.name)

const QUALIFIERS = /\b(organic|fresh|pasture-raised|free-range|extra virgin|boneless|skinless|hass)\b/g
/** "Organic Baby Spinach" and "baby spinach" are the same thing to buy. */
export function matchKey(name: string): string {
  const full = normalizeName(name)
  return full.replace(QUALIFIERS, ' ').replace(/\s+/g, ' ').trim() || full
}

export function findOnList(items: Item[], name: string): Item | undefined {
  const key = matchKey(name)
  const open = items.filter((i) => !i.checked)
  return open.find((i) => normalizeName(i.name) === normalizeName(name)) ?? open.find((i) => matchKey(i.name) === key)
}
export function findStaple(d: Data, name: string): Staple | undefined {
  const key = matchKey(name)
  return Object.values(d.staples).find((s) => matchKey(s.name) === key)
}

export type Known = Pick<TripItem, 'name' | 'qty' | 'unit' | 'aisle' | 'storeId' | 'note' | 'price'>

/** Everything this household has bought or keeps, best source first, one per name. */
export function knownItems(d: Data): Map<string, Known> {
  const known = new Map<string, Known>()
  const trips = Object.values(d.trips).sort((a, b) => b.date - a.date)
  for (const i of [...Object.values(d.staples), ...Object.values(d.items), ...trips.flatMap((t) => t.items)]) {
    const key = normalizeName(i.name)
    if (key && !known.has(key)) known.set(key, i)
  }
  return known
}

export function suggest(known: Map<string, Known>, query: string, limit = 5): Known[] {
  const q = normalizeName(query)
  if (q.length < 2) return []
  const starts: Known[] = []
  const within: Known[] = []
  for (const [key, item] of known) {
    if (key.startsWith(q)) starts.push(item)
    else if (key.includes(` ${q}`)) within.push(item)
  }
  return [...starts, ...within].slice(0, limit)
}
