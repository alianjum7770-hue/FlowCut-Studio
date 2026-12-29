import { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Film,
  ImageDown,
  Loader2,
  Mic,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { renderSceneKeyframeBlob } from '../lib/canvasRenderer';
import type { CopyBundle } from '../lib/i18n';
import type {
  BackdropPlate,
  ExtractedImageAsset,
  SceneLayout,
  SceneMotion,
  SceneTransition,
  StoryboardProject,
  VideoScene,
} from '../types';

interface StoryboardViewProps {
  project: StoryboardProject | null;
  extractedImages: ExtractedImageAsset[];
  copy: CopyBundle;
  generatingAllVo: boolean;
  onUpdateScene: (sceneId: string, patch: Partial<VideoScene>) => void;
  onAddScene: () => void;
  onDeleteScene: (sceneId: string) => void;
  onMoveScene: (sceneId: string, direction: 'up' | 'down') => void;
  onGenerateVoiceover: (sceneId: string) => void;
  onGenerateAllVoiceovers: () => void;
  onAttachFlowClip: (sceneId: string, file: File) => void;
  onRemoveFlowClip: (sceneId: string) => void;
  onNavigate: (tab: 'upload' | 'timeline' | 'flow') => void;
}

export function StoryboardView({
  project,
  extractedImages,
  copy,
  generatingAllVo,
  onUpdateScene,
  onAddScene,
  onDeleteScene,
  onMoveScene,
  onGenerateVoiceover,
  onGenerateAllVoiceovers,
  onAttachFlowClip,
  onRemoveFlowClip,
  onNavigate,
}: StoryboardViewProps) {
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  if (!project) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-28 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#F3F4F6]">{copy.storyboard.emptyTitle}</h2>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="mt-6 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] whitespace-nowrap cursor-pointer"
        >
          {copy.storyboard.emptyAction}
        </button>
      </div>
    );
  }

  const totalSec = project.scenes.reduce((acc, s) => acc + s.durationSec, 0);

  const playAudio = (url: string) => {
    const audio = new Audio(url);
    audio.play().catch(() => {});
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/[0.08] pb-6">
        <div>
          <p className="text-xs font-medium text-[#E5A93C]">
            {project.appTitle} · <span className="font-mono tabular-nums">{project.scenes.length}</span> scenes ·{' '}
            <span className="font-mono tabular-nums">{totalSec.toFixed(1)}</span> {copy.common.seconds}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
            {copy.storyboard.heading}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">{copy.storyboard.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={generatingAllVo}
            onClick={onGenerateAllVoiceovers}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#161922] px-4 py-2 text-sm font-medium text-[#F3F4F6] transition-colors hover:border-[#E5A93C]/60 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generatingAllVo ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#E5A93C]" />
            ) : (
              <Mic className="h-4 w-4 text-[#E5A93C]" />
            )}
            {generatingAllVo ? copy.storyboard.generatingVo : copy.storyboard.generateAllVo}
          </button>

          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#161922] px-4 py-2 text-sm font-medium text-[#F3F4F6] transition-colors hover:border-white/[0.3] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {copy.storyboard.addScene}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('timeline')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            {copy.storyboard.openTimeline}
          </button>
        </div>
      </div>

      {/* Scene List */}
      <div className="mt-8 space-y-6">
        {project.scenes.map((scene, index) => (
          <article
            key={scene.id}
            className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold text-[#E5A93C] tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h2 className="font-display text-lg font-semibold text-[#F3F4F6]">
                  {scene.title}
                </h2>
                <span className="text-xs text-[#7E8696] font-mono tabular-nums">
                  {scene.durationSec.toFixed(1)} {copy.common.seconds}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onMoveScene(scene.id, 'up')}
                  title={copy.storyboard.moveUp}
                  className="rounded-md border border-white/[0.1] p-1.5 text-[#9CA3AF] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={index === project.scenes.length - 1}
                  onClick={() => onMoveScene(scene.id, 'down')}
                  title={copy.storyboard.moveDown}
                  className="rounded-md border border-white/[0.1] p-1.5 text-[#9CA3AF] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={project.scenes.length <= 1}
                  onClick={() => onDeleteScene(scene.id)}
                  title={copy.storyboard.delete}
                  className="rounded-md border border-white/[0.1] p-1.5 text-[#9CA3AF] hover:border-red-500/40 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              {/* Visual slot (Screenshot or Attached Flow Clip) */}
              <div className="lg:col-span-4 space-y-3">
                <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0C0F] aspect-video">
                  {scene.flowClip?.url ? (
                    <video
                      src={scene.flowClip.url}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : scene.assignedImageUrl ? (
                    <img
                      src={scene.assignedImageUrl}
                      alt={scene.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center px-4 text-center">
                      <Film className="h-7 w-7 text-[#525866]" />
                      <p className="mt-2 text-xs text-[#7E8696]">{copy.timeline.noneScreenshot}</p>
                    </div>
                  )}
                </div>

                <input
                  ref={(el) => {
                    fileInputsRef.current[scene.id] = el;
                  }}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onAttachFlowClip(scene.id, file);
                    e.target.value = '';
                  }}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputsRef.current[scene.id]?.click()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#181B24] px-3 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#E5A93C]/50 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#E5A93C]" />
                    {scene.flowClip ? copy.flow.replaceClip : copy.storyboard.attachFlow}
                  </button>
                  <button
                    type="button"
                    title={copy.flow.downloadFrame}
                    onClick={async () => {
                      const blob = await renderSceneKeyframeBlob(project, scene, { includeText: false });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `scene-${String(index + 1).padStart(2, '0')}-frame.png`;
                      a.click();
                      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                    className="rounded-lg border border-white/[0.12] bg-[#181B24] p-2 text-[#E5E7EB] hover:border-[#E5A93C]/50 hover:text-[#F9E3B4] cursor-pointer"
                  >
                    <ImageDown className="h-3.5 w-3.5" />
                  </button>
                  {scene.flowClip && (
                    <button
                      type="button"
                      onClick={() => onRemoveFlowClip(scene.id)}
                      className="rounded-lg border border-white/[0.1] px-3 py-2 text-xs text-[#9CA3AF] hover:text-red-400 whitespace-nowrap cursor-pointer"
                    >
                      {copy.storyboard.removeFlow}
                    </button>
                  )}
                </div>

                {scene.flowClip && (
                  <p className="truncate text-xs text-[#E5A93C]">
                    {copy.storyboard.flowAttached}: {scene.flowClip.name}
                  </p>
                )}

                {extractedImages.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">
                      {copy.timeline.useScreenshot}
                    </label>
                    <select
                      value={scene.assignedImageUrl || ''}
                      onChange={(e) =>
                        onUpdateScene(scene.id, {
                          assignedImageUrl: e.target.value || undefined,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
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
              </div>

              {/* Text & Direction controls */}
              <div className="lg:col-span-8 space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.kicker}</label>
                    <input
                      type="text"
                      value={scene.kicker}
                      onChange={(e) => onUpdateScene(scene.id, { kicker: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm text-[#F3F4F6] focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.headline}</label>
                    <input
                      type="text"
                      value={scene.headline}
                      onChange={(e) => onUpdateScene(scene.id, { headline: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm font-medium text-[#F3F4F6] focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#9CA3AF]">{copy.storyboard.subtext}</label>
                  <input
                    type="text"
                    value={scene.subtext}
                    onChange={(e) => onUpdateScene(scene.id, { subtext: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm text-[#D1D5DB] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>

                {/* Voiceover line + free Gemini TTS button */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs text-[#9CA3AF]">{copy.storyboard.voiceover}</label>
                    <div className="flex items-center gap-2">
                      {scene.voiceoverAudioUrl && (
                        <button
                          type="button"
                          onClick={() => playAudio(scene.voiceoverAudioUrl!)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C] hover:text-[#F3C063] whitespace-nowrap cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" />
                          {copy.storyboard.playVo}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={scene.voiceoverLoading || !scene.voiceover.trim()}
                        onClick={() => onGenerateVoiceover(scene.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#181B24] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] hover:border-[#E5A93C]/50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        {scene.voiceoverLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A93C]" />
                        ) : (
                          <Mic className="h-3.5 w-3.5 text-[#E5A93C]" />
                        )}
                        {copy.storyboard.genVo}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={scene.voiceover}
                    onChange={(e) => onUpdateScene(scene.id, { voiceover: e.target.value })}
                    className="mt-1 w-full resize-none rounded-lg border border-white/[0.1] bg-[#0E1015] px-3 py-2 text-sm text-[#D1D5DB] focus:border-[#E5A93C] focus:outline-none"
                  />
                  {scene.voiceoverError && (
                    <p className="mt-1 text-xs text-red-400">{scene.voiceoverError}</p>
                  )}
                </div>

                {/* Compact Motion / Layout / Transition / Duration Row */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">{copy.storyboard.duration}</label>
                    <input
                      type="number"
                      min={3}
                      max={15}
                      step={0.5}
                      value={scene.durationSec}
                      onChange={(e) =>
                        onUpdateScene(scene.id, {
                          durationSec: Math.max(2, Math.min(15, Number(e.target.value) || 5)),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6] tabular-nums focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">{copy.storyboard.layout}</label>
                    <select
                      value={scene.layout}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { layout: e.target.value as SceneLayout })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="hero">Hero</option>
                      <option value="showcase">Showcase</option>
                      <option value="split">Split</option>
                      <option value="features">Features</option>
                      <option value="metric">Highlight</option>
                      <option value="outro">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">{copy.storyboard.motion}</label>
                    <select
                      value={scene.motion}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { motion: e.target.value as SceneMotion })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="zoom-in">Zoom In</option>
                      <option value="pan-left">Pan Left</option>
                      <option value="pan-right">Pan Right</option>
                      <option value="float-tilt">Float Tilt</option>
                      <option value="reveal-up">Reveal Up</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">{copy.storyboard.transition}</label>
                    <select
                      value={scene.transition}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { transition: e.target.value as SceneTransition })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="crossfade">Crossfade</option>
                      <option value="slide-left">Slide Left</option>
                      <option value="dip-black">Dip Black</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">{copy.storyboard.backdrop}</label>
                    <select
                      value={scene.backdropPlate}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { backdropPlate: e.target.value as BackdropPlate })
                      }
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0E1015] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="obsidian">Obsidian</option>
                      <option value="cobalt">Slate Steel</option>
                      <option value="minimal-dark">Pure Dark</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
