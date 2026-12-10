import { createClient } from '@supabase/supabase-js';

let cachedClient = null;
let cachedMode = 'sandbox';

export async function initSupabase() {
  if (cachedClient !== null) {
    return { client: cachedClient, mode: cachedMode };
  }

  let url = import.meta.env.VITE_SUPABASE_URL || '';
  let key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

  if (!url || !key) {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const cfg = await res.json();
        url = cfg.supabaseUrl || '';
        key = cfg.supabaseAnonKey || '';
      }
    } catch {
      // Fallback to sandbox mode
    }
  }

  if (url && key) {
    cachedClient = createClient(url, key, {
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    });
    cachedMode = 'supabase';
  } else {
    cachedClient = undefined;
    cachedMode = 'sandbox';
  }

  return { client: cachedClient, mode: cachedMode };
}

export async function fetchRoomScores(client, roomCode) {
  const normalized = roomCode.toUpperCase();
  if (client) {
    const { data, error } = await client
      .from('scores')
      .select('*')
      .eq('room_code', normalized)
      .order('score', { ascending: false })
      .order('avg_reaction_ms', { ascending: true })
      .limit(20);

    if (!error && Array.isArray(data)) {
      return { scores: data, source: 'supabase' };
    }
  }

  const res = await fetch(`/api/scores?room=${encodeURIComponent(normalized)}`);
  const data = res.ok ? await res.json() : [];
  return { scores: data, source: 'sandbox' };
}

export async function submitRoomScore(client, payload) {
  const normalized = {
    ...payload,
    room_code: payload.room_code.toUpperCase(),
  };

  if (client) {
    const { data, error } = await client
      .from('scores')
      .insert([normalized])
      .select()
      .single();

    if (!error && data) {
      return { entry: data, source: 'supabase' };
    }
  }

  const res = await fetch('/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(normalized),
  });
  const data = await res.json();
  return { entry: data, source: 'sandbox' };
}
