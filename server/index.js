import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json());

// In-memory sandbox fallback so the Render URL always works even without Supabase keys
const sandboxScores = [
  {
    id: 'seed-1',
    room_code: 'TORONTO-MAIN',
    handle: 'kestrel',
    input_mode: 'tap',
    score: 4620,
    avg_reaction_ms: 214,
    best_reaction_ms: 176,
    accuracy_pct: 100,
    created_at: new Date(Date.now() - 180000).toISOString(),
  },
  {
    id: 'seed-2',
    room_code: 'TORONTO-MAIN',
    handle: 'vortex',
    input_mode: 'camera',
    score: 4190,
    avg_reaction_ms: 248,
    best_reaction_ms: 198,
    accuracy_pct: 100,
    created_at: new Date(Date.now() - 120000).toISOString(),
  },
  {
    id: 'seed-3',
    room_code: 'TORONTO-MAIN',
    handle: 'monolith',
    input_mode: 'tap',
    score: 3840,
    avg_reaction_ms: 279,
    best_reaction_ms: 221,
    accuracy_pct: 80,
    created_at: new Date(Date.now() - 60000).toISOString(),
  },
];

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get('/api/health', (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  res.json({
    ok: true,
    mode: supabaseUrl && supabaseAnonKey ? 'supabase' : 'sandbox',
    timestamp: new Date().toISOString(),
  });
});

// Runtime config so Render env vars work immediately without rebuilding client bundle
app.get('/api/config', (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  res.json({
    supabaseUrl,
    supabaseAnonKey,
    mode: supabaseUrl && supabaseAnonKey ? 'supabase' : 'sandbox',
  });
});

app.get('/api/scores', (req, res) => {
  const room = String(req.query.room || 'TORONTO-MAIN').toUpperCase();
  const filtered = sandboxScores
    .filter((s) => s.room_code === room)
    .sort((a, b) => b.score - a.score || a.avg_reaction_ms - b.avg_reaction_ms)
    .slice(0, 25);
  res.json(filtered);
});

app.post('/api/scores', (req, res) => {
  const {
    room_code = 'TORONTO-MAIN',
    handle = 'guest',
    input_mode = 'tap',
    score = 0,
    avg_reaction_ms = 0,
    best_reaction_ms = 0,
    accuracy_pct = 0,
  } = req.body || {};

  const entry = {
    id: `sbx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    room_code: String(room_code).toUpperCase().slice(0, 24),
    handle: String(handle).trim().slice(0, 18) || 'guest',
    input_mode: input_mode === 'camera' ? 'camera' : 'tap',
    score: Math.max(0, Math.round(Number(score) || 0)),
    avg_reaction_ms: Math.max(0, Math.round(Number(avg_reaction_ms) || 0)),
    best_reaction_ms: Math.max(0, Math.round(Number(best_reaction_ms) || 0)),
    accuracy_pct: Math.min(100, Math.max(0, Math.round(Number(accuracy_pct) || 0))),
    created_at: new Date().toISOString(),
  };

  sandboxScores.push(entry);
  if (sandboxScores.length > 200) sandboxScores.shift();
  res.status(201).json(entry);
});

app.use(express.static(distDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Reflex Arena server listening on http://0.0.0.0:${PORT}`);
});
