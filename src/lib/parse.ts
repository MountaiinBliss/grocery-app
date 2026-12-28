import type { AisleId } from './aisles.ts'
import { guessAisle } from './dictionary.ts'
import { titleCase } from './format.ts'
import { parseUnit } from './units.ts'

export interface ParsedItem {
  name: string
  qty: number
  unit: string
  /** True when the text stated a quantity, rather than defaulting to 1. */
  hasQty: boolean
  /** Known store id; or null with `newStore` set when the name is unknown. */
  storeId: string | null
  newStore: string
  note: string
  price: number | null
  urgent: boolean
  aisle: AisleId
}

const GLYPHS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
}
const expandGlyphs = (s: string) =>
  s.replace(/(\d)?\s?([½⅓⅔¼¾⅛⅜⅝⅞])/g, (_, d: string | undefined, g: string) => (d ? `${d} ` : '') + GLYPHS[g])

/** Mixed number, kitchen fraction, or decimal. "93/7" is lean beef, not a fraction. */
const NUM = String.raw`(?:\d+\s+[1-7]/[2348]|[1-7]/[2348]|\d+(?:\.\d+)?|\.\d+)(?![\d/])`

function toNumber(s: string): number {
  return s.trim().split(/\s+/).reduce((sum, part) => {
    const [n, d] = part.split('/')
    return sum + (d ? Number(n) / Number(d) : Number(n))
  }, 0)
}

const LEADING = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|to)\s*(${NUM}))?\s*(x(?=\s)|×)?\s*(.*)$`, 'i')
const TRAILING_X = new RegExp(String.raw`^(.+?)\s+x\s?(${NUM})$`, 'i')
const TRAILING_UNIT = new RegExp(String.raw`^(.+?)\s+(${NUM})\s*([a-z]+)$`, 'i')

/** Splits "2 lb apples", "apples 2 lb", "eggs x2", "dozen eggs". */
function takeQuantity(input: string): { name: string; qty: number; unit: string; hasQty: boolean } {
  const text = input.trim()
  const lead = LEADING.exec(text)
  // "2% milk" and "7-up" start with a digit that belongs to the name.
  if (lead && lead[4] && !/^[%-]/.test(lead[4])) {
    const glued = !/\s/.test(text.slice(lead[1].length, lead[1].length + 1)) && !lead[3] && !lead[2]
    const qty = toNumber(lead[2] ?? lead[1])
    const word = /^([a-z]+)\.?(?:\s+(?:of\s+)?(.+))?$/i.exec(lead[4])
    const unit = word?.[2] ? parseUnit(word[1]) : undefined
    if (qty > 0 && unit !== undefined && word?.[2]) return { name: word[2], qty, unit, hasQty: true }
    if (qty > 0 && !glued) return { name: lead[4], qty, unit: '', hasQty: true }
  }
  const dozen = /^(?:(a|half a|half)\s+)?dozen\s+(.+)$/i.exec(text)
  if (dozen) return { name: dozen[2], qty: /half/i.test(dozen[1] ?? '') ? 0.5 : 1, unit: 'dozen', hasQty: true }
  const times = TRAILING_X.exec(text)
  if (times) return { name: times[1], qty: toNumber(times[2]), unit: '', hasQty: true }
  const tail = TRAILING_UNIT.exec(text)
  const tailUnit = tail ? parseUnit(tail[3]) : undefined
  if (tail && tailUnit !== undefined) return { name: tail[1], qty: toNumber(tail[2]), unit: tailUnit, hasQty: true }
  return { name: text, qty: 1, unit: '', hasQty: false }
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

const STORE_ALIASES: Record<string, string> = { tj: 'traderjoes', tjs: 'traderjoes', wf: 'wholefoods' }

/** Matches what follows "@", preferring the longest known store name. */
function matchStore(after: string, stores: { id: string; name: string }[]) {
  const words = after.trim().split(/\s+/)
  // A note may follow the store: "@Costco - ripe ones".
  const dash = words.findIndex((w) => /^[-–—]$/.test(w))
  const span = dash > 0 ? dash : words.length
  for (let n = Math.min(4, span); n > 0; n--) {
    const typed = plain(words.slice(0, n).join(''))
    const key = STORE_ALIASES[typed] ?? typed
    const hit =
      stores.find((s) => plain(s.name) === key) ??
      (key.length >= 2 ? stores.find((s) => plain(s.name).startsWith(key)) : undefined)
    if (hit) return { store: hit, rest: words.slice(n).join(' ') }
  }
  return { store: undefined, rest: words.slice(1).join(' '), name: words[0] }
}

/** Quick-add: `2 lb honeycrisp apples @Costco - ripe $4.99 !` */
export function parseQuickAdd(input: string, stores: { id: string; name: string }[]): ParsedItem {
  let text = expandGlyphs(input).replace(/\s+/g, ' ').trim()
  let price: number | null = null
  let urgent = false
  let storeId: string | null = null
  let newStore = ''
  let note = ''

  text = text.replace(/(^|\s)!+(?=\s|$)|(?<=\S)!+(?=\s|$)/g, () => ((urgent = true), ' ')).trim()

  text = text.replace(/\$\s?(\d+(?:\.\d{1,2})?|\.\d{1,2})(?=\s|$)/, (_, p: string) => ((price = Number(p)), ' '))
  text = text.replace(/\s+/g, ' ').trim()

  const at = text.search(/(^|\s)@/)
  if (at >= 0) {
    const before = text.slice(0, at)
    const [, after] = /^\s?@\s?(.*)$/.exec(text.slice(at)) ?? ['', '']
    if (after) {
      const m = matchStore(after, stores)
      if (m.store) storeId = m.store.id
      else newStore = titleCase(m.name ?? '')
      text = `${before} ${m.rest}`.trim()
    } else text = before
  }

  const dash = /(?:^|\s)[-–—]\s+(.*)$/.exec(text)
  if (dash) {
    note = dash[1].trim()
    text = text.slice(0, dash.index)
  }

  let q = takeQuantity(text)
  if (price === null) {
    // A bare "6.99" at the end reads as a price once quantities are accounted for.
    const bare = /^(.+?)\s+(\d*\.\d{2})$/.exec(q.name)
    if (bare) {
      price = Number(bare[2])
      q = q.hasQty ? { ...q, name: bare[1] } : takeQuantity(bare[1])
    }
  }

  const name = titleCase(q.name.replace(/[\s,;-]+$/, '').trim())
  return { name, qty: q.qty, unit: q.unit, hasQty: q.hasQty, storeId, newStore, note, price, urgent, aisle: guessAisle(name) }
}

export interface ParsedIngredient { name: string; qty: number; unit: string; note: string; aisle: AisleId }

const PREP = /^(?:finely |roughly |thinly |freshly |coarsely )?(?:chopped|minced|diced|sliced|grated|shredded|crushed|crumbled|torn|peeled|halved|quartered)\s+/i

/** One line of a pasted recipe: `- 2 cloves garlic, minced` */
export function parseIngredient(line: string): ParsedIngredient | null {
  let text = expandGlyphs(line)
    .replace(/^\s*(?:[-*•▢☐□·]|\[\s?\]|\d+[.)](?=\s))\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text || /:$/.test(text)) return null // "For the sauce:"

  const notes: string[] = []
  // "1 (15 oz) can beans" and "salt (to taste)"
  text = text.replace(/\s*\(([^)]*)\)/g, (_, n: string) => (notes.push(n.trim()), '')).trim()
  text = text.replace(/,\s*(.+)$/, (_, n: string) => (notes.push(n.trim()), ''))
  text = text.replace(/\s+(to taste|for serving|for garnish|as needed|optional)$/i, (_, n: string) => (notes.push(n), ''))

  const q = takeQuantity(text)
  let name = q.name
  name = name.replace(/^(large|medium|small)\s+/i, (_, n: string) => (notes.unshift(n.toLowerCase()), ''))
  name = name.replace(PREP, (m) => (notes.push(m.trim().toLowerCase()), ''))
  name = titleCase(name.trim())
  if (!name) return null
  return { name, qty: q.hasQty ? q.qty : 0, unit: q.unit, note: notes.filter(Boolean).join(', '), aisle: guessAisle(name) }
}

export const parseIngredientList = (text: string): ParsedIngredient[] =>
  text.split(/\r?\n/).map(parseIngredient).filter((i) => i !== null)
