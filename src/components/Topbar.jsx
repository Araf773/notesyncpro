import { useEffect, useState } from 'react'
import { Menu, RefreshCw, Sun, Moon, Search, CheckCircle2, CloudOff, AlertTriangle, HardDrive } from 'lucide-react'
import { useStore } from '../store'
import { AUTO_SYNC_MS } from '../sync'

export function SyncPill() {
  const { status } = useStore()
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  const s = status.state
  let label, Icon = CheckCircle2
  if (s === 'local') { label = 'Offline mode'; Icon = HardDrive }
  else if (s === 'connecting') { label = 'Connecting…'; Icon = RefreshCw }
  else if (s === 'syncing') { label = 'Syncing…'; Icon = RefreshCw }
  else if (s === 'dirty') {
    const left = Math.max(0, Math.ceil(((status.nextAt || Date.now() + AUTO_SYNC_MS) - Date.now()) / 1000))
    label = `${status.pending} unsaved · ${left}s`; Icon = RefreshCw
  } else if (s === 'offline') { label = 'Offline — will sync'; Icon = CloudOff }
  else if (s === 'error') { label = 'Sync error'; Icon = AlertTriangle }
  else label = 'Synced'
  return (
    <span className={'sync-pill top-extra sync-' + s} title={status.error || (status.lastSync ? 'Last sync ' + new Date(status.lastSync).toLocaleTimeString() : '')} role="status">
      <Icon size={14} className={s === 'syncing' || s === 'connecting' ? 'spin' : ''} />{label}
    </span>
  )
}

export function SyncButton() {
  const { actions, status } = useStore()
  return <button className="btn top-extra" onClick={actions.sync} disabled={status.state === 'syncing'} aria-label="Sync now"><RefreshCw size={15} className={status.state === 'syncing' ? 'spin' : ''} /> <span>Sync</span></button>
}

export function ThemeButton() {
  const { settings, actions } = useStore()
  const dark = settings.theme === 'dark'
  return <button className="icon-btn top-extra" style={{ border: '1px solid var(--line)', width: 38, height: 38, borderRadius: 11 }} aria-label="Toggle theme"
    onClick={() => actions.setSettings({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
}

export default function Topbar({ title, openMenu, openPalette, children }) {
  return (
    <header className="topbar">
      <button className="icon-btn mobile-only" onClick={openMenu} aria-label="Open menu"><Menu size={20} /></button>
      {typeof title === 'string' ? <h1 className="display" style={{ fontSize: 22, flex: '1 1 160px' }}>{title}</h1> : <div style={{ flex: '1 1 160px', minWidth: 0 }}>{title}</div>}
      {openPalette && (
        <button className="search" onClick={openPalette} style={{ cursor: 'text', textAlign: 'left' }} aria-label="Search everything">
          <Search size={16} /><span style={{ flex: 1 }}>Search notes, words, tags…</span><kbd className="small">Ctrl K</kbd>
        </button>
      )}
      {children}
      <SyncPill />
      <SyncButton />
      <ThemeButton />
    </header>
  )
}
