import { useMemo, useState } from 'react'
import { LayoutDashboard, NotebookText, Pin, Trash2, BookA, Brain, FileText, Tag, Settings, NotebookPen, X, LogOut, PanelLeftClose, PanelLeftOpen, Keyboard, ListTodo } from 'lucide-react'
import { useStore } from '../store'
import { logout } from '../firebase'
import { SyncPill, SyncButton, ThemeButton } from './Topbar'

export const FOLDER_COLORS = ['#1877F2', '#0891B2', '#10B981', '#F59E0B', '#EF4444', '#64748B', '#0F766E']

export default function Sidebar({ route, go, open, close, collapsed, toggleCollapse }) {
  const { data, actions, user, exitOffline } = useStore()
  const notes = Object.values(data.notes)
  const live = notes.filter((n) => !n.trashed)
  const tags = useMemo(() => {
    const m = {}; live.forEach((n) => (n.tags || []).forEach((t) => { m[t] = (m[t] || 0) + 1 }))
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [live])

  const is = (view, filter = 'all', value = '') => route.view === view && (view !== 'notes' || (route.filter === filter && route.value === value))
  const Item = ({ icon: I, label, count, active, onClick, color }) => (
    <button className={'nav-item' + (active ? ' active' : '')} onClick={onClick} title={collapsed ? label : undefined} aria-label={label}>
      <I size={17} color={color} style={{ flexShrink: 0 }} />
      <span className="nav-label">{label}</span>
      {count !== undefined && <span className="count nav-label">{count}</span>}
    </button>
  )

  return (
    <>
      {open && <div className="modal-back mobile-only" style={{ zIndex: 39 }} onClick={close} />}
      <nav className={'sidebar' + (open ? ' open' : '') + (collapsed ? ' collapsed' : '')} aria-label="Main">
        <div className="brand">
          <div className="brand-mark"><NotebookPen size={18} /></div>
          <span className="nav-label">NoteSync <span style={{ color: 'var(--blue)' }}>Pro</span></span>
          <button className="icon-btn mobile-only" style={{ marginLeft: 'auto' }} onClick={close} aria-label="Close menu"><X size={18} /></button>
        </div>
        <button className="nav-item collapse-btn" onClick={toggleCollapse} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar (Ctrl+\\)' : 'Collapse sidebar (Ctrl+\\)'}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}<span className="nav-label">Collapse</span>
        </button>
        <Item icon={LayoutDashboard} label="Dashboard" active={is('dashboard')} onClick={() => go({ view: 'dashboard' })} />
        <Item icon={NotebookText} label="All notes" count={live.length} active={is('notes')} onClick={() => go({ view: 'notes' })} />
        <Item icon={Pin} label="Pinned" count={live.filter((n) => n.pinned).length} active={is('notes', 'pinned')} onClick={() => go({ view: 'notes', filter: 'pinned' })} />
        <Item icon={ListTodo} label="To-dos" color="var(--orange-text)" count={Object.values(data.todos || {}).filter((t) => !t.done).length} active={is('todos')} onClick={() => go({ view: 'todos' })} />
        <Item icon={BookA} label="Word bank" color="var(--cyan-text)" count={Object.keys(data.words).length} active={is('words')} onClick={() => go({ view: 'words' })} />
        <Item icon={Brain} label="Flashcards & quiz" color="var(--green-text)" active={is('practice')} onClick={() => go({ view: 'practice' })} />
        <Item icon={Keyboard} label="Typing practice" color="var(--orange-text)" active={is('typing')} onClick={() => go({ view: 'typing' })} />
        <Item icon={FileText} label="Markdown viewer" color="var(--amber-text)" active={is('markdown')} onClick={() => go({ view: 'markdown' })} />
        <Item icon={Trash2} label="Trash" count={notes.length - live.length} active={is('notes', 'trash')} onClick={() => go({ view: 'notes', filter: 'trash' })} />

        {!collapsed && <>
          <div className="section-label">TAGS</div>
          {tags.length === 0 && <div className="small muted" style={{ padding: '2px 12px' }}>Add tags in a note</div>}
          {tags.slice(0, 20).map(([t, c]) => (
            <Item key={t} icon={Tag} label={t} count={c} active={is('notes', 'tag', t)} onClick={() => go({ view: 'notes', filter: 'tag', value: t })} />
          ))}
        </>}

        <div className="side-tools mobile-flex"><SyncPill /><SyncButton /><ThemeButton /></div>
        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          {collapsed ? (
            <button className="nav-item" aria-label="Settings" title="Settings" onClick={() => go({ view: 'settings' })}><Settings size={17} /></button>
          ) : (
            <div className="row" style={{ padding: 10, borderRadius: 12, background: 'var(--chip)' }}>
              {user.photoURL ? <img src={user.photoURL} alt="" width="32" height="32" style={{ borderRadius: '50%' }} referrerPolicy="no-referrer" />
                : <div className="brand-mark" style={{ width: 32, height: 32, borderRadius: '50%', fontWeight: 700 }}>{(user.displayName || 'U')[0]}</div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.displayName}</div>
                <div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>
              </div>
              <button className="icon-btn sm" aria-label="Settings" onClick={() => go({ view: 'settings' })}><Settings size={15} /></button>
              <button className="icon-btn sm" aria-label={user.local ? 'Leave offline mode' : 'Sign out'} title={user.local ? 'Leave offline mode (data stays on this device)' : 'Sign out'}
                onClick={async () => { if (user.local) exitOffline(); else { await actions.sync(); logout() } }}><LogOut size={15} /></button>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}

export function FolderModal({ folder, close }) {
  const { actions, data } = useStore()
  const [name, setName] = useState(folder.name)
  const [color, setColor] = useState(folder.color)
  const save = () => { if (name.trim()) actions.saveFolder({ ...folder, name: name.trim(), color }); close() }
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Folder">
        <h2 style={{ fontSize: 18 }}>{folder.id ? 'Edit folder' : 'New folder'}</h2>
        <label className="field">Name<input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
        <div className="row">{FOLDER_COLORS.map((c) => (
          <button key={c} aria-label={'Colour ' + c} onClick={() => setColor(c)} style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: color === c ? '3px solid var(--fg)' : '0' }} />
        ))}</div>
        <div className="row between">
          {folder.id ? <button className="btn danger" onClick={() => { if (confirm('Delete folder? Notes inside move to "No folder".')) { actions.deleteFolder(folder.id, data.notes); close() } }}>Delete</button> : <span />}
          <div className="row"><button className="btn" onClick={close}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div>
        </div>
      </div>
    </div>
  )
}
