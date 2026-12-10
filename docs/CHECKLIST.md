# Builder Day 50-Minute Execution Checklist

## Standing Rules (From Past Hackathons)
- [x] **Rule 1:** Lock `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `docs/CHECKLIST.md` before coding.
- [ ] **Rule 2:** Include `DEMO_SANDBOX` / graceful fallback alongside real Supabase so Render URL never crashes.
- [ ] **Rule 3:** Human-crafted UI (no emojis in buttons/headers, no purple-blue AI gradients, `tabular-nums` on ms/scores, Light/Dark toggle).

## 50-Minute Sprint Timeline
- **Min 0–5 (Now):** Pre-code gate sign-off + grab Supabase `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`.
- **Min 5–15:** Run `supabase/schema.sql` in Supabase SQL Editor; scaffold Express + Vite React + Tailwind + `@supabase/supabase-js`.
- **Min 15–30:** Build Reflex Arena 5-round engine (`performance.now()` precision), Supabase Realtime Presence, and Postgres Leaderboard.
- **Min 30–40:** Polish UI (Light/Dark toggle, `tabular-nums`, mobile-first tap targets, `README.md` + `render.yaml`).
- **Min 40–47:** Push public GitHub repo, deploy on Render.com with env vars, verify live URL on mobile & desktop.
- **Min 47–50:** Submit GitHub repo + Render URL on Builder Day city page before minute 90!
