import { BookMarked, Check, ChevronDown, CookingPot, Ellipsis, History, ListChecks, Moon, Plus, Settings, Sun, UserPlus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { MemberId } from '../lib/types.ts'
import { itemsOf, sortedLists, useActiveList } from '../state/select.ts'
import { selectList } from '../state/actions.ts'
import { setPrefs, useData, usePrefs, type Tab } from '../state/store.ts'
import { useSyncState, type SyncStatus } from '../state/sync.ts'
import { openSheet } from '../state/ui.ts'
import { Initial, Menu } from '../ui/controls.tsx'
import { icon } from '../ui/icon.ts'

const STATUS: Record<SyncStatus, { label: string; short: string; dot: string }> = {
  synced: { label: 'Synced', short: 'Synced', dot: 'bg-[#4f9468]' },
  syncing: { label: 'Syncing…', short: 'Syncing…', dot: 'bg-ochre' },
  offline: { label: 'Offline — saved locally', short: 'Offline — saved locally', dot: 'bg-terracotta' },
  local: { label: 'Local only — invite to sync', short: 'Local only', dot: 'border-[1.5px] border-ink-3' },
}

export function SyncDot({ narrow = false }: { narrow?: boolean }) {
  const { status } = useSyncState()
  return (
    <button type="button" className={`icon-btn ${narrow ? '-ml-1 w-8!' : ''}`} onClick={() => openSheet({ kind: 'invite' })} aria-label={`Sync: ${STATUS[status].label}`} title={STATUS[status].label}>
      <span className={`size-2 rounded-full ${STATUS[status].dot}`} />
    </button>
  )
}

export function SyncLabel({ full = false }: { full?: boolean }) {
  const { status } = useSyncState()
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className={`size-2 shrink-0 rounded-full ${STATUS[status].dot}`} />
      <span className="truncate">{full ? STATUS[status].label : STATUS[status].short}</span>
    </span>
  )
}

const MEMBERS: MemberId[] = ['brian', 'laura']

function ShopperSwitch({ compact = false }: { compact?: boolean }) {
  const { me } = usePrefs()
  const { members } = useData()
  return (
    <div role="radiogroup" aria-label="Shopping as" className={compact ? 'flex' : 'flex rounded-full border border-line-strong bg-canvas p-[3px]'}>
      {MEMBERS.map((id) => {
        const on = id === me
        const name = members[id]?.name ?? id
        return (
          <button key={id} type="button" role="radio" aria-checked={on} aria-label={`Shopping as ${name}`} onClick={() => setPrefs({ me: id })}
            className={compact ? 'flex h-11 w-[34px] items-center justify-center rounded-full' : `flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full pr-3 pl-1.5 text-[13.5px] font-medium transition-colors ${on ? 'bg-paper text-ink shadow-[0_0_0_1px_var(--line)]' : 'text-ink-2 hover:text-ink'}`}>
            <span className={on ? '' : 'opacity-80'}><Initial id={id} solid={on} size={compact ? 28 : 24} /></span>
            {!compact && <span className="truncate">{name}</span>}
          </button>
        )
      })}
    </div>
  )
}

const NAV: { tab: Tab; label: string; icon: ReactNode }[] = [
  { tab: 'list', label: 'Shop Lists', icon: <ListChecks {...icon()} /> },
  { tab: 'staples', label: 'Usual Staples', icon: <BookMarked {...icon()} /> },
  { tab: 'meals', label: 'Meals & Recipes', icon: <CookingPot {...icon()} /> },
  { tab: 'history', label: 'Trip History', icon: <History {...icon()} /> },
]

const railItem = (on: boolean) =>
  `flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[14px] transition-colors ${on ? 'bg-paper font-semibold text-ink shadow-[0_0_0_1px_var(--line)]' : 'font-medium text-ink-2 hover:bg-canvas hover:text-ink'}`

export function Sidebar() {
  const data = useData()
  const { tab, theme } = usePrefs()
  const list = useActiveList()
  return (
    <aside className="screen-only fixed inset-y-0 left-0 hidden w-[260px] flex-col overflow-y-auto border-r border-line bg-well px-4 pt-7 pb-4 lg:flex">
      <p className="px-3 font-serif text-[31px] leading-none font-medium tracking-[-0.02em] italic">Larder</p>
      <div className="mt-6"><ShopperSwitch /></div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-1 pl-3 text-[13px] text-ink-2">
        <button type="button" className="rounded py-2 hover:text-ink" onClick={() => openSheet({ kind: 'invite' })}><SyncLabel /></button>
        <button type="button" className="-ml-2.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-sage-text hover:bg-sage-tint" onClick={() => openSheet({ kind: 'invite' })}><UserPlus {...icon(15)} />Invite</button>
      </div>

      <nav aria-label="Main" className="mt-6 space-y-0.5">
        {NAV.map((n) => <button key={n.tab} type="button" aria-current={tab === n.tab ? 'page' : undefined} className={railItem(tab === n.tab)} onClick={() => setPrefs({ tab: n.tab })}>{n.icon}{n.label}</button>)}
      </nav>

      <h2 className="mt-7 mb-1.5 px-3 text-[13px] font-semibold text-ink-2">Lists</h2>
      <nav aria-label="Lists" className="space-y-0.5">
        {sortedLists(data).map((l) => {
          const on = l.id === list?.id
          const n = itemsOf(data, l.id).filter((i) => !i.checked).length
          return (
            <button key={l.id} type="button" aria-current={on ? 'true' : undefined} onClick={() => selectList(l.id)}
              className={`flex h-9 w-full items-center gap-2 rounded-[10px] px-3 text-left text-[14px] transition-colors hover:bg-canvas ${on ? 'font-semibold text-sage-text' : 'text-ink-2 hover:text-ink'}`}>
              <span className="min-w-0 flex-1 truncate">{l.name}</span>
              <span className="text-[13px] font-normal text-ink-2 tabular-nums">{n || ''}</span>
            </button>
          )
        })}
        <button type="button" onClick={() => openSheet({ kind: 'list-name', id: null })} className="flex h-9 w-full items-center gap-2 rounded-[10px] px-3 text-[14px] text-ink-2 transition-colors hover:bg-canvas hover:text-ink"><Plus {...icon(16)} />New list</button>
      </nav>

      <div className="mt-auto space-y-0.5 pt-6">
        <button type="button" aria-current={tab === 'settings' ? 'page' : undefined} className={railItem(tab === 'settings')} onClick={() => setPrefs({ tab: 'settings' })}><Settings {...icon()} />Settings</button>
        <button type="button" className={railItem(false)} onClick={() => setPrefs({ theme: theme === 'dark' ? 'light' : 'dark' })}>
          {theme === 'dark' ? <Sun {...icon()} /> : <Moon {...icon()} />}{theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
      </div>
    </aside>
  )
}

export function TopBar() {
  const data = useData()
  const { tab } = usePrefs()
  const list = useActiveList()
  const count = itemsOf(data, list?.id).length
  return (
    <header className="screen-only sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="flex h-14 items-center gap-1 pr-3 pl-5">
        <div className="min-w-0 flex-1">
          {tab === 'list' && <h1 className="sr-only">{list?.name ?? 'Lists'}</h1>}
          <Menu label="Choose a list" align="left" className="flex h-11 max-w-full items-center gap-1 rounded-lg"
            trigger={<><span className="truncate font-serif text-[20.5px] font-medium tracking-[-0.015em]">{list?.name ?? 'No lists'}</span><ChevronDown {...icon(16)} className="mt-0.5 shrink-0 text-ink-2" /></>}
            items={[
              ...sortedLists(data).map((l) => ({
                label: l.name, checked: l.id === list?.id, onSelect: () => selectList(l.id),
                icon: l.id === list?.id ? <Check {...icon()} className="text-sage" /> : <span className="block w-[18px]" />,
                detail: <span className="text-[13px] font-normal text-ink-2 tabular-nums">{itemsOf(data, l.id).filter((i) => !i.checked).length}</span>,
              })),
              null,
              { label: 'New list', icon: <Plus {...icon()} />, onSelect: () => openSheet({ kind: 'list-name', id: null }) },
            ]} />
        </div>
        <SyncDot narrow />
        <ShopperSwitch compact />
        <button type="button" disabled={!count} aria-label="Shop Mode" onClick={() => setPrefs({ shopping: true, shopStore: 'all' })}
          className="relative ml-1.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-sage px-3.5 text-[13.5px] font-semibold text-on-sage before:absolute before:inset-x-0 before:-inset-y-1 disabled:opacity-45">Shop</button>
      </div>
    </header>
  )
}

const TABS: { tab: Tab; label: string; icon: ReactNode; covers: Tab[] }[] = [
  { tab: 'list', label: 'List', icon: <ListChecks {...icon(22)} />, covers: ['list'] },
  { tab: 'staples', label: 'Staples', icon: <BookMarked {...icon(22)} />, covers: ['staples'] },
  { tab: 'meals', label: 'Meals', icon: <CookingPot {...icon(22)} />, covers: ['meals'] },
  { tab: 'more', label: 'More', icon: <Ellipsis {...icon(22)} />, covers: ['more', 'history', 'settings'] },
]

export function TabBar() {
  const { tab } = usePrefs()
  return (
    <nav aria-label="Main" className="screen-only fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
      {TABS.map((t) => {
        const on = t.covers.includes(tab)
        return (
          <button key={t.tab} type="button" aria-current={on ? 'page' : undefined} onClick={() => {
            setPrefs({ tab: t.tab })
            window.scrollTo(0, 0)
          }} className={`flex h-[60px] flex-col items-center justify-center gap-1 text-[11.5px] outline-offset-[-3px] transition-colors ${on ? 'font-semibold text-sage' : 'font-medium text-ink-2'}`}>{t.icon}{t.label}</button>
        )
      })}
    </nav>
  )
}
