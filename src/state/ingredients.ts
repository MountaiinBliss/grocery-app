import type { AisleId } from '../lib/aisles.ts'
import { plural } from '../lib/format.ts'
import type { Data, Recipe } from '../lib/types.ts'
import { convert } from '../lib/units.ts'
import type { Want } from './actions.ts'
import { findStaple, matchKey } from './select.ts'

export interface Line { key: string; name: string; qty: number; unit: string; note: string; aisle: AisleId; source: string }

export const scaledLines = (r: Recipe, servings: number): Line[] =>
  r.ingredients.map((i) => ({ key: i.id, name: i.name, qty: (i.qty * servings) / r.servings, unit: i.unit, note: i.note, aisle: i.aisle, source: r.title }))

/** Folds several recipes' ingredients together where the amounts can be added. */
export function combineLines(lines: Line[]): Line[] {
  const out: Line[] = []
  for (const l of lines) {
    const at = out.findIndex((o) => matchKey(o.name) === matchKey(l.name) && convert(1, l.unit, o.unit) !== null)
    if (at < 0) {
      out.push({ ...l, key: `${l.source}-${l.key}` })
      continue
    }
    const o = out[at]
    out[at] = {
      ...o, qty: o.qty + (convert(l.qty, l.unit, o.unit) ?? 0), note: o.note === l.note ? o.note : '',
      source: o.source.includes(l.source) ? o.source : `${o.source}, ${l.source}`,
    }
  }
  return out
}

/** What starts unticked: things in stock at home, and seasonings "to taste". */
export const defaultSkips = (d: Data, lines: Line[]): Set<string> =>
  new Set(lines.filter((l) => !l.qty || findStaple(d, l.name)?.status === 'in').map((l) => l.key))

export const toWants = (lines: Line[], skipped: Set<string>): Want[] =>
  lines.filter((l) => !skipped.has(l.key)).map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, aisle: l.aisle, storeId: '', note: '', price: null, source: l.source }))

export const toggleIn = (set: Set<string>, key: string): Set<string> => {
  const next = new Set(set)
  if (!next.delete(key)) next.add(key)
  return next
}

export const addLabel = (n: number): string => (n ? `Add ${plural(n, 'item')} to list` : 'Nothing selected')
