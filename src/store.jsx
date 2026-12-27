import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth, firebaseConfigured } from './firebase'
import { createSync, uid as newId } from './sync'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const EMPTY = { notes: {}, folders: {}, words: {}, meta: {}, todos: {} }
const DEFAULT_SETTINGS = { theme: 'dark', reminderOn: true, reminderTime: '20:00', reminderSet: 'week', reminderCount: 15, editorFont: 'Inter', autoCollapseNotes: true, sidebarCollapsed: false, cardsPerScreen: 4 }

// Offline engine: data stays in this browser only (no account). Same API as createSync.
const OFFLINE_FLAG = 'notesync-offline'
const OFFLINE_DATA = 'notesync-offline-data'
function createLocalSync(onChange) {
  let data = { ...EMPTY, ...JSON.parse(localStorage.getItem(OFFLINE_DATA) || '{}') }
  const save = () => localStorage.setItem(OFFLINE_DATA, JSON.stringify(data))
  const emit = () => onChange({ data: { ...data }, status: { state: 'local', lastSync: Date.now(), pending: 0 } })
  setTimeout(emit)
  return {
    put(col, id, v) { data = { ...data, [col]: { ...data[col], [id]: { ...v, id } } }; save(); emit() },
    remove(col, id) { const c = { ...data[col] }; delete c[id]; data = { ...data, [col]: c }; save(); emit() },
    flush: async () => emit(),
    stop() {},
  }
}
const OFFLINE_USER = { uid: 'offline', displayName: 'Offline', email: 'Saved on this device only', local: true }

export function StoreProvider({ children }) {
  const [authUser, setAuthUser] = useState(firebaseConfigured ? undefined : null)
  const [offline, setOffline] = useState(() => localStorage.getItem(OFFLINE_FLAG) === '1')
  const [state, setState] = useState({ data: EMPTY, status: { state: 'connecting', pending: 0 } })
  const engine = useRef(null)
  const [localTheme, setLocalTheme] = useState(() => localStorage.getItem('notesync-theme') || 'dark')
  const [, bump] = useState(0) // re-render after reload() updates emailVerified in place

  useEffect(() => {
    if (!firebaseConfigured) return
    return onAuthStateChanged(auth, (u) => setAuthUser(u || null))
  }, [])

  // Signed-in users must have a verified email (Google accounts always are).
  const verified = authUser && (authUser.emailVerified || authUser.providerData.some((p) => p.providerId === 'google.com'))
  const user = authUser === undefined && !offline ? undefined : verified ? authUser : offline ? OFFLINE_USER : null
  const uidKey = user?.uid

  useEffect(() => {
    if (!uidKey) return
    setState({ data: EMPTY, status: { state: 'connecting', pending: 0 } })
    engine.current = uidKey === 'offline' ? createLocalSync(setState) : createSync(uidKey, setState)
    return () => { engine.current?.flush(); engine.current?.stop(); engine.current = null }
  }, [uidKey])

  const enterOffline = useCallback(() => { localStorage.setItem(OFFLINE_FLAG, '1'); setOffline(true) }, [])
  const exitOffline = useCallback(() => { localStorage.removeItem(OFFLINE_FLAG); setOffline(false) }, [])
  const pendingVerification = authUser && !verified ? authUser : null

  const { data, status } = state
  const settings = { ...DEFAULT_SETTINGS, theme: localTheme, ...(data.meta.settings || {}) }

  useEffect(() => { document.documentElement.dataset.theme = settings.theme; localStorage.setItem('notesync-theme', settings.theme) }, [settings.theme])

  const put = useCallback((col, id, v) => engine.current?.put(col, id, v), [])
  const remove = useCallback((col, id) => engine.current?.remove(col, id), [])

  const actions = useMemo(() => ({
    sync: () => engine.current?.flush(),
    createNote(partial = {}) {
      const id = newId(), now = Date.now()
      put('notes', id, { title: '', html: '', text: '', folderId: null, tags: [], pinned: false, trashed: false, createdAt: now, updatedAt: now, ...partial })
      return id
    },
    updateNote(note, patch) { put('notes', note.id, { ...note, ...patch, updatedAt: Date.now() }) },
    purgeNote(id) { remove('notes', id) },
    saveFolder(folder) { const id = folder.id || newId(); put('folders', id, { name: folder.name, color: folder.color || '#1877F2', createdAt: folder.createdAt || Date.now() }); return id },
    deleteFolder(id, notes) {
      Object.values(notes).filter((n) => n.folderId === id).forEach((n) => put('notes', n.id, { ...n, folderId: null }))
      remove('folders', id)
    },
    saveWord(w) {
      const id = w.id || newId()
      put('words', id, { word: '', meaning: '', example: '', source: '', box: 0, correct: 0, wrong: 0, nextReview: Date.now(), createdAt: Date.now(), ...w })
      return id
    },
    deleteWord(id) { remove('words', id) },
    // Leitner spaced repetition: right answer moves the card up a box, wrong drops to 0.
    answerWord(w, right) {
      const INTERVAL_DAYS = [0, 1, 2, 4, 8, 16, 32]
      const box = right ? Math.min((w.box || 0) + 1, 6) : 0
      put('words', w.id, { ...w, box, correct: (w.correct || 0) + (right ? 1 : 0), wrong: (w.wrong || 0) + (right ? 0 : 1),
        lastReview: Date.now(), nextReview: Date.now() + INTERVAL_DAYS[box] * 86400000 })
    },
    logSession(result) {
      const stats = data.meta.stats || { sessions: [] }
      const sessions = [...(stats.sessions || []), { ...result, at: Date.now() }].slice(-60)
      put('meta', 'stats', { sessions })
    },
    logTyping(result) {
      const prev = data.meta.typing?.sessions || []
      put('meta', 'typing', { sessions: [...prev, { ...result, at: Date.now() }].slice(-100) })
    },
    // To-dos are sent right away so the phone widget updates quickly.
    addTodo(text) {
      const t = text.trim(); if (!t) return
      const now = Date.now()
      put('todos', newId(), { text: t, done: false, createdAt: now, updatedAt: now }); engine.current?.flush()
    },
    setTodo(todo, patch) {
      const { id, ...rest } = todo
      put('todos', id, { ...rest, ...patch, ...(patch.done ? { doneAt: Date.now() } : {}), updatedAt: Date.now() }); engine.current?.flush()
    },
    deleteTodo(id) { remove('todos', id); engine.current?.flush() },
    clearDoneTodos(todos) { Object.values(todos).filter((t) => t.done).forEach((t) => remove('todos', t.id)); engine.current?.flush() },
    setSettings(patch) { if (patch.theme) setLocalTheme(patch.theme); put('meta', 'settings', { ...settings, ...patch }) },
  }), [put, remove, data.meta, settings])

  return <Ctx.Provider value={{ user, data, status, settings, actions, enterOffline, exitOffline, pendingVerification, refreshAuth: () => bump((x) => x + 1) }}>{children}</Ctx.Provider>
}

// ---------- helpers ----------
export const DAY = 86400000
export const startOfWeek = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime() }
export const startOfMonth = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); return d.getTime() }
export function wordsInRange(words, range) {
  const list = Object.values(words)
  if (range === 'week') return list.filter((w) => w.createdAt >= startOfWeek())
  if (range === 'month') return list.filter((w) => w.createdAt >= startOfMonth())
  if (range === 'due') return list.filter((w) => (w.nextReview || 0) <= Date.now())
  return list
}
export const timeAgo = (t) => {
  if (!t) return ''
  const s = (Date.now() - t) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + 'm ago'
  if (s < 86400) return Math.floor(s / 3600) + 'h ago'
  if (s < 604800) return Math.floor(s / 86400) + 'd ago'
  return new Date(t).toLocaleDateString()
}
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
