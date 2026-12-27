import { useEffect, useMemo, useRef, useState } from 'react'
import { Menu, RotateCcw, Shuffle, Trophy, ArrowRight, Bell } from 'lucide-react'
import { useStore, wordsInRange, shuffle } from '../store'
import { SyncPill, ThemeButton } from './Topbar'

const MODES = [['cards', 'Flashcards'], ['mcq', 'Multiple choice'], ['quiz', 'Typed quiz']]
const RANGES = [['week', 'Weekly'], ['month', 'Monthly'], ['all', 'All'], ['due', 'Due']]

export default function Practice({ route, go, openMenu }) {
  const { data, actions, settings } = useStore()
  const mode = MODES.some(([m]) => m === route.filter) ? route.filter : 'cards'
  const range = RANGES.some(([r]) => r === route.value) ? route.value : 'week'
  const [direction, setDirection] = useState('word') // show word → meaning, or meaning → word
  const [session, setSession] = useState(0)
  const wordCount = Object.keys(data.words).length
  // re-deal only when the set/session/word count changes, not after every answer
  const pool = useMemo(() => wordsInRange(data.words, range), [range, session, wordCount]) // eslint-disable-line
  const deck = useMemo(() => {
    const l = shuffle(pool)
    return mode === 'cards' ? l : l.slice(0, settings.reminderCount || 15)
  }, [pool, mode]) // eslint-disable-line
  const [i, setI] = useState(0)
  const [right, setRight] = useState(0)
  const [answered, setAnswered] = useState(null)
  const [flipped, setFlipped] = useState(false)
  const [typed, setTyped] = useState('')
  const [missed, setMissed] = useState([])
  const [picked, setPicked] = useState(null)
  const nextLock = useRef(-1)
  const set = (r) => go({ view: 'practice', filter: r.mode ?? mode, value: r.range ?? range })

  useEffect(() => { setI(0); setRight(0); setAnswered(null); setFlipped(false); setTyped(''); setMissed([]); setPicked(null); nextLock.current = -1 }, [deck])

  const cur = deck[i]
  const perScreen = mode === 'cards' ? Math.max(1, settings.cardsPerScreen || 4) : 1
  const done = deck.length > 0 && i >= deck.length
  const allWords = Object.values(data.words)

  const options = useMemo(() => {
    if (!cur || mode !== 'mcq') return []
    const key = direction === 'word' ? 'meaning' : 'word'
    const others = shuffle(allWords.filter((w) => w.id !== cur.id && w[key] !== cur[key])).slice(0, 3).map((w) => w[key])
    return shuffle([cur[key], ...others])
  }, [cur, mode, direction]) // eslint-disable-line

  const answer = (ok) => {
    if (answered !== null) return
    actions.answerWord(cur, ok)
    setAnswered(ok); if (ok) setRight((r) => r + 1); else setMissed((m) => [...m, cur])
  }
  const next = (extra = 0) => {
    if (nextLock.current === i) return
    nextLock.current = i
    const n = i + 1
    setI(n); setAnswered(null); setFlipped(false); setTyped(''); setPicked(null)
    if (n >= deck.length) actions.logSession({ mode, range, total: deck.length, right: right + extra })
  }
  const restart = () => setSession((s) => s + 1)

  const prompt = cur ? (direction === 'word' ? cur.word : cur.meaning) : ''
  const solution = cur ? (direction === 'word' ? cur.meaning : cur.word) : ''

  return (
    <div className="quiz practice" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
      <header className="topbar practice-head" style={{ borderColor: 'var(--quiz-line)' }}>
        <button className="icon-btn mobile-only" onClick={openMenu} aria-label="Open menu"><Menu size={20} /></button>
        <h1 className="display" style={{ fontSize: 22, flex: '1 1 140px', color: 'var(--green-text)' }}>Practice</h1>
        <button className="icon-btn mobile-only" onClick={() => setDirection(direction === 'word' ? 'meaning' : 'word')} aria-label="Swap question direction" title={direction === 'word' ? 'Word → meaning' : 'Meaning → word'}><Shuffle size={18} /></button>
        <div className="practice-controls">
        <div className="seg" role="tablist" aria-label="Mode">{MODES.map(([m, l]) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => set({ mode: m })}>{l}</button>)}</div>
        <div className="seg" aria-label="Word set">{RANGES.map(([r, l]) => <button key={r} className={range === r ? 'on' : ''} onClick={() => set({ range: r })}>{l}</button>)}</div>
        {mode === 'cards' && (
          <select className="btn hide-mobile" aria-label="Cards per screen" value={settings.cardsPerScreen} onChange={(e) => actions.setSettings({ cardsPerScreen: +e.target.value })}>
            {[1, 2, 4, 6, 8, 9, 12].map((n) => <option key={n} value={n}>{n} per screen</option>)}
          </select>
        )}
        <button className="btn hide-mobile" onClick={() => setDirection(direction === 'word' ? 'meaning' : 'word')} title="Swap question direction"><Shuffle size={15} /> {direction === 'word' ? 'Word → meaning' : 'Meaning → word'}</button>
        </div>
        <SyncPill /><ThemeButton />
      </header>

      <div className="content practice-body" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <section className="card practice-card" style={{ flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: 32, borderRadius: 24 }}>
          {deck.length === 0 ? (
            <div className="empty">
              <p>No words in this set{range === 'due' ? ' are due — nice work!' : '.'}</p>
              {allWords.length < 4 && mode === 'mcq' && <p className="small">Multiple choice needs at least 4 words.</p>}
              <button className="btn green" onClick={() => go({ view: 'words' })}>Add words</button>
            </div>
          ) : done ? (
            <div className="empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <Trophy size={44} color="var(--green-text)" />
              <h2 className="display" style={{ fontSize: 30, color: 'var(--fg)' }}>{mode === 'cards' ? 'Deck complete' : `${right} / ${deck.length}`}</h2>
              <p>{mode === 'cards' ? `You knew ${right} of ${deck.length}.` : `${Math.round((100 * right) / deck.length)}% correct`}</p>
              {missed.length > 0 && <div className="small" style={{ maxWidth: 420, lineHeight: 1.7 }}>To review: {missed.map((w) => <b key={w.id} style={{ color: 'var(--fg)' }}>{w.word} </b>)}</div>}
              <button className="btn green" onClick={restart}><RotateCcw size={15} /> Play again</button>
            </div>
          ) : (
            <>
              <div className="row between small" style={{ width: '100%', maxWidth: perScreen > 1 ? 1100 : 640, color: 'var(--green-text)' }}>
                <span>{RANGES.find(([r]) => r === range)[1]} words · {perScreen > 1 ? `${i + 1}–${Math.min(i + perScreen, deck.length)}` : i + 1} of {deck.length}</span><span>Score {right}</span>
              </div>
              <div className="progress" style={{ maxWidth: perScreen > 1 ? 1100 : 640 }}><div style={{ width: (Math.min(i + perScreen, deck.length) / deck.length) * 100 + '%' }} /></div>

              {mode === 'cards' && (
                <CardGrid key={i + '-' + session} cards={deck.slice(i, i + perScreen)} direction={direction} perScreen={perScreen}
                  answer={actions.answerWord}
                  done={(rightN, missedList) => {
                    const n = i + perScreen
                    setRight((r) => r + rightN); setMissed((m) => [...m, ...missedList]); setI(n)
                    if (n >= deck.length) actions.logSession({ mode, range, total: deck.length, right: right + rightN })
                  }} />
              )}

              {mode === 'mcq' && (
                <>
                  <div style={{ textAlign: 'center', padding: '12px 0' }}>
                    <div className="small" style={{ color: 'var(--green-text)', marginBottom: 8 }}>{direction === 'word' ? 'What does this word mean?' : 'Which word means this?'}</div>
                    <div className="display q-prompt" style={{ fontSize: prompt.length > 40 ? 26 : 42 }}>{prompt}</div>
                  </div>
                  <div className="grid g2" style={{ width: '100%', maxWidth: 680, gap: 12 }}>
                    {options.map((o, k) => {
                      const isRight = o === solution
                      const cls = answered === null ? '' : isRight ? ' right' : picked === k ? ' wrong' : ''
                      return <button key={k} className={'opt' + cls} disabled={answered !== null} onClick={() => { setPicked(k); answer(isRight); if (isRight) setTimeout(() => next(1), 700) }}><b style={{ color: 'var(--green-text)', marginRight: 8 }}>{'ABCD'[k]}</b>{o}</button>
                    })}
                  </div>
                  {answered !== null && <button className="btn green" onClick={() => next()} autoFocus>{answered ? 'Correct!' : 'Not quite'} — next <ArrowRight size={15} /></button>}
                </>
              )}

              {mode === 'quiz' && (
                <form style={{ width: '100%', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}
                  onSubmit={(e) => { e.preventDefault(); if (answered === null) answer(similar(typed, solution)); else next() }}>
                  <div style={{ textAlign: 'center', padding: '12px 0' }}>
                    <div className="small" style={{ color: 'var(--green-text)', marginBottom: 8 }}>{direction === 'word' ? 'Type the meaning of' : 'Type the word that means'}</div>
                    <div className="display q-prompt" style={{ fontSize: prompt.length > 40 ? 26 : 38 }}>{direction === 'word' ? prompt : `“${prompt}”`}</div>
                  </div>
                  <label className="field" style={{ width: '100%' }}>Your answer
                    <input className="input" autoFocus value={typed} readOnly={answered !== null} onChange={(e) => setTyped(e.target.value)} style={{ padding: 16, fontSize: 18, borderColor: answered === null ? 'var(--green)' : answered ? 'var(--green)' : 'var(--red)' }} />
                  </label>
                  {answered !== null && <div style={{ color: answered ? 'var(--green-text)' : 'var(--red)' }}>{answered ? 'Correct!' : <>Answer: <b>{solution}</b></>}</div>}
                  <div className="row">
                    {answered === null && <button type="button" className="btn" onClick={() => answer(false)}>I don’t know</button>}
                    <button className="btn green">{answered === null ? 'Check' : 'Next'} <ArrowRight size={15} /></button>
                    {answered === false && <button type="button" className="btn" onClick={() => { setRight((r) => r + 1); setMissed((m) => m.filter((w) => w.id !== cur.id)); actions.answerWord(cur, true); next(1) }}>I was right</button>}
                  </div>
                </form>
              )}
            </>
          )}
        </section>

        <aside className="hide-mobile" style={{ flex: '1 1 280px', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h2 style={{ fontSize: 15, marginBottom: 10 }}>Tricky words</h2>
            {allWords.filter((w) => (w.wrong || 0) > 0).sort((a, b) => (b.wrong - (b.correct || 0)) - (a.wrong - (a.correct || 0))).slice(0, 6).map((w) => (
              <div key={w.id} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--quiz-line)' }}><b>{w.word}</b><span className="muted">{w.wrong}× missed</span></div>
            ))}
            {!allWords.some((w) => w.wrong) && <div className="small muted">None yet.</div>}
          </div>
        </aside>
      </div>
    </div>
  )
}

const COLS = { 1: 1, 2: 2, 3: 3, 4: 2, 6: 3, 8: 4, 9: 3, 12: 4 }
function CardGrid({ cards, direction, perScreen, answer, done }) {
  const [flipped, setFlipped] = useState({})
  const [result, setResult] = useState({}) // id -> true (got it) / false (again)
  const allFlipped = cards.every((c) => flipped[c.id])
  const mark = (c, ok) => { if (result[c.id] !== undefined) return; answer(c, ok); setResult((r) => ({ ...r, [c.id]: ok })) }
  const finish = () => done(cards.filter((c) => result[c.id] === true).length, cards.filter((c) => result[c.id] === false))
  const allMarked = cards.every((c) => result[c.id] !== undefined)
  const cols = Math.min(COLS[perScreen] || Math.ceil(Math.sqrt(perScreen)), cards.length)
  const h = perScreen === 1 ? 340 : perScreen <= 4 ? 230 : perScreen <= 9 ? 190 : 165
  const big = perScreen === 1 ? 44 : perScreen <= 4 ? 30 : 22
  return (
    <>
      <div className="card-grid" style={{ '--rows': Math.ceil(cards.length / 2), gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: perScreen === 1 ? 640 : 1100 }}>
        {cards.map((c) => {
          const front = direction === 'word' ? c.word : c.meaning
          const back = direction === 'word' ? c.meaning : c.word
          const r = result[c.id]
          return (
            <div key={c.id} className={'mini-card' + (r === true ? ' is-right' : r === false ? ' is-wrong' : '')}>
              <button className={'flashcard' + (flipped[c.id] ? ' flipped' : '')} style={{ height: h, maxWidth: 'none' }} onClick={() => setFlipped((f) => ({ ...f, [c.id]: !f[c.id] }))} aria-label={'Flip card ' + front}>
                <div className="flashcard-inner">
                  <div className="face"><span className="small" style={{ letterSpacing: '.1em', color: 'var(--green-text)' }}>{direction === 'word' ? 'WORD' : 'MEANING'}</span><span className="big" style={{ fontSize: front.length > 30 ? big * 0.7 : big }}>{front}</span></div>
                  <div className="face back"><span className="small" style={{ letterSpacing: '.1em', color: 'var(--green-text)' }}>{direction === 'word' ? 'MEANING' : 'WORD'}</span><span className="big" style={{ fontSize: back.length > 30 ? big * 0.7 : big }}>{back}</span></div>
                </div>
              </button>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn sm-btn" style={{ color: 'var(--red)', borderColor: r === false ? 'var(--red)' : undefined }} disabled={r !== undefined} onClick={() => mark(c, false)}>Again</button>
                <button className="btn sm-btn" style={r === true ? { background: 'var(--green)', color: '#052E1F', borderColor: 'var(--green)' } : { color: 'var(--green-text)' }} disabled={r !== undefined} onClick={() => mark(c, true)}>Got it</button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="row card-actions">
        {perScreen > 1 && <button className="btn" onClick={() => setFlipped(Object.fromEntries(cards.map((c) => [c.id, !allFlipped])))}>{allFlipped ? 'Hide all' : 'Flip all'}</button>}
        <button className={'btn' + (allMarked ? ' green' : '')} onClick={finish}>{allMarked ? 'Next set' : 'Skip to next set'} <ArrowRight size={15} /></button>
      </div>
      <Keys onSpace={() => setFlipped(Object.fromEntries(cards.map((c) => [c.id, !allFlipped])))} />
    </>
  )
}

function Keys({ onSpace }) {
  useEffect(() => {
    const h = (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); onSpace() } }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [onSpace])
  return null
}

export function ReminderCard() {
  const { settings, actions } = useStore()
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row between"><h2 style={{ fontSize: 15 }}><Bell size={15} style={{ verticalAlign: -2 }} /> Quiz reminder</h2>
        <label className="row small"><input type="checkbox" checked={settings.reminderOn} onChange={(e) => actions.setSettings({ reminderOn: e.target.checked })} /> On</label></div>
      <label className="field">Daily at<input className="input" type="time" value={settings.reminderTime} onChange={(e) => actions.setSettings({ reminderTime: e.target.value })} /></label>
      <label className="field">Word set
        <select className="input" value={settings.reminderSet} onChange={(e) => actions.setSettings({ reminderSet: e.target.value })}>
          <option value="due">Due for review</option><option value="week">This week</option><option value="month">This month</option><option value="all">All words</option>
        </select></label>
      <label className="field">Questions per quiz<input className="input" type="number" min="5" max="100" value={settings.reminderCount} onChange={(e) => actions.setSettings({ reminderCount: Math.max(5, Math.min(100, +e.target.value || 15)) })} /></label>
      {perm === 'default' && <button className="btn" onClick={() => Notification.requestPermission()}>Allow desktop notifications</button>}
      {perm === 'denied' && <div className="small muted">Browser notifications are blocked; you’ll get an in-app reminder instead.</div>}
    </div>
  )
}

// forgiving answer check: case/punctuation-insensitive, small typos allowed, any "; or ," alternative accepted
function similar(a, b) {
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()
  const x = norm(a); if (!x) return false
  return b.split(/[;,/]| or /).map(norm).filter(Boolean).some((y) => {
    if (x === y || (y.length > 6 && (y.includes(x) && x.length >= y.length * 0.6))) return true
    return lev(x, y) <= Math.floor(y.length / 6)
  })
}
function lev(a, b) {
  const d = [...Array(b.length + 1).keys()]
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t }
  }
  return d[b.length]
}
