# PRD — Reflex Arena (Supabase Builder Day)

**10-Word Hook:** Live 60-second multiplayer reflex duel powered by Supabase Realtime.

## 1. Problem & Why Voters Care
At Builder Day, 50+ attendees in the room want to test your app in 15 seconds on their phone or laptop before voting. Static CRUD apps feel slow and lonely; a live multiplayer reaction & speed-duel arena turns the entire room into instant competitors on one shared leaderboard.

## 2. Target Users & Success Metric
- **Users:** City attendees & judges opening the Render URL on mobile or desktop.
- **Success Metric:** < 5 seconds from opening URL to joining a live room and scoring on the Supabase-backed leaderboard.

## 3. The 3-Step Golden Demo Path (90 Seconds Live)
1. **Instant Entry (0–15s):** Open the live Render URL, enter a 1-word handle (or click Quick Play), and join the active city room (`TORONTO-MAIN` or custom room code). See live online players via Supabase Realtime Presence.
2. **60-Second Reflex Duel (15–60s):** Play 5 rapid-fire reflex & pattern rounds (tap-the-target / color-signal / sequence-snap). Each round computes reaction time in `ms` (`tabular-nums`), streaks, and accuracy, broadcasting live score updates to everyone in the room.
3. **Live Podium & City Leaderboard (60–90s):** Round finishes, final score persists to Supabase Postgres (`scores` table), and the city leaderboard updates in real time across all connected browsers.

## 4. P0 Must-Haves (50-Minute Scope)
- **Supabase Postgres:** `rooms` and `scores` tables with public read/insert RLS policies for frictionless Builder Day play.
- **Supabase Realtime:** Presence (live player count + active handles in room) + Postgres Changes / Broadcast (live leaderboard & round feed).
- **Reflex Arena Engine:** Crisp 5-round reflex game (reaction-ms + streak multiplier + false-start penalty), responsive on mobile & desktop.
- **Camera Motion Trigger (Optional Toggle):** Real-time browser `<video>` + `<canvas>` pixel-delta motion detector (wave hand / nod to trigger the hit!) with instant Tap/Spacebar fallback so stage demos never fail.
- **Monetization & Viral Hook:** Shareable room codes (`?room=TORONTO`) for live event booths, sponsor-branded tournaments, and esports/cognitive reaction benchmarking.
- **Human-Crafted UI:** Clean dark/light toggle, zero emojis in buttons/headers, `tabular-nums` for all ms/score readouts, clear Supabase connection status badge (`LIVE SUPABASE` vs `SANDBOX FALLBACK`).
- **Render.com Ready:** Single Node/Express + Vite build (`npm run build` + `npm start`), `render.yaml`, and `.env.example`.

## 5. Out-of-Scope Kill List (Do NOT Build Today)
- Email/password or OAuth login walls (blocks voters in 15s tests).
- Stripe billing, user profiles, avatars, or settings pages.
- Complex WebRTC video/audio or custom matchmaking queues.
- Multi-page routing or admin dashboards.
