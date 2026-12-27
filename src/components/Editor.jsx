import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent, useEditorState, Extension } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { TextStyle, Color, FontFamily, FontSize, BackgroundColor } from '@tiptap/extension-text-style'
import { Highlight } from '@tiptap/extension-highlight'
import { TextAlign } from '@tiptap/extension-text-align'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { Image } from '@tiptap/extension-image'
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table'
import { Subscript } from '@tiptap/extension-subscript'
import { Superscript } from '@tiptap/extension-superscript'
import { Placeholder, CharacterCount } from '@tiptap/extensions'
import TurndownService from 'turndown'
import {
  Undo2, Redo2, Bold, Italic, Underline, Strikethrough, Superscript as Sup, Subscript as Sub, Code, Highlighter, RemoveFormatting,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, ListChecks, Indent, Outdent, Quote, SquareCode, Minus,
  Link2, ImagePlus, Table2, Merge, Split, ArrowUpToLine, ArrowLeftToLine, Heading as HeadingIcon, BookPlus, PanelLeftClose, PanelLeftOpen, Pin, PinOff, Maximize2, Minimize2, Download, Trash2, RotateCcw, ArrowLeft, Rows3, Columns3, X, Printer,
} from 'lucide-react'
import { useStore, timeAgo } from '../store'

const FONTS = ['Inter', 'Source Serif 4', 'Space Grotesk', 'JetBrains Mono', 'Georgia', 'Arial']
const SIZES = ['12px', '14px', '16px', '17px', '20px', '24px', '30px', '36px']
// Enter = next line (no gap). Shift+Enter = new paragraph with a blank line. Tab / Shift+Tab nest list items.
const Keys = Extension.create({
  name: 'noteKeys',
  priority: 1000,
  addKeyboardShortcuts() {
    const inList = (e) => e.isActive('listItem') || e.isActive('taskItem')
    const item = (e) => (e.isActive('taskItem') ? 'taskItem' : 'listItem')
    return {
      'Shift-Enter': ({ editor: e }) => {
        if (inList(e) || e.isActive('codeBlock') || e.isActive('table')) return false
        return e.chain().splitBlock().splitBlock().run()
      },
      Tab: ({ editor: e }) => { if (!inList(e)) return false; e.commands.sinkListItem(item(e)); return true },
      'Shift-Tab': ({ editor: e }) => { if (!inList(e)) return false; e.commands.liftListItem(item(e)); return true },
    }
  },
})

const HIGHLIGHTS = ['#FDE047', '#86EFAC', '#93C5FD', '#FCA5A5', '#FDBA74']

export default function Editor({ note, go, focus, setFocus, collapsed, toggleCollapse }) {
  const { data, actions } = useStore()
  const noteRef = useRef(note); noteRef.current = note
  const lastLocal = useRef(0)
  const saveTimer = useRef(null)
  const [wordModal, setWordModal] = useState(null)
  const [tagDraft, setTagDraft] = useState('')
  const [linkModal, setLinkModal] = useState(null)

  const flushSave = (ed) => {
    clearTimeout(saveTimer.current)
    const html = ed.getHTML()
    const n = noteRef.current
    if (html === n.html) return
    actions.updateNote(n, { html, text: ed.getText().slice(0, 300) })
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true, HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } } }),
      Keys,
      TextStyle, Color, FontFamily, FontSize, BackgroundColor,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TaskList, TaskItem.configure({ nested: true }),
      Image.configure({ allowBase64: true }),
      Table.configure({ resizable: true }), TableRow, TableHeader, TableCell,
      Subscript, Superscript,
      Placeholder.configure({ placeholder: 'Start writing…' }),
      CharacterCount,
    ],
    content: note.html || '',
    editable: !note.trashed,
    editorProps: {
      // Clicking a link opens it in a new tab.
      handleClick: (view, pos, event) => {
        const a = event.target.closest?.('a[href]')
        if (!a || !view.dom.contains(a)) return false
        window.open(a.getAttribute('href'), '_blank', 'noopener,noreferrer')
        return true
      },
    },
    onUpdate: ({ editor: ed }) => {
      lastLocal.current = Date.now()
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => flushSave(ed), 500)
    },
  }, [note.id])

  // Save pending edits when switching notes / unmounting.
  useEffect(() => () => { if (editor && !editor.isDestroyed) flushSave(editor) }, [editor]) // eslint-disable-line

  // Apply realtime changes from other devices (unless the user is typing right now).
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    if (Date.now() - lastLocal.current < 3000) return
    if ((note.html || '') !== editor.getHTML()) editor.commands.setContent(note.html || '', { emitUpdate: false })
  }, [note.html, editor])

  useEffect(() => { editor?.setEditable(!note.trashed) }, [note.trashed, editor])

  // Ctrl+S: save this note right away (capture phase runs before the app-wide sync shortcut).
  useEffect(() => {
    if (!editor) return
    const on = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !editor.isDestroyed) flushSave(editor) }
    window.addEventListener('keydown', on, true)
    return () => window.removeEventListener('keydown', on, true)
  }, [editor]) // eslint-disable-line

  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => e ? ({
      block: e.isActive('heading', { level: 1 }) ? 'h1' : e.isActive('heading', { level: 2 }) ? 'h2' : e.isActive('heading', { level: 3 }) ? 'h3' : 'p',
      font: e.getAttributes('textStyle').fontFamily || '',
      size: e.getAttributes('textStyle').fontSize || '',
      color: e.getAttributes('textStyle').color || '#E6EDF7',
      words: e.storage.characterCount.words(),
      chars: e.storage.characterCount.characters(),
      inTable: e.isActive('table'),
      a: Object.fromEntries(['bold', 'italic', 'underline', 'strike', 'superscript', 'subscript', 'code', 'highlight', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'codeBlock', 'link'].map((k) => [k, e.isActive(k)])),
      align: ['left', 'center', 'right', 'justify'].find((x) => e.isActive({ textAlign: x })) || 'left',
    }) : null,
  })

  if (!editor || !st) return null
  const c = () => editor.chain().focus()
  const B = ({ icon: I, label, on, run, disabled }) => (
    <button className={'icon-btn' + (on ? ' on' : '')} aria-label={label} title={label} onClick={run} disabled={disabled} style={{ width: 32, height: 32 }}><I size={16} /></button>
  )

  const setBlock = (v) => v === 'p' ? c().setParagraph().run() : c().toggleHeading({ level: Number(v[1]) }).run()
  const addLink = () => {
    editor.chain().extendMarkRange('link').run()
    const { from, to } = editor.state.selection
    setLinkModal({ href: editor.getAttributes('link').href || '', text: editor.state.doc.textBetween(from, to, ' '), editing: editor.isActive('link') })
  }
  const applyLink = ({ href, text }) => {
    setLinkModal(null)
    const url = href.trim()
    if (!url) return c().extendMarkRange('link').unsetLink().run()
    const full = /^[a-z][\w+.-]*:/i.test(url) ? url : /^[^\s@]+@[^\s@]+$/.test(url) ? 'mailto:' + url : 'https://' + url
    const label = text.trim() || url
    const { from, to } = editor.state.selection
    const current = editor.state.doc.textBetween(from, to, ' ')
    if (current && current === label) c().extendMarkRange('link').setLink({ href: full }).run()
    else c().insertContentAt({ from, to }, { type: 'text', text: label, marks: [{ type: 'link', attrs: { href: full } }] }).run()
  }
  const addImage = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'
    inp.onchange = () => { const f = inp.files[0]; if (f) shrinkImage(f).then((src) => c().setImage({ src, alt: f.name }).run()) }
    if (confirm('OK = upload an image from this device (compressed)\nCancel = paste an image URL')) inp.click()
    else { const u = prompt('Image URL'); if (u) c().setImage({ src: u }).run() }
  }
  const addWord = () => {
    const { from, to } = editor.state.selection
    const text = editor.state.doc.textBetween(from, to, ' ').trim()
    setWordModal({ word: text.split(/\s+/).length <= 4 ? text : '' })
  }

  const exportAs = (kind) => {
    const title = note.title || 'Untitled'
    let blob, ext
    if (kind === 'md') { blob = new Blob([`# ${title}\n\n` + new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' }).turndown(editor.getHTML())], { type: 'text/markdown' }); ext = 'md' }
    else if (kind === 'html') { blob = new Blob([`<!doctype html><meta charset="utf-8"><title>${title}</title><h1>${title}</h1>` + editor.getHTML()], { type: 'text/html' }); ext = 'html' }
    else { blob = new Blob([editor.getText()], { type: 'text/plain' }); ext = 'txt' }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = title.replace(/[^\w\- ]+/g, '') + '.' + ext; a.click()
  }
  const print = () => {
    const w = window.open('', '_blank')
    w.document.write(`<title>${note.title || 'Note'}</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.6}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px}</style><h1>${note.title || ''}</h1>${editor.getHTML()}`)
    w.document.close(); w.print()
  }

  const addTag = () => {
    const t = tagDraft.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-')
    if (t && !(note.tags || []).includes(t)) actions.updateNote(note, { tags: [...(note.tags || []), t] })
    setTagDraft('')
  }
  const folders = Object.values(data.folders)

  return (
    <div className="editor-wrap">
      <header className="topbar editor-head" style={{ padding: '10px 16px' }}>
        <button className="icon-btn mobile-only" aria-label="Back to list" onClick={() => go({ view: 'notes' })}><ArrowLeft size={18} /></button>
        <button className="icon-btn hide-mobile" aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'} title={(collapsed ? 'Show' : 'Hide') + ' sidebar (Ctrl+\\)'} onClick={toggleCollapse}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        <div className="small muted" style={{ flex: '1 1 200px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <select className="crumb-folder" aria-label="Folder" title="Move to folder" value={note.folderId || ''} disabled={note.trashed} onChange={(e) => actions.updateNote(note, { folderId: e.target.value || null })}>
            <option value="">No folder</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select> / <b style={{ color: 'var(--fg)' }}>{note.title || 'Untitled'}</b><span className="hide-mobile"> · edited {timeAgo(note.updatedAt)}</span>
        </div>
        {note.trashed ? (
          <>
            <button className="btn" onClick={() => actions.updateNote(note, { trashed: false })}><RotateCcw size={15} /> Restore</button>
            <button className="btn danger" onClick={() => { if (confirm('Delete forever? This cannot be undone.')) { actions.purgeNote(note.id); go({ view: 'notes', filter: 'trash' }) } }}><Trash2 size={15} /> Delete forever</button>
          </>
        ) : (
          <>
            <button className={'icon-btn' + (note.pinned ? ' on' : '')} aria-label={note.pinned ? 'Unpin' : 'Pin'} title={note.pinned ? 'Unpin' : 'Pin'} onClick={() => actions.updateNote(note, { pinned: !note.pinned })}>{note.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
            <select className="btn export-select" aria-label="Export" value="" onChange={(e) => { if (e.target.value === 'print') print(); else exportAs(e.target.value); e.target.value = '' }} style={{ paddingRight: 8 }}>
              <option value="" disabled>Export…</option><option value="md">Markdown (.md)</option><option value="html">HTML</option><option value="txt">Plain text</option><option value="print">Print / PDF</option>
            </select>
            <button className="icon-btn hide-mobile" aria-label="Focus mode" title="Focus mode" onClick={() => setFocus(!focus)}>{focus ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
            <button className="icon-btn" aria-label="Move to trash" title="Move to trash" onClick={() => { flushSave(editor); actions.updateNote(note, { trashed: true, pinned: false }); go({ view: 'notes' }) }}><Trash2 size={17} /></button>
          </>
        )}
      </header>

      {!note.trashed && (
        <div className="toolbar" role="toolbar" aria-label="Formatting">
          <B icon={Undo2} label="Undo (Ctrl+Z)" run={() => c().undo().run()} disabled={!editor.can().undo()} />
          <B icon={Redo2} label="Redo (Ctrl+Y)" run={() => c().redo().run()} disabled={!editor.can().redo()} />
          <span className="sep" />
          <select aria-label="Block style" value={st.block} onChange={(e) => setBlock(e.target.value)}>
            <option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option>
          </select>
          <select aria-label="Font" value={st.font} onChange={(e) => e.target.value ? c().setFontFamily(e.target.value).run() : c().unsetFontFamily().run()} style={{ marginLeft: 4, width: 110 }}>
            <option value="">Default font</option>{FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select aria-label="Font size" value={st.size} onChange={(e) => e.target.value ? c().setFontSize(e.target.value).run() : c().unsetFontSize().run()} style={{ marginLeft: 4 }}>
            <option value="">Size</option>{SIZES.map((s) => <option key={s} value={s}>{parseInt(s)}</option>)}
          </select>
          <span className="sep" />
          <B icon={Bold} label="Bold (Ctrl+B)" on={st.a.bold} run={() => c().toggleBold().run()} />
          <B icon={Italic} label="Italic (Ctrl+I)" on={st.a.italic} run={() => c().toggleItalic().run()} />
          <B icon={Underline} label="Underline (Ctrl+U)" on={st.a.underline} run={() => c().toggleUnderline().run()} />
          <B icon={Strikethrough} label="Strikethrough" on={st.a.strike} run={() => c().toggleStrike().run()} />
          <B icon={Sup} label="Superscript" on={st.a.superscript} run={() => c().toggleSuperscript().run()} />
          <B icon={Sub} label="Subscript" on={st.a.subscript} run={() => c().toggleSubscript().run()} />
          <B icon={Code} label="Inline code" on={st.a.code} run={() => c().toggleCode().run()} />
          <label title="Text colour" className="icon-btn" style={{ width: 32, height: 32, position: 'relative' }}>
            <span style={{ fontWeight: 700, borderBottom: `3px solid ${st.color}` }}>A</span>
            <input type="color" aria-label="Text colour" value={/^#[0-9a-f]{6}$/i.test(st.color) ? st.color : '#e6edf7'} onChange={(e) => c().setColor(e.target.value).run()} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </label>
          <HighlightPicker on={st.a.highlight} pick={(col) => col ? c().toggleHighlight({ color: col }).run() : c().unsetHighlight().run()} />
          <B icon={RemoveFormatting} label="Clear formatting" run={() => c().unsetAllMarks().clearNodes().run()} />
          <span className="sep" />
          <B icon={AlignLeft} label="Align left" on={st.align === 'left'} run={() => c().setTextAlign('left').run()} />
          <B icon={AlignCenter} label="Align centre" on={st.align === 'center'} run={() => c().setTextAlign('center').run()} />
          <B icon={AlignRight} label="Align right" on={st.align === 'right'} run={() => c().setTextAlign('right').run()} />
          <B icon={AlignJustify} label="Justify" on={st.align === 'justify'} run={() => c().setTextAlign('justify').run()} />
          <span className="sep" />
          <B icon={List} label="Bullet list" on={st.a.bulletList} run={() => c().toggleBulletList().run()} />
          <B icon={ListOrdered} label="Numbered list" on={st.a.orderedList} run={() => c().toggleOrderedList().run()} />
          <B icon={ListChecks} label="Checklist" on={st.a.taskList} run={() => c().toggleTaskList().run()} />
          <B icon={Indent} label="Indent (Tab)" run={() => c().sinkListItem(st.a.taskList ? 'taskItem' : 'listItem').run()} />
          <B icon={Outdent} label="Outdent (Shift+Tab)" run={() => c().liftListItem(st.a.taskList ? 'taskItem' : 'listItem').run()} />
          <span className="sep" />
          <B icon={Quote} label="Quote" on={st.a.blockquote} run={() => c().toggleBlockquote().run()} />
          <B icon={SquareCode} label="Code block" on={st.a.codeBlock} run={() => c().toggleCodeBlock().run()} />
          <B icon={Minus} label="Divider" run={() => c().setHorizontalRule().run()} />
          <B icon={Link2} label="Link" on={st.a.link} run={addLink} />
          <B icon={ImagePlus} label="Image" run={addImage} />
          <B icon={Table2} label="Insert table" run={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
          {st.inTable && <>
            <B icon={ArrowUpToLine} label="Add row above" run={() => c().addRowBefore().run()} />
            <B icon={Rows3} label="Add row below" run={() => c().addRowAfter().run()} />
            <B icon={ArrowLeftToLine} label="Add column left" run={() => c().addColumnBefore().run()} />
            <B icon={Columns3} label="Add column right" run={() => c().addColumnAfter().run()} />
            <B icon={HeadingIcon} label="Toggle header row" run={() => c().toggleHeaderRow().run()} />
            <B icon={Merge} label="Merge selected cells" run={() => c().mergeCells().run()} />
            <B icon={Split} label="Split cell" run={() => c().splitCell().run()} />
            <button className="btn ghost small" onClick={() => c().deleteRow().run()}>− row</button>
            <button className="btn ghost small" onClick={() => c().deleteColumn().run()}>− col</button>
            <button className="btn ghost small danger" onClick={() => c().deleteTable().run()}>✕ table</button>
          </>}
          <span className="sep" />
          <button className="btn ghost" style={{ color: 'var(--cyan-text)', padding: '6px 10px' }} onClick={addWord} title="Save selected word to the word bank"><BookPlus size={15} /> Word</button>
        </div>
      )}

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <div className="editor-scroll">
          <div className="editor-body">
            <div className="row wrap" style={{ gap: 6, marginBottom: 14 }}>
              {(note.tags || []).map((t) => (
                <span key={t} className="chip tag">{t}{!note.trashed && <button className="icon-btn sm" style={{ width: 16, height: 16 }} aria-label={'Remove tag ' + t} onClick={() => actions.updateNote(note, { tags: note.tags.filter((x) => x !== t) })}><X size={11} /></button>}</span>
              ))}
              {!note.trashed && <input aria-label="Add tag" placeholder="Add tag" value={tagDraft} onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag() } }} onBlur={addTag}
                style={{ background: 'none', border: '1px dashed var(--line)', borderRadius: 99, padding: '4px 10px', fontSize: 12, outline: 0, width: 110 }} />}
            </div>
            <input className="title-input" placeholder="Untitled" value={note.title} readOnly={note.trashed} aria-label="Title"
              onChange={(e) => actions.updateNote(note, { title: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.commands.focus('start') } }} />
            <div className="small muted word-stats" style={{ margin: '6px 0 26px' }}>{st.words} words · {st.chars} characters · {Math.max(1, Math.round(st.words / 220))} min read</div>
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>

      {linkModal && <LinkModal init={linkModal} close={() => { setLinkModal(null); editor.commands.focus() }} save={applyLink} />}
      {wordModal && <WordModal init={wordModal} close={() => setWordModal(null)} />}
    </div>
  )
}

function HighlightPicker({ on, pick }) {
  const [open, setOpen] = useState(false)
  return (
    <span style={{ position: 'relative' }}>
      <button className={'icon-btn' + (on ? ' on' : '')} aria-label="Highlight" title="Highlight" style={{ width: 32, height: 32 }} onClick={() => setOpen(!open)}><Highlighter size={16} /></button>
      {open && (
        <div className="row" style={{ position: 'absolute', top: 36, left: 0, zIndex: 5, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 10, padding: 6, gap: 6, boxShadow: 'var(--shadow)' }}>
          {HIGHLIGHTS.map((h) => <button key={h} aria-label={'Highlight ' + h} onClick={() => { pick(h); setOpen(false) }} style={{ width: 22, height: 22, borderRadius: 6, background: h, border: 0 }} />)}
          <button className="icon-btn sm" aria-label="Remove highlight" onClick={() => { pick(null); setOpen(false) }}><X size={13} /></button>
        </div>
      )}
    </span>
  )
}

function LinkModal({ init, close, save }) {
  const [v, setV] = useState(init)
  const submit = (e) => { e.preventDefault(); save(v) }
  return (
    <div className="modal-back" onMouseDown={close}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-label="Link">
        <h2 style={{ fontSize: 18 }}><Link2 size={17} style={{ verticalAlign: -3, color: 'var(--blue)' }} /> {init.editing ? 'Edit link' : 'Insert link'}</h2>
        <label className="field">Text to show<input className="input" value={v.text} placeholder="Link text" onChange={(e) => setV({ ...v, text: e.target.value })} autoFocus={!v.text} /></label>
        <label className="field">Address<input className="input" value={v.href} placeholder="example.com" onChange={(e) => setV({ ...v, href: e.target.value })} autoFocus={!!v.text} onKeyDown={(e) => e.key === 'Escape' && close()} /></label>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          {init.editing && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => save({ ...v, href: '' })}>Remove link</button>}
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="submit" className="btn primary" disabled={!v.href.trim()}>{init.editing ? 'Update' : 'Insert'}</button>
        </div>
      </form>
    </div>
  )
}

export function WordModal({ init = {}, close }) {
  const { actions } = useStore()
  const [w, setW] = useState({ word: '', meaning: '', example: '', source: '', ...init })
  const save = () => { if (!w.word.trim() || !w.meaning.trim()) return; actions.saveWord({ ...w, word: w.word.trim(), meaning: w.meaning.trim() }); close() }
  const f = (k, label, auto) => <label className="field">{label}<input className="input" autoFocus={auto} value={w[k] || ''} onChange={(e) => setW({ ...w, [k]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Word">
        <h2 style={{ fontSize: 18 }}><span style={{ color: 'var(--cyan)' }}>●</span> {w.id ? 'Edit word' : 'Add to word bank'}</h2>
        {f('word', 'Word', !w.word)}{f('meaning', 'Meaning', !!w.word)}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={close}>Cancel</button><button className="btn cyan" onClick={save} disabled={!w.word.trim() || !w.meaning.trim()}>Save word</button></div>
      </div>
    </div>
  )
}

// Keep images small: Firestore documents are limited to 1 MB.
function shrinkImage(file, max = 1000) {
  return new Promise((res) => {
    const img = new window.Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height)
      res(cv.toDataURL('image/jpeg', 0.72))
    }
    img.src = URL.createObjectURL(file)
  })
}
