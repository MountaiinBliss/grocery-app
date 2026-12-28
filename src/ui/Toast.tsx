import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { dismissToast, pauseToast, resumeToast, toast } from '../state/ui.ts'
import { icon } from './icon.ts'

export function Toast({ raised }: { raised: boolean }) {
  const t = toast.use()
  return createPortal(
    <div role="status" aria-live="polite" className={`screen-only pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 lg:bottom-7 ${raised ? 'bottom-[calc(158px+env(safe-area-inset-bottom))] lg:bottom-[104px]' : 'bottom-[calc(76px+env(safe-area-inset-bottom))]'}`}>
      {t && (
        <div key={t.key} onPointerEnter={pauseToast} onPointerLeave={resumeToast} className="sheet-center pointer-events-auto flex min-h-12 max-w-[440px] items-center gap-1 rounded-xl bg-[#1e1c19] py-1 pr-1.5 pl-4 text-[14px] text-[#faf8f4] shadow-pop dark:border dark:border-line-strong dark:bg-[#36312b]">
          <span className="min-w-0 py-1.5 pr-2">{t.message}</span>
          {t.undo && (
            <button type="button" className="h-11 shrink-0 rounded-lg px-3 font-semibold text-[#a9cfb7] outline-offset-[-4px] hover:text-white lg:h-9" onClick={() => {
              t.undo?.()
              dismissToast()
            }}>Undo</button>
          )}
          <button type="button" aria-label="Dismiss" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[#b9b2a6] outline-offset-[-4px] hover:text-white lg:size-9" onClick={dismissToast}><X {...icon(16)} /></button>
        </div>
      )}
    </div>,
    document.body,
  )
}
