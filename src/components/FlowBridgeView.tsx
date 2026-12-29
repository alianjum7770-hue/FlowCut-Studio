import JSZip from 'jszip';
import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  ImageDown,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  renderSceneKeyframeBlob,
  renderSceneKeyframeDataUrl,
} from '../lib/canvasRenderer';
import type { CopyBundle } from '../lib/i18n';
import type {
  ExtractedImageAsset,
  StoryboardProject,
  UILanguage,
  VideoScene,
} from '../types';

interface FlowBridgeViewProps {
  project: StoryboardProject | null;
  extractedImages: ExtractedImageAsset[];
  language: UILanguage;
  copy: CopyBundle;
  onUpdateScene: (sceneId: string, patch: Partial<VideoScene>) => void;
  onAttachFlowClip: (sceneId: string, file: File) => void;
  onRemoveFlowClip: (sceneId: string) => void;
  onRefinePrompt: (sceneId: string, instruction: string) => Promise<void>;
  onNavigate: (tab: 'upload' | 'timeline') => void;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function FlowBridgeView({
  project,
  extractedImages,
  copy,
  onUpdateScene,
  onAttachFlowClip,
  onRemoveFlowClip,
  onRefinePrompt,
  onNavigate,
}: FlowBridgeViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [includeTextInFrame, setIncludeTextInFrame] = useState(false);
  const [framePreviews, setFramePreviews] = useState<Record<string, string>>({});
  const [downloadingFrameId, setDownloadingFrameId] = useState<string | null>(null);
  const [downloadingAllZip, setDownloadingAllZip] = useState(false);
  const [refineInputs, setRefineInputs] = useState<Record<string, string>>({});
  const [refiningId, setRefiningId] = useState<string | null>(null);
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  // Render live reference Start-Frame previews for each scene whenever scenes, mode, or aspectRatio change
  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    const buildPreviews = async () => {
      const next: Record<string, string> = {};
      for (const scene of project.scenes) {
        if (cancelled) return;
        try {
          const url = await renderSceneKeyframeDataUrl(project, scene, {
            includeText: includeTextInFrame,
          });
          next[scene.id] = url;
        } catch {
          // Skip failed preview gracefully
        }
      }
      if (!cancelled) setFramePreviews(next);
    };

    buildPreviews();
    return () => {
      cancelled = true;
    };
  }, [
    project?.appTitle,
    project?.aspectRatio,
    project?.primaryColor,
    includeTextInFrame,
    // Re-render when relevant scene visuals/text change
    project?.scenes
      .map(
        (s) =>
          `${s.id}:${s.backdropPlate}:${s.assignedImageUrl?.length ?? 0}:${s.kicker}:${s.headline}:${s.subtext}:${s.layout}`
      )
      .join('|'),
  ]);

  if (!project) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-28 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#F3F4F6]">{copy.flow.emptyTitle}</h2>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="mt-6 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] hover:bg-[#F0B850] whitespace-nowrap cursor-pointer"
        >
          {copy.flow.emptyAction}
        </button>
      </div>
    );
  }

  const safeSlug =
    project.appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'flowcut';

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (id === 'all') {
        setCopiedAll(true);
        window.setTimeout(() => setCopiedAll(false), 1800);
      } else {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 1800);
      }
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  const buildPromptsMarkdown = () =>
    project.scenes
      .map(
        (s, idx) =>
          `## Scene ${String(idx + 1).padStart(2, '0')}: ${s.title} (${s.durationSec}s · ${project.aspectRatio})\nReference Image: scene-${String(idx + 1).padStart(2, '0')}-frame.png\n\n${s.flowPrompt}\n\nVoiceover: ${s.voiceover}`
      )
      .join('\n\n---\n\n');

  const handleCopyAll = () => {
    copyText(buildPromptsMarkdown(), 'all');
  };

  const handleDownloadPack = () => {
    const payload = {
      appTitle: project.appTitle,
      aspectRatio: project.aspectRatio,
      style: project.videoStyle,
      scenes: project.scenes.map((s, idx) => ({
        index: idx + 1,
        frameFilename: `scene-${String(idx + 1).padStart(2, '0')}-frame.png`,
        title: s.title,
        durationSec: s.durationSec,
        headline: s.headline,
        voiceover: s.voiceover,
        flowPrompt: s.flowPrompt,
        flowCameraNote: s.flowCameraNote,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeSlug}-flow-pack.json`);
  };

  const handleDownloadSingleFrame = async (scene: VideoScene, idx: number) => {
    setDownloadingFrameId(scene.id);
    try {
      const blob = await renderSceneKeyframeBlob(project, scene, {
        includeText: includeTextInFrame,
      });
      const num = String(idx + 1).padStart(2, '0');
      const modeTag = includeTextInFrame ? 'titled' : 'clean';
      triggerDownload(blob, `${safeSlug}-scene-${num}-${modeTag}.png`);
    } finally {
      setDownloadingFrameId(null);
    }
  };

  const handleDownloadAllFramesZip = async () => {
    setDownloadingAllZip(true);
    try {
      const zip = new JSZip();
      zip.file('flow-prompts.md', buildPromptsMarkdown());
      for (let i = 0; i < project.scenes.length; i++) {
        const scene = project.scenes[i];
        const num = String(i + 1).padStart(2, '0');
        const blob = await renderSceneKeyframeBlob(project, scene, {
          includeText: includeTextInFrame,
        });
        zip.file(`scene-${num}-frame.png`, blob);
      }
      const archive = await zip.generateAsync({ type: 'blob' });
      triggerDownload(archive, `${safeSlug}-flow-kit.zip`);
    } finally {
      setDownloadingAllZip(false);
    }
  };

  const handleRefine = async (sceneId: string) => {
    const instruction = (refineInputs[sceneId] || '').trim();
    if (!instruction) return;
    setRefiningId(sceneId);
    try {
      await onRefinePrompt(sceneId, instruction);
      setRefineInputs((prev) => ({ ...prev, [sceneId]: '' }));
    } finally {
      setRefiningId(null);
    }
  };

  const previewAspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[260px] mx-auto'
      : project.aspectRatio === '1:1'
      ? 'aspect-square max-h-[220px] mx-auto'
      : 'aspect-video w-full';

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/[0.08] pb-6">
        <div>
          <p className="text-xs font-medium text-[#E5A93C]">
            {project.appTitle} · {project.aspectRatio}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
            {copy.flow.heading}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#9CA3AF]">{copy.flow.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={downloadingAllZip}
            onClick={handleDownloadAllFramesZip}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5A93C]/50 bg-[#E5A93C]/10 px-4 py-2 text-sm font-medium text-[#F9E3B4] hover:bg-[#E5A93C]/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {downloadingAllZip ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImageDown className="h-4 w-4" />
            )}
            {downloadingAllZip ? copy.flow.downloadingZip : copy.flow.downloadAllFrames}
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#161922] px-4 py-2 text-sm font-medium text-[#F3F4F6] hover:border-white/[0.3] whitespace-nowrap cursor-pointer"
          >
            {copiedAll ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copiedAll ? copy.flow.copiedAll : copy.flow.copyAll}
          </button>

          <button
            type="button"
            onClick={handleDownloadPack}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#161922] px-4 py-2 text-sm font-medium text-[#F3F4F6] hover:border-white/[0.3] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {copy.flow.downloadPack}
          </button>

          <a
            href="https://labs.google/fx/tools/flow"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] whitespace-nowrap"
          >
            {copy.flow.openFlowSite}
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* 3-Step Workflow Strip */}
      <div className="mt-6 grid gap-6 border-b border-white/[0.08] pb-8 md:grid-cols-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F3F4F6]">{copy.flow.step1Title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#9CA3AF]">{copy.flow.step1Body}</p>
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-[#F3F4F6]">{copy.flow.step2Title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#9CA3AF]">{copy.flow.step2Body}</p>
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-[#F3F4F6]">{copy.flow.step3Title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#9CA3AF]">{copy.flow.step3Body}</p>
        </div>
      </div>

      {/* Reference Frame Mode Switch + Honesty Note */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-3xl text-xs leading-relaxed text-[#8B93A3]">{copy.flow.honestyNote}</p>

        <div className="flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#13151B] p-1 text-xs">
          <button
            type="button"
            onClick={() => setIncludeTextInFrame(false)}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              !includeTextInFrame ? 'bg-[#E5A93C] text-[#0B0C0F]' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            {copy.flow.cleanFrame}
          </button>
          <button
            type="button"
            onClick={() => setIncludeTextInFrame(true)}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              includeTextInFrame ? 'bg-[#E5A93C] text-[#0B0C0F]' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            {copy.flow.titledFrame}
          </button>
        </div>
      </div>

      {/* Per-Scene Prompt, Matching Downloadable Frame & Clip Re-Import */}
      <div className="mt-6 space-y-6">
        {project.scenes.map((scene, idx) => {
          const previewUrl = framePreviews[scene.id];
          return (
            <div
              key={scene.id}
              className="grid gap-6 rounded-2xl border border-white/[0.08] bg-[#13151B] p-6 lg:grid-cols-12"
            >
              {/* Left Column: Matching Downloadable Reference Image */}
              <div className="flex flex-col gap-3 lg:col-span-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#E5E7EB]">{copy.flow.framePreview}</span>
                  <span className="font-mono text-[#7E8696] tabular-nums">
                    scene-{String(idx + 1).padStart(2, '0')}.png
                  </span>
                </div>

                <div className="flex items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0C0F] p-1">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={`${scene.title} reference frame`}
                      referrerPolicy="no-referrer"
                      className={`rounded-lg object-cover ${previewAspectClass}`}
                    />
                  ) : (
                    <div className={`flex items-center justify-center ${previewAspectClass}`}>
                      <Loader2 className="h-5 w-5 animate-spin text-[#E5A93C]" />
                    </div>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-[#8B93A3]">{copy.flow.frameHint}</p>

                <button
                  type="button"
                  disabled={downloadingFrameId === scene.id}
                  onClick={() => handleDownloadSingleFrame(scene, idx)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {downloadingFrameId === scene.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageDown className="h-3.5 w-3.5" />
                  )}
                  {copy.flow.downloadFrame}
                </button>

                {extractedImages.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF]">
                      {copy.flow.chooseRefImage}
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

              {/* Right Column: Flow Prompt + Refine + Returned MP4 Clip Dropzone */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-8">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-[#E5A93C] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-display text-lg font-semibold text-[#F3F4F6]">{scene.title}</h3>
                      <span className="font-mono text-xs text-[#7E8696] tabular-nums">
                        {scene.durationSec}s · {project.aspectRatio}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(scene.flowPrompt, scene.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#191C26] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#E5A93C]/60 whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === scene.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#E5A93C]" />
                      )}
                      {copiedId === scene.id ? copy.flow.copied : copy.flow.copyPrompt}
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
                    {scene.flowPrompt}
                  </div>

                  {scene.flowCameraNote && (
                    <p className="text-xs text-[#9CA3AF]">{scene.flowCameraNote}</p>
                  )}

                  {/* Refine Prompt Bar */}
                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    <input
                      type="text"
                      value={refineInputs[scene.id] || ''}
                      onChange={(e) =>
                        setRefineInputs((prev) => ({ ...prev, [scene.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRefine(scene.id);
                      }}
                      placeholder={copy.flow.refinePlaceholder}
                      className="flex-1 rounded-lg border border-white/[0.1] bg-[#0E1015] px-3.5 py-2 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E5A93C] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={refiningId === scene.id || !(refineInputs[scene.id] || '').trim()}
                      onClick={() => handleRefine(scene.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#191C26] px-4 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#E5A93C]/50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      {refiningId === scene.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A93C]" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {refiningId === scene.id ? copy.flow.refining : copy.flow.refineBtn}
                    </button>
                  </div>
                </div>

                {/* Attach Returned Google Flow MP4 Clip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                  <div className="flex min-w-0 items-center gap-2.5 text-xs">
                    <Film className="h-4 w-4 shrink-0 text-[#E5A93C]" />
                    <span className="truncate text-[#D1D5DB]">
                      {scene.flowClip ? scene.flowClip.name : copy.flow.dropClipHere}
                    </span>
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

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputsRef.current[scene.id]?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#191C26] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#E5A93C]/60 whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#E5A93C]" />
                      {scene.flowClip ? copy.flow.replaceClip : copy.storyboard.attachFlow}
                    </button>
                    {scene.flowClip && (
                      <button
                        type="button"
                        onClick={() => onRemoveFlowClip(scene.id)}
                        className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-red-400 whitespace-nowrap cursor-pointer"
                      >
                        {copy.flow.removeClip}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
