import type { MusicMood } from '../types';

export interface AmbientHandle {
  stop: () => void;
  setVolume: (vol: number) => void;
}

const CHORD_SETS: Record<Exclude<MusicMood, 'custom' | 'none'>, number[][]> = {
  cinematic: [
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [110.0, 164.81, 220.0, 261.63],  // Am7
    [146.83, 220.0, 261.63, 349.23], // Dm7
    [98.0, 146.83, 196.0, 246.94],   // G6
  ],
  upbeat: [
    [174.61, 220.0, 261.63, 349.23],
    [196.0, 246.94, 293.66, 392.0],
    [164.81, 196.0, 246.94, 329.63],
    [220.0, 261.63, 329.63, 440.0],
  ],
  minimal: [
    [146.83, 220.0, 293.66],
    [130.81, 196.0, 261.63],
    [116.54, 174.61, 233.08],
    [130.81, 196.0, 293.66],
  ],
  warm: [
    [196.0, 246.94, 293.66, 369.99],
    [164.81, 196.0, 246.94, 293.66],
    [130.81, 164.81, 196.0, 246.94],
    [146.83, 196.0, 220.0, 293.66],
  ],
};

/**
 * Generates a gentle, copyright-free ambient music bed via Web Audio API.
 * Works both for live preview playback and for offline/realtime video export mixing.
 */
export function startAmbientBed(
  ctx: AudioContext,
  destination: AudioNode,
  mood: Exclude<MusicMood, 'custom' | 'none'>,
  volume = 0.25
): AmbientHandle {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(Math.max(0, Math.min(0.6, volume)), ctx.currentTime + 1.0);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(mood === 'upbeat' ? 1150 : mood === 'minimal' ? 580 : 820, ctx.currentTime);
  filter.Q.value = 0.9;

  filter.connect(master);
  master.connect(destination);

  const chords = CHORD_SETS[mood];
  const stepMs = mood === 'upbeat' ? 2400 : 4000;
  let stepIdx = 0;
  let stopped = false;
  const activeOscs = new Set<OscillatorNode>();

  const triggerChord = () => {
    if (stopped) return;
    const now = ctx.currentTime;
    const dur = stepMs / 1000;
    const notes = chords[stepIdx % chords.length];
    stepIdx += 1;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      // Subtle stereo warmth detune
      osc.detune.setValueAtTime((i - 1.5) * 3.5, now);

      const peak = (mood === 'minimal' ? 0.14 : 0.18) / Math.sqrt(notes.length);
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(peak, now + 0.55);
      noteGain.gain.exponentialRampToValueAtTime(peak * 0.55, now + dur - 0.5);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.35);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.45);
      activeOscs.add(osc);
      osc.onended = () => activeOscs.delete(osc);
    });

    if (mood === 'upbeat' || mood === 'cinematic') {
      const pulseOsc = ctx.createOscillator();
      const pulseGain = ctx.createGain();
      pulseOsc.type = 'sine';
      pulseOsc.frequency.setValueAtTime(mood === 'upbeat' ? 92 : 68, now);
      pulseOsc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      pulseGain.gain.setValueAtTime(0.22, now);
      pulseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      pulseOsc.connect(pulseGain);
      pulseGain.connect(master);
      pulseOsc.start(now);
      pulseOsc.stop(now + 0.32);
      activeOscs.add(pulseOsc);
      pulseOsc.onended = () => activeOscs.delete(pulseOsc);
    }
  };

  triggerChord();
  const intervalId = window.setInterval(triggerChord, stepMs);

  return {
    stop: () => {
      stopped = true;
      window.clearInterval(intervalId);
      const now = ctx.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.25);
      } catch {
        // Ignore if context already closed
      }
      window.setTimeout(() => {
        activeOscs.forEach((osc) => {
          try {
            osc.stop();
          } catch {
            // Already stopped
          }
        });
        activeOscs.clear();
        try {
          master.disconnect();
          filter.disconnect();
        } catch {
          // Ignore
        }
      }, 300);
    },
    setVolume: (vol: number) => {
      try {
        master.gain.setTargetAtTime(Math.max(0, Math.min(0.6, vol)), ctx.currentTime, 0.15);
      } catch {
        // Ignore
      }
    },
  };
}
