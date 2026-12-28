import { unitLabel } from './units.ts'

const FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'],
  [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'],
]

/** 1.5 → "1½". Snaps to a kitchen fraction when close, else a short decimal. */
export function formatQty(qty: number): string {
  const whole = Math.floor(qty + 0.02)
  const rest = qty - whole
  if (Math.abs(rest) <= 0.02) return String(whole || Math.round(qty * 100) / 100)
  for (const [value, glyph] of FRACTIONS) {
    if (Math.abs(rest - value) <= 0.02) return `${whole || ''}${glyph}`
  }
  return String(Math.round(qty * 100) / 100)
}

/** "2 lb", "3 cans", "4"; '' for a plain single item or "to taste". */
export function formatAmount(qty: number, unit: string, showOne = false): string {
  if (!qty) return ''
  if (!unit) return qty === 1 && !showOne ? '' : formatQty(qty)
  return `${formatQty(qty)} ${unitLabel(unit, qty)}`
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (n: number): string => usd.format(n)

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const today = (): string => isoDate(new Date())

export const fromIso = (iso: string): Date => new Date(`${iso}T12:00:00`)

export function addDays(d: Date, n: number): Date {
  const next = new Date(d)
  next.setDate(next.getDate() + n)
  return next
}

/** ISO dates, Monday to Sunday, for the week `offset` weeks from now. */
export function weekDates(offset = 0, now = new Date()): string[] {
  const monday = addDays(now, -((now.getDay() + 6) % 7) + offset * 7)
  return Array.from({ length: 7 }, (_, i) => isoDate(addDays(monday, i)))
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', o)
const weekday = fmt({ weekday: 'long' })
const monthDay = fmt({ month: 'short', day: 'numeric' })
const longDate = fmt({ weekday: 'long', month: 'long', day: 'numeric' })
const longDateYear = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

export const formatWeekday = (iso: string): string => weekday.format(fromIso(iso))
export const formatMonthDay = (iso: string): string => monthDay.format(fromIso(iso))
export const formatLongDate = (ts = Date.now()): string => {
  const d = new Date(ts)
  return (d.getFullYear() === new Date().getFullYear() ? longDate : longDateYear).format(d)
}

/** Cooking time: "50 min", "1 hr 15 min". */
export function minutes(n: number): string {
  if (n < 60) return `${n} min`
  const h = Math.floor(n / 60)
  return n % 60 ? `${h} hr ${n % 60} min` : `${h} hr`
}

const SMALL = new Set(['a', 'an', 'and', 'of', 'or', 'the', 'with', 'for', 'in', 'on', 'de'])

/** Title-cases words typed in lowercase; anything with a capital is left alone. */
export function titleCase(text: string): string {
  return text
    .split(' ')
    .map((w, i) => (/[A-Z]/.test(w) || (i > 0 && SMALL.has(w)) ? w : w.replace(/^[("]?\p{L}/u, (c) => c.toUpperCase())))
    .join(' ')
}
