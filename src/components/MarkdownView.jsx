import { useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { Upload, FileDown, X, Eye, Code2, Check } from 'lucide-react'
import { useStore } from '../store'
import Topbar from './Topbar'

marked.setOptions({ gfm: true, breaks: false })
export const renderMd = (md) => DOMPurify.sanitize(marked.parse(md || ''))

export default function MarkdownView({ go, openMenu, openPalette }) {
  const { data, actions } = useStore()
  const [files, setFiles] = useState([]) // {name, text, imported}
  const [cur, setCur] = useState(0)
  const [over, setOver] = useState(false)
  const [raw, setRaw] = useState(false)
  const [folderId, setFolderId] = useState('')
  const input = useRef()

  const load = async (list) => {
    const md = [...list].filter((f) => /\.(md|markdown|txt)$/i.test(f.name))
    const read = await Promise.all(md.map(async (f) => ({ name: f.name, text: await f.text(), imported: false })))
    setFiles((old) => { setCur(old.length); return [...old, ...read] })
  }
  const file = files[cur]
  const html = useMemo(() => file ? renderMd(file.text) : '', [file])

  const importOne = (f, idx) => {
    const h = renderMd(f.text)
    const tmp = document.createElement('div'); tmp.innerHTML = h
    const h1 = tmp.querySelector('h1')
    const title = h1?.textContent || f.name.replace(/\.\w+$/, '')
    if (h1) h1.remove()
    const id = actions.createNote({ title, html: tmp.innerHTML, text: tmp.textContent.trim().slice(0, 300), folderId: folderId || null, source: f.name, tags: ['markdown'] })
    setFiles((fs) => fs.map((x, i) => i === idx ? { ...x, imported: id } : x))
    return id
  }
  const tooBig = file && new Blob([html]).size > 900000

  return (
    <>
      <Topbar title={<h1 className="display" style={{ fontSize: 22 }}><span style={{ color: 'var(--amber)' }}>●</span> Markdown viewer</h1>} openMenu={openMenu} openPalette={openPalette}>
        <input ref={input} type="file" accept=".md,.markdown,.txt" multiple hidden onChange={(e) => { load(e.target.files); e.target.value = '' }} />
        <button className="btn" style={{ background: 'var(--amber)', borderColor: 'var(--amber)', color: '#2A1A00' }} onClick={() => input.current.click()}><Upload size={15} /> Open .md</button>
      </Topbar>
      <div className="content" style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files) }}>
        {files.length === 0 ? (
          <button className={'dropzone' + (over ? ' over' : '')} style={{ width: '100%', padding: 80, background: 'none' }} onClick={() => input.current.click()}>
            <Upload size={34} /><h2 style={{ margin: '12px 0 6px', fontSize: 18 }}>Drop markdown files here</h2>
            <div>or click to choose. Preview them, then import any as notes — headings, lists, tables, code and checklists are kept.</div>
          </button>
        ) : (
          <>
            <aside className="card" style={{ flex: '1 1 240px', maxWidth: 300, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="section-label" style={{ padding: '4px 6px' }}>FILES ({files.length})</div>
              {files.map((f, i) => (
                <div key={i} className="row" style={{ gap: 0 }}>
                  <button className={'nav-item' + (i === cur ? ' active' : '')} onClick={() => setCur(i)} style={i === cur ? { background: 'var(--amber-soft)', color: 'var(--amber-text)' } : {}}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>{f.imported && <Check size={14} color="var(--green-text)" style={{ marginLeft: 'auto' }} />}
                  </button>
                  <button className="icon-btn sm" aria-label={'Close ' + f.name} onClick={() => { setFiles(files.filter((_, j) => j !== i)); setCur(0) }}><X size={13} /></button>
                </div>
              ))}
              <div className={'dropzone' + (over ? ' over' : '')} style={{ padding: 16, marginTop: 8 }}>Drop more files</div>
              <label className="field" style={{ marginTop: 8 }}>Import into folder
                <select className="input" value={folderId} onChange={(e) => setFolderId(e.target.value)}><option value="">No folder</option>{Object.values(data.folders).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
              </label>
              <button className="btn" onClick={() => files.forEach((f, i) => !f.imported && importOne(f, i))} disabled={files.every((f) => f.imported)}><FileDown size={15} /> Import all</button>
            </aside>
            <section className="card" style={{ flex: '999 1 520px', minWidth: 0, padding: 0 }}>
              <div className="row between" style={{ padding: '12px 18px', borderBottom: '1px solid var(--line)' }}>
                <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</b>
                <div className="row">
                  <button className={'icon-btn' + (!raw ? ' on' : '')} aria-label="Preview" onClick={() => setRaw(false)}><Eye size={16} /></button>
                  <button className={'icon-btn' + (raw ? ' on' : '')} aria-label="Source" onClick={() => setRaw(true)}><Code2 size={16} /></button>
                  {file.imported
                    ? <button className="btn" onClick={() => go({ view: 'notes', note: file.imported })}>Open note</button>
                    : <button className="btn primary" disabled={tooBig} onClick={() => importOne(file, cur)}><FileDown size={15} /> Import as note</button>}
                </div>
              </div>
              {tooBig && <div className="small" style={{ padding: '8px 18px', color: 'var(--red)' }}>This file is too large for one note (Firestore limit is 1 MB). Split it first.</div>}
              {raw ? <pre style={{ margin: 0, padding: 24, whiteSpace: 'pre-wrap', fontFamily: 'JetBrains Mono, monospace', fontSize: 13.5, lineHeight: 1.6 }}>{file.text}</pre>
                : <article className="md-body" style={{ padding: '24px 36px 48px', maxWidth: 860 }} dangerouslySetInnerHTML={{ __html: html }} />}
            </section>
          </>
        )}
      </div>
    </>
  )
}
