"use client";

import { Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PortraitView } from "@/components/app/tutor-avatar";
import { videoScenes, type Lesson } from "@/lib/lesson";
import { canSpeak, speak, stopSpeaking } from "@/lib/studio/speech";
import type { Box, Tutor } from "@/lib/tutors";
import { MathTex } from "./math";

function clock(s: number) {
  const whole = Math.floor(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** A square around the face, a bit wider than the avatar crop, for the picture-in-picture tutor. */
function insetCrop(tutor: Tutor): Box | undefined {
  const p = tutor.portrait;
  if (!p) return undefined;
  const side = Math.min(p.width, p.height, Math.round(p.face.w * 1.9));
  const cx = p.face.x + p.face.w / 2;
  const cy = p.face.y + p.face.h / 2 + p.face.h * 0.25;
  const x = Math.max(0, Math.min(p.width - side, Math.round(cx - side / 2)));
  const y = Math.max(0, Math.min(p.height - side, Math.round(cy - side / 2)));
  return { x, y, w: side, h: side };
}

/**
 * A short "video lesson" built from a worked solution: one line of math per
 * scene, captions, and the tutor explaining in the corner. Plays in the page;
 * no video file is rendered.
 */
export function LessonVideo({ lesson, tutor }: { lesson: Lesson; tutor: Tutor }) {
  const scenes = useMemo(() => videoScenes(lesson), [lesson]);
  const starts = useMemo(
    () => scenes.reduce<number[]>((list, s, i) => [...list, i === 0 ? 0 : list[i - 1] + scenes[i - 1].seconds], []),
    [scenes],
  );
  const total = scenes.reduce((sum, s) => sum + s.seconds, 0);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [voice, setVoice] = useState(false);
  const [full, setFull] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const index = Math.max(0, starts.findLastIndex((s) => s <= time));
  const scene = scenes[index];
  const ended = time >= total;

  // Clock: advances while playing, stops at the end.
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => {
        const next = Math.min(total, t + dt);
        if (next >= total) setPlaying(false);
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);

  // Narration: read each caption aloud when the scene starts.
  useEffect(() => {
    if (!voice || !playing) return;
    stopSpeaking();
    void speak(scene.caption, { force: true });
  }, [voice, playing, scene.caption]);

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === boxRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggle() {
    if (ended) {
      setTime(0);
      setPlaying(true);
      return;
    }
    if (playing) stopSpeaking();
    setPlaying((p) => !p);
  }

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void boxRef.current?.requestFullscreen?.();
  }

  const crop = insetCrop(tutor);
  const talking = playing && !ended;

  return (
    <div
      ref={boxRef}
      className={`flex flex-col overflow-hidden border border-line bg-canvas shadow-[0_10px_40px_-12px_rgba(15,35,66,0.25)] ${
        full ? "h-full w-full justify-center rounded-none" : "rounded-2xl"
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause" : "Play"}
        className={`relative block w-full cursor-pointer text-left ${full ? "flex-1" : "aspect-video"}`}
      >
        <div key={index} className="fade-up absolute inset-x-0 top-[16%] flex justify-center px-6 text-ink">
          <span className="text-[clamp(1.4rem,4.5vw,2.6rem)]">
            <MathTex tex={scene.math} />
          </span>
        </div>
        <p
          key={`c${index}`}
          className="fade-in absolute bottom-[8%] left-[6%] max-w-[58%] text-[clamp(0.75rem,1.6vw,0.95rem)] text-ink-soft"
        >
          {scene.caption}
        </p>
        {tutor.portrait && crop && (
          <span
            className="absolute right-[3%] bottom-[5%] block aspect-square w-[27%] overflow-hidden rounded-xl border border-line shadow-md"
            style={{ background: `linear-gradient(180deg, ${tutor.color}14, ${tutor.color}33)` }}
          >
            <span className={`absolute inset-0 block ${talking ? "talk-bob" : ""}`}>
              <PortraitView portrait={tutor.portrait} crop={crop} talking={talking} sizePx={220} />
            </span>
          </span>
        )}
        {ended && (
          <span className="absolute inset-0 flex items-center justify-center bg-canvas/60">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-medium text-brand-fg shadow">
              <RotateCcw className="size-4" /> Watch again
            </span>
          </span>
        )}
      </button>

      <div className="flex items-center gap-3 border-t border-line px-3 py-2 text-ink">
        <button
          type="button"
          onClick={toggle}
          aria-label={ended ? "Replay" : playing ? "Pause" : "Play"}
          className="inline-flex size-8 items-center justify-center rounded-md hover:bg-hover"
        >
          {ended ? <RotateCcw className="size-4" /> : playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={time}
          onChange={(e) => {
            stopSpeaking();
            setTime(Number(e.target.value));
          }}
          aria-label="Seek"
          className="h-1 flex-1 cursor-pointer accent-[var(--brand)]"
        />
        <span className="w-20 text-right text-xs tabular-nums text-muted">
          {clock(time)} / {clock(total)}
        </span>
        {canSpeak() && (
          <button
            type="button"
            onClick={() => {
              if (voice) stopSpeaking();
              setVoice((v) => !v);
            }}
            aria-label={voice ? "Turn narration off" : "Turn narration on"}
            title={voice ? "Narration on" : "Narration off"}
            className="inline-flex size-8 items-center justify-center rounded-md hover:bg-hover"
          >
            {voice ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
        )}
        <button
          type="button"
          onClick={toggleFull}
          aria-label={full ? "Exit full screen" : "Full screen"}
          className="inline-flex size-8 items-center justify-center rounded-md hover:bg-hover"
        >
          {full ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
        </button>
      </div>
    </div>
  );
}
