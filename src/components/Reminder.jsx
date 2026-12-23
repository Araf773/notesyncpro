import { useEffect, useState } from 'react'
import { Brain, X } from 'lucide-react'
import { useStore, wordsInRange } from '../store'

// Fires once a day at the chosen time while the app is open (any device). Missed today? Shows on next open.
export default function Reminder({ go }) {
  const { settings, data, user } = useStore()
  const [show, setShow] = useState(false)
  const key = 'notesync-reminded-' + (user?.uid || '')

  useEffect(() => {
    if (!settings.reminderOn) return
    const check = () => {
      const now = new Date()
      const [h, m] = (settings.reminderTime || '20:00').split(':').map(Number)
      const due = new Date(now); due.setHours(h, m, 0, 0)
      const today = now.toDateString()
      if (now >= due && localStorage.getItem(key) !== today && Object.keys(data.words).length) {
        localStorage.setItem(key, today)
        setShow(true)
        const n = wordsInRange(data.words, settings.reminderSet).length
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
          const notif = new Notification('NoteSync quiz time', { body: `${n} words ready — test what you remember.`, tag: 'notesync-quiz' })
          notif.onclick = () => { window.focus(); start() }
        }
      }
    }
    check()
    const t = setInterval(check, 30000)
    return () => clearInterval(t)
  }, [settings.reminderOn, settings.reminderTime, settings.reminderSet, data.words, key]) // eslint-disable-line

  const start = () => { setShow(false); go({ view: 'practice', filter: 'mcq', value: settings.reminderSet }) }
  if (!show) return null
  const n = wordsInRange(data.words, settings.reminderSet).length
  return (
    <div className="toast" role="alert">
      <Brain size={26} color="var(--green-text)" />
      <div style={{ flex: 1 }}><b>Quiz time!</b><div className="small muted">{n} words in your {settings.reminderSet === 'due' ? 'review' : settings.reminderSet} set are waiting.</div></div>
      <button className="btn green" onClick={start}>Start</button>
      <button className="icon-btn sm" aria-label="Dismiss" onClick={() => setShow(false)}><X size={14} /></button>
    </div>
  )
}
