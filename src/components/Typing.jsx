import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Menu, RotateCcw, Keyboard, Trophy, Timer, Target, Zap } from 'lucide-react'
import { useStore, wordsInRange, shuffle } from '../store'
import { SyncPill, ThemeButton } from './Topbar'

// Lessons are built from YOUR content: word bank words, meanings, example sentences, or a note.
const SOURCES = [
  ['words', 'My words'],
  ['meanings', 'Word + meaning'],
  ['note', 'From a note'],
  ['custom', 'Paste text'],
]
const RANGES = [['week', 'This week'], ['month', 'This month'], ['all', 'All words'], ['due', 'Due']]
const LENGTHS = [['15', '15 s'], ['30', '30 s'], ['60', '60 s'], ['120', '2 min'], ['text', 'Full text']]

const ROWS = [
  ['`1234567890-=', '~!@#$%^&*()_+'],
  ['qwertyuiop[]\\', 'QWERTYUIOP{}|'],
  ["asdfghjkl;'", 'ASDFGHJKL:"'],
  ['zxcvbnm,./', 'ZXCVBNM<>?'],
]
const FINGER = { // home-row finger colour hints
  '`1qaz': 0, '2wsx': 1, '3edc': 2, '45rtfgvb': 3, '67yuhjnm': 4, '8ik,': 5, '9ol.': 6, "0-=p[]\\;'/": 7,
}
const FINGER_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#10B981', '#06B6D4', '#3B82F6', '#64748B', '#0F766E']
const fingerOf = (ch) => { const c = ch.toLowerCase(); for (const [k, v] of Object.entries(FINGER)) if (k.includes(c)) return v; return -1 }

export default function Typing({ openMenu }) {
  const { data, actions } = useStore()
  const [source, setSource] = useState('words')
  const [range, setRange] = useState('all')
  const [length, setLength] = useState('60')
  const [noteId, setNoteId] = useState('')
  const [custom, setCustom] = useState('')
  const [seed, setSeed] = useState(0)
  const [showKb, setShowKb] = useState(true)

  const notes = Object.values(data.notes).filter((n) => !n.trashed && (n.text || n.html)).sort((a, b) => b.updatedAt - a.updatedAt)

  const target = useMemo(() => {
    const words = wordsInRange(data.words, range)
    const timed = length !== 'text'
    const fill = (parts, sep = ' ') => { // repeat shuffled material until long enough for a timed test
      if (!parts.length) return ''
      let out = []; let len = 0
      while (len < (timed ? 1200 : 400) && out.length < 2000) { const p = shuffle(parts); out.push(...p); len += p.join(sep).length; if (!timed) break }
      return out.join(sep)
    }
    let t = ''
    if (source === 'words') t = fill(words.map((w) => w.word))
    if (source === 'meanings') t = fill(words.map((w) => `${w.word}: ${w.meaning}.`))
    if (source === 'examples') t = fill(words.map((w) => w.example).filter(Boolean))
    if (source === 'note') {
      const n = data.notes[noteId] || notes[0]
      const tmp = document.createElement('div'); tmp.innerHTML = n?.html || ''
      t = (n ? (n.title ? n.title + '. ' : '') : '') + (tmp.innerText || n?.text || '')
    }
    if (source === 'custom') t = custom
    return clean(t)
  }, [source, range, length, noteId, custom, seed]) // eslint-disable-line

  return (
    <div className="typing-app" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
      <header className="topbar">
        <button className="icon-btn mobile-only" onClick={openMenu} aria-label="Open menu"><Menu size={20} /></button>
        <h1 className="display" style={{ fontSize: 22, flex: '1 1 160px', color: 'var(--orange-text)' }}><Keyboard size={20} style={{ verticalAlign: -3 }} /> Typing practice</h1>
        <SyncPill /><ThemeButton />
      </header>
      <div className="content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end', padding: 16 }}>
          <Seg label="Text from" value={source} set={setSource} items={SOURCES} />
          {['words', 'meanings'].includes(source) && <Seg label="Words" value={range} set={setRange} items={RANGES} />}
          {source === 'note' && (
            <label className="field" style={{ minWidth: 220 }}>Note
              <select className="input" value={noteId || notes[0]?.id || ''} onChange={(e) => setNoteId(e.target.value)}>
                {notes.map((n) => <option key={n.id} value={n.id}>{n.title || 'Untitled'}</option>)}
              </select>
            </label>
          )}
          <Seg label="Length" value={length} set={setLength} items={LENGTHS} />
          <label className="row small" style={{ marginLeft: 'auto', cursor: 'pointer' }}><input type="checkbox" checked={showKb} onChange={(e) => setShowKb(e.target.checked)} /> Keyboard guide</label>
        </div>
        {source === 'custom' && (
          <textarea className="input" rows={3} placeholder="Paste a paragraph from your book, a list of words, anything…" value={custom} onChange={(e) => setCustom(e.target.value)} />
        )}

        {target ? (
          <Test key={target + length} target={target} seconds={length === 'text' ? 0 : +length} showKb={showKb}
            again={() => setSeed((s) => s + 1)} meta={{ source, range, length }} save={actions.logTyping} />
        ) : (
          <div className="card empty">
            {source === 'custom' ? 'Paste some text above to start.' : source === 'note' ? 'Write a note first.' : 'No words in this set yet — add some in the word bank.'}
          </div>
        )}

        <History sessions={data.meta.typing?.sessions || []} />
      </div>
    </div>
  )
}

function Test({ target, seconds, showKb, again, meta, save }) {
  const [typed, setTyped] = useState('')
  const [startAt, setStartAt] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [done, setDone] = useState(false)
  const [errors, setErrors] = useState(0) // every wrong keystroke, even if fixed later
  const [keys, setKeys] = useState(0) // every forward keystroke
  const [missKeys, setMissKeys] = useState({})
  const [focused, setFocused] = useState(true)
  const input = useRef(null)
  const box = useRef(null)

  const elapsed = startAt ? ((done ? done : now) - startAt) / 1000 : 0
  const left = seconds ? Math.max(0, seconds - elapsed) : null
  const correctChars = useMemo(() => { let c = 0; for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) c++; return c }, [typed, target])
  const minutes = Math.max(elapsed, 1) / 60
  const wpm = startAt ? Math.round(correctChars / 5 / minutes) : 0
  const raw = startAt ? Math.round(typed.length / 5 / minutes) : 0
  const acc = keys ? Math.max(0, Math.round((100 * (keys - errors)) / keys)) : 100

  const finish = useCallback(() => {
    setDone(Date.now())
  }, [])
  useEffect(() => {
    if (!startAt || done) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [startAt, done])
  useEffect(() => { if (seconds && left === 0 && startAt && !done) finish() }, [left, seconds, startAt, done, finish])
  useEffect(() => { if (done) save({ ...meta, wpm, raw, acc, errors, seconds: Math.round(elapsed), chars: typed.length }) }, [done]) // eslint-disable-line
  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => { box.current?.querySelector('.caret')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [typed.length])

  const onChange = (e) => {
    if (done) return
    const v = e.target.value
    if (!startAt && v.length) { setStartAt(Date.now()); setNow(Date.now()) }
    if (v.length > typed.length) { // new characters
      setKeys((k) => k + v.length - typed.length)
      for (let i = typed.length; i < v.length; i++) if (v[i] !== target[i]) { setErrors((x) => x + 1); if (target[i]) setMissKeys((m) => ({ ...m, [target[i]]: (m[target[i]] || 0) + 1 })) }
    }
    const nv = v.slice(0, target.length)
    setTyped(nv)
    if (nv.length >= target.length) finish()
  }
  const restart = () => { setTyped(''); setStartAt(null); setDone(false); setErrors(0); setKeys(0); setMissKeys({}); input.current?.focus() }

  if (done) {
    const worst = Object.entries(missKeys).sort((a, b) => b[1] - a[1]).slice(0, 6)
    return (
      <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, padding: 32 }}>
        <Trophy size={40} color="var(--orange-text)" />
        <div className="grid g4" style={{ width: '100%', maxWidth: 720 }}>
          <Big icon={Zap} label="WPM" value={wpm} />
          <Big icon={Target} label="Accuracy" value={acc + '%'} />
          <Big icon={Keyboard} label="Raw WPM" value={raw} />
          <Big icon={Timer} label="Time" value={Math.round(elapsed) + 's'} />
        </div>
        <div className="small muted">{typed.length} characters · {errors} mistakes{worst.length > 0 && <> · trickiest keys: {worst.map(([k, n]) => <kbd key={k} className="kbd-mini">{k === ' ' ? 'space' : k} ×{n}</kbd>)}</>}</div>
        <div className="row">
          <button className="btn" onClick={restart}><RotateCcw size={15} /> Same text</button>
          <button className="btn orange" onClick={again} autoFocus>New text</button>
        </div>
      </div>
    )
  }

  const next = target[typed.length] || ''
  // render words so lines wrap at spaces
  const chunks = []
  let i = 0
  for (const w of target.split(/(?<= )/)) { chunks.push({ w, start: i }); i += w.length }

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 24 }} onClick={() => input.current?.focus()}>
      <div className="row between small" style={{ fontWeight: 600 }}>
        <span style={{ color: 'var(--orange-text)', fontSize: 20 }} className="display">{seconds ? Math.ceil(left) + 's' : Math.round(elapsed) + 's'}</span>
        <span className="row" style={{ gap: 18 }}><span>{wpm} <span className="muted">wpm</span></span><span>{acc}% <span className="muted">accuracy</span></span>
          <button className="icon-btn sm" aria-label="Restart" title="Restart (Esc)" onClick={restart}><RotateCcw size={14} /></button></span>
      </div>
      {!seconds && <div className="progress" style={{ background: 'var(--line)' }}><div style={{ width: (typed.length / target.length) * 100 + '%', background: 'var(--orange)' }} /></div>}

      <div ref={box} className={'type-text' + (focused ? '' : ' blurred')} aria-hidden="true">
        {chunks.map(({ w, start }) => (
          <span key={start} className="type-word">
            {[...w].map((ch, k) => {
              const idx = start + k
              const t = typed[idx]
              const cls = idx === typed.length ? 'caret' : t === undefined ? '' : t === ch ? 'ok' : 'bad'
              return <span key={k} className={cls}>{ch === ' ' && cls === 'bad' ? '·' : ch}</span>
            })}
          </span>
        ))}
      </div>
      {!focused && <div className="small" style={{ textAlign: 'center', color: 'var(--orange-text)' }}>Click here to keep typing</div>}
      <textarea ref={input} value={typed} onChange={onChange} aria-label="Type the text shown"
        onKeyDown={(e) => { if (e.key === 'Escape') restart(); if (e.key === 'Tab') { e.preventDefault(); restart() } }}
        onPaste={(e) => e.preventDefault()} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 1, height: 1 }} />
      {!startAt && <div className="small muted" style={{ textAlign: 'center' }}>Start typing to begin · Esc or Tab restarts · backspace to fix mistakes</div>}
      {showKb && <KeyboardGuide next={next} />}
    </div>
  )
}

function KeyboardGuide({ next }) {
  const shift = next && next !== next.toLowerCase() || '~!@#$%^&*()_+{}|:"<>?'.includes(next)
  return (
    <div className="kb" aria-hidden="true">
      {ROWS.map(([lo, hi], r) => (
        <div key={r} className="kb-row" style={{ paddingLeft: r * 18 }}>
          {r === 3 && <span className={'key wide' + (shift ? ' next' : '')}>Shift</span>}
          {[...lo].map((k, j) => {
            const on = next && (next === k || next === hi[j])
            const f = fingerOf(k)
            return <span key={k} className={'key' + (on ? ' next' : '')} style={{ borderBottomColor: f >= 0 ? FINGER_COLORS[f] : 'var(--line)' }}>{hi[j] !== k.toUpperCase() ? <><small>{hi[j]}</small>{k}</> : k.toUpperCase()}</span>
          })}
          {r === 3 && <span className={'key wide' + (shift ? ' next' : '')}>Shift</span>}
        </div>
      ))}
      <div className="kb-row" style={{ justifyContent: 'center' }}><span className={'key space' + (next === ' ' ? ' next' : '')}>space</span></div>
    </div>
  )
}

function History({ sessions }) {
  if (!sessions.length) return null
  const last = sessions.slice(-12)
  const best = Math.max(...sessions.map((s) => s.wpm))
  const avg = Math.round(last.reduce((a, s) => a + s.wpm, 0) / last.length)
  const maxW = Math.max(10, ...last.map((s) => s.wpm))
  return (
    <div className="grid g3">
      <div className="card"><div className="stat-label">Best speed</div><div className="stat-value" style={{ color: 'var(--orange-text)' }}>{best} wpm</div><div className="small muted">{sessions.length} tests total</div></div>
      <div className="card"><div className="stat-label">Recent average</div><div className="stat-value" style={{ color: 'var(--orange-text)' }}>{avg} wpm</div><div className="small muted">Last {last.length} tests · {Math.round(last.reduce((a, s) => a + s.acc, 0) / last.length)}% accuracy</div></div>
      <div className="card">
        <div className="stat-label" style={{ marginBottom: 10 }}>Progress</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 70 }}>
          {last.map((s, k) => <div key={k} title={`${s.wpm} wpm · ${s.acc}%`} style={{ flex: 1, height: Math.max(6, (s.wpm / maxW) * 100) + '%', borderRadius: 4, background: 'var(--orange)' }} />)}
        </div>
      </div>
    </div>
  )
}

function Seg({ label, value, set, items }) {
  return (
    <div className="field">{label}
      <div className="seg-o">{items.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => set(k)}>{l}</button>)}</div>
    </div>
  )
}
const Big = ({ icon: I, label, value }) => (
  <div style={{ textAlign: 'center' }}><div className="small muted"><I size={13} style={{ verticalAlign: -2 }} /> {label}</div><div className="display" style={{ fontSize: 38, color: 'var(--orange-text)' }}>{value}</div></div>
)
// normalise curly quotes/dashes etc. so every character can be typed on a normal keyboard
const clean = (t) => (t || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
  .replace(/[^\x20-\x7E\n]/g, '').replace(/\s+/g, ' ').trim()
