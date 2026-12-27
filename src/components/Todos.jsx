import { useMemo, useRef, useState } from 'react'
import { Plus, Check, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { useStore, timeAgo } from '../store'
import Topbar from './Topbar'

// Same colours as the phone widget's rings.
const RING = ['#4A9BFF', '#34D399', '#FBBF24', '#22D3EE', '#FB923C', '#F87171']

export default function Todos({ openMenu, openPalette }) {
  const { data, actions } = useStore()
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(null)
  const [showDone, setShowDone] = useState(false)
  const input = useRef(null)

  const all = Object.values(data.todos || {})
  const open = useMemo(() => all.filter((t) => !t.done).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [all])
  const done = useMemo(() => all.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)), [all])

  const add = () => { if (!text.trim()) return; actions.addTodo(text); setText(''); input.current?.focus() }

  const Row = ({ t, i }) => {
    const c = RING[i % RING.length]
    return (
      <div className={'todo-row' + (t.done ? ' done' : '')}>
        <button className="todo-ring" style={{ borderColor: c, background: t.done ? c : 'transparent' }} aria-label={t.done ? 'Mark as not done' : 'Mark as done'}
          onClick={() => actions.setTodo(t, { done: !t.done })}>{t.done && <Check size={13} color="#fff" strokeWidth={3} />}</button>
        {editing === t.id ? (
          <input className="input todo-edit" autoFocus defaultValue={t.text}
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.text) actions.setTodo(t, { text: v }); setEditing(null) }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(null) }} />
        ) : (
          <span className="todo-text" onDoubleClick={() => !t.done && setEditing(t.id)} title={t.done ? '' : 'Double-click to edit'}>{t.text}</span>
        )}
        <span className="small muted todo-time">{timeAgo(t.done ? t.doneAt : t.createdAt)}</span>
        <button className="icon-btn sm todo-del" aria-label="Delete to-do" onClick={() => actions.deleteTodo(t.id)}><Trash2 size={15} /></button>
      </div>
    )
  }

  return (
    <>
      <Topbar title={<div><h1 className="display" style={{ fontSize: 22 }}><span style={{ color: 'var(--orange)' }}>●</span> To-dos</h1>
        <div className="small muted">{open.length} to-do{open.length === 1 ? '' : 's'} · {done.length} completed · synced with the phone widget</div></div>}
        openMenu={openMenu} openPalette={openPalette} />
      <div className="content"><div className="todo-wrap">
        <div className="todo-add">
          <input ref={input} className="input" placeholder="New to-do" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} autoFocus />
          <button className="btn orange" onClick={add} disabled={!text.trim()}><Plus size={16} /> Add</button>
        </div>

        {open.length === 0 && <div className="empty" style={{ padding: 40 }}>Nothing to do. Add your first to-do above.</div>}
        <div className="todo-list">{open.map((t, i) => <Row key={t.id} t={t} i={i} />)}</div>

        {done.length > 0 && (
          <>
            <div className="row between" style={{ marginTop: 20 }}>
              <button className="btn ghost" onClick={() => setShowDone((s) => !s)}>{showDone ? <ChevronDown size={16} /> : <ChevronRight size={16} />} Completed ({done.length})</button>
              {showDone && <button className="btn ghost" onClick={() => confirm('Delete all completed to-dos?') && actions.clearDoneTodos(data.todos)}>Clear completed</button>}
            </div>
            {showDone && <div className="todo-list">{done.map((t, i) => <Row key={t.id} t={t} i={i} />)}</div>}
          </>
        )}
      </div></div>
    </>
  )
}
