import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseQuickAdd, parseIngredient } from '../src/lib/parse.ts'
import { DICTIONARY_SIZE, guessAisle } from '../src/lib/dictionary.ts'
import { formatAmount, formatQty, weekDates } from '../src/lib/format.ts'

const stores = [
  { id: 'costco', name: 'Costco' }, { id: 'tj', name: "Trader Joe's" },
  { id: 'wf', name: 'Whole Foods' }, { id: 'target', name: 'Target' },
]
const q = (s: string) => parseQuickAdd(s, stores)
const pick = (s: string, expected: object) => {
  const got = q(s) as unknown as Record<string, unknown>
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((k) => [k, got[k]])), expected, s)
}

test('spec examples', () => {
  pick('2 lb honeycrisp apples @ Costco', { qty: 2, unit: 'lb', name: 'Honeycrisp Apples', storeId: 'costco', aisle: 'produce' })
  pick('3x oat milk - unsweetened', { qty: 3, unit: '', name: 'Oat Milk', note: 'unsweetened', aisle: 'dairy' })
  pick('1 dozen organic eggs $6.99 !', { qty: 1, unit: 'dozen', name: 'Organic Eggs', price: 6.99, urgent: true, aisle: 'dairy' })
})

test('quantities', () => {
  pick('1½ lb salmon', { qty: 1.5, unit: 'lb', name: 'Salmon' })
  pick('1 1/2 cups flour', { qty: 1.5, unit: 'cup', name: 'Flour' })
  pick('½ lb shrimp', { qty: 0.5, unit: 'lb' })
  pick('2lb ground beef', { qty: 2, unit: 'lb', name: 'Ground Beef' })
  pick('apples 2 lb', { qty: 2, unit: 'lb', name: 'Apples' })
  pick('bagels x2', { qty: 2, name: 'Bagels' })
  pick('dozen eggs', { qty: 1, unit: 'dozen', name: 'Eggs' })
  pick('2% milk', { qty: 1, name: '2% Milk', hasQty: false })
  pick('2 2% milk', { qty: 2, name: '2% Milk' })
  pick('93/7 ground beef', { qty: 1, name: '93/7 Ground Beef', aisle: 'meat' })
  pick('7up', { qty: 1, name: '7up' })
  pick('12 oz bacon', { qty: 12, unit: 'oz', name: 'Bacon' })
  pick('4 limes', { qty: 4, unit: '', name: 'Limes' })
  pick('2 can', { qty: 2, name: 'Can' })
  pick('', { name: '', qty: 1 })
})

test('store, price, note, urgent in any order', () => {
  pick('milk @tj $3.49', { name: 'Milk', storeId: 'tj', price: 3.49 })
  pick("bananas @trader joe's ripe", { name: 'Bananas Ripe', storeId: 'tj' })
  pick('eggs @cos !', { storeId: 'costco', urgent: true, name: 'Eggs' })
  pick('2 lb apples @cost - crisp $4.99 !', { name: 'Apples', storeId: 'costco', note: 'crisp', price: 4.99, urgent: true })
  pick('soap @Kroger - bar', { newStore: 'Kroger', note: 'bar', name: 'Soap' })
  pick('eggs!', { urgent: true, name: 'Eggs' })
  pick('soap @Kroger', { storeId: null, newStore: 'Kroger', name: 'Soap' })
  pick('eggs @', { storeId: null, newStore: '', name: 'Eggs' })
  pick('sourdough 6.99', { price: 6.99, name: 'Sourdough' })
  pick('2 lb salmon 24.50', { price: 24.5, qty: 2, unit: 'lb', name: 'Salmon' })
  pick('salmon 1.25 lb', { price: null, qty: 1.25, unit: 'lb' })
  pick('all-purpose flour', { name: 'All-purpose Flour', note: '', aisle: 'pantry' })
  pick('salsa - mild @Target $4', { name: 'Salsa', note: 'mild', storeId: 'target', price: 4 })
})

test('aisles', () => {
  assert.ok(DICTIONARY_SIZE >= 180, String(DICTIONARY_SIZE))
  const cases: Record<string, string> = {
    'Organic Baby Spinach': 'produce', 'Chicken Broth': 'pantry', 'Boneless Chicken Thighs': 'meat', 'Greek Yogurt': 'dairy',
    'Dishwasher Pods': 'household', 'Strawberries': 'produce', 'Frozen Strawberries': 'frozen', 'Sourdough Boule': 'bakery',
    'Rotisserie Chicken': 'deli', 'Tortilla Chips': 'snacks', 'Sparkling Water': 'beverages', 'Toothpaste': 'personal',
    'Dog Food': 'other', 'Sweet Potatoes': 'produce', 'Potato Chips': 'snacks', 'Jalapeños': 'produce', 'Coconut Milk': 'pantry',
    'Peanut Butter': 'pantry', 'Extra Virgin Olive Oil': 'pantry', 'Whole Bean Coffee': 'beverages', 'Paper Towels': 'household',
    'Bay Leaves': 'pantry', 'Widget': 'other', 'Ice Cream': 'frozen', 'French Fries': 'frozen', 'Hand Soap': 'personal',
  }
  for (const [name, aisle] of Object.entries(cases)) assert.equal(guessAisle(name), aisle, name)
})

test('ingredient lines', () => {
  const p = (s: string) => parseIngredient(s)
  assert.deepEqual(p('2 tbsp olive oil'), { name: 'Olive Oil', qty: 2, unit: 'tbsp', note: '', aisle: 'pantry' })
  assert.deepEqual(p('1.5 lb salmon fillets'), { name: 'Salmon Fillets', qty: 1.5, unit: 'lb', note: '', aisle: 'meat' })
  assert.deepEqual(p('- 2 cloves garlic, minced'), { name: 'Garlic', qty: 2, unit: 'clove', note: 'minced', aisle: 'produce' })
  assert.deepEqual(p('1 (15 oz) can white beans, drained'), { name: 'White Beans', qty: 1, unit: 'can', note: '15 oz, drained', aisle: 'pantry' })
  assert.deepEqual(p('Kosher salt to taste'), { name: 'Kosher Salt', qty: 0, unit: '', note: 'to taste', aisle: 'pantry' })
  assert.equal(p('For the sauce:'), null)
  assert.equal(p('  '), null)
  assert.equal(p('2-3 carrots')?.qty, 3)
  assert.equal(p('1. 2 cups rice')?.unit, 'cup')
})

test('formatting', () => {
  assert.equal(formatQty(1.5), '1½'); assert.equal(formatQty(0.25), '¼'); assert.equal(formatQty(2), '2')
  assert.equal(formatQty(2 / 3), '⅔'); assert.equal(formatQty(0.99999), '1'); assert.equal(formatQty(1.13), '1⅛')
  assert.equal(formatAmount(2, 'can'), '2 cans'); assert.equal(formatAmount(1, ''), ''); assert.equal(formatAmount(0.5, 'lb'), '½ lb')
  const sunday = weekDates(0, new Date(2026, 11, 27, 9))
  assert.equal(sunday[0], '2026-12-21'); assert.equal(sunday[6], '2026-12-27')
})
