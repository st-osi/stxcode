/**
 * Sound helpers for Bolt.
 *
 * SAY is voiced with the browser's built-in Speech Synthesis API (works offline,
 * no audio files needed). If speech is unavailable or fails, we fall back to a
 * short Web Audio "robot chirp" so SAY always makes a sound.
 */

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let fallbackCtx: AudioContext | null = null;
let activeFinish: (() => void) | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
  if (!Ctor) return null;
  if (!fallbackCtx) fallbackCtx = new Ctor();
  return fallbackCtx;
}

/** Resolves the currently pending SAY promise, if any. */
function finishActive() {
  const finish = activeFinish;
  activeFinish = null;
  finish?.();
}

/** Plays a little robot chirp (used when speech synthesis can't run). */
function playChirp(text: string) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    void ctx.resume();
    const now = ctx.currentTime;
    const notes = [0, 1, 2, 3].map((i) => {
      const code = text.charCodeAt(i % text.length) || 98;
      return 440 + (code % 12) * 35 + i * 70;
    });
    const master = ctx.createGain();
    master.gain.value = 0.12;
    master.connect(ctx.destination);

    notes.forEach((freq, i) => {
      const start = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.6, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.085);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  } catch {
    // Audio is best-effort; never break the game if the browser blocks it.
  }
}

/**
 * Speaks `text` as Bolt's voice, with a beep fallback.
 * Resolves when the speech (or chirp) finishes, or immediately when cancelled
 * via `stopSpeaking()`. Always resolves, even if the browser blocks audio.
 */
export function playSay(text: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const clean = String(text ?? "").trim();
  finishActive();
  if (!clean) return Promise.resolve();

  return new Promise<void>((resolve) => {
    let settled = false;
    let safety: number | undefined;

    const done = () => {
      if (settled) return;
      settled = true;
      if (safety !== undefined) window.clearTimeout(safety);
      if (activeFinish === done) activeFinish = null;
      resolve();
    };
    activeFinish = done;

    // Never stall playback if speech events never fire.
    safety = window.setTimeout(done, Math.max(1500, clean.length * 110 + 800));

    if (
      typeof window.speechSynthesis !== "undefined" &&
      typeof SpeechSynthesisUtterance !== "undefined"
    ) {
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.pitch = 1.35;
        utterance.rate = 0.95;
        utterance.volume = 1;
        utterance.lang = "en-US";
        utterance.onend = () => done();
        utterance.onerror = () => {
          if (settled) return;
          playChirp(clean);
          done();
        };
        // Calling speak() immediately after cancel() can be ignored in Chrome.
        window.setTimeout(() => {
          if (settled) return;
          try {
            synth.speak(utterance);
          } catch {
            playChirp(clean);
            done();
          }
        }, 20);
        return;
      } catch {
        // Fall through to the chirp fallback.
      }
    }

    playChirp(clean);
    window.setTimeout(done, Math.min(1000, 450 + clean.length * 25));
  });
}

/** Plays a single synthesized note (helper for the win fanfare). */
function playNote(
  ctx: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  peak: number,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Plays a quick frequency sweep (used for silly robot bloops and whooshes). */
function playSweep(
  from: number,
  to: number,
  duration: number,
  type: OscillatorType,
  peak: number,
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore
  }
}

/** MOVE: two cheery upward beeps ("bip-bop"). */
export function playMove() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    void ctx.resume();
    const now = ctx.currentTime;
    playNote(ctx, 330, now, 0.07, "square", 0.07);
    playNote(ctx, 440, now + 0.075, 0.09, "square", 0.07);
  } catch {
    // ignore
  }
}

/** TURN LEFT: a descending "wheee" squeak. */
export function playTurnLeft() {
  playSweep(520, 280, 0.2, "triangle", 0.12);
}

/** TURN RIGHT: an ascending "wheee" squeak. */
export function playTurnRight() {
  playSweep(280, 520, 0.2, "triangle", 0.12);
}

/** PICK: a happy little "bloop!" pop. */
export function playPick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    void ctx.resume();
    const now = ctx.currentTime;
    playNote(ctx, 660, now, 0.07, "sine", 0.13);
    playNote(ctx, 880, now + 0.06, 0.07, "sine", 0.13);
    playNote(ctx, 1320, now + 0.12, 0.1, "sine", 0.13);
  } catch {
    // ignore
  }
}

/** Wall bump or oops: a silly low "bonk". */
export function playBonk() {
  playSweep(210, 65, 0.28, "square", 0.13);
}

/** Plays a cheerful "ta-da!" fanfare when the player wins a level. */
export function playWin() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    void ctx.resume();
    const now = ctx.currentTime;
    const melody: [number, number, number][] = [
      [523.25, 0, 0.14], // C5
      [659.25, 0.12, 0.14], // E5
      [783.99, 0.24, 0.14], // G5
      [1046.5, 0.36, 0.42], // C6
    ];
    for (const [freq, offset, dur] of melody) {
      playNote(ctx, freq, now + offset, dur, "triangle", 0.22);
      playNote(ctx, freq / 2, now + offset, dur, "sine", 0.1);
    }
    // Little sparkle at the end.
    playNote(ctx, 1318.51, now + 0.52, 0.18, "sine", 0.09);
    playNote(ctx, 1567.98, now + 0.61, 0.22, "sine", 0.09);
  } catch {
    // Audio is best-effort; never break the win screen if the browser blocks it.
  }
}

/** Stops any in-progress speech (e.g. when resetting or leaving a level). */
export function stopSpeaking() {
  finishActive();
  if (typeof window === "undefined") return;
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // ignore
  }
}
