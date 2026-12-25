import { useMemo, useState } from 'react'
import { Search, FileText, BookA, Tag, Folder, Plus } from 'lucide-react'
import { useStore } from '../store'

// Ctrl+K: search everything (notes, words, tags, folders) + quick actions.
export default function Palette({ go, close }) {
  const { data, actions } = useStore()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)

  const results = useMemo(() => {
    const t = q.toLowerCase().trim()
    const has = (s) => !t || (s || '').toLowerCase().includes(t)
    const r = []
    if (t) r.push({ icon: Plus, label: `New note “${q}”`, run: () => go({ view: 'notes', note: actions.createNote({ title: q }) }) })
    Object.values(data.notes).filter((n) => !n.trashed && (has(n.title) || has(n.text) || has(n.html?.replace(/<[^>]+>/g, ' ')))).slice(0, 8)
      .forEach((n) => r.push({ icon: FileText, label: n.title || 'Untitled', sub: n.text?.slice(0, 80), run: () => go({ view: 'notes', note: n.id }) }))
    Object.values(data.words).filter((w) => has(w.word) || has(w.meaning)).slice(0, 6)
      .forEach((w) => r.push({ icon: BookA, label: w.word, sub: w.meaning, color: 'var(--cyan-text)', run: () => go({ view: 'words' }) }))
    Object.values(data.folders).filter((f) => has(f.name)).slice(0, 4).forEach((f) => r.push({ icon: Folder, label: f.name, sub: 'Folder', run: () => go({ view: 'notes', filter: 'folder', value: f.id }) }))
    const tags = new Set(); Object.values(data.notes).forEach((n) => (n.tags || []).forEach((x) => tags.add(x)))
    ;[...tags].filter((x) => has(x)).slice(0, 4).forEach((x) => r.push({ icon: Tag, label: x, sub: 'Tag', run: () => go({ view: 'notes', filter: 'tag', value: x }) }))
    return r
  }, [q, data]) // eslint-disable-line

  const run = (r) => { r.run(); close() }
  return (
    <div className="modal-back" style={{ alignItems: 'start', paddingTop: '12vh' }} onClick={close}>
      <div className="modal" style={{ width: 'min(620px,100%)', padding: 0, gap: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Search">
        <div className="row" style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
          <Search size={18} className="muted" />
          <input autoFocus placeholder="Search notes, words, folders and tags" value={q} aria-label="Search"
            onChange={(e) => { setQ(e.target.value); setSel(0) }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close()
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
              if (e.key === 'Enter' && results[sel]) run(results[sel])
            }}
            style={{ flex: 1, background: 'none', border: 0, outline: 0, fontSize: 16 }} />
          <kbd className="small muted">Esc</kbd>
        </div>
        <div style={{ maxHeight: '55vh', overflowY: 'auto', padding: 6 }}>
          {results.length === 0 && <div className="empty">Nothing found</div>}
          {results.map((r, i) => (
            <button key={i} className={'nav-item' + (i === sel ? ' active' : '')} onMouseEnter={() => setSel(i)} onClick={() => run(r)} style={{ alignItems: 'flex-start' }}>
              <r.icon size={16} color={r.color} style={{ marginTop: 2, flexShrink: 0 }} />
              <span style={{ minWidth: 0 }}><span style={{ color: 'var(--fg)' }}>{r.label}</span>{r.sub && <span className="small muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</span>}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
