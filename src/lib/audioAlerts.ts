let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudioContext(): void {
  getAudioContext();
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'triangle',
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export interface LowStockAudioOptions {
  urgent?: boolean;
  speak?: boolean;
  spokenMessage?: string;
}

/**
 * Plays a distinct multi-tone synthesized alert chime (zero external audio dependencies)
 * and optionally reads an Arabic voice warning via Web Speech API.
 */
export function playLowStockAlertSound(options: LowStockAudioOptions = {}): boolean {
  const { urgent = false, speak = true, spokenMessage } = options;
  const ctx = getAudioContext();

  if (ctx) {
    try {
      if (urgent) {
        // Urgent triple-pulse alert when stock reaches zero or critically low
        scheduleTone(ctx, 987.77, 0.0, 0.16, 0.24, 'triangle'); // B5
        scheduleTone(ctx, 783.99, 0.18, 0.16, 0.24, 'triangle'); // G5
        scheduleTone(ctx, 987.77, 0.36, 0.24, 0.26, 'triangle'); // B5
      } else {
        // Clear warning chime
        scheduleTone(ctx, 880, 0.0, 0.16, 0.2, 'sine'); // A5
        scheduleTone(ctx, 659.25, 0.17, 0.2, 0.22, 'sine'); // E5
        scheduleTone(ctx, 880, 0.39, 0.22, 0.18, 'sine'); // A5
      }
    } catch {
      // Ignore audio scheduling errors in restricted contexts
    }
  }

  if (
    speak &&
    spokenMessage &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenMessage);
      utterance.lang = 'ar-SA';
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 0.9;
      // Slight delay so speech starts right after the chime
      window.setTimeout(() => {
        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          // Ignore speech synthesis restrictions
        }
      }, 620);
    } catch {
      // Ignore speech synthesis restrictions
    }
  }

  return ctx !== null;
}

export function playSaleSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    scheduleTone(ctx, 523.25, 0.0, 0.11, 0.14, 'sine'); // C5
    scheduleTone(ctx, 659.25, 0.1, 0.11, 0.14, 'sine'); // E5
    scheduleTone(ctx, 783.99, 0.2, 0.18, 0.16, 'sine'); // G5
  } catch {
    // Ignore
  }
}
