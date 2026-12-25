import { useMemo, useRef, useState } from 'react'
import { Plus, Search, Pin, Menu, LayoutGrid, List as ListIcon, FileText, Folder, Pencil } from 'lucide-react'
import { FolderModal, FOLDER_COLORS } from './Sidebar'
import { useStore, timeAgo } from '../store'
import Editor from './Editor'
import { SyncPill, SyncButton, ThemeButton } from './Topbar'

const SORTS = { updated: ['Last edited', (a, b) => b.updatedAt - a.updatedAt], created: ['Created', (a, b) => b.createdAt - a.createdAt], title: ['Title A–Z', (a, b) => (a.title || '').localeCompare(b.title || '')] }

export default function Notes({ route, go, openMenu, collapsed, toggleCollapse }) {
  const { data, actions } = useStore()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('updated')
  const [grid, setGrid] = useState(false)
  const [focus, setFocus] = useState(false)
  const [editingFolder, setEditingFolder] = useState(null)
  const [listW, setListW] = useState(() => Number(localStorage.getItem('notesync-list-width')) || 320)
  const listRef = useRef(null)
  // Drag the list's right edge to resize it (remembered on this device).
  const startResize = (e) => {
    e.preventDefault()
    const left = listRef.current.getBoundingClientRect().left
    let w = listW
    const move = (ev) => { w = Math.min(560, Math.max(240, ev.clientX - left)); setListW(w) }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); localStorage.setItem('notesync-list-width', w) }
    document.body.classList.add('resizing')
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  const folders = Object.values(data.folders).sort((a, b) => a.name.localeCompare(b.name))

  const { filter, value } = route
  const title = filter === 'pinned' ? 'Pinned' : filter === 'trash' ? 'Trash' : filter === 'folder' ? (data.folders[value]?.name || 'Folder') : filter === 'tag' ? value : 'All notes'

  const list = useMemo(() => {
    let l = Object.values(data.notes).filter((n) => (filter === 'trash' ? n.trashed : !n.trashed))
    if (filter === 'pinned') l = l.filter((n) => n.pinned)
    if (filter === 'folder') l = l.filter((n) => n.folderId === value)
    if (filter === 'tag') l = l.filter((n) => (n.tags || []).includes(value))
    if (q.trim()) {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
      l = l.filter((n) => {
        const hay = [(n.title || ''), (n.text || ''), stripHtml(n.html), ...(n.tags || []), data.folders[n.folderId]?.name || ''].join(' ').toLowerCase()
        return terms.every((t) => hay.includes(t))
      })
    }
    return l.sort((a, b) => (filter !== 'trash' && b.pinned - a.pinned) || SORTS[sort][1](a, b))
  }, [data.notes, data.folders, filter, value, q, sort])

  const open = route.note ? data.notes[route.note] : null
  const newNote = () => go({ filter, value, note: actions.createNote({ folderId: filter === 'folder' ? value : null, tags: filter === 'tag' ? [value] : [] }) })
  const openNote = (id) => go({ filter, value, note: id })

  return (
    <div className={'notes-layout' + (open ? ' has-open' : '') + (focus ? ' focus' : '') }>
      {!(grid && !open) && (
        <div className="note-list" ref={listRef} style={{ '--list-w': listW + 'px' }}>
          <div className="list-resizer hide-mobile" onPointerDown={startResize} onDoubleClick={() => { setListW(320); localStorage.removeItem('notesync-list-width') }} title="Drag to resize · double-click to reset" aria-hidden="true" />
          <div style={{ padding: '14px 12px 8px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="row">
              <button className="icon-btn mobile-only" onClick={openMenu} aria-label="Open menu"><Menu size={19} /></button>
              <h1 className="display" style={{ fontSize: 19, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</h1>
              <button className="icon-btn" aria-label="Grid view" title="Grid view" onClick={() => { setGrid(true); go({ filter, value }) }}><LayoutGrid size={16} /></button>
              {filter !== 'trash' && <button className="btn primary" style={{ padding: '7px 11px' }} onClick={newNote}><Plus size={15} /> New</button>}
            </div>
            <label className="search" style={{ flex: 'none' }}><Search size={15} /><input placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" /></label>
            <div className="row wrap" style={{ gap: 6 }} aria-label="Folders">
              <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => go({})}>All</button>
              {folders.map((f) => (
                <span key={f.id} className={'chip' + (filter === 'folder' && value === f.id ? ' on' : '')} style={{ padding: 0 }}>
                  <button onClick={() => go({ filter: 'folder', value: f.id })} style={{ background: 'none', border: 0, padding: '4px 4px 4px 10px', display: 'inline-flex', alignItems: 'center', gap: 5, color: 'inherit' }}>
                    <Folder size={12} color={filter === 'folder' && value === f.id ? '#fff' : f.color} />{f.name}
                  </button>
                  <button aria-label={'Edit folder ' + f.name} onClick={() => setEditingFolder(f)} style={{ background: 'none', border: 0, padding: '4px 8px 4px 2px', color: 'inherit', opacity: .6 }}><Pencil size={10} /></button>
                </span>
              ))}
              <button className="chip" style={{ borderStyle: 'dashed' }} onClick={() => setEditingFolder({ name: '', color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length] })}><Plus size={12} /> Folder</button>
            </div>
            <div className="row between small muted">
              <span>{list.length} note{list.length === 1 ? '' : 's'}</span>
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} style={{ background: 'var(--chip)', border: 0, borderRadius: 8, padding: '4px 6px', fontSize: 12 }}>
                {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div className="row mobile-flex"><SyncPill /><SyncButton /></div>
          </div>
          <div className="note-list-items">
            {list.length === 0 && <div className="empty">{q ? 'No matches' : filter === 'trash' ? 'Trash is empty' : 'No notes here yet'}</div>}
            {list.map((n) => (
              <button key={n.id} className={'note-item' + (open?.id === n.id ? ' active' : '')} onClick={() => openNote(n.id)}>
                <div className="t">{n.pinned && <Pin size={13} color="var(--blue-text)" />}<span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title || 'Untitled'}</span>
                  {n.source?.endsWith('.md') && <FileText size={13} color="var(--amber-text)" />}<span className="small muted" style={{ fontWeight: 400 }}>{timeAgo(n.updatedAt)}</span></div>
                <div className="p">{n.text || 'Empty note'}</div>
                {(n.tags?.length > 0 || n.folderId) && <div className="small tag" style={{ marginTop: 6 }}>{[data.folders[n.folderId]?.name, ...(n.tags || [])].filter(Boolean).join(' · ')}</div>}
              </button>
            ))}
          </div>
        </div>
      )}

      {open ? (
        <Editor key={open.id} note={open} go={(r) => go({ filter, value, ...r })} focus={focus} setFocus={setFocus} collapsed={collapsed} toggleCollapse={toggleCollapse} />
      ) : grid ? (
        <div className="main">
          <header className="topbar">
            <button className="icon-btn mobile-only" onClick={openMenu} aria-label="Open menu"><Menu size={19} /></button>
            <h1 className="display" style={{ fontSize: 22, flex: '1 1 160px' }}>{title}</h1>
            <label className="search"><Search size={15} /><input placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" /></label>
            <button className="icon-btn" aria-label="List view" onClick={() => setGrid(false)}><ListIcon size={17} /></button>
            <SyncPill /><SyncButton /><ThemeButton />
            {filter !== 'trash' && <button className="btn primary" onClick={newNote}><Plus size={15} /> New</button>}
          </header>
          <div className="content">
            <div className="note-grid">
              {list.map((n) => (
                <button key={n.id} className="note-card" onClick={() => { setGrid(false); openNote(n.id) }}>
                  <div className="row between" style={{ width: '100%' }}><b style={{ fontSize: 16 }}>{n.pinned && <Pin size={13} color="var(--blue-text)" />} {n.title || 'Untitled'}</b><span className="small muted">{timeAgo(n.updatedAt)}</span></div>
                  <div className="muted" style={{ fontSize: 13, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.text || 'Empty note'}</div>
                  <div className="small tag" style={{ marginTop: 'auto' }}>{(n.tags || []).join(' · ')}</div>
                </button>
              ))}
            </div>
            {list.length === 0 && <div className="empty">Nothing here yet</div>}
          </div>
        </div>
      ) : (
        <div className="editor-wrap">
          <header className="topbar" style={{ justifyContent: 'flex-end' }}><SyncPill /><SyncButton /><ThemeButton /></header>
          <div className="empty" style={{ margin: 'auto' }}>
            <FileText size={36} style={{ opacity: .5 }} /><p>Select a note or create a new one.</p>
            {filter !== 'trash' && <button className="btn primary" onClick={newNote}><Plus size={15} /> New note</button>}
          </div>
        </div>
      )}
      {editingFolder && <FolderModal folder={editingFolder} close={() => setEditingFolder(null)} />}
    </div>
  )
}

const stripHtml = (h = '') => h.replace(/<[^>]+>/g, ' ')
