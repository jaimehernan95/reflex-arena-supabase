# Contributing to Reflex Arena

## Local Development

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Optional: copy `.env.example` to `.env` and add your `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Without `.env`, the app runs in `SANDBOX MODE` using in-memory `/api/scores`.
3. Start the dev server (Vite + Express):
   ```bash
   npm run dev
   ```
4. Build and verify production bundle:
   ```bash
   npm run build && npm start
   ```

## Pull Request Checklist
- [ ] `npm run build` completes with zero errors.
- [ ] No secrets or `.env` files are staged.
- [ ] UI changes preserve Light/Dark mode and `tabular-nums` alignment.
