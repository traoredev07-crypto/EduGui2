// Lightweight synthesized Web Audio API sound effects (zero external files, 100% offline)

const SOUND_MUTE_KEY = 'capcollege_game_muted_v1';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function loadSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine'
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffsetSec + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffsetSec + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

export type GameSfx = 'correct' | 'combo' | 'wrong' | 'flip' | 'match' | 'victory' | 'gameover' | 'tick';

export function playGameSfx(sfx: GameSfx, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (sfx) {
      case 'correct':
        playTone(ctx, 523.25, 0, 0.11, 0.11, 'triangle');
        playTone(ctx, 659.25, 0.07, 0.14, 0.11, 'triangle');
        break;
      case 'combo':
        playTone(ctx, 587.33, 0, 0.09, 0.12, 'triangle');
        playTone(ctx, 739.99, 0.06, 0.09, 0.12, 'triangle');
        playTone(ctx, 880, 0.12, 0.18, 0.13, 'triangle');
        break;
      case 'wrong':
        playTone(ctx, 220, 0, 0.14, 0.09, 'sawtooth');
        playTone(ctx, 174.61, 0.09, 0.18, 0.08, 'sawtooth');
        break;
      case 'flip':
        playTone(ctx, 420, 0, 0.055, 0.06, 'sine');
        break;
      case 'match':
        playTone(ctx, 523.25, 0, 0.09, 0.11, 'sine');
        playTone(ctx, 783.99, 0.07, 0.16, 0.11, 'sine');
        break;
      case 'victory':
        playTone(ctx, 523.25, 0, 0.12, 0.12, 'triangle');
        playTone(ctx, 659.25, 0.1, 0.12, 0.12, 'triangle');
        playTone(ctx, 783.99, 0.2, 0.14, 0.12, 'triangle');
        playTone(ctx, 1046.5, 0.31, 0.32, 0.14, 'triangle');
        break;
      case 'gameover':
        playTone(ctx, 329.63, 0, 0.14, 0.09, 'triangle');
        playTone(ctx, 261.63, 0.12, 0.22, 0.09, 'triangle');
        break;
      case 'tick':
        playTone(ctx, 880, 0, 0.035, 0.04, 'sine');
        break;
    }
  } catch {
    // Audio playback can fail in locked browser contexts
  }
}
