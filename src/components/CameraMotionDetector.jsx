import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, SlidersHorizontal } from 'lucide-react';

/**
 * Lightweight browser-native webcam motion detector.
 * Computes frame-to-frame luminance delta on an offscreen 64x48 canvas
 * and fires `onMotionTrigger()` when motion crosses the user's threshold.
 */
export default function CameraMotionDetector({
  enabled,
  armed,
  onToggle,
  onMotionTrigger,
  dark,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const prevFrameRef = useRef(null);
  const lastTriggerRef = useRef(0);
  const armedRef = useRef(armed);
  const triggerCbRef = useRef(onMotionTrigger);

  const [threshold, setThreshold] = useState(22);
  const [motionLevel, setMotionLevel] = useState(0);
  const [cameraError, setCameraError] = useState('');
  const [streamActive, setStreamActive] = useState(false);

  const thresholdRef = useRef(threshold);
  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

  useEffect(() => {
    armedRef.current = armed;
  }, [armed]);

  useEffect(() => {
    triggerCbRef.current = onMotionTrigger;
  }, [onMotionTrigger]);

  useEffect(() => {
    if (!enabled) {
      setStreamActive(false);
      setMotionLevel(0);
      setCameraError('');
      prevFrameRef.current = null;
      return;
    }

    let cancelled = false;
    let stream = null;
    let rafId = 0;

    async function startCamera() {
      try {
        setCameraError('');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setStreamActive(true);
        }

        const w = 64;
        const h = 48;
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (video && video.readyState >= 2 && ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const frame = ctx.getImageData(0, 0, w, h).data;
            const prev = prevFrameRef.current;

            if (prev) {
              let diffSum = 0;
              const pixelCount = w * h;
              for (let i = 0; i < frame.length; i += 4) {
                const lumaNow = (frame[i] * 0.299 + frame[i + 1] * 0.587 + frame[i + 2] * 0.114);
                const lumaPrev = (prev[i] * 0.299 + prev[i + 1] * 0.587 + prev[i + 2] * 0.114);
                const d = Math.abs(lumaNow - lumaPrev);
                if (d > 16) diffSum += d;
              }
              const normalized = Math.min(100, Math.round((diffSum / pixelCount) * 2.4));
              setMotionLevel(normalized);

              const now = performance.now();
              if (
                armedRef.current &&
                normalized >= thresholdRef.current &&
                now - lastTriggerRef.current > 450
              ) {
                lastTriggerRef.current = now;
                triggerCbRef.current?.();
              }
            }

            prevFrameRef.current = new Uint8ClampedArray(frame);
          }
          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err?.name === 'NotAllowedError'
              ? 'Camera permission denied. Tap/Spacebar remains active.'
              : 'Camera unavailable on this device. Tap/Spacebar remains active.'
          );
          setStreamActive(false);
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [enabled]);

  const cardBg = dark
    ? 'bg-[#141820] border-[#252b36]'
    : 'bg-white border-slate-200';

  return (
    <div className={`rounded-xl border p-4 ${cardBg}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {enabled ? (
            <Camera className="h-4 w-4 text-emerald-500" />
          ) : (
            <CameraOff className="h-4 w-4 text-slate-400" />
          )}
          <span className="text-sm font-semibold">Camera Motion Trigger</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            enabled
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : dark
              ? 'bg-[#222834] text-slate-200 hover:bg-[#2b3342]'
              : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
          }`}
        >
          {enabled ? 'Disable Camera' : 'Enable Camera'}
        </button>
      </div>

      <p className={`mt-1.5 text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
        Wave a hand or nod when the pad turns green. Tap or Spacebar always works as backup.
      </p>

      {cameraError && (
        <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {cameraError}
        </div>
      )}

      {enabled && (
        <div className="mt-3 space-y-3">
          <div className="relative overflow-hidden rounded-lg border border-slate-700/50 bg-black aspect-[4/3]">
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-full w-full object-cover -scale-x-100"
            />
            <canvas ref={canvasRef} className="hidden" />
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between rounded bg-black/70 px-2.5 py-1 text-[11px] text-white font-mono-tabular">
              <span>{streamActive ? 'MOTION' : 'STARTING...'}</span>
              <span>
                {motionLevel}% / {threshold}%
              </span>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className={`flex items-center gap-1.5 ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Trigger Threshold
              </span>
              <span className="font-mono-tabular font-semibold">{threshold}%</span>
            </div>
            <div className={`h-2 w-full overflow-hidden rounded-full ${dark ? 'bg-[#222834]' : 'bg-slate-200'}`}>
              <div
                className={`h-full transition-all duration-75 ${
                  motionLevel >= threshold ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${motionLevel}%` }}
              />
            </div>
            <input
              type="range"
              min={8}
              max={60}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
