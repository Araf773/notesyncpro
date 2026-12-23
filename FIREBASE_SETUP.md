# NoteSync Pro — Firebase & Vercel setup (step by step)

Follow these in order. Takes about 15 minutes. You need a Google account.

---

## Part 1 — Create the Firebase project

1. Open **https://console.firebase.google.com** and sign in.
2. Click **Create a project** (or **Add project**).
3. **Project name**: e.g. `notesync-pro` → **Continue**.
4. **Google Analytics**: turn it **off** (not needed) → **Create project**.
5. Wait until it says *Your new project is ready* → **Continue**.

---

## Part 2 — Register the web app (this gives you the 6 values)

1. On the project home page, click the **web icon `</>`** ("Add app" → Web).
2. **App nickname**: `NoteSync Web`.
3. Leave **"Also set up Firebase Hosting"** unticked (you use Vercel).
4. Click **Register app**.
5. You'll see a code block like this:

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "notesync-pro.firebaseapp.com",
     projectId: "notesync-pro",
     storageBucket: "notesync-pro.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abc123..."
   };
   ```

6. Copy these six values somewhere for now → **Continue to console**.

> Lost it? **⚙ Project settings** (gear next to *Project Overview*) → **General** → scroll to **Your apps** → **SDK setup and configuration** → **Config**.

### Which value goes in which variable

| Firebase config field | Environment variable                     |
|-----------------------|------------------------------------------|
| `apiKey`              | `NOTESYNC_FIREBASE_API_KEY`              |
| `authDomain`          | `NOTESYNC_FIREBASE_AUTH_DOMAIN`          |
| `projectId`           | `NOTESYNC_FIREBASE_PROJECT_ID`           |
| `storageBucket`       | `NOTESYNC_FIREBASE_STORAGE_BUCKET`       |
| `messagingSenderId`   | `NOTESYNC_FIREBASE_MESSAGING_SENDER_ID`  |
| `appId`               | `NOTESYNC_FIREBASE_APP_ID`               |

Copy only the text **inside** the quotes.

---

## Part 3 — Turn on sign-in methods

1. Left menu → **Build › Authentication** → **Get started**.
2. Tab **Sign-in method**:
   - Click **Google** → toggle **Enable** → choose a **Project support email** (your Gmail) → **Save**.
   - Click **Add new provider** → **Email/Password** → toggle the first switch **Enable** (leave *Email link* off) → **Save**.
3. Tab **Settings** → **Authorized domains** → **Add domain**:
   - add your Vercel address, e.g. `notesync-pro.vercel.app`
   - add your custom domain too, if you have one.
   - (`localhost` is already there for testing on your PC.)
4. Optional — tab **Templates**: open *Email address verification* and *Password reset*, click the pencil, and set **Sender name** to `NoteSync Pro`.

---

## Part 4 — Create the database and lock it down

1. Left menu → **Build › Firestore Database** → **Create database**.
2. **Location**: pick the one closest to you (e.g. `asia-south1 (Mumbai)`). This can't be changed later.
3. Choose **Start in production mode** → **Create**.
4. Open the **Rules** tab, delete everything there, paste the whole content of the file `firestore.rules` from this project, then click **Publish**.

These rules mean: a user can only read/write their own notes, and only after their email is verified. Nobody else — not even other signed-in users — can see your data.

---

## Part 5 — Protect the API key (recommended)

The Firebase web `apiKey` is **not a secret** — it is always visible in the browser for every Firebase website, and that's by design. Your data is protected by the login + Firestore rules (Part 4), not by hiding the key. You can still stop other websites from using it:

1. Open **https://console.cloud.google.com/apis/credentials**. Click the **project picker** at the top (next to the Google Cloud logo) → **All** tab → choose the project with the **same name/ID as your Firebase project**. (Other projects, e.g. a Gemini API one, won't have this key.)
2. Under **API Keys**, click the key named **Browser key (auto created by Firebase)**.
3. **Application restrictions** → **Websites** → **Add** each of:
   - `https://notesync-pro.vercel.app/*` (your Vercel address)
   - `https://notesync-pro.firebaseapp.com/*` (your `authDomain` — needed for Google sign-in)
   - `http://localhost:5173/*` (testing on your PC)
4. **Save**. Changes can take a few minutes.

---

## Part 6 — Run it on your PC

1. In the project folder, copy the example file:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Open `.env.local` and paste the six values after the `=` signs (no quotes, no spaces):

   ```
   NOTESYNC_FIREBASE_API_KEY=AIzaSy...
   NOTESYNC_FIREBASE_AUTH_DOMAIN=notesync-pro.firebaseapp.com
   NOTESYNC_FIREBASE_PROJECT_ID=notesync-pro
   NOTESYNC_FIREBASE_STORAGE_BUCKET=notesync-pro.firebasestorage.app
   NOTESYNC_FIREBASE_MESSAGING_SENDER_ID=1234567890
   NOTESYNC_FIREBASE_APP_ID=1:1234567890:web:abc123...
   ```

3. Start it:

   ```powershell
   npm install
   npm run dev
   ```

4. Open **http://localhost:5173** → you should see the sign-in page with *Continue with Google*.

`.env.local` is in `.gitignore`, so it is never uploaded to GitHub.

---

## Part 7 — Put it online with Vercel

1. Push the project to a GitHub repository.
2. **https://vercel.com** → **Add New… › Project** → import the repository.
3. **Framework Preset**: Vite (auto-detected). Build command `npm run build`, output `dist` (defaults).
4. Open **Environment Variables** and add the six variables from the table in Part 2, same names, same values.
   - The `NOTESYNC_` names don't trigger Vercel's "VITE_ prefix" warning. If Vercel still shows a warning on any of them, click **Change to Config** — that is fine for these values (see Part 5).
5. Click **Deploy**.
6. Copy the final address (e.g. `notesync-pro.vercel.app`) and make sure it is in **Authorized domains** (Part 3, step 3) and in the API key's website list (Part 5).

After changing environment variables in Vercel later, go to **Deployments → ⋯ → Redeploy** — the values are built into the site at build time.

---

## Part 8 — Check that everything works

1. Open the site → **Continue with Google** → you land on the dashboard.
2. Write a note, press **Sync** (or wait 10 s) → the pill shows **Synced**.
3. Firebase console → **Firestore Database › Data**: you should see `users › (your id) › notes`.
4. Open the site on your phone, sign in with the same Google account → the note is there. Edit it on one device and watch it update on the other.
5. Test the email sign-up: **Sign up** with another Gmail → check that inbox for the verification link → click it → back on the site press **I've verified my email**.

---

## Troubleshooting

| Message / problem | Fix |
|---|---|
| *This website's domain is not authorised…* | Add the domain in Authentication › Settings › Authorized domains (Part 3). |
| *This sign-in method is not enabled…* | Enable Google / Email-Password (Part 3). |
| *Sync error* / *Missing or insufficient permissions* | Rules not published, or email not verified yet (Part 4). |
| Sign-in page says cloud sign-in isn't set up | Environment variables missing or misspelled; on Vercel, redeploy after adding them. |
| Google sign-in fails only on the live site | API key website restriction is missing your Vercel address or the `firebaseapp.com` address (Part 5). |
| Verification / reset email not arriving | Check spam; send again from the app. |

## Free-plan limits (Spark)
50,000 document reads and 20,000 writes per day, 1 GiB storage. The app batches writes every 10 seconds and caches data on each device, so normal personal use stays far below this.
