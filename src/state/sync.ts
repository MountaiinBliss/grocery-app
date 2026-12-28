/**
 * Live sync between two browsers through an ntfy topic.
 *
 * Small edits travel as operations under 1.5 KB. The whole document travels as
 * a snapshot in chunks, when a device joins, when one has been away longer
 * than the relay remembers, or when an edit is too big for an operation.
 * Because merging is order-independent (see doc.ts), replays do no harm.
 */
import type { Data, MemberId } from '../lib/types.ts'
import { applyChanges, cleanDoc, mergeDoc, stamp, type Change } from './doc.ts'
import { getData, getDoc, onEdit, receiveDoc, saveNow, setPrefs, tick } from './store.ts'
import { randomId, readJson, signal, writeJson } from './signal.ts'
import { showToast } from './ui.ts'

export const DEFAULT_RELAY = normalizeRelay(import.meta.env.VITE_LARDER_RELAY ?? '') ?? 'https://ntfy.sh'
const MAX_OP_BYTES = 1500
const CHUNK_CHARS = 2500
/** More operations than this and one snapshot is cheaper. */
const MAX_OPS_PER_FLUSH = 5
/** After a long spell offline, likewise. */
const MAX_QUEUE = 40
/** The public relay keeps messages 12 hours; past this, ask for a snapshot. */
const RELAY_MEMORY_MS = 11 * 3600 * 1000

interface Config {
  roomId: string
  clientId: string
  /** True once this household has been shared with, or joined from, a link. */
  shared: boolean
  enabled: boolean
  relay: string
  /** Joined, but the household's data hasn't arrived yet. */
  awaiting: boolean
  /** A snapshot still has to be published. */
  owesSnapshot: boolean
  /** Relay time (seconds) of the newest message seen. */
  lastMessage: number
  /** Local time of the last healthy connection. */
  lastOnline: number
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'local'
/** Why sending is failing, when it is. */
export type Problem = 'none' | 'unreachable' | 'refused' | 'limited'

interface Operation { opId: string; clientId: string; ts: number; type: 'patch' | 'sync-request'; payload: { changes?: Change[] } }
interface Chunk { type: 'snapshot-chunk'; batchId: string; index: number; total: number; data: string; enc: 'deflate' | 'plain'; ts: number; clientId: string }

const CONFIG_KEY = 'larder.sync'
const QUEUE_KEY = 'larder.queue'

const newRoomId = () => `larder-${randomId(16)}`
/** Accepts a room code, or a whole invite link pasted into the code field. */
export function parseRoomCode(input: string): { roomId: string; relay: string | null } | null {
  const m = /larder-[a-z0-9]{16}(?![a-z0-9])/.exec(input.trim().toLowerCase())
  if (!m) return null
  let relay: string | null = null
  try {
    relay = normalizeRelay(new URL(input.trim()).searchParams.get('relay') ?? '')
  } catch { /* a bare code */ }
  return { roomId: m[0], relay }
}

export function normalizeRelay(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    if (url.protocol !== 'https:' && !local) return null
    return (url.origin + url.pathname).replace(/\/+$/, '')
  } catch {
    return null
  }
}

function loadConfig(): Config {
  const c = (readJson(CONFIG_KEY) ?? {}) as Partial<Config>
  return {
    roomId: typeof c.roomId === 'string' && parseRoomCode(c.roomId) ? c.roomId : newRoomId(),
    clientId: typeof c.clientId === 'string' ? c.clientId : randomId(12),
    shared: c.shared === true,
    enabled: c.enabled !== false,
    relay: (typeof c.relay === 'string' && normalizeRelay(c.relay)) || DEFAULT_RELAY,
    awaiting: c.awaiting === true,
    owesSnapshot: c.owesSnapshot === true,
    lastMessage: Number(c.lastMessage) || 0,
    lastOnline: Number(c.lastOnline) || 0,
  }
}

const config = signal<Config>(loadConfig())
writeJson(CONFIG_KEY, config.get())
export const useSyncConfig = config.use
const setConfig = (fields: Partial<Config>) => {
  config.set((c) => ({ ...c, ...fields }))
  writeJson(CONFIG_KEY, config.get())
}

interface Live { streaming: boolean; polling: boolean; sending: boolean; failed: boolean; queued: number; problem: Problem; syncedAt: number }
const live = signal<Live>({ streaming: false, polling: false, sending: false, failed: false, queued: readQueue().length, problem: 'none', syncedAt: 0 })
const setLive = (fields: Partial<Live>) => live.set((l) => ({ ...l, ...fields }))
const online = signal(typeof navigator === 'undefined' || navigator.onLine)

export function useSyncState(): { status: SyncStatus; problem: Problem; queued: number; syncedAt: number } {
  const c = config.use()
  const l = live.use()
  const isOnline = online.use()
  const status: SyncStatus = !c.shared || !c.enabled ? 'local'
    : !isOnline || l.failed || l.problem !== 'none' ? 'offline'
    : !l.streaming || l.polling || l.sending || l.queued > 0 || c.awaiting ? 'syncing'
    : 'synced'
  return { status, problem: isOnline ? l.problem : 'unreachable', queued: l.queued, syncedAt: l.syncedAt }
}

const active = () => config.get().shared && config.get().enabled
const topicUrl = () => `${config.get().relay}/larder-sync-${config.get().roomId}`

// ---------------------------------------------------------------------------
// Sending

function readQueue(): Operation[] {
  const q = readJson(QUEUE_KEY)
  return Array.isArray(q) ? (q as Operation[]) : []
}
function writeQueue(q: Operation[]) {
  writeJson(QUEUE_KEY, q)
  setLive({ queued: q.length + (config.get().owesSnapshot ? 1 : 0) })
}

/** Fields edited since the last flush: `coll/id` → fields, or the whole record. */
let pending = new Map<string, Set<string> | 'full' | 'del'>()
let flushTimer: ReturnType<typeof setTimeout> | undefined
let flushDeadline = 0

onEdit((changes) => {
  if (!active()) return
  for (const ch of changes) {
    const key = `${ch.c}/${ch.id}`
    const prior = pending.get(key)
    if (ch.del) pending.set(key, 'del')
    else if (ch.full || prior === 'full') pending.set(key, 'full')
    else pending.set(key, new Set([...(prior instanceof Set ? prior : []), ...Object.keys(ch.set ?? {})]))
  }
  setLive({ sending: true })
  // Wait for a pause in typing, but never hold an edit longer than two seconds.
  flushDeadline ||= Date.now() + 2000
  clearTimeout(flushTimer)
  flushTimer = setTimeout(flush, Math.max(0, Math.min(450, flushDeadline - Date.now())))
})

const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length

/** Turns pending edits into operations and starts sending. */
function flush() {
  clearTimeout(flushTimer)
  flushDeadline = 0
  if (!pending.size) return
  const data = getData() as unknown as Record<string, Record<string, Record<string, unknown>>>
  const changes: Change[] = []
  for (const [key, what] of pending) {
    const [c, id] = key.split('/') as [Change['c'], string]
    const rec = data[c][id]
    if (!rec) changes.push({ c, id, del: true })
    else if (what === 'full') {
      const { id: _, ...set } = rec
      changes.push({ c, id, full: true, set })
    } else if (what instanceof Set) changes.push({ c, id, set: Object.fromEntries([...what].map((f) => [f, rec[f]])) })
  }
  pending = new Map()

  // One timestamp for the message, and the same one on our own clock.
  const ts = tick()
  receiveDoc(stamp(getDoc(), getData(), changes, ts))

  const { clientId } = config.get()
  const op = (list: Change[]): Operation => ({ opId: randomId(10), clientId, ts, type: 'patch', payload: { changes: list } })
  const ops: Operation[] = []
  let current: Change[] = []
  let tooBig = false
  for (const ch of changes) {
    if (bytes(op([ch])) > MAX_OP_BYTES) tooBig = true
    else if (current.length && bytes(op([...current, ch])) > MAX_OP_BYTES) {
      ops.push(op(current))
      current = [ch]
    } else current.push(ch)
  }
  if (current.length) ops.push(op(current))
  const queue = readQueue()
  if (tooBig || ops.length > MAX_OPS_PER_FLUSH || queue.length + ops.length > MAX_QUEUE) {
    // A snapshot includes every queued edit, so the queue can go.
    setConfig({ owesSnapshot: true })
    writeQueue(queue.filter((o) => o.type !== 'patch'))
  } else writeQueue([...queue, ...ops])
  void drain()
}

class SendError extends Error {
  problem: Problem
  constructor(problem: Problem) {
    super(problem)
    this.problem = problem
  }
}

async function post(body: unknown): Promise<void> {
  let res: Response
  try {
    res = await fetch(topicUrl(), { method: 'POST', body: JSON.stringify(body), keepalive: true })
  } catch {
    // A refusal without CORS headers looks the same as a dropped connection.
    // If reading still works, it was a refusal.
    const readable = await fetch(`${topicUrl()}/json?poll=1&since=${Math.floor(Date.now() / 1000)}`).then((r) => r.ok, () => false)
    throw new SendError(readable ? 'refused' : 'unreachable')
  }
  if (res.ok) return
  throw new SendError(res.status === 429 ? 'limited' : res.status === 401 || res.status === 403 ? 'refused' : 'unreachable')
}

let draining = false
let retryTimer: ReturnType<typeof setTimeout> | undefined
let failures = 0
let notBefore = 0

/** Sends everything waiting, in order. Safe to call at any time. */
async function drain(): Promise<void> {
  if (draining) return
  if (!active() || !online.get() || Date.now() < notBefore) {
    setLive({ sending: false })
    return
  }
  draining = true
  clearTimeout(retryTimer)
  setLive({ sending: true })
  try {
    for (;;) {
      if (config.get().owesSnapshot && !config.get().awaiting) {
        setConfig({ owesSnapshot: false })
        try {
          await publishSnapshot()
        } catch (e) {
          setConfig({ owesSnapshot: true })
          throw e
        }
        // Another may have been asked for while that one was going out.
        continue
      }
      const next = readQueue()[0]
      if (!next) break
      await post(next)
      writeQueue(readQueue().filter((o) => o.opId !== next.opId))
      if (!active()) break
    }
    failures = 0
    setLive({ problem: 'none', syncedAt: Date.now() })
  } catch (e) {
    const problem = e instanceof SendError ? e.problem : 'unreachable'
    failures++
    setLive({ problem })
    const wait = problem === 'refused' ? 5 * 60_000 : Math.min(60_000, 2000 * 2 ** (failures - 1))
    notBefore = Date.now() + wait - 50
    retryTimer = setTimeout(() => void drain(), wait)
  } finally {
    draining = false
    writeQueue(readQueue())
    setLive({ sending: pending.size > 0 })
  }
}

const toBase64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}
const pipe = async (b: Uint8Array<ArrayBuffer>, t: GenericTransformStream) =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer())

/** Compressed, a full household is a handful of messages, which matters under a daily limit. */
async function encode(value: unknown): Promise<Pick<Chunk, 'data' | 'enc'>> {
  const raw = new TextEncoder().encode(JSON.stringify(value))
  if (typeof CompressionStream === 'undefined') return { data: toBase64(raw), enc: 'plain' }
  return { data: toBase64(await pipe(raw, new CompressionStream('deflate'))), enc: 'deflate' }
}
async function decode(data: string, enc: Chunk['enc']): Promise<unknown> {
  let raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  if (enc === 'deflate') raw = await pipe(raw, new DecompressionStream('deflate'))
  return JSON.parse(new TextDecoder().decode(raw))
}

let lastSnapshotSent = 0
/** The document being published right now, so the same one isn't sent twice. */
let publishing: Data | null = null
async function publishSnapshot(): Promise<void> {
  const { clientId } = config.get()
  publishing = getData()
  const { data, enc } = await encode(getDoc())
  const total = Math.ceil(data.length / CHUNK_CHARS)
  const batchId = randomId(10)
  for (let index = 0; index < total; index++) {
    const chunk: Chunk = { type: 'snapshot-chunk', batchId, index, total, data: data.slice(index * CHUNK_CHARS, (index + 1) * CHUNK_CHARS), enc, ts: Date.now(), clientId }
    await post(chunk).catch((e: unknown) => {
      publishing = null
      throw e
    })
  }
  publishing = null
  lastSnapshotSent = Date.now()
}

/** Queues a full snapshot and sends it as soon as possible. */
export function pushFullSync(): void {
  flush()
  if (publishing === getData()) return
  setConfig({ owesSnapshot: true })
  void drain()
}

function requestSnapshot() {
  const { clientId } = config.get()
  const queue = readQueue().filter((o) => o.type !== 'sync-request')
  writeQueue([...queue, { opId: randomId(10), clientId, ts: Date.now(), type: 'sync-request', payload: {} }])
  void drain()
}

// ---------------------------------------------------------------------------
// Receiving

interface RelayMessage { event?: string; time?: number; message?: string }
type Body = Partial<Omit<Operation, 'type'>> & Partial<Omit<Chunk, 'type'>> & { type?: string }

const batches = new Map<string, { parts: string[]; have: number; total: number }>()
const seenOps = new Set<string>()
let replyTimer: ReturnType<typeof setTimeout> | undefined

function parseBody(m: RelayMessage): Body | null {
  if (m.event !== 'message' || !m.message) return null
  if (m.time && m.time > config.get().lastMessage) setConfig({ lastMessage: m.time })
  try {
    const body = JSON.parse(m.message) as unknown
    return typeof body === 'object' && body !== null ? (body as Body) : null
  } catch {
    return null
  }
}

/** Collects chunks; resolves true once a whole snapshot has been merged. */
async function takeChunk(b: Body): Promise<boolean> {
  const { batchId, index = -1, total = 0, data } = b
  if (typeof batchId !== 'string' || typeof data !== 'string' || !(total > 0 && total <= 400) || !(index >= 0 && index < total)) return false
  const batch = batches.get(batchId) ?? { parts: [], have: 0, total }
  batches.set(batchId, batch)
  if (batch.parts[index] === undefined) {
    batch.parts[index] = data
    batch.have++
  } else return false
  if (batch.have < batch.total) return false
  // The empty batch stays behind so a replay of these chunks is ignored.
  const whole = batch.parts.join('')
  batch.parts = batch.parts.map(() => '')
  try {
    const remote = cleanDoc(await decode(whole, b.enc === 'deflate' ? 'deflate' : 'plain'))
    const { awaiting } = config.get()
    const hadOwnEdits = Object.keys(getDoc().clock).length > 0
    receiveDoc(mergeDoc(getDoc(), remote, awaiting))
    if (awaiting) {
      if (hadOwnEdits) setTimeout(pushFullSync, 0)
      setConfig({ awaiting: false })
      const first = Object.values(getData().lists).sort((x, y) => x.order - y.order)[0]
      if (first) setPrefs({ listId: first.id, filter: 'all' })
    }
    return true
  } catch {
    return false
  }
}

function takeOperation(b: Body) {
  if (b.type !== 'patch' || typeof b.opId !== 'string' || typeof b.ts !== 'number' || seenOps.has(b.opId)) return
  seenOps.add(b.opId)
  const { doc, missed } = applyChanges(getDoc(), b.payload?.changes, b.ts)
  receiveDoc(doc)
  if (missed && !config.get().awaiting) requestSnapshot()
}

/** Answers a new device, unless someone else gets there first. */
function answerRequest() {
  clearTimeout(replyTimer)
  if (config.get().awaiting) return
  replyTimer = setTimeout(() => {
    if (Date.now() - lastSnapshotSent > 3000) pushFullSync()
  }, 200 + Math.random() * 1200)
}

async function onLiveMessage(m: RelayMessage) {
  const body = parseBody(m)
  if (!body || body.clientId === config.get().clientId) return
  setLive({ syncedAt: Date.now() })
  if (body.type === 'snapshot-chunk') {
    if (await takeChunk(body)) clearTimeout(replyTimer)
  } else if (body.type === 'sync-request') answerRequest()
  else takeOperation(body)
}

/** Reads everything the relay still remembers, and works out what's missing. */
async function catchUp(gen: number, since: string): Promise<void> {
  setLive({ polling: true })
  try {
    const res = await fetch(`${topicUrl()}/json?poll=1&since=${since}`, { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const text = await res.text()
    if (gen !== generation) return
    const messages = text.split('\n').filter(Boolean).flatMap((line): RelayMessage[] => {
      try {
        return [JSON.parse(line) as RelayMessage]
      } catch {
        return []
      }
    })
    const bodies = messages.map(parseBody)
    const mine = config.get().clientId

    // Snapshots first: an operation may refer to records only they contain.
    const complete = new Map<string, number>()
    let lastSnapshot = -1
    for (const [i, b] of bodies.entries()) {
      if (b?.type !== 'snapshot-chunk') continue
      const n = (complete.get(b.batchId ?? '') ?? 0) + 1
      complete.set(b.batchId ?? '', n)
      if (n === b.total) lastSnapshot = i
      if (b.clientId !== mine) await takeChunk(b)
    }
    if (gen !== generation) return
    for (const b of bodies) if (b && b.clientId !== mine) takeOperation(b)

    const lastRequest = bodies.findLastIndex((b) => b?.type === 'sync-request' && b.clientId !== mine)
    const { awaiting, lastOnline } = config.get()
    if (awaiting) requestSnapshot()
    else if (since === 'all') {
      if (lastRequest > lastSnapshot) answerRequest()
      // Leave a copy for whoever opens Larder next, even if we've closed by then.
      else if (lastSnapshot < 0) pushFullSync()
      if (lastOnline && Date.now() - lastOnline > RELAY_MEMORY_MS) requestSnapshot()
    }
    setConfig({ lastOnline: Date.now() })
    setLive({ failed: false, syncedAt: Date.now() })
  } finally {
    if (gen === generation) setLive({ polling: false })
  }
}

// ---------------------------------------------------------------------------
// Connection

/** Bumped on every reconnect so replies meant for an old connection are dropped. */
let generation = 0
let source: EventSource | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let attempts = 0

function disconnect() {
  generation++
  source?.close()
  source = null
  clearTimeout(reconnectTimer)
  clearTimeout(replyTimer)
  setLive({ streaming: false, polling: false })
}

function connect(since: string) {
  disconnect()
  if (!active() || !online.get()) return
  const gen = generation
  const es = new EventSource(`${topicUrl()}/sse`)
  source = es
  let opened = false
  es.onopen = () => {
    // ntfy also sends an event *named* "open", which lands here a second time.
    if (gen !== generation || opened) return
    opened = true
    attempts = 0
    setLive({ streaming: true, failed: false })
    // Listening before reading back means nothing can slip between the two.
    catchUp(gen, since).then(() => drain(), () => gen === generation && retry())
  }
  es.onmessage = (e: MessageEvent<string>) => {
    if (gen !== generation) return
    try {
      void onLiveMessage(JSON.parse(e.data) as RelayMessage)
    } catch { /* not ours */ }
  }
  es.onerror = () => gen === generation && retry()
}

function retry() {
  disconnect()
  attempts++
  if (attempts > 1) setLive({ failed: true })
  const wait = Math.min(60_000, 1000 * 2 ** (attempts - 1)) * (0.8 + Math.random() * 0.4)
  reconnectTimer = setTimeout(() => connect('all'), wait)
}

export function retryNow(): void {
  failures = 0
  notBefore = 0
  attempts = 0
  setLive({ problem: 'none', failed: false })
  connect('all')
}

// ---------------------------------------------------------------------------
// Rooms

const nameParam = (id: MemberId) => (id === 'laura' ? 'Laura' : 'Brian')

export function inviteLink(as: MemberId): string {
  const { roomId, relay } = config.get()
  const url = new URL(import.meta.env.BASE_URL, location.origin)
  url.searchParams.set('join', roomId)
  url.searchParams.set('as', nameParam(as))
  if (relay !== DEFAULT_RELAY) url.searchParams.set('relay', relay)
  return url.href
}

/** Turns sharing on and leaves a fresh snapshot for whoever opens the link. */
export function shareHousehold(): void {
  if (!active()) {
    setConfig({ shared: true, enabled: true })
    connect('all')
  }
  if (!config.get().awaiting) pushFullSync()
}

export function setSyncEnabled(enabled: boolean): void {
  if (!enabled) flush()
  setConfig({ enabled })
  if (enabled) {
    // Edits made while sync was off were never queued; a snapshot carries them.
    setConfig({ owesSnapshot: config.get().shared && !config.get().awaiting })
    connect('all')
  } else disconnect()
}

export function setRelay(relay: string): void {
  setConfig({ relay, lastMessage: 0, lastOnline: 0, owesSnapshot: config.get().shared && !config.get().awaiting })
  retryNow()
}

export function joinRoom(roomId: string, relay: string | null = null): 'joined' | 'already' {
  const c = config.get()
  const nextRelay = relay ?? c.relay
  if (c.shared && c.enabled && c.roomId === roomId && c.relay === nextRelay) return 'already'
  const own = c.roomId === roomId
  setConfig({ roomId, relay: nextRelay, shared: true, enabled: true, awaiting: own ? c.awaiting : true, owesSnapshot: false, lastMessage: 0, lastOnline: 0 })
  pending = new Map()
  batches.clear()
  writeQueue([])
  retryNow()
  return 'joined'
}

/** Stops sharing. Everything stays on this device, under a new private room. */
export function leaveRoom(): void {
  disconnect()
  pending = new Map()
  setConfig({ roomId: newRoomId(), shared: false, awaiting: false, owesSnapshot: false, lastMessage: 0, lastOnline: 0 })
  writeQueue([])
  setLive({ problem: 'none', failed: false, sending: false })
}

let started = false
/** Call once, before the first render. Handles `?join=<room>&as=<name>`. */
export function startSync(): void {
  if (started) return
  started = true

  window.addEventListener('online', () => {
    online.set(true)
    retryNow()
  })
  window.addEventListener('offline', () => {
    online.set(false)
    disconnect()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flush()
      saveNow()
    } else if (active() && online.get()) {
      // Phones suspend streams silently, so always read back on return.
      if (source?.readyState === EventSource.OPEN) {
        const gen = generation
        catchUp(gen, config.get().lastMessage ? String(config.get().lastMessage) : 'all').then(() => drain(), () => gen === generation && retry())
      } else retryNow()
    }
  })
  window.addEventListener('pagehide', () => {
    flush()
    saveNow()
  })
  window.addEventListener('focus', () => {
    if (active() && online.get() && !source) retryNow()
  })
  // Another tab joined, left, or switched relay.
  window.addEventListener('storage', (e) => {
    if (e.key !== CONFIG_KEY) return
    const was = config.get()
    const now = loadConfig()
    config.set(now)
    if (was.roomId !== now.roomId || was.relay !== now.relay || was.shared !== now.shared || was.enabled !== now.enabled) connect('all')
  })

  const params = new URLSearchParams(location.search)
  const code = parseRoomCode(params.get('join') ?? '')
  if (params.has('join')) {
    for (const p of ['join', 'as', 'relay']) params.delete(p)
    const as = new URLSearchParams(location.search).get('as')?.trim().toLowerCase()
    const relay = normalizeRelay(new URLSearchParams(location.search).get('relay') ?? '')
    const rest = params.toString()
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash)
    if (code) {
      const me: MemberId | undefined = as === 'laura' || as === 'brian' ? as : undefined
      if (me) setPrefs({ me })
      setPrefs({ tab: 'list', shopping: false })
      joinRoom(code.roomId, relay ?? DEFAULT_RELAY)
      showToast(me ? `Joined shared household as ${getData().members[me]?.name ?? nameParam(me)}` : 'Joined shared household')
    } else showToast('That invite link is incomplete. Ask for a new one')
  }
  if (!source) connect('all')
}
