import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyChanges, cleanDoc, diff, mergeDoc, stamp, type Change, type Doc } from '../src/state/doc.ts'
import { starterData } from '../src/state/seed.ts'
import type { Data } from '../src/lib/types.ts'

const fresh = (): Doc => ({ data: starterData(new Date(2026, 11, 27)), clock: {}, tombs: {} })
const APPLE = 's-list-weekly-honeycrisp-apples'
const change = (doc: Doc, ts: number, fn: (d: Data) => Data): { doc: Doc; changes: Change[]; ts: number } => {
  const next = fn(structuredClone(doc.data))
  const changes = diff(doc.data, next)
  return { doc: stamp(doc, next, changes, ts), changes, ts }
}
const set = (id: string, f: object) => (d: Data) => ({ ...d, items: { ...d.items, [id]: { ...d.items[id], ...f } } })
const del = (id: string) => (d: Data) => {
  const { [id]: _, ...items } = d.items
  return { ...d, items }
}

test('edits to different fields both survive, in either order', () => {
  const a = change(fresh(), 10, set(APPLE, { checked: true }))
  const b = change(fresh(), 11, set(APPLE, { note: 'ripe' }))
  const onA = applyChanges(a.doc, b.changes, b.ts).doc
  const onB = applyChanges(b.doc, a.changes, a.ts).doc
  assert.deepEqual(onA.data, onB.data)
  assert.equal(onA.data.items[APPLE].checked, true)
  assert.equal(onA.data.items[APPLE].note, 'ripe')
})

test('the later edit to the same field wins, and replays change nothing', () => {
  const a = change(fresh(), 10, set(APPLE, { qty: 5 }))
  const b = change(fresh(), 20, set(APPLE, { qty: 9 }))
  const onA = applyChanges(a.doc, b.changes, b.ts).doc
  const onB = applyChanges(b.doc, a.changes, a.ts).doc
  assert.equal(onA.data.items[APPLE].qty, 9)
  assert.deepEqual(onA.data, onB.data)
  assert.equal(applyChanges(onA, a.changes, a.ts).doc.data, onA.data)
})

test('deletes hold against older edits and older snapshots', () => {
  const a = change(fresh(), 20, del(APPLE))
  const b = change(fresh(), 10, set(APPLE, { qty: 5 }))
  assert.equal(applyChanges(a.doc, b.changes, b.ts).doc.data.items[APPLE], undefined)
  assert.equal(applyChanges(b.doc, a.changes, a.ts).doc.data.items[APPLE], undefined)
  assert.equal(mergeDoc(a.doc, b.doc).data.items[APPLE], undefined)
  assert.equal(mergeDoc(b.doc, a.doc).data.items[APPLE], undefined)
})

test('undoing a delete brings the item back everywhere', () => {
  const start = fresh()
  const gone = change(start, 10, del(APPLE))
  const back = change(gone.doc, 20, (d) => ({ ...d, items: { ...d.items, [APPLE]: start.data.items[APPLE] } }))
  const peer = applyChanges(applyChanges(fresh(), gone.changes, 10).doc, back.changes, 20).doc
  assert.deepEqual(peer.data.items[APPLE], start.data.items[APPLE])
  assert.ok(mergeDoc(gone.doc, back.doc).data.items[APPLE])
})

test('joining drops untouched starter data but keeps what the joiner made', () => {
  const household: Doc = change(fresh(), 10, (d) => ({ ...d, items: {}, recipes: {} })).doc
  household.tombs = {} // even with no record of the deletes
  const mine = { ...starterData().items[APPLE], id: 'mine', name: 'Figs' }
  const joiner = change(fresh(), 5, (d) => ({ ...d, items: { ...d.items, mine } })).doc
  const merged = mergeDoc(joiner, household, true)
  assert.deepEqual(Object.keys(merged.data.items), ['mine'])
  assert.deepEqual(merged.data.recipes, {})
})

test('hostile or damaged input is made safe', () => {
  const doc = cleanDoc(JSON.parse('{"data":{"items":{"x":{"name":5,"qty":"9","aisle":"nope"},"__proto__":{"name":"p"},"a/b":{}},"junk":{"y":{}}},"clock":{"items/x":"soon"}}'))
  assert.deepEqual(Object.keys(doc.data.items), ['x'])
  assert.equal(doc.data.items.x.name, '')
  assert.equal(doc.data.items.x.qty, 1)
  assert.equal(doc.data.items.x.aisle, 'other')
  assert.deepEqual(doc.clock, {})
  assert.doesNotThrow(() => applyChanges(fresh(), [null, 3, { c: 'items' }, { c: '__proto__', id: 'x', del: true }], 99))
})

test('an edit to a record that never arrived is reported', () => {
  assert.equal(applyChanges(fresh(), [{ c: 'items', id: 'unknown', set: { qty: 2 } }], 5).missed, true)
})
