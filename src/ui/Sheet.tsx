import { X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useIsDesktop } from './hooks.ts'
import { icon } from './icon.ts'

const CloseContext = createContext<() => void>(() => {})
/** Closes the surrounding sheet, with its exit animation. */
// eslint-disable-next-line react/only-export-components
export const useCloseSheet = () => use(CloseContext)

interface Props {
  title: string
  /** Visually replaces the title bar text; `title` still names the dialog. */
  heading?: ReactNode
  /** On desktop: a slide-over from the right, or a centered dialog. Always a bottom sheet on phones. */
  variant?: 'drawer' | 'dialog'
  width?: number
  footer?: ReactNode
  /** False while another sheet is stacked on top. */
  top: boolean
  onClosed: () => void
  children: ReactNode
}

export function Sheet({ title, heading, variant = 'dialog', width = 480, footer, top, onClosed, children }: Props) {
  const desktop = useIsDesktop()
  const [closing, setClosing] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ start: number; y: number } | null>(null)

  const close = useCallback(() => setClosing(true), [])
  const closed = useRef(onClosed)
  useEffect(() => { closed.current = onClosed })
  useEffect(() => {
    if (!closing) return
    const t = setTimeout(() => closed.current(), 160)
    return () => clearTimeout(t)
  }, [closing])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(first ?? panel.current)?.focus({ preventScroll: true })
    // The page behind is inert until this unmounts, so wait a frame.
    return () => void requestAnimationFrame(() => opener?.isConnected && opener.focus({ preventScroll: true }))
  }, [])

  useEffect(() => {
    if (!top) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [top, close])

  const onDown = (e: PointerEvent) => {
    if (desktop || (e.target as HTMLElement).closest('button')) return
    drag.current = { start: e.clientY, y: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current || !panel.current) return
    drag.current.y = Math.max(0, e.clientY - drag.current.start)
    panel.current.style.transition = 'none'
    panel.current.style.transform = `translateY(${drag.current.y}px)`
  }
  const onUp = () => {
    if (!drag.current || !panel.current) return
    const { y } = drag.current
    drag.current = null
    panel.current.style.transition = 'transform 180ms var(--ease-calm)'
    panel.current.style.transform = y > 90 ? 'translateY(100%)' : ''
    if (y > 90) close()
  }

  const place = !desktop ? 'sheet-bottom inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[18px]'
    : variant === 'drawer' ? 'sheet-side inset-y-0 right-0 border-l border-line'
    : 'sheet-center inset-0 m-auto h-fit max-h-[86vh] rounded-2xl'

  return createPortal(
    <div data-closing={closing} inert={!top} className="screen-only fixed inset-0 z-40">
      <div className="scrim absolute inset-0" onClick={close} />
      <div
        ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className={`absolute flex flex-col overflow-hidden bg-paper shadow-sheet outline-none ${place}`}
        style={desktop ? { width } : undefined}
      >
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="shrink-0 touch-none lg:touch-auto">
          <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-strong lg:hidden" />
          <div className="flex min-h-12 items-center gap-3 py-1.5 pr-2.5 pl-5 lg:min-h-16 lg:pr-4 lg:pl-7">
            <div className="min-w-0 flex-1">{heading ?? <h2 className="font-serif text-[22px] leading-tight font-medium">{title}</h2>}</div>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close"><X {...icon(20)} /></button>
          </div>
        </div>
        <CloseContext value={close}>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-6 lg:px-7">{children}</div>
          {footer && (
            <div className="shrink-0 border-t border-line px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:px-7 lg:py-4">{footer}</div>
          )}
        </CloseContext>
      </div>
    </div>,
    document.body,
  )
}
