# Reflex Arena — Supabase Builder Day

A 60-second multiplayer reaction & webcam-motion duel built with **Supabase Postgres**, **Supabase Realtime** (Presence + Postgres Changes), **React**, **Vite**, and **Express**.

## Features
- **Instant Multiplayer Rooms:** Join `TORONTO-MAIN` or any custom room via `?room=CODE` with zero login friction.
- **Supabase Realtime Presence & Live Leaderboard:** See active players in the room and watch scores stream in real time.
- **Camera Motion Mode (Optional):** Browser-native `<video>` + `<canvas>` luminance-delta motion trigger (wave or nod to strike) with instant Tap/Spacebar fallback.
- **Sandbox Fallback:** Automatically falls back to `/api/scores` in-memory mode if Supabase environment variables are not set.

## Quick Start

1. **Create Supabase Tables:** Run [supabase/schema.sql](./supabase/schema.sql) in your Supabase SQL Editor.
2. **Configure Environment:** Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. **Run Locally:**
   ```bash
   npm install
   npm run build
   npm start
   ```
   Open `http://localhost:3001`.

## Deploy to Render.com
1. Push this repo to a **public GitHub repository**.
2. Create a new **Web Service** on Render connected to the repo (or use `render.yaml`).
3. Set Build Command: `npm install && npm run build` and Start Command: `npm start`.
4. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Render Environment Variables.
