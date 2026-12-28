import { ArrowDown, ArrowUp, Copy, Download, Eraser, LogOut, Plus, RefreshCw, RotateCcw, Trash2, Upload, UserPlus } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { DEFAULT_AISLE_ORDER, aisleName } from '../lib/aisles.ts'
import { isoDate, plural } from '../lib/format.ts'
import type { MemberId } from '../lib/types.ts'
import { addStore, clearSampleData, exportBackup, ownRecordCount, readBackup, removeStore, renameMember, resetToStarter, restoreBackup, setAisleOrder } from '../state/actions.ts'
import { sortedStores } from '../state/select.ts'
import { setPrefs, useData, usePrefs } from '../state/store.ts'
import { DEFAULT_RELAY, leaveRoom, normalizeRelay, pushFullSync, setRelay, setSyncEnabled, useSyncConfig, useSyncState } from '../state/sync.ts'
import { openSheet, showToast } from '../state/ui.ts'
import { AisleDot, Field, Initial, PageHeader, Segmented, Switch } from '../ui/controls.tsx'
import { copyText, useDraft, onSubmit } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { JoinForm, SyncProblem } from '../sheets/InviteSheet.tsx'
import { SyncLabel } from './Shell.tsx'

function Section({ title, lede, children }: { title: string; lede?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-8 lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
      <div className="mb-5 lg:mb-0">
        <h2 className="font-serif text-[22px] leading-tight font-medium">{title}</h2>
        {lede && <p className="mt-1.5 text-[13.5px] text-pretty text-ink-2">{lede}</p>}
      </div>
      <div className="min-w-0 space-y-5">{children}</div>
    </section>
  )
}

function MemberName({ id }: { id: MemberId }) {
  const name = useData().members[id]?.name ?? ''
  const draft = useDraft(name, (t) => t.trim() && renameMember(id, t.trim()))
  return (
    <div className="flex items-center gap-3">
      <Initial id={id} size={36} solid />
      <input {...draft} className="field" maxLength={40} aria-label={`Name of ${name}`} />
    </div>
  )
}

function Stores() {
  const stores = sortedStores(useData())
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [picked, setPicked] = useState('')
  const store = stores.find((s) => s.id === picked) ?? stores[0]
  const order = store?.aisleOrder ?? []
  const move = (i: number, by: number) => {
    const next = [...order]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    setAisleOrder(store.id, next)
  }
  return <>
    <Section title="Stores" lede="Tag items with a store, then filter your list or shop one store at a time.">
      <ul className="border-t border-line">
        {stores.map((s) => (
          <li key={s.id} className="flex min-h-12 items-center border-b border-line">
            <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
            <button type="button" className="icon-btn -mr-2" aria-label={`Remove ${s.name}`} onClick={() => removeStore(s.id)}><Trash2 {...icon(17)} /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={onSubmit(() => {
        if (!name.trim()) return
        if (addStore(name.trim())) setName('')
        else setError(`${name.trim()} is already in your stores.`)
      })}>
        <div className="flex gap-2">
          <input className="field" aria-label="New store" placeholder="Add a store" value={name} maxLength={60} onChange={(e) => {
            setName(e.target.value)
            setError('')
          }} />
          <button type="submit" className="btn btn-plain" disabled={!name.trim()}><Plus {...icon()} />Add</button>
        </div>
        {error && <p role="alert" className="mt-2 text-[13px] text-terracotta-text">{error}</p>}
      </form>
    </Section>
    {store && (
      <Section title="Store Aisle Order" lede="Put the aisles in the order you walk them. Your list follows it when you filter by that store or use Shop Mode.">
        <div className="flex items-end gap-2">
          <Field label="Store" className="flex-1">
            <select className="field" value={store.id} onChange={(e) => setPicked(e.target.value)}>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </Field>
          <button type="button" className="btn btn-quiet" disabled={order.join() === DEFAULT_AISLE_ORDER.join()} onClick={() => setAisleOrder(store.id, [...DEFAULT_AISLE_ORDER])}><RotateCcw {...icon(16)} />Reset</button>
        </div>
        <ol className="border-t border-line">
          {order.map((a, i) => (
            <li key={a} className="flex min-h-12 items-center gap-3 border-b border-line">
              <span className="w-5 text-right text-[13px] text-ink-2 tabular-nums">{i + 1}</span>
              <AisleDot aisle={a} />
              <span className="min-w-0 flex-1 truncate font-medium">{aisleName(a)}</span>
              <span className="-mr-2 flex">
                <button type="button" className="icon-btn" disabled={i === 0} aria-label={`Move ${aisleName(a)} up`} onClick={() => move(i, -1)}><ArrowUp {...icon(17)} /></button>
                <button type="button" className="icon-btn" disabled={i === order.length - 1} aria-label={`Move ${aisleName(a)} down`} onClick={() => move(i, 1)}><ArrowDown {...icon(17)} /></button>
              </span>
            </li>
          ))}
        </ol>
      </Section>
    )}
  </>
}

function RelayField() {
  const { relay } = useSyncConfig()
  const [text, setText] = useState(relay)
  const next = text.trim() ? normalizeRelay(text) : DEFAULT_RELAY
  return (
    <form onSubmit={onSubmit(() => {
      if (!next) return
      setRelay(next)
      setText(next)
      showToast('Sync server updated')
    })}>
      <Field label="Sync server" hint={next ? 'Any ntfy server. The public ntfy.sh refuses messages from other websites, so use your own.' : 'Enter an https address, like https://ntfy.example.com'}>
        <span className="flex gap-2">
          <input className="field" value={text} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder={DEFAULT_RELAY} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-plain" disabled={!next || next === relay}>Save</button>
        </span>
      </Field>
    </form>
  )
}

function SyncSettings() {
  const { roomId, shared, enabled, awaiting } = useSyncConfig()
  const { status, syncedAt } = useSyncState()
  return (
    <Section title="Sync" lede="Two devices in the same household stay up to date with each other.">
      <SyncProblem />
      {shared && <Switch label="Sync this device" on={enabled} onChange={setSyncEnabled} hint={<SyncLabel />} />}
      {shared ? (
        <div className="flex items-center gap-2 border-y border-line py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-ink-2">Household code</p>
            <p className="text-[14px] font-medium break-all select-all">{roomId}</p>
            {status === 'synced' && syncedAt > 0 && <p className="mt-0.5 text-[13px] text-ink-2">Last heard from at {new Date(syncedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Copy household code" onClick={() => void copyText(roomId).then((ok) => showToast(ok ? 'Household code copied' : 'Copying is blocked in this browser'))}><Copy {...icon()} /></button>
        </div>
      ) : <p className="text-[14.5px] text-ink-2">Everything is on this device only. Invite someone to start sharing.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => openSheet({ kind: 'invite' })}><UserPlus {...icon()} />Invite</button>
        {shared && enabled && <button type="button" className="btn btn-plain" disabled={awaiting} onClick={() => {
          pushFullSync()
          showToast('Sending a full copy')
        }}><RefreshCw {...icon(16)} />Push Full Sync</button>}
        {shared && <button type="button" className="btn btn-danger" onClick={() => openSheet({
          kind: 'confirm', title: 'Leave this household?', action: 'Leave',
          body: 'Your lists stay on this device, but changes will no longer be shared. You can come back with the household code.', onConfirm: leaveRoom,
        })}><LogOut {...icon(16)} />Leave household</button>}
      </div>
      <JoinForm />
      <RelayField />
    </Section>
  )
}

function DataSettings() {
  const data = useData()
  const { shared, enabled } = useSyncConfig()
  const file = useRef<HTMLInputElement>(null)
  const everyone = shared && enabled ? ' This changes it for everyone in the household.' : ''
  const own = ownRecordCount(data)

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `larder-${isoDate(new Date())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const load = async (f: File | undefined) => {
    if (!f) return
    const backup = readBackup(await f.text())
    if (!backup) return showToast('That file isn’t a Larder backup')
    openSheet({
      kind: 'confirm', title: 'Restore this backup?', action: 'Restore', onConfirm: () => restoreBackup(backup),
      body: `${plural(Object.keys(backup.lists).length, 'list')}, ${plural(Object.keys(backup.items).length, 'item')} and ${plural(Object.keys(backup.recipes).length, 'recipe')} will replace what’s here now.${everyone}`,
    })
  }
  return (
    <Section title="Your Data" lede="Kept in this browser. Export a copy before you switch devices or clear your history.">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-plain" onClick={download}><Download {...icon()} />Export JSON</button>
        <button type="button" className="btn btn-plain" onClick={() => file.current?.click()}><Upload {...icon()} />Import JSON</button>
        <input ref={file} type="file" accept="application/json,.json" aria-label="Backup file" className="hidden" onChange={(e) => {
          void load(e.target.files?.[0])
          e.target.value = ''
        }} />
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <button type="button" className="btn btn-plain" onClick={() => openSheet({
          kind: 'confirm', title: 'Clear sample data?', action: 'Clear',
          body: `Sample items, staples, recipes, dinners and trips are removed. Your lists, stores and aisle orders stay.${everyone}`,
          option: own ? `Keep the ${plural(own, 'thing')} you’ve added` : undefined, onConfirm: (keep) => clearSampleData(own > 0 && keep),
        })}><Eraser {...icon()} />Clear Sample Data</button>
        <button type="button" className="btn btn-danger" onClick={() => openSheet({
          kind: 'confirm', title: 'Reset to starter data?', action: 'Reset',
          body: `Everything here is replaced with the lists, staples and recipes Larder came with.${everyone}`, onConfirm: resetToStarter,
        })}><RotateCcw {...icon()} />Reset to Starter Data</button>
      </div>
    </Section>
  )
}

export function SettingsView() {
  const { theme } = usePrefs()
  return (
    <>
      <PageHeader title="Settings" />
      <Section title="Household" lede="Who’s who. Each person’s initial marks what they added and checked off.">
        <MemberName id="brian" />
        <MemberName id="laura" />
      </Section>
      <Section title="Appearance">
        <Segmented label="Theme" value={theme} onChange={(t) => setPrefs({ theme: t })} options={[{ value: 'light', label: 'Warm Linen' }, { value: 'dark', label: 'Warm Charcoal' }]} />
      </Section>
      <Stores />
      <SyncSettings />
      <DataSettings />
    </>
  )
}
