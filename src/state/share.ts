import { aisleName } from '../lib/aisles.ts'
import { formatAmount } from '../lib/format.ts'
import type { Data, Item, ShopList } from '../lib/types.ts'
import { aisleOrderFor, byUrgency, groupByAisle, storeName } from './select.ts'

/** A list as plain text, by aisle, for pasting into a message. */
export function listAsText(d: Data, list: ShopList, items: Item[], storeId: string): string {
  const groups = groupByAisle([...items].sort(byUrgency), aisleOrderFor(d, storeId))
  const line = (i: Item) => {
    const extra = [i.storeId && storeId !== i.storeId && storeName(d, i.storeId), i.note, i.urgent && 'urgent'].filter(Boolean).join(', ')
    return `☐ ${[formatAmount(i.qty, i.unit), i.name].filter(Boolean).join(' ')}${extra ? ` (${extra})` : ''}`
  }
  const title = storeId && storeId !== 'all' ? `${list.name}, ${storeName(d, storeId)}` : list.name
  return [title, ...groups.map((g) => [aisleName(g.aisle).toUpperCase(), ...g.rows.map(line)].join('\n'))].join('\n\n')
}
