import { useEffect, useRef, useState } from 'react';
import {
  Film,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Trash2,
  Upload,
} from 'lucide-react';
import { startAmbientBed, type AmbientHandle } from '../lib/ambientAudio';
import {
  getDimensions,
  getTotalDuration,
  locateSceneAtTime,
  MediaCache,
  renderTimelineFrame,
} from '../lib/canvasRenderer';
import type { CopyBundle } from '../lib/i18n';
import type {
  BackdropPlate,
  ExtractedImageAsset,
  MusicMood,
  SceneMotion,
  SceneTransition,
  StoryboardProject,
  TtsVoice,
  VideoScene,
} from '../types';

interface TimelineViewProps {
  project: StoryboardProject | null;
  extractedImages: ExtractedImageAsset[];
  copy: CopyBundle;
  onUpdateProject: (patch: Partial<StoryboardProject>) => void;
  onUpdateScene: (sceneId: string, patch: Partial<VideoScene>) => void;
  onAttachFlowClip: (sceneId: string, file: File) => void;
  onRemoveFlowClip: (sceneId: string) => void;
  onUploadMusic: (file: File) => void;
  onClearMusic: () => void;
  onNavigate: (tab: 'upload' | 'storyboard' | 'flow') => void;
}

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function TimelineView({
  project,
  extractedImages,
  copy,
  onUpdateProject,
  onUpdateScene,
  onAttachFlowClip,
  onRemoveFlowClip,
  onUploadMusic,
  onClearMusic,
  onNavigate,
}: TimelineViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cacheRef = useRef<MediaCache>(new MediaCache());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientRef = useRef<AmbientHandle | null>(null);
  const customMusicAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeVoAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastVoSceneRef = useRef<string | null>(null);
  const clipInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const currentTimeRef = useRef(0);

  const totalSec = project ? getTotalDuration(project.scenes) : 0;

  useEffect(() => {
    if (project && !selectedSceneId && project.scenes[0]) {
      setSelectedSceneId(project.scenes[0].id);
    }
  }, [project, selectedSceneId]);

  useEffect(() => {
    return () => {
      stopAudio();
      cacheRef.current.disposeAll();
    };
  }, []);

  const stopAudio = () => {
    ambientRef.current?.stop();
    ambientRef.current = null;
    if (customMusicAudioRef.current) {
      customMusicAudioRef.current.pause();
      customMusicAudioRef.current = null;
    }
    if (activeVoAudioRef.current) {
      activeVoAudioRef.current.pause();
      activeVoAudioRef.current = null;
    }
    lastVoSceneRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  // Paint frame whenever paused and scrubbed or edited
  useEffect(() => {
    if (!project || !canvasRef.current) return;
    const { width, height } = getDimensions(project.aspectRatio);
    const canvas = canvasRef.current;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm up images for immediate sharp preview
    project.scenes.forEach((s) => {
      if (s.assignedImageUrl) cacheRef.current.loadImage(s.assignedImageUrl);
    });
    renderTimelineFrame(ctx, width, height, project, currentTime, cacheRef.current);

    // Paint again briefly after images finish decoding
    const timer = window.setTimeout(() => {
      if (canvasRef.current) {
        const c = canvasRef.current.getContext('2d');
        if (c) renderTimelineFrame(c, width, height, project, currentTimeRef.current, cacheRef.current);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [project, currentTime]);

  // Playback loop
  useEffect(() => {
    if (!playing || !project) {
      stopAudio();
      return;
    }

    const total = getTotalDuration(project.scenes);
    if (currentTimeRef.current >= total - 0.05) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
    }

    // Start background soundtrack
    if (project.musicMood === 'custom' && project.customMusicUrl) {
      const musicEl = new Audio(project.customMusicUrl);
      musicEl.loop = true;
      musicEl.volume = project.musicVolume;
      musicEl.currentTime = currentTimeRef.current % 60;
      musicEl.play().catch(() => {});
      customMusicAudioRef.current = musicEl;
    } else if (project.musicMood !== 'none' && project.musicMood !== 'custom') {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      ambientRef.current = startAmbientBed(ctx, ctx.destination, project.musicMood, project.musicVolume);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const nextTime = currentTimeRef.current + dt;
      if (nextTime >= total) {
        currentTimeRef.current = total;
        setCurrentTime(total);
        setPlaying(false);
        return;
      }

      currentTimeRef.current = nextTime;
      setCurrentTime(nextTime);

      const located = locateSceneAtTime(project.scenes, nextTime);
      if (located) {
        // Trigger attached Flow video playback for active scene
        project.scenes.forEach((s) => {
          if (s.flowClip?.url) {
            const vid = cacheRef.current.getVideo(s.flowClip.url);
            if (vid) {
              if (s.id === located.scene.id) {
                if (vid.paused) vid.play().catch(() => {});
              } else if (!vid.paused) {
                vid.pause();
              }
            }
          }
        });

        // Trigger generated voiceover WAV when entering a scene
        if (lastVoSceneRef.current !== located.scene.id) {
          lastVoSceneRef.current = located.scene.id;
          if (activeVoAudioRef.current) {
            activeVoAudioRef.current.pause();
            activeVoAudioRef.current = null;
          }
          if (located.scene.voiceoverAudioUrl) {
            const vo = new Audio(located.scene.voiceoverAudioUrl);
            vo.volume = project.voiceoverVolume;
            vo.play().catch(() => {});
            activeVoAudioRef.current = vo;
          }
        }
      }

      if (canvasRef.current) {
        const { width, height } = getDimensions(project.aspectRatio);
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) renderTimelineFrame(ctx, width, height, project, nextTime, cacheRef.current);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      stopAudio();
      project.scenes.forEach((s) => {
        if (s.flowClip?.url) {
          const vid = cacheRef.current.getVideo(s.flowClip.url);
          if (vid && !vid.paused) vid.pause();
        }
      });
    };
  }, [playing, project?.musicMood, project?.customMusicUrl, project?.aspectRatio]);

  if (!project) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-28 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#F3F4F6]">{copy.storyboard.emptyTitle}</h2>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="mt-6 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] hover:bg-[#F0B850] whitespace-nowrap cursor-pointer"
        >
          {copy.storyboard.emptyAction}
        </button>
      </div>
    );
  }

  const selectedScene =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0];

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(totalSec, sec));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    lastVoSceneRef.current = null;
  };

  const sceneOffset = (idx: number) =>
    project.scenes.slice(0, idx).reduce((sum, s) => sum + s.durationSec, 0);

  const previewAspectClass =
    project.aspectRatio === '9:16'
      ? 'max-h-[480px] aspect-[9/16]'
      : project.aspectRatio === '1:1'
      ? 'max-h-[460px] aspect-square'
      : 'w-full aspect-video max-h-[480px]';

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Live Cinema Preview Monitor */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#07080B] p-4">
            <canvas
              ref={canvasRef}
              className={`rounded-lg border border-white/[0.08] bg-black object-contain ${previewAspectClass}`}
            />
          </div>

          {/* Transport Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#13151B] px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing ? copy.timeline.pause : copy.timeline.play}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  seekTo(0);
                }}
                title={copy.timeline.restart}
                className="rounded-lg border border-white/[0.1] p-2 text-[#D1D5DB] hover:border-white/[0.25] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <span className="ml-2 font-mono text-sm text-[#E5E7EB] tabular-nums">
                {formatTimecode(currentTime)}{' '}
                <span className="text-[#6B7280]">/ {formatTimecode(totalSec)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onUpdateProject({ showSubtitles: !project.showSubtitles })}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  project.showSubtitles
                    ? 'border-[#E5A93C]/60 bg-[#E5A93C]/12 text-[#F9E3B4]'
                    : 'border-white/[0.1] text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Subtitles className="h-3.5 w-3.5" />
                {copy.timeline.subtitles}
              </button>

              <select
                value={project.ttsVoice}
                onChange={(e) => onUpdateProject({ ttsVoice: e.target.value as TtsVoice })}
                aria-label={copy.timeline.voiceLabel}
                className="rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
              >
                <option value="Kore">Kore</option>
                <option value="Puck">Puck</option>
                <option value="Charon">Charon</option>
                <option value="Fenrir">Fenrir</option>
                <option value="Zephyr">Zephyr</option>
              </select>

              <select
                value={project.musicMood}
                onChange={(e) => onUpdateProject({ musicMood: e.target.value as MusicMood })}
                aria-label={copy.timeline.musicLabel}
                className="rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
              >
                <option value="cinematic">{copy.moods.cinematic}</option>
                <option value="upbeat">{copy.moods.upbeat}</option>
                <option value="minimal">{copy.moods.minimal}</option>
                <option value="warm">{copy.moods.warm}</option>
                {project.customMusicUrl && <option value="custom">{copy.moods.custom}</option>}
                <option value="none">{copy.moods.none}</option>
              </select>

              <input
                ref={musicInputRef}
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/x-m4a"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadMusic(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-xs text-[#D1D5DB] hover:border-white/[0.25] whitespace-nowrap cursor-pointer"
              >
                <Music className="h-3.5 w-3.5 text-[#E5A93C]" />
                {copy.timeline.uploadMusic}
              </button>
              {project.customMusicName && (
                <button
                  type="button"
                  onClick={onClearMusic}
                  title={copy.timeline.clearMusic}
                  className="rounded-lg border border-white/[0.1] p-1.5 text-[#9CA3AF] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Multi-Track Interactive Timeline */}
          <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#13151B] p-4">
            <div className="mb-3 flex items-center justify-between text-xs text-[#9CA3AF]">
              <span className="font-medium text-[#E5E7EB]">{copy.timeline.visualTrack}</span>
              <span className="font-mono tabular-nums">
                {copy.timeline.totalDuration}: {formatTimecode(totalSec)}
              </span>
            </div>

            {/* Scrubber Rail */}
            <input
              type="range"
              min={0}
              max={Math.max(0.1, totalSec)}
              step={0.05}
              value={Math.min(currentTime, totalSec)}
              onChange={(e) => {
                setPlaying(false);
                seekTo(Number(e.target.value));
              }}
              className="mb-3 w-full accent-[#E5A93C] cursor-pointer"
            />

            {/* Visual Clips Track */}
            <div className="relative flex w-full gap-1.5 overflow-x-auto pb-2">
              {project.scenes.map((scene, idx) => {
                const start = sceneOffset(idx);
                const widthPct = totalSec > 0 ? (scene.durationSec / totalSec) * 100 : 20;
                const isSelected = scene.id === selectedScene?.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    style={{ width: `${Math.max(12, widthPct)}%` }}
                    onClick={() => {
                      setPlaying(false);
                      setSelectedSceneId(scene.id);
                      seekTo(start + 0.5);
                    }}
                    className={`relative flex min-w-[110px] flex-col overflow-hidden rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#E5A93C] bg-[#1E212B]'
                        : 'border-white/[0.08] bg-[#0E1015] hover:border-white/[0.22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-[#E5A93C] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[#7E8696] tabular-nums">
                        {scene.durationSec}s
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-[#F3F4F6]">
                      {scene.headline || scene.title}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[10px] text-[#9CA3AF]">
                      {scene.flowClip ? (
                        <span className="inline-flex items-center gap-1 text-[#E5A93C]">
                          <Film className="h-3 w-3" /> Flow MP4
                        </span>
                      ) : scene.assignedImageUrl ? (
                        <span>Screenshot</span>
                      ) : (
                        <span>Backdrop</span>
                      )}
                      {scene.voiceoverAudioUrl && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400">
                          <Mic className="h-3 w-3" /> VO
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subtle Voiceover & Music Strip */}
            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-[#7E8696] sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Mic className="h-3.5 w-3.5" />
                <span>{copy.timeline.voiceTrack}:</span>
                <span className="font-mono text-[#D1D5DB] tabular-nums">
                  {project.scenes.filter((s) => Boolean(s.voiceoverAudioUrl)).length}/{project.scenes.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Music className="h-3.5 w-3.5" />
                <span>{copy.timeline.musicTrack}:</span>
                <span className="truncate text-[#D1D5DB]">
                  {project.musicMood === 'custom' && project.customMusicName
                    ? project.customMusicName
                    : copy.moods[project.musicMood]}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Scene Inspector */}
        <aside className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-5 lg:col-span-4">
          <h2 className="font-display text-lg font-semibold text-[#F3F4F6]">
            {copy.timeline.inspectorTitle}
          </h2>

          {!selectedScene ? (
            <p className="mt-3 text-sm text-[#9CA3AF]">{copy.timeline.selectSceneHint}</p>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.headline}</label>
                <input
                  type="text"
                  value={selectedScene.headline}
                  onChange={(e) => onUpdateScene(selectedScene.id, { headline: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm text-[#F3F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.subtext}</label>
                <input
                  type="text"
                  value={selectedScene.subtext}
                  onChange={(e) => onUpdateScene(selectedScene.id, { subtext: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm text-[#D1D5DB] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.duration}</label>
                  <input
                    type="number"
                    min={2}
                    max={15}
                    step={0.5}
                    value={selectedScene.durationSec}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, {
                        durationSec: Math.max(2, Math.min(15, Number(e.target.value) || 5)),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 font-mono text-sm text-[#F3F4F6] tabular-nums focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.backdrop}</label>
                  <select
                    value={selectedScene.backdropPlate}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, {
                        backdropPlate: e.target.value as BackdropPlate,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                  >
                    <option value="obsidian">Obsidian</option>
                    <option value="cobalt">Slate Steel</option>
                    <option value="minimal-dark">Pure Dark</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.motion}</label>
                  <select
                    value={selectedScene.motion}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, { motion: e.target.value as SceneMotion })
                    }
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                  >
                    <option value="zoom-in">Zoom In</option>
                    <option value="pan-left">Pan Left</option>
                    <option value="pan-right">Pan Right</option>
                    <option value="float-tilt">Float Tilt</option>
                    <option value="reveal-up">Reveal Up</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.transition}</label>
                  <select
                    value={selectedScene.transition}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, {
                        transition: e.target.value as SceneTransition,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                  >
                    <option value="crossfade">Crossfade</option>
                    <option value="slide-left">Slide Left</option>
                    <option value="dip-black">Dip Black</option>
                  </select>
                </div>
              </div>

              {/* Attach Google Flow video clip */}
              <div className="border-t border-white/[0.08] pt-4">
                <p className="text-xs font-medium text-[#E5E7EB]">Google Flow Clip</p>
                <input
                  ref={clipInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onAttachFlowClip(selectedScene.id, file);
                    e.target.value = '';
                  }}
                />
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => clipInputRef.current?.click()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#181B24] px-3 py-2 text-xs font-medium text-[#F3F4F6] hover:border-[#E5A93C]/50 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#E5A93C]" />
                    {selectedScene.flowClip ? copy.flow.replaceClip : copy.timeline.attachClip}
                  </button>
                  {selectedScene.flowClip && (
                    <button
                      type="button"
                      onClick={() => onRemoveFlowClip(selectedScene.id)}
                      className="rounded-lg border border-white/[0.1] px-3 py-2 text-xs text-[#9CA3AF] hover:text-red-400 cursor-pointer"
                    >
                      {copy.flow.removeClip}
                    </button>
                  )}
                </div>
                {selectedScene.flowClip && (
                  <p className="mt-1.5 truncate text-xs text-[#E5A93C]">{selectedScene.flowClip.name}</p>
                )}
              </div>

              {extractedImages.length > 0 && (
                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.timeline.useScreenshot}</label>
                  <select
                    value={selectedScene.assignedImageUrl || ''}
                    onChange={(e) =>
                      onUpdateScene(selectedScene.id, {
                        assignedImageUrl: e.target.value || undefined,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                  >
                    <option value="">{copy.timeline.noneScreenshot}</option>
                    {extractedImages.map((img) => (
                      <option key={img.id} value={img.dataUrl}>
                        {img.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Volume Sliders */}
              <div className="space-y-3 border-t border-white/[0.08] pt-4">
                <div>
                  <div className="flex justify-between text-xs text-[#9CA3AF]">
                    <span>{copy.timeline.musicTrack}</span>
                    <span className="font-mono tabular-nums">{Math.round(project.musicVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={project.musicVolume}
                    onChange={(e) => {
                      const vol = Number(e.target.value);
                      onUpdateProject({ musicVolume: vol });
                      ambientRef.current?.setVolume(vol);
                      if (customMusicAudioRef.current) customMusicAudioRef.current.volume = vol;
                    }}
                    className="mt-1.5 w-full accent-[#E5A93C] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-[#9CA3AF]">
                    <span>{copy.timeline.voiceTrack}</span>
                    <span className="font-mono tabular-nums">{Math.round(project.voiceoverVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={project.voiceoverVolume}
                    onChange={(e) => {
                      const vol = Number(e.target.value);
                      onUpdateProject({ voiceoverVolume: vol });
                      if (activeVoAudioRef.current) activeVoAudioRef.current.volume = vol;
                    }}
                    className="mt-1.5 w-full accent-[#E5A93C] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
