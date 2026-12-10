import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Moon,
  Play,
  QrCode,
  RotateCcw,
  Sun,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import QRCode from 'qrcode';
import CameraMotionDetector from './components/CameraMotionDetector.jsx';
import {
  fetchRoomScores,
  initSupabase,
  submitRoomScore,
} from './lib/supabaseClient.js';

const TOTAL_ROUNDS = 5;

function getInitialRoom() {
  const params = new URLSearchParams(window.location.search);
  const r = params.get('room');
  return r ? r.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20) || 'TORONTO-MAIN' : 'TORONTO-MAIN';
}

function getInitialHandle() {
  const saved = localStorage.getItem('reflex_handle');
  if (saved) return saved;
  const num = Math.floor(10 + Math.random() * 89);
  return `pilot-${num}`;
}

export default function App() {
  const [dark, setDark] = useState(true);
  const [roomCode, setRoomCode] = useState(getInitialRoom);
  const [handle, setHandle] = useState(getInitialHandle);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const [sbClient, setSbClient] = useState(undefined);
  const [mode, setMode] = useState('sandbox');
  const [onlinePlayers, setOnlinePlayers] = useState([]);
  const [scores, setScores] = useState([]);
  const [liveNotice, setLiveNotice] = useState('');

  // Camera motion state
  const [cameraEnabled, setCameraEnabled] = useState(false);

  // Game state machine: idle | waiting | go | round_result | false_start | finished
  const [phase, setPhase] = useState('idle');
  const [round, setRound] = useState(0);
  const [reactionTimes, setReactionTimes] = useState([]);
  const [falseStarts, setFalseStarts] = useState(0);
  const [lastMs, setLastMs] = useState(null);
  const [totalScore, setTotalScore] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const goTimeRef = useRef(0);
  const timerRef = useRef(null);
  const phaseRef = useRef(phase);
  const roundRef = useRef(round);
  const scoreRef = useRef(totalScore);
  const reactionsRef = useRef(reactionTimes);
  const falseStartsRef = useRef(falseStarts);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(() => {
    scoreRef.current = totalScore;
  }, [totalScore]);
  useEffect(() => {
    reactionsRef.current = reactionTimes;
  }, [reactionTimes]);
  useEffect(() => {
    falseStartsRef.current = falseStarts;
  }, [falseStarts]);

  useEffect(() => {
    localStorage.setItem('reflex_handle', handle);
  }, [handle]);

  // Initialize Supabase client & load initial leaderboard
  useEffect(() => {
    let active = true;
    initSupabase().then(({ client, mode: detectedMode }) => {
      if (!active) return;
      setSbClient(client);
      setMode(detectedMode);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadScores = useCallback(async (client, room) => {
    const { scores: list } = await fetchRoomScores(client, room);
    setScores(list);
  }, []);

  // Subscribe to Supabase Realtime Presence + Postgres Changes for the active room
  useEffect(() => {
    if (sbClient === undefined && mode === 'supabase') return;

    loadScores(sbClient, roomCode);

    if (!sbClient) {
      setOnlinePlayers([handle || 'guest']);
      return;
    }

    const channelName = `arena:${roomCode}`;
    const channel = sbClient.channel(channelName, {
      config: {
        presence: { key: `${handle}-${Math.random().toString(36).slice(2, 6)}` },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const names = Object.values(state)
          .flat()
          .map((p) => p.handle)
          .filter(Boolean);
        setOnlinePlayers(Array.from(new Set(names)));
      })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'scores',
          filter: `room_code=eq.${roomCode}`,
        },
        (payload) => {
          const incoming = payload.new;
          setScores((prev) => {
            const exists = prev.some((item) => item.id === incoming.id);
            const next = exists ? prev : [incoming, ...prev];
            return [...next]
              .sort((a, b) => b.score - a.score || a.avg_reaction_ms - b.avg_reaction_ms)
              .slice(0, 20);
          });
          setLiveNotice(`${incoming.handle} scored ${incoming.score.toLocaleString()} pts (${incoming.avg_reaction_ms} ms)`);
          setTimeout(() => setLiveNotice(''), 3500);
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            handle: handle || 'guest',
            joined_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      sbClient.removeChannel(channel);
    };
  }, [sbClient, mode, roomCode, handle, loadScores]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const scheduleNextRound = useCallback(
    (nextRoundNum) => {
      clearTimers();
      setRound(nextRoundNum);
      setPhase('waiting');
      const delay = 1100 + Math.floor(Math.random() * 1700);
      timerRef.current = setTimeout(() => {
        goTimeRef.current = performance.now();
        setPhase('go');
      }, delay);
    },
    [clearTimers]
  );

  const startGame = useCallback(() => {
    clearTimers();
    setReactionTimes([]);
    setFalseStarts(0);
    setLastMs(null);
    setTotalScore(0);
    scheduleNextRound(1);
  }, [clearTimers, scheduleNextRound]);

  const finishMatch = useCallback(
    async (times, finalScore, penalties) => {
      setPhase('finished');
      setSubmitting(true);
      const avgMs = times.length
        ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
        : 0;
      const bestMs = times.length ? Math.min(...times) : 0;
      const totalAttempts = times.length + penalties;
      const accuracy = totalAttempts
        ? Math.round((times.length / totalAttempts) * 100)
        : 100;

      try {
        const { entry } = await submitRoomScore(sbClient, {
          room_code: roomCode,
          handle: handle.trim() || 'guest',
          input_mode: cameraEnabled ? 'camera' : 'tap',
          score: finalScore,
          avg_reaction_ms: avgMs,
          best_reaction_ms: bestMs,
          accuracy_pct: accuracy,
        });
        if (entry) {
          setScores((prev) => {
            const exists = prev.some((item) => item.id === entry.id);
            const next = exists ? prev : [entry, ...prev];
            return [...next]
              .sort((a, b) => b.score - a.score || a.avg_reaction_ms - b.avg_reaction_ms)
              .slice(0, 20);
          });
        }
      } finally {
        setSubmitting(false);
      }
    },
    [sbClient, roomCode, handle, cameraEnabled]
  );

  const handleStrike = useCallback(() => {
    const currentPhase = phaseRef.current;

    if (currentPhase === 'idle' || currentPhase === 'finished') {
      return;
    }

    if (currentPhase === 'waiting') {
      clearTimers();
      const nextPenalties = falseStartsRef.current + 1;
      const nextScore = Math.max(0, scoreRef.current - 200);
      setFalseStarts(nextPenalties);
      setTotalScore(nextScore);
      setPhase('false_start');
      timerRef.current = setTimeout(() => {
        scheduleNextRound(roundRef.current);
      }, 950);
      return;
    }

    if (currentPhase === 'go') {
      const elapsed = Math.max(45, Math.round(performance.now() - goTimeRef.current));
      const roundPoints = Math.max(120, Math.round(1150 - elapsed * 1.45));
      const nextTimes = [...reactionsRef.current, elapsed];
      const nextScore = scoreRef.current + roundPoints;

      setLastMs(elapsed);
      setReactionTimes(nextTimes);
      setTotalScore(nextScore);

      if (roundRef.current >= TOTAL_ROUNDS) {
        finishMatch(nextTimes, nextScore, falseStartsRef.current);
      } else {
        setPhase('round_result');
        timerRef.current = setTimeout(() => {
          scheduleNextRound(roundRef.current + 1);
        }, 950);
      }
    }
  }, [clearTimers, scheduleNextRound, finishMatch]);

  // Spacebar support for instant desktop reflex play
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (phaseRef.current === 'idle' || phaseRef.current === 'finished') {
          startGame();
        } else {
          handleStrike();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startGame, handleStrike]);

  const copyInviteLink = async () => {
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  useEffect(() => {
    if (!showQr) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    QRCode.toDataURL(url, {
      width: 260,
      margin: 2,
      color: { dark: '#0b0e13', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [showQr, roomCode]);

  const avgMs = useMemo(() => {
    if (!reactionTimes.length) return 0;
    return Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);
  }, [reactionTimes]);

  const bestMs = useMemo(() => {
    if (!reactionTimes.length) return 0;
    return Math.min(...reactionTimes);
  }, [reactionTimes]);

  const rootBg = dark ? 'bg-[#0b0e13] text-slate-100' : 'bg-slate-50 text-slate-900';
  const cardBg = dark ? 'bg-[#141820] border-[#252b36]' : 'bg-white border-slate-200';
  const inputBg = dark
    ? 'bg-[#0b0e13] border-[#2a3140] text-slate-100 focus:border-emerald-500'
    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-600';

  return (
    <div className={`min-h-screen transition-colors ${rootBg}`}>
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/40 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold tracking-tight">REFLEX ARENA</h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${
                    mode === 'supabase'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {mode === 'supabase' ? 'SUPABASE LIVE' : 'SANDBOX MODE'}
                </span>
              </div>
              <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                60-second multiplayer reaction duel · Tap, Spacebar, or Camera Motion
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${cardBg}`}
              title={onlinePlayers.join(', ')}
            >
              <Users className="h-3.5 w-3.5 text-emerald-500" />
              <span className="font-mono-tabular font-semibold">{onlinePlayers.length}</span>
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>in room</span>
            </div>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`rounded-lg border p-2 transition-colors cursor-pointer ${cardBg}`}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>
          </div>
        </header>

        {/* Room & Handle Controls */}
        <section className={`mt-4 grid grid-cols-1 gap-3 rounded-xl border p-3.5 sm:grid-cols-12 ${cardBg}`}>
          <div className="sm:col-span-4">
            <label className={`block text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Player Handle
            </label>
            <input
              type="text"
              maxLength={18}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="pilot-42"
              className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-sm outline-none ${inputBg}`}
            />
          </div>

          <div className="sm:col-span-4">
            <label className={`block text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Room Code
            </label>
            <input
              type="text"
              maxLength={20}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              placeholder="TORONTO-MAIN"
              className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-sm font-mono-tabular uppercase outline-none ${inputBg}`}
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-4">
            <button
              type="button"
              onClick={copyInviteLink}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-[#2d3544] bg-[#1c222d] text-slate-200 hover:bg-[#252d3b]'
                  : 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              Room QR
            </button>
          </div>
        </section>

        {liveNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-400">
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>{liveNotice}</span>
          </div>
        )}

        {/* Main 2-Column Arena */}
        <main className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Reflex Pad */}
          <div className="space-y-4 lg:col-span-7">
            {/* Telemetry Strip */}
            <div className="grid grid-cols-4 gap-2.5">
              {[
                { label: 'ROUND', value: `${Math.min(round, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}` },
                { label: 'SCORE', value: totalScore.toLocaleString() },
                { label: 'LAST', value: lastMs ? `${lastMs} ms` : '--' },
                { label: 'BEST', value: bestMs ? `${bestMs} ms` : '--' },
              ].map((stat) => (
                <div key={stat.label} className={`rounded-xl border p-3 ${cardBg}`}>
                  <div className={`text-[10px] font-semibold tracking-wider ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {stat.label}
                  </div>
                  <div className="mt-1 text-base font-bold font-mono-tabular sm:text-lg">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Strike Pad */}
            <div
              role="button"
              tabIndex={0}
              onPointerDown={() => {
                if (phase === 'idle' || phase === 'finished') startGame();
                else handleStrike();
              }}
              className={`relative flex min-h-[340px] select-none flex-col items-center justify-center rounded-2xl border p-6 text-center transition-all cursor-pointer ${
                phase === 'go'
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                  : phase === 'waiting'
                  ? dark
                    ? 'border-amber-500/40 bg-[#1a1612] text-amber-300'
                    : 'border-amber-400 bg-amber-50 text-amber-800'
                  : phase === 'false_start'
                  ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                  : dark
                  ? 'border-[#252b36] bg-[#141820] hover:border-emerald-500/50'
                  : 'border-slate-200 bg-white hover:border-emerald-500/50'
              }`}
            >
              {phase === 'idle' && (
                <>
                  <div className="rounded-full bg-emerald-500/15 p-4 text-emerald-500">
                    <Play className="h-8 w-8" />
                  </div>
                  <h2 className="mt-4 text-2xl font-bold tracking-tight">Ready to Duel</h2>
                  <p className={`mt-2 max-w-sm text-sm ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Tap here or press <span className="font-mono-tabular font-semibold">Space</span> to start 5 rapid reflex rounds.
                    {cameraEnabled ? ' Camera Motion Trigger is ARMED.' : ''}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
                    Start 5-Round Match
                  </span>
                </>
              )}

              {phase === 'waiting' && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-widest opacity-80">
                    Round {round} of {TOTAL_ROUNDS}
                  </div>
                  <h2 className="mt-3 text-3xl font-bold tracking-tight">HOLD STEADY...</h2>
                  <p className="mt-2 text-sm opacity-80">
                    Wait for the emerald signal before tapping or moving.
                  </p>
                </>
              )}

              {phase === 'go' && (
                <>
                  <div className="text-xs font-bold uppercase tracking-widest">SIGNAL ACTIVE</div>
                  <h2 className="mt-2 text-5xl font-black tracking-tight">STRIKE NOW</h2>
                  <p className="mt-2 text-sm font-semibold">
                    {cameraEnabled ? 'Wave / Nod OR Tap / Spacebar' : 'Tap or Press Spacebar'}
                  </p>
                </>
              )}

              {phase === 'round_result' && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-widest text-emerald-500">
                    Round {round} Hit
                  </div>
                  <div className="mt-2 text-5xl font-bold font-mono-tabular">{lastMs} ms</div>
                  <p className={`mt-2 text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Loading next round...
                  </p>
                </>
              )}

              {phase === 'false_start' && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-widest">FALSE START</div>
                  <h2 className="mt-2 text-3xl font-bold">Too Early (-200 pts)</h2>
                  <p className="mt-2 text-xs opacity-80">Resetting round {round}...</p>
                </>
              )}

              {phase === 'finished' && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-widest text-emerald-500">
                    Match Complete
                  </div>
                  <div className="mt-2 text-4xl font-bold font-mono-tabular">
                    {totalScore.toLocaleString()} pts
                  </div>
                  <div className={`mt-3 flex flex-wrap justify-center gap-4 text-xs font-mono-tabular ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                    <span>Avg: {avgMs} ms</span>
                    <span>Best: {bestMs} ms</span>
                    <span>False Starts: {falseStarts}</span>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
                    <RotateCcw className="h-4 w-4" />
                    {submitting ? 'Saving to Leaderboard...' : 'Play Again'}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right: Camera Detector + Live Leaderboard */}
          <div className="space-y-4 lg:col-span-5">
            <CameraMotionDetector
              enabled={cameraEnabled}
              armed={phase === 'waiting' || phase === 'go'}
              onToggle={() => setCameraEnabled((v) => !v)}
              onMotionTrigger={handleStrike}
              dark={dark}
            />

            {/* Live Leaderboard */}
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-semibold">Live Room Leaderboard</h3>
                </div>
                <span className={`text-[11px] font-mono-tabular ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {roomCode}
                </span>
              </div>

              <div className="mt-3 divide-y divide-slate-800/30">
                {scores.length === 0 ? (
                  <p className={`py-6 text-center text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    No scores in {roomCode} yet. Be the first on the board.
                  </p>
                ) : (
                  scores.slice(0, 10).map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 text-center font-mono-tabular font-bold ${
                            idx === 0
                              ? 'text-amber-400'
                              : idx === 1
                              ? 'text-slate-300'
                              : idx === 2
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="truncate font-semibold">{entry.handle}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-mono-tabular uppercase ${
                            entry.input_mode === 'camera'
                              ? 'bg-sky-500/15 text-sky-400'
                              : dark
                              ? 'bg-[#222834] text-slate-400'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {entry.input_mode === 'camera' ? 'CAM' : 'TAP'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
                        <span className={dark ? 'text-slate-400' : 'text-slate-500'}>
                          {entry.avg_reaction_ms} ms
                        </span>
                        <span className="font-bold text-emerald-500">
                          {entry.score.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {showQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowQr(false)}
        >
          <div
            className={`w-full max-w-xs rounded-2xl border p-5 text-center ${cardBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Scan to Join Room</span>
              <button
                type="button"
                onClick={() => setShowQr(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                aria-label="Close QR modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs font-mono-tabular text-emerald-500">{roomCode}</p>
            <div className="mt-4 flex justify-center rounded-xl bg-white p-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for room ${roomCode}`} className="h-56 w-56" />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-xs text-slate-500">
                  Generating QR...
                </div>
              )}
            </div>
            <p className={`mt-3 text-[11px] break-all ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              {`${window.location.origin}/?room=${roomCode}`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
