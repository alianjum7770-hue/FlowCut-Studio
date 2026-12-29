import type { StoryboardProject } from '../types';
import { startAmbientBed, type AmbientHandle } from './ambientAudio';
import {
  getDimensions,
  getTotalDuration,
  MediaCache,
  renderTimelineFrame,
  type ExportQuality,
} from './canvasRenderer';

export interface ExportOptions {
  quality: ExportQuality;
  includeVoiceover: boolean;
  includeMusic: boolean;
  onProgress: (ratio: number, currentSec: number, totalSec: number) => void;
  signal: AbortSignal;
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

async function decodeAudioBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

export async function exportProjectToWebm(
  project: StoryboardProject,
  options: ExportOptions
): Promise<{ blob: Blob; mimeType: string }> {
  const { width, height } = getDimensions(project.aspectRatio, options.quality);
  const totalSec = getTotalDuration(project.scenes);
  if (totalSec <= 0) {
    throw new Error('Cannot export an empty timeline.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable in this browser.');

  const cache = new MediaCache();
  await Promise.all(
    project.scenes.map((s) => (s.assignedImageUrl ? cache.ensureImage(s.assignedImageUrl) : Promise.resolve(null)))
  );
  await Promise.all([
    cache.ensureImage('/src/assets/images/cinema_abstract_obsidian_1798549035824.jpg'),
    cache.ensureImage('/src/assets/images/cinema_abstract_cobalt_1798549037797.jpg'),
  ]);

  const sceneVideos: Array<{ video: HTMLVideoElement; start: number; end: number }> = [];
  let cursor = 0;
  for (const scene of project.scenes) {
    const start = cursor;
    const end = cursor + Math.max(1, scene.durationSec);
    if (scene.flowClip?.url) {
      const vid = cache.getVideo(scene.flowClip.url);
      if (vid) {
        vid.currentTime = 0;
        vid.muted = true;
        sceneVideos.push({ video: vid, start, end });
      }
    }
    cursor = end;
  }

  // Audio mix setup with studio ducking bus for background music
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const musicBus = audioCtx.createGain();
  musicBus.gain.setValueAtTime(1, audioCtx.currentTime);
  musicBus.connect(dest);

  let ambientHandle: AmbientHandle | null = null;
  let customMusicSource: AudioBufferSourceNode | null = null;
  const voSources: AudioBufferSourceNode[] = [];

  if (options.includeMusic && project.musicMood !== 'none') {
    if (project.musicMood === 'custom' && project.customMusicUrl) {
      const buf = await decodeAudioBuffer(audioCtx, project.customMusicUrl);
      if (buf) {
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = audioCtx.createGain();
        g.gain.value = project.musicVolume;
        src.connect(g);
        g.connect(musicBus);
        src.start(audioCtx.currentTime);
        customMusicSource = src;
      }
    } else if (project.musicMood !== 'custom') {
      ambientHandle = startAmbientBed(audioCtx, musicBus, project.musicMood, project.musicVolume);
    }
  }

  // Schedule voiceover clips and apply smooth automatic ducking on musicBus
  if (options.includeVoiceover) {
    let sceneStart = 0;
    const baseTime = audioCtx.currentTime + 0.08;
    for (const scene of project.scenes) {
      if (scene.voiceoverAudioUrl) {
        const buf = await decodeAudioBuffer(audioCtx, scene.voiceoverAudioUrl);
        if (buf) {
          const startAt = baseTime + sceneStart + 0.15;
          const endAt = startAt + buf.duration;

          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          const g = audioCtx.createGain();
          g.gain.value = project.voiceoverVolume;
          src.connect(g);
          g.connect(dest);
          src.start(startAt);
          voSources.push(src);

          // Automatic gentle music ducking while narrator speaks
          musicBus.gain.setTargetAtTime(0.32, Math.max(audioCtx.currentTime, startAt - 0.18), 0.18);
          musicBus.gain.setTargetAtTime(1.0, endAt + 0.08, 0.35);
        }
      }
      sceneStart += Math.max(1, scene.durationSec);
    }
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeType = pickSupportedMimeType();
  const bitrate = options.quality === 'hd' ? 8_000_000 : 4_500_000;
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: bitrate,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const cleanup = () => {
    ambientHandle?.stop();
    try {
      customMusicSource?.stop();
    } catch {
      // Ignore
    }
    voSources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // Ignore
      }
    });
    cache.disposeAll();
    audioCtx.close().catch(() => {});
  };

  return new Promise<{ blob: Blob; mimeType: string }>((resolve, reject) => {
    let rafId = 0;
    const startedAt = performance.now();

    const onAbort = () => {
      window.cancelAnimationFrame(rafId);
      if (recorder.state !== 'inactive') recorder.stop();
      cleanup();
      reject(new Error('Export cancelled.'));
    };
    options.signal.addEventListener('abort', onAbort, { once: true });

    recorder.onerror = () => {
      window.cancelAnimationFrame(rafId);
      options.signal.removeEventListener('abort', onAbort);
      cleanup();
      reject(new Error('Video recording failed in this browser.'));
    };

    recorder.onstop = () => {
      options.signal.removeEventListener('abort', onAbort);
      cleanup();
      if (options.signal.aborted) return;
      const blob = new Blob(chunks, { type: mimeType });
      resolve({ blob, mimeType });
    };

    recorder.start(200);

    const tick = () => {
      if (options.signal.aborted) return;
      const elapsedSec = (performance.now() - startedAt) / 1000;

      sceneVideos.forEach(({ video, start, end }) => {
        if (elapsedSec >= start && elapsedSec < end) {
          if (video.paused) video.play().catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      });

      renderTimelineFrame(ctx, width, height, project, Math.min(elapsedSec, totalSec), cache);
      options.onProgress(Math.min(1, elapsedSec / totalSec), Math.min(elapsedSec, totalSec), totalSec);

      if (elapsedSec >= totalSec) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
  });
}
