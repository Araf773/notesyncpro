import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload, Brain, Search, Trash2, X, ClipboardPaste, ArrowDown } from 'lucide-react'
import { useStore, wordsInRange } from '../store'
import Topbar from './Topbar'

const BLANK_ROWS = 5
const blank = () => ({ key: Math.random().toString(36).slice(2), word: '', meaning: '' })

export default function Words({ go, openMenu, openPalette }) {
  const { data, actions } = useStore()
  const [range, setRange] = useState('all')
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const [drafts, setDrafts] = useState(() => Array.from({ length: BLANK_ROWS }, blank))
  const fileRef = useRef()
  const scrollRef = useRef()

  const all = Object.values(data.words)
  const list = useMemo(() => {
    let l = range === 'review' ? all.filter((w) => (w.nextReview || 0) <= Date.now()) : wordsInRange(data.words, range)
    if (q.trim()) { const t = q.toLowerCase(); l = l.filter((w) => (w.word + ' ' + w.meaning).toLowerCase().includes(t)) }
    return l.sort((a, b) => a.createdAt - b.createdAt) // oldest first, new words land just above the empty rows
  }, [data.words, range, q]) // eslint-disable-line
  const existing = useMemo(() => new Map(all.map((w) => [w.word.trim().toLowerCase(), w])), [data.words]) // eslint-disable-line

  // open at the bottom, where the empty rows are
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight }, [])

  // add many {word, meaning} at once; same word again just updates its meaning
  const addMany = (rows) => {
    let added = 0, updated = 0
    const base = Date.now()
    rows.forEach((r, i) => {
      const word = (r.word || '').trim(), meaning = (r.meaning || '').trim()
      if (!word || !meaning) return
      const old = existing.get(word.toLowerCase())
      if (old) { if (old.meaning !== meaning) { actions.saveWord({ ...old, meaning }); updated++ } }
      else { actions.saveWord({ word, meaning, createdAt: base + i, nextReview: base }); added++ }
    })
    return { added, updated }
  }

  const draftsRef = useRef(drafts); draftsRef.current = drafts
  const refill = (ds) => { const rest = [...ds]; while (rest.length < BLANK_ROWS) rest.push(blank()); return rest }
  const commitDraft = (key) => {
    const d = draftsRef.current.find((x) => x.key === key)
    if (!d || !d.word.trim() || !d.meaning.trim()) return
    addMany([d])
    setDrafts((ds) => refill(ds.filter((x) => x.key !== key)))
  }
  const setDraft = (key, field, value) => setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, [field]: value } : d)))

  const onPasteDraft = (e, key) => {
    const text = e.clipboardData.getData('text')
    if (!/[\n\t]/.test(text)) return // single value: normal paste
    e.preventDefault()
    const rows = parseLines(text)
    const { added, updated } = addMany(rows)
    setDrafts((ds) => refill(ds.filter((x) => x.key !== key)))
    setMsg(`Pasted ${added} new word${added === 1 ? '' : 's'}${updated ? `, updated ${updated}` : ''}.`)
    setTimeout(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight }, 50)
  }

  // Enter / arrows move like a spreadsheet
  const onKey = (e) => {
    const cell = e.currentTarget
    const col = cell.dataset.col
    const rows = [...scrollRef.current.querySelectorAll(`input[data-col="${col}"]`)]
    const i = rows.indexOf(cell)
    const move = (j) => { if (rows[j]) { e.preventDefault(); rows[j].focus(); rows[j].select() } }
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      if (e.key === 'Enter' && cell.dataset.draft && col === 'meaning') { // finish this new row, jump to the next empty word cell
        e.preventDefault(); cell.blur()
        setTimeout(() => scrollRef.current?.querySelector('input[data-draft][data-col="word"]')?.focus(), 30)
        return
      }
      move(i + 1)
    }
    if (e.key === 'ArrowUp') move(i - 1)
  }

  const doExport = (kind) => {
    const rows = list.map(({ word, meaning, createdAt }) => ({ word, meaning, added: new Date(createdAt).toISOString().slice(0, 10) }))
    const text = kind === 'json' ? JSON.stringify(rows, null, 2)
      : ['word,meaning,added', ...rows.map((r) => [r.word, r.meaning, r.added].map(csvCell).join(','))].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: kind === 'json' ? 'application/json' : 'text/csv' }))
    a.download = `words-${range}.${kind}`; a.click()
  }
  const doImport = async (file) => {
    const text = await file.text()
    let rows
    try { rows = file.name.endsWith('.json') ? JSON.parse(text).map((r) => ({ word: r.word || r.Word, meaning: r.meaning || r.Meaning || r.definition })) : parseLines(text) }
    catch { setMsg('Could not read that file.'); return }
    const { added, updated } = addMany(rows)
    setMsg(`Imported ${added} new word${added === 1 ? '' : 's'}${updated ? `, updated ${updated}` : ''}.`)
  }

  const counts = { all: all.length, week: wordsInRange(data.words, 'week').length, month: wordsInRange(data.words, 'month').length, review: wordsInRange(data.words, 'due').length }

  return (
    <>
      <Topbar title={<div><h1 className="display" style={{ fontSize: 22 }}><span style={{ color: 'var(--cyan)' }}>●</span> Word bank</h1><div className="small muted">{all.length} words · {counts.week} this week · {counts.month} this month</div></div>} openMenu={openMenu} openPalette={openPalette}>
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.json" hidden onChange={(e) => { if (e.target.files[0]) doImport(e.target.files[0]); e.target.value = '' }} />
        <button className="btn" onClick={() => fileRef.current.click()}><Upload size={15} /> Import</button>
        <select className="btn" value="" aria-label="Export" onChange={(e) => { doExport(e.target.value); e.target.value = '' }}><option value="" disabled>Export…</option><option value="csv">CSV (Excel)</option><option value="json">JSON</option></select>
        <button className="btn green" onClick={() => go({ view: 'practice', value: range === 'review' ? 'due' : range })} disabled={!all.length}><Brain size={15} /> Practice</button>
      </Topbar>
      <div className="content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          {[['all', 'All'], ['week', 'This week'], ['month', 'This month'], ['review', 'Needs review']].map(([k, l]) => (
            <button key={k} className={'chip cyan' + (range === k ? ' on' : '')} style={{ padding: '7px 12px', fontSize: 13 }} onClick={() => setRange(k)}>{l} <span style={{ opacity: .75 }}>{counts[k]}</span></button>
          ))}
          <label className="search" style={{ marginLeft: 'auto', flex: '0 1 280px' }}><Search size={15} /><input placeholder="Search words or meanings" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search words" /></label>
        </div>

        {msg && <div className="card row between" style={{ padding: 12, borderColor: 'var(--cyan)' }}><span>{msg}</span><button className="icon-btn sm" aria-label="Dismiss" onClick={() => setMsg('')}><X size={14} /></button></div>}

        <div className="sheet" ref={scrollRef}>
          <table className="sheet-table">
            <colgroup><col style={{ width: 48 }} /><col style={{ width: '38%' }} /><col /><col style={{ width: 96 }} /><col style={{ width: 44 }} /></colgroup>
            <thead><tr><th>#</th><th>Word</th><th>Meaning</th><th title="How well you know it">Mastery</th><th /></tr></thead>
            <tbody>
              {list.map((w, i) => (
                <tr key={w.id}>
                  <td className="num">{i + 1}</td>
                  <td><Cell value={w.word} col="word" onKey={onKey} bold onSave={(v) => v.trim() && actions.saveWord({ ...w, word: v.trim() })} /></td>
                  <td><Cell value={w.meaning} col="meaning" onKey={onKey} onSave={(v) => v.trim() && actions.saveWord({ ...w, meaning: v.trim() })} /></td>
                  <td title={`${w.correct || 0} right · ${w.wrong || 0} wrong`}><div className="bar" style={{ width: 70 }}><div style={{ width: Math.round(((w.box || 0) / 6) * 100) + '%' }} /></div></td>
                  <td><button className="icon-btn sm row-del" aria-label={'Delete ' + w.word} onClick={() => confirm(`Delete "${w.word}"?`) && actions.deleteWord(w.id)}><Trash2 size={14} /></button></td>
                </tr>
              ))}
              {drafts.map((d, i) => {
                const dup = d.word.trim() && existing.get(d.word.trim().toLowerCase())
                return (
                  <tr key={d.key} className="draft" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) commitDraft(d.key) }}>
                    <td className="num">{i === 0 ? '+' : ''}</td>
                    <td><input className={'sheet-input bold' + (dup ? ' warn' : '')} data-col="word" data-draft="1" placeholder={i === 0 ? 'New word' : ''} value={d.word}
                      title={dup ? `Already in your list — saving will update its meaning` : undefined}
                      onChange={(e) => setDraft(d.key, 'word', e.target.value)} onKeyDown={onKey} onPaste={(e) => onPasteDraft(e, d.key)} aria-label="New word" /></td>
                    <td><input className="sheet-input" data-col="meaning" data-draft="1" placeholder={i === 0 ? 'Meaning (any language)' : ''} value={d.meaning}
                      onChange={(e) => setDraft(d.key, 'meaning', e.target.value)} onKeyDown={onKey} onPaste={(e) => onPasteDraft(e, d.key)} aria-label="New meaning" /></td>
                    <td colSpan={2} className="small muted">{dup ? 'exists' : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {all.length > 0 && list.length === 0 && <div className="empty" style={{ padding: 20 }}>No words match this filter.</div>}
        </div>

        <div className="row wrap small muted" style={{ gap: 18 }}>
          <span><ArrowDown size={13} style={{ verticalAlign: -2 }} /> Type in the empty rows — a row saves when both cells are filled and you move on. <b>Enter</b> goes to the next row.</span>
          <span><ClipboardPaste size={13} style={{ verticalAlign: -2 }} /> Paste many at once: copy two columns from Excel / Google Sheets, or lines like <code>word - meaning</code>, into an empty cell.</span>
          <span>Click any saved cell to edit it.</span>
        </div>
      </div>
    </>
  )
}

// A saved cell you can click and edit in place; saves on Enter or when you leave it.
function Cell({ value, onSave, col, onKey, bold }) {
  const [v, setV] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => { if (!focused) setV(value) }, [value, focused])
  return (
    <input className={'sheet-input' + (bold ? ' bold' : '')} data-col={col} value={v} aria-label={col}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); if (v !== value) { if (v.trim()) onSave(v); else setV(value) } }}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Escape') { setV(value); e.currentTarget.blur() } else onKey(e) }} />
  )
}

const csvCell = (v) => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v

// Accepts: Excel/Sheets copy (tab separated), CSV with a "word" header, or "word - meaning" / "word: meaning" lines.
function parseLines(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return []
  const first = lines[0].toLowerCase()
  if (/\t/.test(text)) {
    const rows = lines.map((l) => l.split('\t'))
    const start = /^\s*word\s*$/i.test(rows[0][0]) ? 1 : 0
    return rows.slice(start).map((c) => ({ word: c[0], meaning: c.slice(1).join(' ').trim() }))
  }
  if (first.includes(',') && first.split(',')[0].trim() === 'word') {
    const head = splitRow(lines[0], ',').map((h) => h.trim().toLowerCase())
    return lines.slice(1).map((l) => { const c = splitRow(l, ','); const o = Object.fromEntries(head.map((h, i) => [h, (c[i] || '').trim()])); return { word: o.word, meaning: o.meaning || o.definition } })
  }
  return lines.map((l) => { const m = l.match(/^\s*(.+?)\s*(?:\s[-–—=]\s|:|,|=)\s*(.+)$/); return m ? { word: m[1], meaning: m[2] } : {} })
}
function splitRow(line, sep) {
  const out = []; let cur = '', qt = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (qt) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (ch === '"') qt = false; else cur += ch }
    else if (ch === '"') qt = true
    else if (ch === sep) { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur); return out
}
