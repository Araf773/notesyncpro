# NoteSync Pro

Private notes, a word bank, auto-generated flashcards / quizzes and typing practice — synced live across all your devices with Firebase.

## Features
- **Sign in**: Google, or create an account with a Gmail address + password (email verification required). Password reset by email. Optional offline mode (data stays on that device only).
- **Notes**: rich editor (headings, fonts, sizes, colour, multi-colour highlight, sub/superscript, alignment, bullet / numbered / check lists, indent, quotes, code blocks, tables, links, images, dividers), outline, word count, focus mode, export (Markdown / HTML / text / print-PDF). Folders, pinning, tags, trash, Ctrl+K search. Collapsible sidebar with auto-collapse while writing.
- **Word bank**: add / edit inline, filter by week / month / book, import CSV / TSV / JSON / “word - meaning” lists, export CSV / JSON, mastery levels.
- **Practice**: flashcards, multiple choice, typed quiz — weekly, monthly, all or due words; spaced repetition; daily quiz reminder.
- **Typing practice**: tests built from your words, meanings, notes or pasted text; live WPM / accuracy, keyboard guide, history.
- **Markdown viewer**: drop .md files, preview, import as notes.
- Dark / light theme, phone and desktop layouts.

## How sync works (and stays inside Firebase’s free limits)
- **Reads**: realtime `onSnapshot` listeners — changes from another device appear immediately. An offline cache (IndexedDB) means a reload only downloads documents that changed.
- **Writes**: edits show instantly and are **batched to Firestore every 10 s**, on the **Sync** button, or when you leave the tab — never one write per keystroke.

## Setup
Full step-by-step guide (Firebase project, keys, sign-in, database rules, Vercel): **[FIREBASE_SETUP.md](FIREBASE_SETUP.md)**.

Environment variables (copy `.env.example` to `.env.local`, and add the same six in Vercel):

```
NOTESYNC_FIREBASE_API_KEY=
NOTESYNC_FIREBASE_AUTH_DOMAIN=
NOTESYNC_FIREBASE_PROJECT_ID=
NOTESYNC_FIREBASE_STORAGE_BUCKET=
NOTESYNC_FIREBASE_MESSAGING_SENDER_ID=
NOTESYNC_FIREBASE_APP_ID=
```

## Run / build
```
npm install
npm run dev      # http://localhost:5173
npm run build    # production files in dist/
```

## Deploy on Vercel
Import the repository → framework **Vite** → add the six `NOTESYNC_FIREBASE_*` environment variables → Deploy. `vercel.json` already routes every path to the app.
