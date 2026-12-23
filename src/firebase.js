import { initializeApp } from 'firebase/app'
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, updateProfile, reload,
} from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.NOTESYNC_FIREBASE_API_KEY,
  authDomain: import.meta.env.NOTESYNC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.NOTESYNC_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.NOTESYNC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.NOTESYNC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.NOTESYNC_FIREBASE_APP_ID,
}

export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.authDomain)
// Names (never values) of required settings that were missing when the site was built.
export const missingConfig = [['apiKey', 'NOTESYNC_FIREBASE_API_KEY'], ['authDomain', 'NOTESYNC_FIREBASE_AUTH_DOMAIN'], ['projectId', 'NOTESYNC_FIREBASE_PROJECT_ID']]
  .filter(([k]) => !config[k]).map(([, name]) => name)

export const app = firebaseConfigured ? initializeApp(config) : null
export const auth = app ? getAuth(app) : null
// Offline cache: reloads read from IndexedDB first, so listeners only pay for changed docs.
export const db = app
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null

export const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.+_-]{4,62})@(gmail|googlemail)\.com$/i

export async function loginWithGoogle() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try { return await signInWithPopup(auth, provider) }
  catch (e) {
    // Popups are often blocked on phones / in-app browsers: fall back to a full-page redirect.
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, provider)
    throw e
  }
}

export async function signUpWithEmail(name, email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() })
  await sendEmailVerification(cred.user)
  return cred
}
export const signInWithEmail = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password)
export const resendVerification = () => sendEmailVerification(auth.currentUser)
export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim())
export const refreshUser = async () => { await reload(auth.currentUser); await auth.currentUser.getIdToken(true); return auth.currentUser }
export const logout = () => signOut(auth)

// Human-friendly Firebase auth errors.
export function authMessage(e) {
  const m = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with this email. Sign up first.',
    'auth/email-already-in-use': 'An account with this email already exists. Sign in instead (or use Google).',
    'auth/weak-password': 'Password is too weak — use at least 8 characters.',
    'auth/invalid-email': 'That email address is not valid.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before finishing.',
    'auth/cancelled-popup-request': '',
    'auth/unauthorized-domain': 'This website’s domain is not authorised in Firebase (Authentication › Settings › Authorized domains).',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase (Authentication › Sign-in method).',
  }
  return e?.code in m ? m[e.code] : (e?.message || 'Something went wrong.').replace(/^Firebase: /, '')
}
