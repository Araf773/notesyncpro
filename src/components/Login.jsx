import { useState } from 'react'
import { NotebookPen, Eye, EyeOff, MailCheck, Loader2 } from 'lucide-react'
import { useStore } from '../store'
import { ThemeButton } from './Topbar'
import {
  firebaseConfigured, missingConfig, loginWithGoogle, signInWithEmail, signUpWithEmail, resetPassword,
  resendVerification, refreshUser, logout, authMessage, GMAIL_RE,
} from '../firebase'

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
)

function Shell({ children }) {
  return (
    <div className="login">
      <div className="login-theme"><ThemeButton /></div>
      <div className="card auth-card">
        <div className="brand-mark" style={{ width: 56, height: 56, borderRadius: 16, margin: '0 auto' }}><NotebookPen size={28} /></div>
        {children}
      </div>
    </div>
  )
}

export default function Login() {
  const { enterOffline } = useStore()
  const [mode, setMode] = useState('signin') // signin | signup | reset
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  const run = async (what, fn) => {
    setErr(''); setInfo(''); setBusy(what)
    try { await fn() } catch (e) { setErr(authMessage(e)) } finally { setBusy('') }
  }

  const gmailOk = GMAIL_RE.test(email.trim())
  const pwOk = pw.length >= 8 && /[a-zA-Z]/.test(pw) && /\d/.test(pw)

  const submit = (e) => {
    e.preventDefault()
    if (mode === 'reset') return run('reset', async () => { await resetPassword(email); setInfo('Password reset link sent. Check your inbox (and spam).') })
    if (mode === 'signin') return run('email', () => signInWithEmail(email, pw))
    if (!gmailOk) return setErr('Please use a valid Gmail address (name@gmail.com).')
    if (!pwOk) return setErr('Password needs at least 8 characters with letters and numbers.')
    if (pw !== pw2) return setErr('Passwords do not match.')
    run('email', () => signUpWithEmail(name, email, pw))
  }

  if (!firebaseConfigured) {
    return (
      <Shell>
        <h1 className="display auth-title">NoteSync <span style={{ color: 'var(--blue)' }}>Pro</span></h1>
        <p className="muted auth-sub">Cloud sign-in isn’t set up on this site yet.</p>
        <div className="auth-msg error small" style={{ textAlign: 'left' }}>
          Missing when this version was built:<br />{missingConfig.map((n) => <code key={n} style={{ display: 'block' }}>{n}</code>)}
          Add them in your host’s environment variables (Production), then redeploy.
        </div>
        <button className="btn auth-btn" onClick={enterOffline}>Continue offline on this device</button>
      </Shell>
    )
  }

  return (
    <Shell>
      <div>
        <h1 className="display auth-title">NoteSync <span style={{ color: 'var(--blue)' }}>Pro</span></h1>
        <p className="muted auth-sub">
          {mode === 'signup' ? 'Create your account with Gmail' : mode === 'reset' ? 'Reset your password' : 'Sign in to sync your notes across devices'}
        </p>
      </div>

      {mode !== 'reset' && <>
        <button className="btn auth-btn" disabled={!!busy} onClick={() => run('google', loginWithGoogle)}>
          {busy === 'google' ? <Loader2 size={18} className="spin" /> : <GoogleIcon />} Continue with Google
        </button>
        <div className="auth-or"><span>OR</span></div>
      </>}

      <form onSubmit={submit} className="auth-form" noValidate>
        {mode === 'signup' && (
          <label className="field">Name
            <input className="input" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label className="field">{mode === 'signup' ? 'Gmail address' : 'Email'}
          <input className="input" type="email" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {mode === 'signup' && email && !gmailOk && <span className="small" style={{ color: 'var(--amber-text)', fontWeight: 400 }}>Only Gmail addresses (@gmail.com) can sign up.</span>}
        </label>
        {mode !== 'reset' && (
          <label className="field">
            <span className="row between">Password
              {mode === 'signin' && <button type="button" className="link-btn" onClick={() => { setMode('reset'); setErr(''); setInfo('') }}>Forgot password?</button>}
            </span>
            <span style={{ position: 'relative', display: 'block' }}>
              <input className="input" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="••••••••" value={pw} onChange={(e) => setPw(e.target.value)} style={{ paddingRight: 42 }} required />
              <button type="button" className="icon-btn sm" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 8, top: 8 }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </span>
            {mode === 'signup' && pw && !pwOk && <span className="small" style={{ color: 'var(--amber-text)', fontWeight: 400 }}>At least 8 characters, with letters and numbers.</span>}
          </label>
        )}
        {mode === 'signup' && (
          <label className="field">Confirm password
            <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          </label>
        )}

        {err && <div className="auth-msg error" role="alert">{err}</div>}
        {info && <div className="auth-msg ok" role="status">{info}</div>}

        <button className="btn auth-submit" disabled={!!busy}>
          {busy === 'email' || busy === 'reset' ? <Loader2 size={17} className="spin" /> : null}
          {mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
        </button>
      </form>

      <div className="muted" style={{ textAlign: 'center' }}>
        {mode === 'signin' && <>Don’t have an account? <button className="link-btn strong" onClick={() => { setMode('signup'); setErr('') }}>Sign up</button></>}
        {mode === 'signup' && <>Already have an account? <button className="link-btn strong" onClick={() => { setMode('signin'); setErr('') }}>Sign in</button></>}
        {mode === 'reset' && <button className="link-btn strong" onClick={() => { setMode('signin'); setErr(''); setInfo('') }}>Back to sign in</button>}
      </div>
      <button className="link-btn small" style={{ margin: '0 auto' }} onClick={enterOffline}>or continue offline without an account</button>
    </Shell>
  )
}

export function VerifyEmail() {
  const { pendingVerification: u, refreshAuth } = useStore()
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const act = async (what, fn) => { setBusy(what); setMsg(''); try { await fn() } catch (e) { setMsg(authMessage(e)) } finally { setBusy('') } }
  return (
    <Shell>
      <MailCheck size={40} color="var(--blue-text)" style={{ margin: '0 auto' }} />
      <div>
        <h1 className="display auth-title" style={{ fontSize: 24 }}>Verify your Gmail</h1>
        <p className="muted auth-sub">We sent a verification link to <b style={{ color: 'var(--fg)' }}>{u.email}</b>. Open it, then come back and press the button below.</p>
      </div>
      <button className="btn auth-submit" disabled={!!busy} onClick={() => act('check', async () => {
        const fresh = await refreshUser(); refreshAuth()
        if (!fresh.emailVerified) setMsg('Not verified yet. Check your inbox and spam folder.')
      })}>{busy === 'check' && <Loader2 size={17} className="spin" />} I’ve verified my email</button>
      <button className="btn auth-btn" disabled={!!busy} onClick={() => act('resend', async () => { await resendVerification(); setMsg('A new link was sent.') })}>Resend link</button>
      {msg && <div className="auth-msg ok" role="status">{msg}</div>}
      <button className="link-btn small" style={{ margin: '0 auto' }} onClick={logout}>Use a different account</button>
    </Shell>
  )
}
