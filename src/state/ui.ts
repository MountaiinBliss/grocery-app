import type { Undo } from './store.ts'
import { signal } from './signal.ts'

export type SheetSpec =
  | { kind: 'item'; id: string }
  | { kind: 'staple'; id: string | null }
  | { kind: 'recipe'; id: string; servings?: number }
  | { kind: 'recipe-edit'; id: string | null }
  | { kind: 'meal'; date: string }
  | { kind: 'week'; dates: string[] }
  | { kind: 'invite' }
  | { kind: 'list-name'; id: string | null }
  | { kind: 'quick-add' }
  | { kind: 'confirm'; title: string; body: string; action: string; option?: string; onConfirm: (option: boolean) => void }

export interface OpenSheet { key: number; spec: SheetSpec }

export const sheets = signal<OpenSheet[]>([])
let nextKey = 1
export const openSheet = (spec: SheetSpec): void => sheets.set((s) => [...s, { key: nextKey++, spec }])
export const closeSheet = (key: number): void => sheets.set((s) => s.filter((x) => x.key !== key))

export interface ToastSpec { key: number; message: string; undo?: Undo }
export const toast = signal<ToastSpec | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | undefined

export const dismissToast = (): void => {
  clearTimeout(toastTimer)
  toast.set(null)
}
export function resumeToast(): void {
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.set(null), 5000)
}
export const pauseToast = (): void => clearTimeout(toastTimer)
export function showToast(message: string, undo?: Undo): void {
  toast.set({ key: nextKey++, message, undo })
  resumeToast()
}

/** Check-offs in quick succession share one toast and one Undo. */
let batch: { key: number; undos: Undo[] } | null = null
export function showCheckToast(name: string, undo: Undo): void {
  const live = toast.get()
  const undos = batch && live?.key === batch.key ? [...batch.undos, undo] : [undo]
  showToast(undos.length === 1 ? `${name} is in the cart` : `${undos.length} items in the cart`, () => [...undos].reverse().forEach((u) => u()))
  batch = { key: toast.get()!.key, undos }
}

/** Rows that were just checked keep their place while the tick is drawn. */
export const settling = signal<ReadonlySet<string>>(new Set())
export const SETTLE_MS = 620
export function settle(id: string): void {
  settling.set((s) => new Set(s).add(id))
  setTimeout(() => settling.set((s) => {
    const next = new Set(s)
    next.delete(id)
    return next
  }), SETTLE_MS)
}

/** Row to highlight briefly, so a new item can be found where it landed. */
export const flashed = signal<{ id: string; n: number } | null>(null)
export function flash(id: string): void {
  const mark = { id, n: nextKey++ }
  flashed.set(mark)
  setTimeout(() => flashed.set((f) => (f === mark ? null : f)), 1700)
}
