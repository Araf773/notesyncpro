import { Download, Sun, Moon } from 'lucide-react'
import { useStore } from '../store'
import { ReminderCard } from './Practice'
import Topbar from './Topbar'

export default function Settings({ openMenu, openPalette }) {
  const { settings, actions, data, user, status, exitOffline } = useStore()
  const backup = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), notes: Object.values(data.notes), folders: Object.values(data.folders), words: Object.values(data.words) }, null, 2)], { type: 'application/json' }))
    a.download = `notesync-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
  }
  return (
    <>
      <Topbar title="Settings" openMenu={openMenu} openPalette={openPalette} />
      <div className="content">
        <div className="grid g2" style={{ maxWidth: 980 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ fontSize: 16 }}>Appearance</h2>
            <div className="row">
              {[['dark', Moon, 'Dark'], ['light', Sun, 'Light']].map(([k, I, l]) => (
                <button key={k} className={'btn' + (settings.theme === k ? ' primary' : '')} onClick={() => actions.setSettings({ theme: k })}><I size={15} /> {l}</button>
              ))}
            </div>
            <label className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
              <span><b>Auto-collapse sidebar in notes</b><br /><span className="small muted">Shrinks the sidebar and hides the note list while a note is open, for maximum writing space.</span></span>
              <input type="checkbox" checked={settings.autoCollapseNotes} onChange={(e) => actions.setSettings({ autoCollapseNotes: e.target.checked })} style={{ width: 18, height: 18 }} />
            </label>
            <label className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
              <span><b>Keep sidebar collapsed everywhere</b><br /><span className="small muted">Toggle anytime with the panel button or Ctrl+\.</span></span>
              <input type="checkbox" checked={settings.sidebarCollapsed} onChange={(e) => actions.setSettings({ sidebarCollapsed: e.target.checked })} style={{ width: 18, height: 18 }} />
            </label>
            <div className="small muted">Notes use sky blue, the word bank cyan, practice green and markdown amber.</div>
          </div>
          <ReminderCard />
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16 }}>Flashcards</h2>
            <label className="field">Cards per screen
              <select className="input" value={settings.cardsPerScreen} onChange={(e) => actions.setSettings({ cardsPerScreen: +e.target.value })}>
                {[1, 2, 4, 6, 8, 9, 12].map((n) => <option key={n} value={n}>{n} card{n > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            <div className="small muted">On phones the cards stack into 1–2 columns automatically.</div>
          </div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16 }}>Account &amp; sync</h2>
            {user.local ? (
              <div className="small" style={{ lineHeight: 1.7 }}>
                You are in <b>offline mode</b>: everything is saved only in this browser on this device. Sign in with Google or Gmail to sync across devices.
                <div style={{ marginTop: 10 }}><button className="btn primary" onClick={exitOffline}>Sign in to sync</button></div>
              </div>
            ) : <>
            <div className="small" style={{ lineHeight: 1.7 }}>
              Signed in as <b>{user.email}</b><br />
              Changes from other devices appear live. Your edits are saved to the cloud every 10 seconds, when you press Sync, or when you leave the tab.<br />
              Status: <b>{status.state}</b>{status.lastSync && <> · last sync {new Date(status.lastSync).toLocaleTimeString()}</>}
            </div>
            <div className="small muted">Security: data lives under your own Firebase user ID and the Firestore rules allow only you to read or write it.</div>
            </>}
          </div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16 }}>Backup</h2>
            <div className="small muted">{Object.keys(data.notes).length} notes · {Object.keys(data.folders).length} folders · {Object.keys(data.words).length} words</div>
            <button className="btn" onClick={backup}><Download size={15} /> Download full backup (JSON)</button>
          </div>
        </div>
      </div>
    </>
  )
}
