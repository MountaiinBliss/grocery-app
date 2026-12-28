import { Check, CloudOff, Copy, RefreshCw } from 'lucide-react'
import { toString as qrSvg } from 'qrcode'
import { useEffect, useState } from 'react'
import { useData, usePrefs } from '../state/store.ts'
import { DEFAULT_RELAY, inviteLink, joinRoom, parseRoomCode, pushFullSync, retryNow, shareHousehold, useSyncConfig, useSyncState, type Problem } from '../state/sync.ts'
import { showToast } from '../state/ui.ts'
import { copyText, onSubmit } from '../ui/hooks.ts'
import { icon } from '../ui/icon.ts'
import { Sheet, useCloseSheet } from '../ui/Sheet.tsx'
import { SyncLabel } from '../views/Shell.tsx'
import type { SheetProps } from './index.tsx'

const host = (url: string) => url.replace(/^https?:\/\//, '')

/** Plain words for why nothing is being sent. */
function problemText(problem: Problem, relay: string): string {
  if (problem === 'refused') {
    return relay === DEFAULT_RELAY && relay === 'https://ntfy.sh'
      ? 'ntfy.sh doesn’t accept messages sent from other websites, so nothing can be shared through it. Point Larder at your own ntfy server in Settings to turn sync on.'
      : `${host(relay)} is refusing messages from this site. Check that it allows anonymous publishing.`
  }
  if (problem === 'limited') return `${host(relay)} has a daily message limit and it’s been reached. Larder will keep trying.`
  return `Can’t reach ${host(relay)}. Changes are saved here and will be sent when it’s back.`
}

export function SyncProblem() {
  const { problem, status } = useSyncState()
  const { relay } = useSyncConfig()
  if (status !== 'offline') return null
  return (
    <div role="alert" className="rounded-xl bg-terracotta-tint px-4 py-3.5 text-[14px]">
      <p className="flex gap-2.5"><CloudOff {...icon()} className="mt-px shrink-0 text-terracotta-text" /><span className="text-pretty">{problemText(problem === 'none' ? 'unreachable' : problem, relay)}</span></p>
      <button type="button" className="mt-1 ml-[18px] h-11 rounded-lg px-2.5 text-[13.5px] font-semibold text-terracotta-text hover:underline" onClick={retryNow}>Try again</button>
    </div>
  )
}

export function JoinForm({ onJoined }: { onJoined?: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  return (
    <form onSubmit={onSubmit(() => {
      const parsed = parseRoomCode(code)
      if (!parsed) return setError('That isn’t a household code. It looks like larder- and 16 letters or numbers.')
      const result = joinRoom(parsed.roomId, parsed.relay)
      setCode('')
      showToast(result === 'already' ? 'You’re already in that household' : 'Joined. Fetching the household’s lists')
      onJoined?.()
    })}>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Join Existing Household Code</span>
        <span className="flex gap-2">
          <input className="field" value={code} placeholder="larder-…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={Boolean(error)} onChange={(e) => {
            setCode(e.target.value)
            setError('')
          }} />
          <button type="submit" className="btn btn-plain" disabled={!code.trim()}>Join</button>
        </span>
      </label>
      {error && <p role="alert" className="mt-2 text-[13px] text-terracotta-text">{error}</p>}
    </form>
  )
}

function Body() {
  const { me } = usePrefs()
  const { members } = useData()
  const { roomId, relay, awaiting } = useSyncConfig()
  const { status, problem } = useSyncState()
  const blocked = status === 'offline' && problem === 'refused'
  const close = useCloseSheet()
  const [svg, setSvg] = useState('')
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)
  const other = me === 'brian' ? 'laura' : 'brian'
  const name = members[other]?.name ?? other
  const link = inviteLink(other)

  // Opening this is what turns sharing on, and leaves a fresh copy to pick up.
  useEffect(() => { shareHousehold() }, [])
  useEffect(() => {
    let stale = false
    void qrSvg(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1E1C19', light: '#FFFFFF' } }).then((s) => !stale && setSvg(s))
    return () => { stale = true }
  }, [link])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(null), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const copy = (what: 'link' | 'code') => void copyText(what === 'link' ? link : roomId).then((ok) => (ok ? setCopied(what) : showToast('Copying is blocked in this browser')))
  return (
    <div className="space-y-5">
      <p className="text-[14.5px] text-pretty text-ink-2">{blocked ? `Sync isn’t working yet, so this link won’t bring your lists to ${name}. To hand them over once, use Export JSON in Settings.` : `Scan this with ${name}’s phone, or send the link. You’ll both see the same lists, and changes show up right away.`}</p>
      <SyncProblem />
      {awaiting && status !== 'offline' && <p className="rounded-xl bg-ochre-tint px-4 py-3 text-[14px] text-pretty">Waiting for the household’s lists. They’ll arrive as soon as Larder is open on the other device.</p>}
      <div className="flex justify-center">
        <div role="img" aria-label={`QR code of the invite link for ${name}`} className="size-[212px] rounded-xl border border-line bg-white p-4 [&_svg]:block [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <button type="button" className="btn btn-primary h-12 w-full lg:h-12" onClick={() => copy('link')}>{copied === 'link' ? <><Check {...icon()} />Copied</> : <><Copy {...icon()} />Copy Invite Link</>}</button>
      <div className="flex items-center gap-2 border-y border-line py-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-2">Household code</p>
          <p className="text-[14px] font-medium break-all select-all">{roomId}</p>
        </div>
        <button type="button" className="icon-btn" aria-label="Copy household code" onClick={() => copy('code')}>{copied === 'code' ? <Check {...icon()} /> : <Copy {...icon()} />}</button>
      </div>
      <div className="flex items-center justify-between gap-3 text-[14px]">
        <SyncLabel full />
        <button type="button" className="btn btn-quiet -mr-3 shrink-0" disabled={awaiting} onClick={pushFullSync}><RefreshCw {...icon(16)} />Push Full Sync</button>
      </div>
      <p className="text-[13px] text-pretty text-ink-2">
        Anyone with this link can see and change your lists.{!blocked && relay === 'https://ntfy.sh' && ' The link works for 12 hours after you close Larder, or any time you have it open.'} On iPhone, a Home Screen copy keeps its own storage, so enter the code below once after adding it.
      </p>
      <div className="border-t border-line pt-5"><JoinForm onJoined={close} /></div>
    </div>
  )
}

export function InviteSheet(sheet: SheetProps) {
  const { me } = usePrefs()
  const { members } = useData()
  return <Sheet title={`Invite ${members[me === 'brian' ? 'laura' : 'brian']?.name ?? ''}`} width={440} {...sheet}><Body /></Sheet>
}
