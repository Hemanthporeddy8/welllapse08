"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import TempleScene from "@/components/TempleScene";
import { SANCTUARY_FULLSCREEN_EVENT } from "@/components/Shell";
import { api } from "@/lib/client";
import { dayLabel, dayOf, shiftDay, todayKey } from "@/lib/days";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import {
  MEDITATION_CATEGORIES,
  TEMPLE_FLOWS,
  TEMPLE_POSES,
  YOGA_CATEGORIES,
  type PoseCategory,
  type PoseId,
  type PracticeKind,
  type TempleFlow,
} from "@/lib/temple-data";
import {
  SOUNDSCAPES,
  TempleSoundEngine,
  listCustomVoiceClips,
  playSessionVoiceTrack,
  playTempleChime,
  playVoiceCue,
  removeCustomVoiceClip,
  saveCustomVoiceClip,
  stopCoachSpeech,
  type SoundscapeId,
  type StoredVoiceClipMeta,
  type VoiceMode,
} from "@/lib/temple-audio";
import type { Session } from "@/db/schema";

const DURATIONS = [3, 5, 10, 15, 20];
const UNLOCK_HOLD_MS = 1400;

function setSanctuaryFullscreenFlag(active: boolean) {
  if (typeof document === "undefined") return;
  if (active) {
    document.documentElement.dataset.sanctuaryFullscreen = "1";
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    delete document.documentElement.dataset.sanctuaryFullscreen;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }
  window.dispatchEvent(new CustomEvent(SANCTUARY_FULLSCREEN_EVENT));
}

export default function MeditatePage() {
  const [practiceKind, setPracticeKind] = useState<PracticeKind>("meditation");
  const [category, setCategory] = useState<"all" | PoseCategory>("all");
  const [pose, setPose] = useState<PoseId>("lotus");
  const [activeFlowId, setActiveFlowId] = useState<string | null>("stillness");
  const [autoFlow, setAutoFlow] = useState(false);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockProgress, setUnlockProgress] = useState(0);
  const [lockNotice, setLockNotice] = useState(false);

  const [musicOn, setMusicOn] = useState(false);
  const [soundscape, setSoundscape] = useState<SoundscapeId>("bells");
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("custom-or-tts");
  const [customClips, setCustomClips] = useState<Record<string, StoredVoiceClipMeta>>({});

  const [minutes, setMinutes] = useState(10);
  const [remaining, setRemaining] = useState(10 * 60);
  const [running, setRunning] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const audioRef = useRef<TempleSoundEngine | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const poseFileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync Shell bottom bar visibility with fullscreen sanctuary state
  useEffect(() => {
    setSanctuaryFullscreenFlag(isFullscreen);
    return () => setSanctuaryFullscreenFlag(false);
  }, [isFullscreen]);

  // Load sessions + saved custom realistic voice recordings
  useEffect(() => {
    let active = true;
    const loadSessions = () => {
      api
        .sessions()
        .then((d) => {
          if (active) setSessions(d.items);
        })
        .catch(() => {});
    };
    loadSessions();
    listCustomVoiceClips().then((clips) => {
      if (active) setCustomClips(clips);
    });

    const handler = () => loadSessions();
    window.addEventListener(STORE_UPDATED_EVENT, handler);
    return () => {
      active = false;
      window.removeEventListener(STORE_UPDATED_EVENT, handler);
    };
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.stop();
      stopCoachSpeech();
      if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    };
  }, []);

  // Separate categories, poses, and flows cleanly per mode
  const categories = practiceKind === "meditation" ? MEDITATION_CATEGORIES : YOGA_CATEGORIES;

  const modePoses = useMemo(
    () => TEMPLE_POSES.filter((p) => p.mode === practiceKind || p.mode === "both"),
    [practiceKind]
  );

  const filteredPoses = useMemo(() => {
    if (category === "all") return modePoses;
    return modePoses.filter((p) => p.category === category);
  }, [modePoses, category]);

  const modeFlows = useMemo(
    () => TEMPLE_FLOWS.filter((f) => f.kind === practiceKind),
    [practiceKind]
  );

  const activePose = useMemo(
    () => TEMPLE_POSES.find((p) => p.id === pose) ?? modePoses[0] ?? TEMPLE_POSES[0],
    [pose, modePoses]
  );

  const activeFlow = useMemo(
    () => TEMPLE_FLOWS.find((f) => f.id === activeFlowId) ?? null,
    [activeFlowId]
  );

  const handleDuck = useCallback((ducked: boolean) => {
    audioRef.current?.setDucked(ducked);
  }, []);

  const triggerCue = useCallback(
    (poseId: PoseId, fallbackText: string) => {
      void playVoiceCue(poseId, fallbackText, voiceMode, handleDuck);
    },
    [voiceMode, handleDuck]
  );

  const handleSwitchMode = (nextKind: PracticeKind) => {
    if (nextKind === practiceKind) return;
    stopCoachSpeech();
    setPracticeKind(nextKind);
    setCategory("all");
    setRunning(false);
    setAutoFlow(false);
    const firstFlow = TEMPLE_FLOWS.find((f) => f.kind === nextKind) ?? null;
    setActiveFlowId(firstFlow?.id ?? null);
    const defaultPose: PoseId = nextKind === "meditation" ? "lotus" : "warrior-1";
    setPose(defaultPose);
  };

  const logSession = useCallback(
    async (mins: number, labelNote?: string) => {
      setNote(null);
      setErr(null);
      try {
        await api.addSession({
          kind: practiceKind,
          minutes: mins,
          pose: activePose.label,
          note:
            labelNote ??
            (activeFlow ? `${activeFlow.title} · Temple sanctuary` : "Temple sanctuary practice"),
        });
        const next = await api.sessions();
        setSessions(next.items);
        setNote(`Saved ${mins} min ${practiceKind} · ${activePose.label}.`);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Could not record session.");
      }
    },
    [practiceKind, activePose.label, activeFlow]
  );

  // Countdown timer
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setAutoFlow(false);
          playTempleChime();
          void logSession(minutes);
          return minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, minutes, logSession]);

  // Continuous pose movement flow every 14s when flowing or session active
  useEffect(() => {
    if (!autoFlow) return;
    const sequence: PoseId[] =
      activeFlow && activeFlow.kind === practiceKind
        ? activeFlow.poses
        : modePoses.map((p) => p.id);
    if (sequence.length <= 1) return;

    const id = window.setInterval(() => {
      setPose((current) => {
        const idx = sequence.indexOf(current);
        const nextId = sequence[(idx + 1) % sequence.length];
        const nextInfo = TEMPLE_POSES.find((p) => p.id === nextId);
        if (nextInfo) {
          triggerCue(nextInfo.id, `${nextInfo.label}. ${nextInfo.voiceScript}`);
        }
        return nextId;
      });
    }, 14000);

    return () => window.clearInterval(id);
  }, [autoFlow, activeFlow, practiceKind, modePoses, triggerCue]);

  const handleSelectPose = (nextPoseId: PoseId) => {
    setPose(nextPoseId);
    const info = TEMPLE_POSES.find((p) => p.id === nextPoseId);
    if (info) {
      triggerCue(info.id, `${info.label}. ${info.voiceScript}`);
    }
  };

  const handleStartFlow = async (flow: TempleFlow) => {
    setActiveFlowId(flow.id);
    setPracticeKind(flow.kind);
    setCategory("all");
    setMinutes(flow.minutes);
    setRemaining(flow.minutes * 60);
    setAutoFlow(true);
    setRunning(true);
    const firstPose = flow.poses[0];
    setPose(firstPose);
    playTempleChime();

    const sessionKey = flow.kind === "meditation" ? "session-meditation" : "session-yoga";
    const playedSessionTrack = await playSessionVoiceTrack(sessionKey, handleDuck);
    if (!playedSessionTrack) {
      const info = TEMPLE_POSES.find((p) => p.id === firstPose);
      if (info) {
        triggerCue(info.id, `Welcome to ${flow.title}. Begin in ${info.label}. ${info.voiceScript}`);
      }
    }
  };

  const handleToggleMusic = async () => {
    audioRef.current ??= new TempleSoundEngine();
    if (musicOn) {
      audioRef.current.stop();
      setMusicOn(false);
      return;
    }
    await audioRef.current.start(soundscape);
    setMusicOn(true);
  };

  const handleSelectSoundscape = async (next: SoundscapeId) => {
    setSoundscape(next);
    if (musicOn) {
      audioRef.current ??= new TempleSoundEngine();
      await audioRef.current.start(next);
    }
  };

  const handleCycleVoiceMode = () => {
    const order: VoiceMode[] = ["custom-or-tts", "custom-only", "off"];
    const next = order[(order.indexOf(voiceMode) + 1) % order.length];
    setVoiceMode(next);
    if (next === "off") {
      stopCoachSpeech();
      handleDuck(false);
    }
  };

  const handleStartPause = async () => {
    if (!running) {
      playTempleChime();
      setAutoFlow(true);
      const sessionKey = practiceKind === "meditation" ? "session-meditation" : "session-yoga";
      const playedSessionTrack = await playSessionVoiceTrack(sessionKey, handleDuck);
      if (!playedSessionTrack) {
        triggerCue(activePose.id, `Settle into ${activePose.label}. ${activePose.voiceScript}`);
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  };

  const handleEnterFullscreenAndLock = (lockAfter: boolean) => {
    setIsFullscreen(true);
    setIsLocked(lockAfter);
    setUnlockProgress(0);
  };

  const handleStartUnlockHold = () => {
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    const start = performance.now();
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / UNLOCK_HOLD_MS) * 100);
      setUnlockProgress(pct);
      if (pct >= 100) {
        if (holdTimerRef.current) {
          window.clearInterval(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        setIsLocked(false);
        setUnlockProgress(0);
      }
    }, 30);
  };

  const handleCancelUnlockHold = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setUnlockProgress(0);
  };

  const handleUploadVoiceFile = async (targetKey: string, file: File | undefined) => {
    if (!file) return;
    setErr(null);
    try {
      await saveCustomVoiceClip(targetKey, file);
      const clips = await listCustomVoiceClips();
      setCustomClips(clips);
      setNote(`Attached realistic voice "${file.name}" for offline playback.`);
    } catch {
      setErr("Could not save voice file locally.");
    }
  };

  const handleRemoveVoiceFile = async (key: string) => {
    await removeCustomVoiceClip(key);
    const clips = await listCustomVoiceClips();
    setCustomClips(clips);
  };

  const today = todayKey();
  const minToday = sessions
    .filter((s) => dayOf(s.doneAt) === today)
    .reduce((a, s) => a + s.minutes, 0);
  const weekMins = useMemo(() => {
    const start = shiftDay(today, -6);
    return sessions
      .filter((s) => dayOf(s.doneAt) >= start)
      .reduce((a, s) => a + s.minutes, 0);
  }, [sessions, today]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  const sessionTrackKey = practiceKind === "meditation" ? "session-meditation" : "session-yoga";
  const voiceBadge =
    voiceMode === "custom-or-tts"
      ? "Voice · Custom + Auto"
      : voiceMode === "custom-only"
        ? "Voice · My Audio Only"
        : "Voice · Muted";

  return (
    <main className="min-h-screen overflow-x-clip bg-night text-paper">
      {/* Sanctuary Header (completely hidden while in Fullscreen) */}
      {!isFullscreen && (
        <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#171d2c] via-[#18131a] to-night">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_30%,rgba(232,126,56,0.22),transparent_55%),radial-gradient(circle_at_20%_25%,rgba(120,152,216,0.16),transparent_50%)]"
          />

          <div className="relative mx-auto max-w-[1600px] px-5 pt-9 pb-8 md:px-10 md:pt-12">
            <div className="flex flex-wrap items-center gap-3">
              <span className="label !text-vermilion">05 — Temple Sanctuary</span>
              <span className="text-white/30">·</span>
              <div className="inline-flex border border-white/20 bg-black/35 p-0.5">
                {(["meditation", "yoga"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleSwitchMode(k)}
                    className={`px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] uppercase transition-colors ${
                      practiceKind === k
                        ? "bg-vermilion text-paper"
                        : "text-paper/65 hover:text-paper"
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
              <h1 className="text-[clamp(2.1rem,5.3vw,4.2rem)] leading-[0.94] font-black tracking-[-0.04em] uppercase">
                {practiceKind === "meditation" ? (
                  <>
                    Temple meditation
                    <br />
                    <span className="text-vermilion">&amp; breathwork sanctum.</span>
                  </>
                ) : (
                  <>
                    Temple yoga
                    <br />
                    <span className="text-vermilion">asanas &amp; guided flows.</span>
                  </>
                )}
              </h1>

              <div className="grid grid-cols-3 gap-px border border-white/15 bg-white/15">
                <NightStat label="Today" value={String(minToday)} unit="min" />
                <NightStat label="7 days" value={String(weekMins)} unit="min" />
                <NightStat label="Music" value={musicOn ? "ON" : "OFF"} unit={soundscape} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Interactive 3D Temple Stage — Expands Fullscreen & Locks Cleanly */}
      <section
        className={
          isFullscreen
            ? "fixed inset-0 z-[80] flex flex-col bg-[#0d1018]"
            : "relative border-b border-white/10"
        }
      >
        <div
          className={
            isFullscreen
              ? "relative flex-1 w-full bg-[#0d1018]"
              : "relative h-[56vh] min-h-[380px] max-h-[540px] w-full bg-[#0d1018]"
          }
        >
          <TempleScene
            pose={pose}
            running={running}
            practiceKind={practiceKind}
            locked={isLocked}
          />

          {/* Top Floating Controls (hidden when locked) */}
          {!isLocked && (
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-4 md:px-10 md:pt-5">
              <div className="pointer-events-auto flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleMusic}
                  className={`border px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                    musicOn
                      ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                      : "border-white/25 bg-black/60 text-paper/85 hover:border-white"
                  }`}
                >
                  {musicOn ? "Music · Playing" : "Music · Off"}
                </button>

                <button
                  type="button"
                  onClick={handleCycleVoiceMode}
                  className={`border px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                    voiceMode !== "off"
                      ? "border-teal/70 bg-teal/20 text-teal-200"
                      : "border-white/25 bg-black/60 text-paper/75 hover:border-white"
                  }`}
                >
                  {voiceBadge}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoFlow((v) => !v)}
                  className={`border px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                    autoFlow
                      ? "border-vermilion bg-vermilion/25 text-paper"
                      : "border-white/25 bg-black/60 text-paper/75 hover:border-white"
                  }`}
                >
                  {autoFlow ? "Flowing · 14s" : "Hold Pose"}
                </button>
              </div>

              <div className="pointer-events-auto flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playTempleChime();
                    triggerCue(activePose.id, `${activePose.label}. ${activePose.voiceScript}`);
                  }}
                  className="border border-white/25 bg-black/60 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-paper/85 uppercase hover:border-white"
                >
                  Speak Cue
                </button>

                {!isFullscreen ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleEnterFullscreenAndLock(false)}
                      className="border border-white/30 bg-black/65 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-paper uppercase hover:border-white"
                    >
                      Full Screen
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEnterFullscreenAndLock(true)}
                      className="border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-amber-200 uppercase hover:bg-amber-500/35"
                    >
                      Focus Lock
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsLocked(true)}
                      className="border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-amber-200 uppercase"
                    >
                      Lock Screen
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsLocked(false);
                        setIsFullscreen(false);
                      }}
                      className="border border-white/35 bg-black/70 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-paper uppercase hover:bg-white hover:text-ink"
                    >
                      Exit Full Screen
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Bottom Clock & Minimal Sanctuary Controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/45 to-transparent p-4 md:px-10 md:pb-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.18em] text-amber-300/80 uppercase">
                  {activePose.label} · {activePose.sanskrit} · {activePose.breath}
                </p>
                <p className="num text-[clamp(2.5rem,7vw,4.6rem)] leading-none text-paper">
                  {mm}:{ss}
                </p>
              </div>

              {!isLocked && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                  <div className="flex border border-white/25 bg-black/55">
                    {DURATIONS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setRunning(false);
                          setMinutes(d);
                          setRemaining(d * 60);
                        }}
                        className={`px-2.5 py-2 font-mono text-[11px] uppercase ${
                          minutes === d ? "bg-white text-ink" : "text-paper/70 hover:text-paper"
                        }`}
                      >
                        {d}m
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleStartPause()}
                    className="bg-vermilion px-5 py-2.5 text-[12px] font-bold tracking-[0.14em] text-paper uppercase hover:bg-white hover:text-ink"
                  >
                    {running ? "Pause" : "Begin"}
                  </button>

                  {!isFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        setRunning(false);
                        setAutoFlow(false);
                        const elapsedMins =
                          Math.max(1, Math.round((minutes * 60 - remaining) / 60)) || 1;
                        void logSession(elapsedMins);
                        setRemaining(minutes * 60);
                      }}
                      className="border border-white/30 bg-black/55 px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase hover:bg-white/10"
                    >
                      Log now
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Locked Touch Blocker + Hold-to-Unlock Pill */}
          {isLocked && (
            <div
              onClick={() => {
                setLockNotice(true);
                window.setTimeout(() => setLockNotice(false), 1800);
              }}
              className="fixed inset-0 z-[95] flex flex-col items-center justify-end pb-10 select-none"
            >
              {lockNotice && (
                <div className="mb-4 border border-amber-400/50 bg-black/80 px-4 py-1.5 font-mono text-[11px] tracking-[0.14em] text-amber-200 uppercase">
                  Sanctuary Locked · All App Stats Hidden
                </div>
              )}

              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={handleStartUnlockHold}
                onPointerUp={handleCancelUnlockHold}
                onPointerLeave={handleCancelUnlockHold}
                onPointerCancel={handleCancelUnlockHold}
                className="relative overflow-hidden border border-white/35 bg-black/75 px-6 py-3 text-[11px] font-bold tracking-[0.16em] text-paper uppercase backdrop-blur-md"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-vermilion/70 transition-[width] duration-75"
                  style={{ width: `${unlockProgress}%` }}
                />
                <span className="relative z-10">
                  {unlockProgress > 0 ? "Keep Holding…" : "Hold 1.5s to Unlock"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Subtitle Strip */}
        <div className="border-t border-white/10 bg-night-2 px-5 py-3.5 md:px-10">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-baseline gap-x-5 gap-y-1.5">
            <motion.span
              key={pose}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[14px] font-black tracking-[0.14em] text-vermilion uppercase"
            >
              {activePose.label}
            </motion.span>
            <span className="font-mono text-[11px] tracking-[0.14em] text-amber-300/80 uppercase">
              {activePose.breath}
            </span>
            <p className="font-serif text-[clamp(0.95rem,1.7vw,1.2rem)] text-paper/90 italic">
              &ldquo;{activePose.voiceScript}&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* Sections Below Only Visible When Not Fullscreen */}
      {!isFullscreen && (
        <>
          {/* Mind-Relax Music + Custom Voice Import + Mode Flows */}
          <section className="border-b border-white/10 bg-night px-5 py-10 md:px-10">
            <div className="mx-auto grid max-w-[1600px] gap-10 lg:grid-cols-2">
              <div className="space-y-8">
                <div>
                  <p className="label !text-paper/55">5.1 — Copyright-Free Temple Soundscapes</p>
                  <h2 className="mt-2 text-2xl font-black tracking-[-0.03em] uppercase">
                    Mind-relax music
                  </h2>
                  <p className="mt-1.5 text-[14px] text-paper/65">
                    Offline synthesized temple bells, rain, and 432 Hz tones — automatically dims when guru voice plays.
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {SOUNDSCAPES.map((sc) => {
                      const selected = soundscape === sc.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => void handleSelectSoundscape(sc.id)}
                          className={`border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-amber-400 bg-amber-400/15 text-paper"
                              : "border-white/15 bg-white/5 text-paper/75 hover:border-white/40"
                          }`}
                        >
                          <p className="text-[13px] font-bold tracking-[0.06em] uppercase">{sc.label}</p>
                          <p className="mt-1 text-[12px] text-paper/60">{sc.sub}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Realistic Voice Studio */}
                <div className="border border-white/15 bg-white/5 p-4">
                  <p className="label !text-amber-300/90">Realistic Custom Voice Audio</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-paper/70">
                    Load your own MP3 / WAV / M4A voice recordings directly (stored offline in the app) to replace the robotic system TTS.
                  </p>

                  <input
                    ref={sessionFileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadVoiceFile(sessionTrackKey, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={poseFileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadVoiceFile(activePose.id, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => sessionFileInputRef.current?.click()}
                      className="border border-white/30 bg-black/50 px-3.5 py-2 text-[11px] font-bold tracking-[0.12em] uppercase hover:border-white"
                    >
                      Attach {practiceKind} Full Audio
                    </button>
                    <button
                      type="button"
                      onClick={() => poseFileInputRef.current?.click()}
                      className="border border-white/30 bg-black/50 px-3.5 py-2 text-[11px] font-bold tracking-[0.12em] uppercase hover:border-white"
                    >
                      Attach &ldquo;{activePose.label}&rdquo; Clip
                    </button>
                  </div>

                  {Object.keys(customClips).length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[12px]">
                      {Object.values(customClips).map((clip) => (
                        <li key={clip.key} className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-amber-200">
                            {clip.key} · {clip.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRemoveVoiceFile(clip.key)}
                            className="shrink-0 font-mono text-[10px] text-paper/55 uppercase hover:text-vermilion"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Guided Flows for Current Mode */}
              <div>
                <p className="label !text-paper/55">
                  5.2 — Guided {practiceKind === "meditation" ? "Meditation" : "Yoga"} Sequences
                </p>
                <h2 className="mt-2 text-2xl font-black tracking-[-0.03em] uppercase">
                  One-tap {practiceKind} flows
                </h2>
                <p className="mt-1.5 text-[14px] text-paper/65">
                  Starts the clock and moves the Guru continuously through each stage of the sequence.
                </p>
                <div className="mt-4 grid gap-2.5">
                  {modeFlows.map((fl) => {
                    const isRunningFlow = activeFlowId === fl.id && autoFlow;
                    return (
                      <button
                        key={fl.id}
                        type="button"
                        onClick={() => void handleStartFlow(fl)}
                        className={`border p-4 text-left transition-colors ${
                          isRunningFlow
                            ? "border-vermilion bg-vermilion/20"
                            : "border-white/15 bg-white/5 hover:border-white/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] tracking-[0.14em] text-vermilion uppercase">
                            {fl.kind} · {fl.minutes} min
                          </span>
                          <span className="font-mono text-[10px] text-paper/50 uppercase">
                            {fl.poses.length} stages
                          </span>
                        </div>
                        <p className="mt-1 text-[15px] font-bold text-paper">{fl.title}</p>
                        <p className="mt-1 text-[13px] text-paper/65">{fl.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Distinct Pose Library */}
          <section className="border-b border-white/10 bg-night-2 px-5 py-10 md:px-10">
            <div className="mx-auto max-w-[1600px]">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="label !text-paper/55">
                    5.3 — {practiceKind === "meditation" ? "Meditation & Pranayama" : "Yoga Asana"} Library
                  </p>
                  <h2 className="mt-2 text-2xl font-black tracking-[-0.03em] uppercase">
                    {modePoses.length} {practiceKind === "meditation" ? "Meditation" : "Yoga"} Postures
                  </h2>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`border px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                        category === cat.id
                          ? "border-white bg-white text-ink"
                          : "border-white/20 text-paper/70 hover:border-white/60"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredPoses.map((item) => {
                  const selected = pose === item.id;
                  const hasCustomAudio = Boolean(customClips[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveFlowId(null);
                        handleSelectPose(item.id);
                      }}
                      className={`flex flex-col border p-4 text-left transition-colors ${
                        selected
                          ? "border-vermilion bg-vermilion/15"
                          : "border-white/12 bg-night/80 hover:border-white/35"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14px] font-bold text-paper">{item.label}</span>
                        <span className="font-mono text-[10px] tracking-[0.12em] text-amber-300/75 uppercase">
                          {hasCustomAudio ? "Custom Audio" : item.category}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-paper/50">{item.sanskrit}</p>
                      <p className="mt-2 text-[13px] leading-snug text-paper/75">{item.cue}</p>
                      <p className="mt-auto pt-3 font-mono text-[10px] tracking-[0.12em] text-paper/45 uppercase">
                        Breath: {item.breath}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Practice Log */}
          <section className="mx-auto max-w-[1600px] px-5 py-12 md:px-10">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
              <div>
                <p className="label !text-paper/55">5.4 — Sanctuary log</p>
                <h2 className="mt-2 text-2xl font-black tracking-[-0.03em] uppercase">
                  Every breath &amp; posture counts
                </h2>
                <p className="mt-3 max-w-[50ch] text-[14px] leading-relaxed text-paper/70">
                  Use Full Screen or Focus Lock before you sit or unroll your mat so every counter and tab stays hidden until you unlock.
                </p>
                {(note || err) && (
                  <p
                    className={`mt-5 border-l-2 px-3 py-2 text-[14px] ${
                      err ? "border-vermilion text-vermilion" : "border-teal text-teal"
                    }`}
                  >
                    {err ?? note}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between border-b border-white/30 pb-2">
                  <p className="label !text-paper/55">Recent sessions</p>
                  <p className="label !text-paper/55">{sessions.length} entries</p>
                </div>
                <ul className="divide-y divide-white/10">
                  {sessions.slice(0, 12).map((s) => (
                    <li key={s.id} className="flex items-baseline gap-4 py-3.5">
                      <span className="label !text-paper/50 w-20 shrink-0">
                        {dayLabel(dayOf(s.doneAt))}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold capitalize">
                          {s.kind}
                          {s.pose ? ` · ${s.pose}` : ""}
                        </span>
                        <span className="label block !text-paper/45 tracking-normal normal-case">
                          {s.note ?? "—"}
                        </span>
                      </span>
                      <span className="num text-[20px] text-paper">
                        {s.minutes}
                        <span className="label ml-1 !text-paper/50">min</span>
                      </span>
                    </li>
                  ))}
                  {sessions.length === 0 && (
                    <li className="py-6 font-serif text-lg text-paper/60 italic">
                      No temple sessions logged yet — choose a pose or flow above to start.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function NightStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-night/90 px-4 py-3 backdrop-blur-sm">
      <p className="label !text-paper/55">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-[clamp(1.4rem,2.8vw,2rem)] text-paper">{value}</span>
        <span className="label !text-paper/55">{unit}</span>
      </p>
    </div>
  );
}
