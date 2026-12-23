# NoteSync Pro

Private notes, a word bank, auto-generated flashcards / quizzes and typing practice — synced live across all your devices with Firebase.

## Features
- **Sign in**: Google, or create an account with a Gmail address + password (email verification required). Password reset by email. Optional offline mode (data stays on that device only).
- **Notes**: rich editor (headings, fonts, sizes, colour, multi-colour highlight, sub/superscript, alignment, bullet / numbered / check lists, indent, quotes, code blocks, tables, links, images, dividers), outline, word count, focus mode, export (Markdown / HTML / text / print-PDF). Folders, pinning, tags, trash, Ctrl+K search. Collapsible sidebar with auto-collapse while writing.
- **Word bank**: add / edit inline, filter by week / month / book, import CSV / TSV / JSON / “word - meaning” lists, export CSV / JSON, mastery levels.
- **Practice**: flashcards, multiple choice, typed quiz — weekly, monthly, all or due words; spaced repetition; daily quiz reminder.
- **Typing practice**: tests built from your words, meanings, example sentences, notes or pasted text; live WPM / accuracy, keyboard guide, history.
- **Markdown viewer**: drop .md files, preview, import as notes.
- Dark / light theme, phone and desktop layouts.

## How sync works (and stays inside Firebase’s free limits)
- **Reads**: realtime `onSnapshot` listeners — changes from another device appear immediately. An offline cache (IndexedDB) means a reload only downloads documents that changed.
- **Writes**: edits show instantly and are **batched to Firestore every 10 s**, on the **Sync** button, or when you leave the tab — never one write per keystroke.

## Firebase setup (one time)
1. [Firebase console](https://console.firebase.google.com) → create a project.
2. **Authentication › Sign-in method** → enable **Google** and **Email/Password**.
3. **Authentication › Settings › Authorized domains** → add your production domain (e.g. `your-app.vercel.app`). `localhost` is there by default.
4. **Firestore Database** → Create database (production mode) → **Rules** tab → paste the contents of `firestore.rules` → **Publish**.
5. **Project settings › Your apps** → add a **Web app** → copy its config values.
6. Optional: **Authentication › Templates** → customise the verification / password-reset email sender name.

## Environment variables
Copy `.env.example` to `.env.local` (for local dev) and set the same six values in your host:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

## Run / build
```
npm install
npm run dev      # http://localhost:5173
npm run build    # production files in dist/
```

## Deploy on Vercel
Import the repository → framework **Vite** → add the six `VITE_FIREBASE_*` environment variables → Deploy. `vercel.json` already routes every path to the app.
