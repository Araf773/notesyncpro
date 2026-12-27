// Sync engine.
// Reads: one realtime onSnapshot listener per collection → remote edits arrive on every device instantly.
// Writes: local edits are applied to the UI immediately and queued; the queue is flushed in ONE batched
// write every 10 s (or on "Sync now", tab hide, or before unload). Typing never costs a write per keystroke.
import { collection, doc, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'

export const COLLECTIONS = ['notes', 'folders', 'words', 'meta', 'todos']
export const AUTO_SYNC_MS = 10000

export function createSync(uid, onChange) {
  const data = { notes: {}, folders: {}, words: {}, meta: {}, todos: {} }
  const pending = {} // key "col/id" -> {col, id, value|null}
  let status = { state: 'connecting', lastSync: null, pending: 0, error: null }
  const unsubs = []

  let nextAt = Date.now() + AUTO_SYNC_MS
  const emit = () => onChange({ data: { ...data }, status: { ...status, nextAt, pending: Object.keys(pending).length } })
  const setStatus = (s) => { status = { ...status, ...s }; emit() }

  const loaded = new Set()
  for (const col of COLLECTIONS) {
    unsubs.push(onSnapshot(collection(db, 'users', uid, col), { includeMetadataChanges: false }, (snap) => {
      const next = { ...data[col] }
      snap.docChanges().forEach((ch) => {
        const key = col + '/' + ch.doc.id
        if (pending[key]) return // local unsynced edit wins until it is flushed
        if (ch.type === 'removed') delete next[ch.doc.id]
        else next[ch.doc.id] = { id: ch.doc.id, ...normalize(ch.doc.data()) }
      })
      data[col] = next
      loaded.add(col)
      if (loaded.size === COLLECTIONS.length && status.state === 'connecting') status.state = 'synced'
      emit()
    }, (err) => setStatus({ state: 'error', error: err.message })))
  }

  function put(col, id, value) {
    data[col] = { ...data[col], [id]: { ...value, id } }
    pending[col + '/' + id] = { col, id, value }
    setStatus({ state: 'dirty' })
  }
  function remove(col, id) {
    const next = { ...data[col] }; delete next[id]; data[col] = next
    pending[col + '/' + id] = { col, id, value: null }
    setStatus({ state: 'dirty' })
  }

  let flushing = null
  async function flush() {
    if (flushing) return flushing
    const items = Object.values(pending)
    if (!items.length) { setStatus({ state: navigator.onLine ? 'synced' : 'offline', lastSync: Date.now() }); return }
    setStatus({ state: 'syncing' })
    flushing = (async () => {
      try {
        // Firestore batches hold 500 ops max.
        for (let i = 0; i < items.length; i += 450) {
          const batch = writeBatch(db)
          for (const it of items.slice(i, i + 450)) {
            const ref = doc(db, 'users', uid, it.col, it.id)
            if (it.value === null) batch.delete(ref)
            else { const { id: _id, ...rest } = it.value; batch.set(ref, { ...rest, serverUpdatedAt: serverTimestamp() }) }
          }
          await batch.commit()
        }
        for (const it of items) {
          const key = it.col + '/' + it.id
          if (pending[key] === it) delete pending[key] // keep entries edited again during the flush
        }
        setStatus({ state: Object.keys(pending).length ? 'dirty' : 'synced', lastSync: Date.now(), error: null })
      } catch (e) {
        setStatus({ state: navigator.onLine ? 'error' : 'offline', error: e.message })
      } finally { flushing = null }
    })()
    return flushing
  }

  const timer = setInterval(() => { nextAt = Date.now() + AUTO_SYNC_MS; flush() }, AUTO_SYNC_MS)
  const onHide = () => { if (document.visibilityState === 'hidden') flush() }
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('beforeunload', flush)

  return {
    put, remove, flush,
    stop() { clearInterval(timer); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('beforeunload', flush); unsubs.forEach((u) => u()) },
  }
}

function normalize(d) {
  const { serverUpdatedAt: _s, ...rest } = d
  return rest
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
