let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) {
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.16;
    masterGain.connect(audioContext.destination);
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume();
  }
  return audioContext;
}

function tone(
  ctx: AudioContext,
  {
    freq,
    start,
    duration,
    type = 'sine',
    volume = 0.6,
    endFreq,
  }: {
    freq: number;
    start: number;
    duration: number;
    type?: OscillatorType;
    volume?: number;
    endFreq?: number;
  },
): void {
  if (!masterGain) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), ctx.currentTime + start + duration);
  }
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), ctx.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.03);
}

function noiseBurst(ctx: AudioContext, { start, duration, volume = 0.04 }: { start: number; duration: number; volume?: number }): void {
  if (!masterGain) return;
  const sampleRate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1200;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start(ctx.currentTime + start);
}

export type SfxName =
  | 'tap'
  | 'select'
  | 'confirm'
  | 'advance'
  | 'open'
  | 'close'
  | 'boot'
  | 'scan'
  | 'alert'
  | 'success'
  | 'seal'
  | 'error';

export function playSfx(name: SfxName, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  switch (name) {
    case 'tap':
      tone(ctx, { freq: 760, start: 0, duration: 0.06, type: 'sine', volume: 0.22 });
      break;
    case 'select':
      tone(ctx, { freq: 620, start: 0, duration: 0.08, type: 'triangle', volume: 0.28 });
      tone(ctx, { freq: 930, start: 0.04, duration: 0.09, type: 'sine', volume: 0.18 });
      break;
    case 'confirm':
      tone(ctx, { freq: 440, start: 0, duration: 0.12, type: 'sine', volume: 0.34 });
      tone(ctx, { freq: 660, start: 0.08, duration: 0.16, type: 'sine', volume: 0.3 });
      tone(ctx, { freq: 990, start: 0.16, duration: 0.22, type: 'sine', volume: 0.16 });
      break;
    case 'advance':
      tone(ctx, { freq: 520, start: 0, duration: 0.09, type: 'sine', volume: 0.22, endFreq: 720 });
      break;
    case 'open':
      tone(ctx, { freq: 380, start: 0, duration: 0.12, type: 'sine', volume: 0.2, endFreq: 760 });
      noiseBurst(ctx, { start: 0, duration: 0.1, volume: 0.015 });
      break;
    case 'close':
      tone(ctx, { freq: 600, start: 0, duration: 0.1, type: 'sine', volume: 0.16, endFreq: 300 });
      break;
    case 'boot':
      tone(ctx, { freq: 110, start: 0, duration: 0.8, type: 'sine', volume: 0.3, endFreq: 220 });
      tone(ctx, { freq: 330, start: 0.5, duration: 0.5, type: 'triangle', volume: 0.14 });
      tone(ctx, { freq: 660, start: 0.9, duration: 0.6, type: 'sine', volume: 0.14 });
      break;
    case 'scan':
      tone(ctx, { freq: 320, start: 0, duration: 0.5, type: 'sine', volume: 0.14, endFreq: 880 });
      noiseBurst(ctx, { start: 0.05, duration: 0.4, volume: 0.012 });
      break;
    case 'alert':
      tone(ctx, { freq: 520, start: 0, duration: 0.18, type: 'square', volume: 0.16 });
      tone(ctx, { freq: 390, start: 0.2, duration: 0.24, type: 'square', volume: 0.16 });
      tone(ctx, { freq: 520, start: 0.46, duration: 0.18, type: 'square', volume: 0.12 });
      break;
    case 'success':
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        tone(ctx, { freq, start: i * 0.09, duration: 0.32, type: 'sine', volume: 0.26 - i * 0.03 });
      });
      break;
    case 'seal':
      tone(ctx, { freq: 480, start: 0, duration: 0.16, type: 'triangle', volume: 0.26 });
      tone(ctx, { freq: 720, start: 0.12, duration: 0.3, type: 'sine', volume: 0.2 });
      break;
    case 'error':
      tone(ctx, { freq: 200, start: 0, duration: 0.16, type: 'sawtooth', volume: 0.12 });
      break;
    default:
      break;
  }
}
