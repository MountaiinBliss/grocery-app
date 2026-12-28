export const AISLES = [
  { id: 'produce', name: 'Produce' },
  { id: 'bakery', name: 'Bakery' },
  { id: 'meat', name: 'Meat & Seafood' },
  { id: 'dairy', name: 'Dairy & Eggs' },
  { id: 'deli', name: 'Deli & Prepared' },
  { id: 'pantry', name: 'Pantry & Dry Goods' },
  { id: 'frozen', name: 'Frozen' },
  { id: 'beverages', name: 'Beverages' },
  { id: 'snacks', name: 'Snacks' },
  { id: 'household', name: 'Household & Paper' },
  { id: 'personal', name: 'Personal Care' },
  { id: 'other', name: 'Other' },
] as const

export type AisleId = (typeof AISLES)[number]['id']

export const DEFAULT_AISLE_ORDER: AisleId[] = AISLES.map((a) => a.id)

const NAMES = Object.fromEntries(AISLES.map((a) => [a.id, a.name])) as Record<AisleId, string>

export const isAisle = (v: unknown): v is AisleId => typeof v === 'string' && Object.hasOwn(NAMES, v)
export const aisleName = (id: AisleId): string => NAMES[id]
export const aisleColor = (id: AisleId): string => `var(--aisle-${id})`

/** Any saved order, made complete: unknown ids dropped, missing ones appended. */
export function completeAisleOrder(order: readonly unknown[]): AisleId[] {
  const seen = new Set<AisleId>()
  for (const a of order) if (isAisle(a)) seen.add(a)
  for (const a of DEFAULT_AISLE_ORDER) seen.add(a)
  return [...seen]
}
