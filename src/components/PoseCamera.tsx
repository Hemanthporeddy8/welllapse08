"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Facing = "user" | "environment";

function playBeep(freq = 660, durationMs = 90) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => void ctx.close().catch(() => {}), durationMs + 60);
  } catch {
    // ignore audio errors
  }
}

export default function PoseCamera({
  shot,
  onCapture,
  onClear,
  onCancel,
  autoStart = false,
  compact = false,
  uploadLabel = "Upload Photo",
}: {
  shot: string | null;
  onCapture: (dataUrl: string) => void;
  onClear?: () => void;
  onCancel?: () => void;
  autoStart?: boolean;
  compact?: boolean;
  uploadLabel?: string;
}) {
  const [facing, setFacing] = useState<Facing>("user");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [palmEnabled, setPalmEnabled] = useState(true);
  const [palmProgress, setPalmProgress] = useState(0);
  const [aligned, setAligned] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const palmBaselineRef = useRef<[number, number, number] | null>(null);
  const palmHoldMsRef = useRef(0);
  const warmFramesRef = useRef(0);

  const stopCamera = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
    setPalmProgress(0);
    setAligned(false);
    palmBaselineRef.current = null;
    palmHoldMsRef.current = 0;
    warmFramesRef.current = 0;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const startCamera = useCallback(
    async (nextFacing: Facing = facing) => {
      setCamError(null);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      palmBaselineRef.current = null;
      palmHoldMsRef.current = 0;
      warmFramesRef.current = 0;

      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: nextFacing,
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        });
        streamRef.current = s;
        setStream(s);
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            void videoRef.current.play().catch(() => {});
          }
        });
      } catch {
        setCamError("Camera permission blocked or unavailable — use Upload Photo instead.");
      }
    },
    [facing],
  );

  useEffect(() => {
    if (autoStart && !shot) {
      const id = setTimeout(() => void startCamera(facing), 40);
      return () => clearTimeout(id);
    }
    return undefined;
    // Run only on mount when autoStart is enabled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureNow = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
    const cw = Math.max(1, Math.round(v.videoWidth * scale));
    const ch = Math.max(1, Math.round(v.videoHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facing === "user") {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0, cw, ch);

    setFlash(true);
    playBeep(980, 140);
    setTimeout(() => setFlash(false), 180);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    stopCamera();
    onCapture(dataUrl);
  }, [facing, onCapture, stopCamera]);

  const startTimer = useCallback(
    (seconds = 5) => {
      if (!streamRef.current || countdownTimerRef.current) return;
      setPalmProgress(0);
      palmHoldMsRef.current = 0;
      setCountdown(seconds);
      playBeep(520, 80);

      let remaining = seconds;
      countdownTimerRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          setCountdown(remaining);
          playBeep(remaining <= 2 ? 780 : 560, 80);
        } else {
          if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setCountdown(null);
          captureNow();
        }
      }, 1000);
    },
    [captureNow],
  );

  // Palm target zone detector + pose alignment check
  useEffect(() => {
    if (!stream || countdown !== null) return;

    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return;

      const sw = 48;
      const sh = 64;
      if (!sampleCanvasRef.current) {
        sampleCanvasRef.current = document.createElement("canvas");
        sampleCanvasRef.current.width = sw;
        sampleCanvasRef.current.height = sh;
      }
      const ctx = sampleCanvasRef.current.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (facing === "user") {
        ctx.translate(sw, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, 0, 0, sw, sh);
      ctx.restore();

      const { data } = ctx.getImageData(0, 0, sw, sh);

      // 1. Check center pose alignment (upper + lower silhouette edges)
      let upperEdges = 0;
      let lowerEdges = 0;
      for (let y = 12; y < 56; y += 2) {
        for (let x = 14; x < 34; x++) {
          const i = (y * sw + x) * 4;
          const p = (y * sw + (x - 1)) * 4;
          const lum = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
          const pLum = 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2];
          if (Math.abs(lum - pLum) > 20) {
            if (y < 32) upperEdges += 1;
            else lowerEdges += 1;
          }
        }
      }
      setAligned(upperEdges >= 6 && lowerEdges >= 6);

      // 2. Option 2: Palm target box in top-right corner (x: 33..45, y: 7..21)
      if (!palmEnabled) return;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      for (let y = 7; y <= 21; y++) {
        for (let x = 33; x <= 45; x++) {
          const idx = (y * sw + x) * 4;
          rSum += data[idx];
          gSum += data[idx + 1];
          bSum += data[idx + 2];
          count += 1;
        }
      }
      const rAvg = rSum / count;
      const gAvg = gSum / count;
      const bAvg = bSum / count;

      warmFramesRef.current += 1;
      if (!palmBaselineRef.current || warmFramesRef.current <= 6) {
        palmBaselineRef.current = [rAvg, gAvg, bAvg];
        return;
      }

      const [br, bg, bb] = palmBaselineRef.current;
      const diff = (Math.abs(rAvg - br) + Math.abs(gAvg - bg) + Math.abs(bAvg - bb)) / 3;

      if (diff > 22) {
        palmHoldMsRef.current = Math.min(750, palmHoldMsRef.current + 120);
        const pct = Math.round((palmHoldMsRef.current / 750) * 100);
        setPalmProgress(pct);
        if (palmHoldMsRef.current >= 750) {
          startTimer(5);
        }
      } else {
        // Slowly adapt baseline to natural lighting shifts when zone is empty
        if (diff < 12) {
          palmBaselineRef.current = [
            br * 0.96 + rAvg * 0.04,
            bg * 0.96 + gAvg * 0.04,
            bb * 0.96 + bAvg * 0.04,
          ];
        }
        palmHoldMsRef.current = Math.max(0, palmHoldMsRef.current - 150);
        setPalmProgress(Math.round((palmHoldMsRef.current / 750) * 100));
      }
    }, 120);

    return () => clearInterval(id);
  }, [stream, countdown, palmEnabled, facing, startTimer]);

  function flipCamera() {
    const next: Facing = facing === "user" ? "environment" : "user";
    setFacing(next);
    if (stream) {
      void startCamera(next);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      stopCamera();
      onCapture(String(reader.result));
    };
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <div
        className={`relative overflow-hidden bg-ink ${
          compact ? "aspect-[3/4] max-h-[430px] w-full" : "aspect-[3/4] w-full"
        }`}
      >
        {shot ? (
          <img src={shot} alt="Captured pose frame" className="h-full w-full object-cover" />
        ) : stream ? (
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${facing === "user" ? "scale-x-[-1]" : ""}`}
          />
        ) : (
          <div className="checker flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="label !text-paper/70">Pose Guide Camera</span>
            <p className="max-w-[28ch] font-serif text-xl leading-tight text-paper/90 italic">
              Mount your phone, match the outline, and trigger with a 5s timer or your palm.
            </p>
          </div>
        )}

        {/* Full-body Pose Guide Outline Overlay */}
        {stream && (
          <svg
            viewBox="0 0 300 400"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Outer corner ticks */}
            <path
              d="M24,42 L24,24 L42,24 M258,24 L276,24 L276,42 M24,358 L24,376 L42,376 M258,376 L276,376 L276,358"
              fill="none"
              stroke={aligned ? "#2c6f63" : "#e03c1f"}
              strokeWidth="2.5"
            />
            {/* Head outline */}
            <ellipse
              cx="150"
              cy="64"
              rx="22"
              ry="27"
              fill="none"
              stroke={aligned ? "#4fd1b8" : "#f4efe6"}
              strokeOpacity="0.82"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            {/* Shoulders, arms, torso & legs outline */}
            <path
              d="M124,96 Q150,90 176,96 L204,114 L216,204 L200,208 L190,140 L184,218 L186,354 L164,354 L154,240 L146,240 L136,354 L114,354 L116,218 L110,140 L100,208 L84,204 L96,114 Z"
              fill="none"
              stroke={aligned ? "#4fd1b8" : "#f4efe6"}
              strokeOpacity="0.82"
              strokeWidth="2"
              strokeDasharray="7 5"
            />
            {/* Foot stance markers */}
            <line
              x1="104"
              y1="362"
              x2="196"
              y2="362"
              stroke={aligned ? "#4fd1b8" : "#f4efe6"}
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
          </svg>
        )}

        {/* Option 2: Palm Trigger Corner Target Box */}
        {stream && palmEnabled && countdown === null && (
          <div className="pointer-events-none absolute top-[10%] right-[6%] flex h-[22%] w-[26%] flex-col items-center justify-center border-2 border-dashed border-paper/85 bg-ink/45 p-1.5 text-center backdrop-blur-[1px]">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-paper">
              {palmProgress > 0 ? "Hold Palm…" : "Palm Zone"}
            </span>
            <span className="mt-0.5 font-mono text-[8px] text-paper/75">
              {palmProgress > 0 ? `${palmProgress}%` : "Hold 0.8s → 5s"}
            </span>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-paper/25">
              <div
                className="h-full bg-vermilion transition-all duration-100"
                style={{ width: `${palmProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Top status badge */}
        {stream && (
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1">
            <span className="label bg-ink/80 px-2 py-1 !text-paper">
              {aligned ? "Pose aligned" : "Match outline"} · {facing === "user" ? "Front" : "Rear"}
            </span>
          </div>
        )}

        {/* 5-second countdown overlay */}
        {countdown !== null && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-ink/45 backdrop-blur-[1px]">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-paper">
              Step into the outline
            </span>
            <span className="num mt-2 text-[96px] leading-none text-vermilion drop-shadow">
              {countdown}
            </span>
          </div>
        )}

        {/* Shutter flash */}
        {flash && <div className="pointer-events-none absolute inset-0 bg-white/85" />}

        {camError && (
          <span className="absolute inset-x-4 bottom-4 bg-vermilion px-3 py-2 text-center text-[12px] font-semibold text-white">
            {camError}
          </span>
        )}
      </div>

      {/* Controls */}
      <div className="mt-3 flex flex-wrap gap-2">
        {!stream && !shot && (
          <button
            type="button"
            onClick={() => void startCamera(facing)}
            className="bg-vermilion px-4 py-3 text-[12px] font-bold uppercase tracking-[0.12em] text-white hover:opacity-90"
          >
            Open Pose Camera
          </button>
        )}

        {stream && (
          <>
            <button
              type="button"
              onClick={() => startTimer(5)}
              disabled={countdown !== null}
              className="bg-vermilion px-4 py-3 text-[12px] font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50"
            >
              {countdown !== null ? `Timer ${countdown}s…` : "5s Timer"}
            </button>
            <button
              type="button"
              onClick={captureNow}
              disabled={countdown !== null}
              className="border border-ink bg-paper px-4 py-3 text-[12px] font-bold uppercase tracking-[0.12em] text-ink hover:bg-ink hover:text-paper disabled:opacity-50"
            >
              Snap Now
            </button>
            <button
              type="button"
              onClick={() => setPalmEnabled((p) => !p)}
              className={`px-3 py-3 font-mono text-[11px] uppercase tracking-[0.1em] ${
                palmEnabled
                  ? "bg-teal text-paper"
                  : "border border-ink/30 bg-paper text-ink"
              }`}
            >
              Palm: {palmEnabled ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={flipCamera}
              className="border border-ink/30 px-3 py-3 font-mono text-[11px] uppercase tracking-[0.1em] hover:bg-ink hover:text-paper"
            >
              Flip Cam
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onCancel?.();
              }}
              className="label border border-ink/30 px-3 py-3 hover:bg-ink hover:!text-paper"
            >
              Close
            </button>
          </>
        )}

        {!stream && (
          <label className="label cursor-pointer border border-ink/30 px-4 py-3 hover:bg-ink hover:!text-paper">
            {uploadLabel}
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>
        )}

        {shot && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="label border border-ink/30 px-4 py-3 hover:bg-ink hover:!text-paper"
          >
            Retake
          </button>
        )}
      </div>
    </div>
  );
}
