import { Plus, Pin, Brain, Upload, BookA, FolderOpen } from 'lucide-react'
import { useStore, wordsInRange, timeAgo, DAY } from '../store'
import Topbar from './Topbar'

export default function Dashboard({ go, openMenu, openPalette }) {
  const { data, actions, settings, user } = useStore()
  const notes = Object.values(data.notes).filter((n) => !n.trashed)
  const words = Object.values(data.words)
  const week = wordsInRange(data.words, 'week')
  const month = wordsInRange(data.words, 'month')
  const due = wordsInRange(data.words, 'due')
  const sessions = data.meta.stats?.sessions || []
  const recentS = sessions.slice(-7)
  const acc = recentS.length ? Math.round(100 * recentS.reduce((a, s) => a + s.right, 0) / Math.max(1, recentS.reduce((a, s) => a + s.total, 0))) : null
  const streak = (() => {
    const days = new Set(sessions.map((s) => new Date(s.at).toDateString()))
    let n = 0, d = new Date()
    if (!days.has(d.toDateString())) d = new Date(Date.now() - DAY)
    while (days.has(d.toDateString())) { n++; d = new Date(d.getTime() - DAY) }
    return n
  })()
  const recent = [...notes].sort((a, b) => (b.pinned - a.pinned) || (b.updatedAt - a.updatedAt)).slice(0, 6)
  const notesThisWeek = notes.filter((n) => n.createdAt > Date.now() - 7 * DAY).length
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const newNote = () => go({ view: 'notes', note: actions.createNote() })

  // last 7 days of quiz activity
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(Date.now() - (6 - i) * DAY)
    const n = sessions.filter((s) => new Date(s.at).toDateString() === d.toDateString()).reduce((a, s) => a + s.total, 0)
    return { label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), n }
  })
  const maxDay = Math.max(1, ...days.map((d) => d.n))

  return (
    <>
      <Topbar title={user.local ? greet : `${greet}, ${(user.displayName || user.email?.split('@')[0] || '').split(' ')[0]}`} openMenu={openMenu} openPalette={openPalette}>
        <button className="btn primary" onClick={newNote}><Plus size={16} /> New note</button>
      </Topbar>
      <div className="content" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <section className="grid g4">
          <Stat label="Notes" value={notes.length} sub={`+${notesThisWeek} this week`} color="var(--blue-text)" />
          <Stat label="Words saved" value={words.length} sub={`${week.length} added this week`} color="var(--cyan-text)" />
          <Stat label="Quiz accuracy" value={acc === null ? '—' : acc + '%'} sub={`Last ${recentS.length} sessions`} color="var(--green-text)" />
          <Stat label="Study streak" value={`${streak} day${streak === 1 ? '' : 's'}`} sub={streak ? 'Keep it going' : 'Take a quiz today'} color="var(--amber-text)" />
        </section>

        <section className="grid g3">
          <div className="card span2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="row between"><h2 style={{ fontSize: 16 }}>Pinned &amp; recent</h2><button className="btn ghost" onClick={() => go({ view: 'notes' })}>View all</button></div>
            {recent.length === 0 ? (
              <div className="empty">No notes yet. <button className="btn primary" style={{ marginLeft: 8 }} onClick={newNote}>Write your first note</button></div>
            ) : (
              <div className="grid g2" style={{ gap: 12 }}>
                {recent.map((n) => (
                  <button key={n.id} className="note-card" style={{ minHeight: 0, background: 'var(--chip)' }} onClick={() => go({ view: 'notes', note: n.id })}>
                    <div className="row between" style={{ width: '100%' }}>
                      <b className="row" style={{ gap: 6, overflow: 'hidden' }}>{n.pinned && <Pin size={13} color="var(--blue-text)" />}{n.title || 'Untitled'}</b>
                      <span className="small muted" style={{ flexShrink: 0 }}>{timeAgo(n.updatedAt)}</span>
                    </div>
                    <div className="small muted" style={{ lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.text || 'Empty note'}</div>
                    <div className="small tag">{[data.folders[n.folderId]?.name, ...(n.tags || []).map((t) => '#' + t)].filter(Boolean).join(' · ')}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card reminder-banner" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="small" style={{ fontWeight: 600, letterSpacing: '.08em', color: '#6EE7B7' }}>
              QUIZ REMINDER {settings.reminderOn ? '· ' + settings.reminderTime : '· OFF'}
            </div>
            <h2 className="display" style={{ fontSize: 22 }}>{due.length ? `${due.length} word${due.length === 1 ? '' : 's'} due for review` : 'All caught up'}</h2>
            <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>Spaced repetition brings back words just before you would forget them.</p>
            <div className="row wrap">
              <button className="btn green" onClick={() => go({ view: 'practice', filter: 'mcq', value: 'due' })} disabled={!words.length}><Brain size={15} /> Start quiz</button>
              <button className="btn" style={{ background: 'none', color: '#ECFDF5', borderColor: '#34D399' }} onClick={() => go({ view: 'practice' })}>Flashcards</button>
            </div>
            <div className="row" style={{ marginTop: 'auto', gap: 6 }}>
              {[['Weekly', week.length, 'week'], ['Monthly', month.length, 'month'], ['All', words.length, 'all']].map(([l, n, r]) => (
                <button key={l} onClick={() => go({ view: 'practice', value: r })} style={{ flex: 1, padding: 8, borderRadius: 8, background: 'rgba(255,255,255,.08)', border: 0, color: '#ECFDF5', fontSize: 12 }}>{l}<br /><b style={{ fontSize: 15 }}>{n}</b></button>
              ))}
            </div>
          </div>
        </section>

        <section className="grid g3">
          <div className="card">
            <div className="row between" style={{ marginBottom: 10 }}><h2 style={{ fontSize: 16 }}><span style={{ color: 'var(--cyan)' }}>●</span> Words of the week</h2>
              <button className="btn ghost" onClick={() => go({ view: 'words' })}><BookA size={14} /> Open</button></div>
            {week.length === 0 && <div className="muted small" style={{ padding: '12px 0' }}>No words this week. Add some in the word bank or select text in a note and press “+ Word”.</div>}
            {week.slice(-6).reverse().map((w) => (
              <div key={w.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <b>{w.word}</b><span className="muted" style={{ textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60%' }}>{w.meaning}</span>
              </div>
            ))}
          </div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16 }}><span style={{ color: 'var(--amber)' }}>●</span> Markdown import</h2>
            <button className="dropzone" style={{ flex: 1, background: 'none' }} onClick={() => go({ view: 'markdown' })}>
              <Upload size={22} /><br />Open .md files<br /><span className="small">Preview, then import as notes</span>
            </button>
          </div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16 }}>Practice this week</h2>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 100 }}>
              {days.map((d, i) => <div key={i} title={d.n + ' answers'} style={{ flex: 1, height: Math.max(4, (d.n / maxDay) * 100) + '%', borderRadius: 6, background: d.n ? 'var(--green)' : 'var(--line)' }} />)}
            </div>
            <div className="row between small muted">{days.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center' }}>{d.label}</span>)}</div>
            <div className="small muted" style={{ marginTop: 'auto', lineHeight: 1.5 }}>
              <FolderOpen size={13} style={{ verticalAlign: -2 }} /> {Object.keys(data.folders).length} folders · auto-sync every 10 s · private to your Google account
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

function Stat({ label, value, sub, color }) {
  return <div className="card"><div className="stat-label">{label}</div><div className="stat-value" style={{ color }}>{value}</div><div className="small muted">{sub}</div></div>
}
