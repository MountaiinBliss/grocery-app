import { ChevronRight, History, Moon, Settings, UsersRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { plural } from '../lib/format.ts'
import { setPrefs, useData, usePrefs } from '../state/store.ts'
import { openSheet } from '../state/ui.ts'
import { PageHeader, Switch } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'
import { SyncLabel } from './Shell.tsx'

const Row = ({ lead, title, detail, onClick }: { lead: ReactNode; title: string; detail: ReactNode; onClick: () => void }) => (
  <li className="border-b border-line">
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3.5 rounded-lg py-2.5 text-left outline-offset-[-3px]">
      <span className="text-ink-2">{lead}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-[13px] text-ink-2">{detail}</span>
      </span>
      <ChevronRight {...icon()} className="text-ink-3" />
    </button>
  </li>
)

export function MoreView() {
  const { theme } = usePrefs()
  const trips = Object.keys(useData().trips).length
  return (
    <>
      <PageHeader title="More" />
      <ul className="border-t border-line">
        <Row lead={<History {...icon(20)} />} title="Trip History" detail={trips ? plural(trips, 'trip') : 'No trips yet'} onClick={() => setPrefs({ tab: 'history' })} />
        <Row lead={<UsersRound {...icon(20)} />} title="Invite & Sync" detail={<SyncLabel full />} onClick={() => openSheet({ kind: 'invite' })} />
        <Row lead={<Settings {...icon(20)} />} title="Settings" detail="Names, stores, aisle order, backups" onClick={() => setPrefs({ tab: 'settings' })} />
        <li className="border-b border-line py-1"><Switch icon={<Moon {...icon(20)} className="mr-0.5 text-ink-2" />} label="Dark theme" on={theme === 'dark'} onChange={(on) => setPrefs({ theme: on ? 'dark' : 'light' })} /></li>
      </ul>
    </>
  )
}
