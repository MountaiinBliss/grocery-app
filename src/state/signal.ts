import { useSyncExternalStore } from 'react'

/** A minimal observable value with a React hook. */
export interface Signal<T> {
  get: () => T
  set: (next: T | ((current: T) => T)) => void
  subscribe: (fn: () => void) => () => void
  use: () => T
}

export function signal<T>(initial: T): Signal<T> {
  let value = initial
  const listeners = new Set<() => void>()
  const get = () => value
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }
  return {
    get,
    set(next) {
      const resolved = typeof next === 'function' ? (next as (c: T) => T)(value) : next
      if (Object.is(resolved, value)) return
      value = resolved
      for (const fn of [...listeners]) fn()
    },
    subscribe,
    use: () => useSyncExternalStore(subscribe, get),
  }
}

export function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

/** Returns false when the browser refuses to store (full, or private mode). */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
export function randomId(length = 12): string {
  // 252 is the largest multiple of 36 below 256; rejecting above it avoids bias.
  let out = ''
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < 252 && out.length < length) out += ALPHABET[b % 36]
    }
  }
  return out
}
