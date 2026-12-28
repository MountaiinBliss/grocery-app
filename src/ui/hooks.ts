import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (fn) => {
      const mq = matchMedia(query)
      mq.addEventListener('change', fn)
      return () => mq.removeEventListener('change', fn)
    },
    () => matchMedia(query).matches,
  )
}
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')

/**
 * Text being typed over a stored value. Saves as you type when `commit`
 * accepts it, and snaps back to the stored value on blur.
 */
export function useDraft(stored: string, commit: (text: string) => void) {
  const [draft, setDraft] = useState<string | null>(null)
  return {
    value: draft ?? stored,
    onFocus: () => setDraft(stored),
    onChange: (e: { target: { value: string } }) => {
      setDraft(e.target.value)
      commit(e.target.value)
    },
    onBlur: () => setDraft(null),
  }
}

/** Runs `fn` on a click outside `ref` or on Escape, while `active`. */
export function useDismiss(active: boolean, fn: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(fn)
  useEffect(() => { latest.current = fn })
  useEffect(() => {
    if (!active) return
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) latest.current()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      latest.current()
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key, true)
    }
  }, [active])
  return ref
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older browsers, and pages served without HTTPS.
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;opacity:0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

export const onSubmit = (fn: () => void) => (e: FormEvent) => {
  e.preventDefault()
  fn()
}
