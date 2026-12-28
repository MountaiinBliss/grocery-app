interface UnitInfo { aliases: string[]; plural?: string }

/** Canonical units. '' is "each" and is never shown next to a quantity. */
const UNITS: Record<string, UnitInfo> = {
  lb: { aliases: ['lbs', 'pound', 'pounds'] },
  oz: { aliases: ['ounce', 'ounces'] },
  pkg: { aliases: ['pkgs', 'package', 'packages', 'pack', 'packs', 'packet', 'packets'] },
  bag: { aliases: ['bags'], plural: 'bags' },
  box: { aliases: ['boxes'], plural: 'boxes' },
  bottle: { aliases: ['bottles'], plural: 'bottles' },
  can: { aliases: ['cans'], plural: 'cans' },
  jar: { aliases: ['jars'], plural: 'jars' },
  bunch: { aliases: ['bunches'], plural: 'bunches' },
  dozen: { aliases: ['doz', 'dozens'] },
  gal: { aliases: ['gallon', 'gallons'] },
  qt: { aliases: ['quart', 'quarts'] },
  pint: { aliases: ['pints', 'pt'], plural: 'pints' },
  roll: { aliases: ['rolls'], plural: 'rolls' },
  loaf: { aliases: ['loaves'], plural: 'loaves' },
  head: { aliases: ['heads'], plural: 'heads' },
  clove: { aliases: ['cloves'], plural: 'cloves' },
  sprig: { aliases: ['sprigs'], plural: 'sprigs' },
  slice: { aliases: ['slices'], plural: 'slices' },
  stick: { aliases: ['sticks'], plural: 'sticks' },
  cup: { aliases: ['cups', 'c'], plural: 'cups' },
  tbsp: { aliases: ['tablespoon', 'tablespoons', 'tbs', 'tbsps'] },
  tsp: { aliases: ['teaspoon', 'teaspoons', 'tsps'] },
  pinch: { aliases: ['pinches'], plural: 'pinches' },
  g: { aliases: ['gram', 'grams'] },
  kg: { aliases: ['kilogram', 'kilograms', 'kilo', 'kilos'] },
  ml: { aliases: ['milliliter', 'milliliters'] },
  l: { aliases: ['liter', 'liters', 'litre', 'litres'] },
}

/** Offered in the item editor. */
export const PICKER_UNITS = ['', 'lb', 'oz', 'pkg', 'bag', 'box', 'bottle', 'can', 'jar', 'bunch', 'dozen', 'gal']
/** Offered in the recipe editor, which also needs cooking measures. */
export const RECIPE_UNITS = ['', 'tsp', 'tbsp', 'cup', 'oz', 'lb', 'clove', 'sprig', 'head', 'can', 'jar', 'bunch', 'pkg', 'bag', 'pinch', 'g', 'ml']

const LOOKUP = new Map<string, string>([['each', ''], ['ea', ''], ['ct', ''], ['count', '']])
for (const [unit, info] of Object.entries(UNITS)) {
  LOOKUP.set(unit, unit)
  for (const a of info.aliases) LOOKUP.set(a, unit)
}

/** Canonical unit for a word, or undefined if it isn't one. */
export const parseUnit = (word: string): string | undefined => LOOKUP.get(word.toLowerCase().replace(/\.$/, ''))

export const unitLabel = (unit: string, qty = 1): string =>
  (qty > 1 ? UNITS[unit]?.plural : undefined) ?? unit

export const unitOptionLabel = (unit: string): string => unit || 'each'

/** Families whose members convert into each other, as multiples of the base. */
const FAMILIES: Record<string, number>[] = [
  { oz: 1, lb: 16 },
  { g: 1, kg: 1000 },
  { tsp: 1, tbsp: 3, cup: 48, pint: 96, qt: 192, gal: 768 },
  { ml: 1, l: 1000 },
  { '': 1, dozen: 12 },
]

/** Convert a quantity between units, or null when they aren't comparable. */
export function convert(qty: number, from: string, to: string): number | null {
  if (from === to) return qty
  const family = FAMILIES.find((f) => from in f && to in f)
  return family ? (qty * family[from]) / family[to] : null
}

const MEASURES = new Set(['lb', 'oz', 'g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pint', 'qt', 'gal', 'pinch'])

/** Nobody buys 1½ cans. Whole things round up; weights and volumes don't. */
export const shoppingQty = (qty: number, unit: string): number =>
  MEASURES.has(unit) ? Math.round(qty * 1000) / 1000 : Math.max(1, Math.ceil(qty - 0.001))

/** Small sizes ("16 oz spinach") are priced as one package, not per ounce. */
const SIZE_UNITS = new Set(['oz', 'g', 'ml', 'tsp', 'tbsp', 'cup', 'pinch', 'clove', 'sprig', 'slice'])
export const pricedAsWhole = (unit: string): boolean => SIZE_UNITS.has(unit)

/** What a price refers to: "each", "per lb", or the whole package. */
export const priceLabel = (unit: string): string =>
  pricedAsWhole(unit) ? 'Est. price' : unit ? `Est. price per ${unitLabel(unit)}` : 'Est. price each'

export const lineTotal = (i: { price: number | null; qty: number; unit: string }): number =>
  i.price === null ? 0 : pricedAsWhole(i.unit) ? i.price : i.price * i.qty

export const stepFor = (unit: string): number =>
  unit === 'lb' || unit === 'cup' || unit === 'kg' ? 0.5 : unit === 'g' || unit === 'ml' ? 50 : 1
