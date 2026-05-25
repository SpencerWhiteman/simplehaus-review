# Simplehaus Review — Setup Guide

A Frame.io-style video review tool backed by Google Drive, built for Simplehaus client work.

---

## What You're Deploying

| Piece | Where | What it does |
|---|---|---|
| Frontend | Vercel | Next.js app — login, project dashboard, video player + comments |
| Backend | Railway (Node service) | REST API — auth, projects, videos, comments |
| Database | Railway (Postgres) | Stores users, projects, comments, timecodes |
| Video storage | Google Drive | Your existing Drive — videos stream directly from there |

---

## Step 1: Google Cloud Setup (15 min)

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (e.g. "simplehaus-review")
3. Enable APIs:
   - Search "Google Drive API" → Enable
   - Search "Google OAuth2 API" → Enable
4. Go to **Credentials** → **Create Credentials** → **OAuth 2.0 Client ID**
   - Application type: **Web application**
   - Authorized redirect URIs: add `https://your-railway-app.railway.app/api/auth/google/callback`
   - (Also add `http://localhost:4000/api/auth/google/callback` for local dev)
5. Copy your **Client ID** and **Client Secret** — you'll need these next

---

## Step 2: Deploy Backend to Railway (10 min)

1. Go to [railway.app](https://railway.app) and create a new project
2. Click **Deploy from GitHub repo** → connect this repo → select the `backend` folder
3. Add a **Postgres** database plugin to the same project
4. Set environment variables (Settings → Variables):

```
GOOGLE_CLIENT_ID=         # from Step 1
GOOGLE_CLIENT_SECRET=     # from Step 1
GOOGLE_REDIRECT_URI=      # https://<your-railway-domain>/api/auth/google/callback
DATABASE_URL=             # auto-filled by Railway when you add Postgres
JWT_SECRET=               # run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
FRONTEND_URL=             # your Vercel URL (fill in after Step 3)
NODE_ENV=production
```

5. Once deployed, run the migration:
   - In Railway, open a shell on your service
   - Run: `npm run migrate`

6. Copy your Railway service URL (e.g. `https://simplehaus-review-backend.railway.app`)

---

## Step 3: Deploy Frontend to Vercel (5 min)

1. Go to [vercel.com](https://vercel.com) → New Project → import this repo
2. Set **Root Directory** to `frontend`
3. Add environment variable:
```
NEXT_PUBLIC_API_URL=https://your-railway-backend.railway.app
```
4. Deploy. Copy your Vercel URL.

5. Go back to Railway and update `FRONTEND_URL` with your Vercel URL.
6. Go back to Google Cloud Console and add your Vercel URL to authorized redirect URIs.

---

## Step 4: First Login

1. Open your Vercel URL
2. Click "Continue with Google" — log in with your Google account (the one that owns the Drive videos)
3. You'll land on the Projects dashboard

---

## Step 5: Create Your First Project

1. Click **+ New Project**
2. Give it a name (e.g. "Clockworks Customer Story")
3. For **Google Drive Folder ID**: open the folder in Drive, copy the ID from the URL:
   ```
   https://drive.google.com/drive/folders/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs
                                          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                          This is the folder ID
   ```
4. Create the project, then click **↻ Sync from Drive**
5. Your videos will appear — click one to open the review player

---

## Step 6: Invite a Client

1. Inside a project, enter their email in the **Invite Client** field
2. They'll need to sign in with Google (their Google account must match the email you invite)
3. Once signed in, they can view videos, add timecode comments, and you can reply + resolve

---

## How the Review Flow Works

- **Client opens a video** → clicks play, sees the timeline
- **To comment**: pause the video → click **"Comment at 0:42"** → type their note → Post
- **Yellow dots** on the timeline = open comments. Green = resolved.
- **Click any dot** or **any comment** → video jumps to that timecode
- **You reply** → mark it **Resolved** when addressed

---

## Local Development

```bash
# Backend
cd backend
npm install
cp .env.example .env   # fill in your values
npm run migrate        # create tables
npm run dev            # runs on :4000

# Frontend (separate terminal)
cd frontend
npm install
cp .env.example .env.local
# set NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev            # runs on :3000
```

---

## Notes

- Videos stream directly from Google Drive using your OAuth token — no re-encoding or storage costs
- Comment data lives in Postgres (Railway) — tiny footprint, easy to export
- Clients must have a Google account to log in (this is a known limitation — future version could support magic-link email auth)
- For large files (>500MB), Drive streaming may buffer. This tool is optimized for final/near-final review cuts, not raw 4K dailies.
