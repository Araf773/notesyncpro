import { useEffect, useState, useCallback } from 'react'
import { StoreProvider, useStore } from './store'
import { lazy, Suspense } from 'react'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import Reminder from './components/Reminder'
import Palette from './components/Palette'
import Login, { VerifyEmail } from './components/Login'

// Heavier screens load on demand, so the first page opens fast.
const Notes = lazy(() => import('./components/Notes'))
const Words = lazy(() => import('./components/Words'))
const Practice = lazy(() => import('./components/Practice'))
const MarkdownView = lazy(() => import('./components/MarkdownView'))
const Settings = lazy(() => import('./components/Settings'))
const Typing = lazy(() => import('./components/Typing'))
const Todos = lazy(() => import('./components/Todos'))

// route = { view, filter, value, note }
function parseHash() {
  const [path, q] = location.hash.replace(/^#\/?/, '').split('?')
  const p = new URLSearchParams(q || '')
  return { view: path || 'dashboard', filter: p.get('f') || 'all', value: p.get('v') || '', note: p.get('n') || '' }
}
export function toHash(r) {
  const p = new URLSearchParams()
  if (r.filter && r.filter !== 'all') p.set('f', r.filter)
  if (r.value) p.set('v', r.value)
  if (r.note) p.set('n', r.note)
  const qs = p.toString()
  return '#/' + r.view + (qs ? '?' + qs : '')
}

function Shell() {
  const { user, settings, actions, pendingVerification } = useStore()
  const [route, setRoute] = useState(parseHash)
  const [override, setOverride] = useState(null) // temporary expand/collapse while auto-collapse applies
  const autoCollapse = route.view === 'notes' && settings.autoCollapseNotes
  const collapsed = override ?? (autoCollapse || settings.sidebarCollapsed)
  const toggleCollapse = useCallback(() => {
    if (autoCollapse) setOverride(!collapsed)
    else { setOverride(null); actions.setSettings({ sidebarCollapsed: !collapsed }) }
  }, [autoCollapse, collapsed, actions])
  useEffect(() => { setOverride(null) }, [route.view])
  useEffect(() => {
    const on = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); toggleCollapse() }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's') { e.preventDefault(); if (user) actions.sync() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [toggleCollapse, actions, user])
  const [menuOpen, setMenuOpen] = useState(false)
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    const on = () => setRoute(parseHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    const on = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) } }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const go = useCallback((r) => { location.hash = toHash({ view: 'notes', filter: 'all', ...r }); setMenuOpen(false) }, [])

  if (user === undefined) return <div className="login"><div className="muted">Loading…</div></div>
  if (!user) return pendingVerification ? <VerifyEmail /> : <Login />

  const props = { route, go, collapsed, toggleCollapse, openMenu: () => setMenuOpen(true), openPalette: () => setPalette(true) }
  const V = { dashboard: Dashboard, notes: Notes, words: Words, practice: Practice, markdown: MarkdownView, typing: Typing, todos: Todos, settings: Settings }[route.view] || Dashboard

  return (
    <div className="app">
      <Sidebar route={route} go={go} open={menuOpen} close={() => setMenuOpen(false)} collapsed={collapsed} toggleCollapse={toggleCollapse} />
      <div className="main"><Suspense fallback={<div className="empty">Loading…</div>}><V {...props} /></Suspense></div>
      {route.view !== 'practice' && <Reminder go={go} />}
      {palette && <Palette go={go} close={() => setPalette(false)} />}
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
