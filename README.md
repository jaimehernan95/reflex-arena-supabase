# Reflex Arena — Supabase Builder Day

[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-0ea5e9.svg)](./CONTRIBUTING.md)
[![CI](https://github.com/jaimehernan95/reflex-arena-supabase/actions/workflows/ci.yml/badge.svg)](https://github.com/jaimehernan95/reflex-arena-supabase/actions/workflows/ci.yml)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)

**Live 60-second multiplayer reaction & webcam-motion duel powered by Supabase Realtime, Postgres, and React.**

![Reflex Arena Workflow](./docs/assets/demo.svg)

---

## 30-Second Quickstart (Zero Paid Keys Required)

```bash
git clone https://github.com/jaimehernan95/reflex-arena-supabase.git
cd reflex-arena-supabase
npm install
npm run build
npm start
```

Open `http://localhost:3001` — the app runs immediately in `SANDBOX MODE` using in-memory `/api/scores`, or switches to `SUPABASE LIVE` when `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set.

---

## Connect Real Supabase (Postgres + Realtime)

1. Open your Supabase project's **SQL Editor**, paste [supabase/schema.sql](./supabase/schema.sql), and click **Run**.
2. Copy `.env.example` to `.env` (or set in Render Environment Variables):
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. Restart `npm start` — the header badge switches to `SUPABASE LIVE` and streams room Presence + Postgres `INSERT` scores in real time.

---

## Architecture

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS v4 | 5-round `performance.now()` reflex engine + Light/Dark UI |
| **Camera Mode** | Browser `<video>` + `<canvas>` | Frame-to-frame luminance delta motion trigger with Tap/Spacebar fallback |
| **Database & Realtime** | Supabase Postgres + Realtime | `rooms` & `scores` tables, RLS policies, Presence & `postgres_changes` |
| **Web Server & Fallback** | Express (`server/index.js`) | Serves `dist/`, `/healthz`, `/api/config`, and `/api/scores` sandbox |

See [docs/PRD.md](./docs/PRD.md) and [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for Mermaid diagrams.

## Directory Layout

```text
├── .github/workflows/ci.yml   # Build, SVG XML, and /healthz CI smoke check
├── docs/
│   ├── assets/demo.svg        # Animated workflow preview
│   ├── ARCHITECTURE.md        # System, sequence, and ER Mermaid diagrams
│   ├── CHECKLIST.md           # Builder Day execution checklist
│   └── PRD.md                 # 1-page Product Requirements Document
├── server/index.js            # Express static server + /healthz + sandbox API
├── src/
│   ├── components/CameraMotionDetector.jsx
│   ├── lib/supabaseClient.js
│   └── App.jsx
├── supabase/schema.sql        # Postgres tables, RLS policies, Realtime publication
└── render.yaml                # Render.com free-tier Web Service blueprint
```
