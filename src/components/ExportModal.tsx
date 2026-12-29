import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { getDimensions, getTotalDuration, type ExportQuality } from '../lib/canvasRenderer';
import type { CopyBundle } from '../lib/i18n';
import { exportProjectToWebm } from '../lib/videoExporter';
import type { StoryboardProject } from '../types';

interface ExportModalProps {
  open: boolean;
  project: StoryboardProject | null;
  copy: CopyBundle;
  onClose: () => void;
}

export function ExportModal({ open, project, copy, onClose }: ExportModalProps) {
  const [quality, setQuality] = useState<ExportQuality>('hd');
  const [includeMusic, setIncludeMusic] = useState(true);
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentSec, setCurrentSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  if (!open || !project) return null;

  const dims = getDimensions(project.aspectRatio, quality);
  const totalSec = getTotalDuration(project.scenes);
  const safeSlug =
    project.appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'flowcut-video';

  const handleStart = async () => {
    setErrorMsg(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setRendering(true);
    setProgress(0);
    setCurrentSec(0);

    try {
      const { blob } = await exportProjectToWebm(project, {
        quality,
        includeMusic,
        includeVoiceover,
        signal: controller.signal,
        onProgress: (ratio, sec) => {
          setProgress(ratio);
          setCurrentSec(sec);
        },
      });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (err) {
      if (!controller.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
      }
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setRendering(false);
  };

  const handleClose = () => {
    if (rendering) handleCancel();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#13151B] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
              {downloadUrl ? copy.exportModal.doneTitle : copy.exportModal.title}
            </h2>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              {downloadUrl ? copy.exportModal.doneSubtitle : copy.exportModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={copy.exportModal.closeBtn}
            className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary specs */}
        <div className="mt-5 grid grid-cols-2 gap-4 border-y border-white/[0.08] py-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-[#7E8696]">{copy.exportModal.resolution}</p>
            <p className="mt-0.5 font-mono text-xs font-medium text-[#F3F4F6] tabular-nums">
              {dims.width}×{dims.height}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#7E8696]">{copy.exportModal.frameRate}</p>
            <p className="mt-0.5 font-mono text-xs font-medium text-[#F3F4F6] tabular-nums">30 fps</p>
          </div>
          <div>
            <p className="text-[11px] text-[#7E8696]">{copy.exportModal.format}</p>
            <p className="mt-0.5 font-mono text-xs font-medium text-[#F3F4F6]">WebM</p>
          </div>
          <div>
            <p className="text-[11px] text-[#7E8696]">{copy.exportModal.duration}</p>
            <p className="mt-0.5 font-mono text-xs font-medium text-[#F3F4F6] tabular-nums">
              {totalSec.toFixed(1)}s
            </p>
          </div>
        </div>

        {!rendering && !downloadUrl && (
          <div className="mt-5 space-y-4">
            {/* Quality Preset Selector */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuality('standard')}
                className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  quality === 'standard'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/[0.12] text-[#F9E3B4]'
                    : 'border-white/[0.1] bg-[#0E1015] text-[#9CA3AF] hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold">720p Standard</div>
                <div className="mt-0.5 font-mono text-[10px] opacity-80">4.5 Mbps · Fast</div>
              </button>
              <button
                type="button"
                onClick={() => setQuality('hd')}
                className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  quality === 'hd'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/[0.12] text-[#F9E3B4]'
                    : 'border-white/[0.1] bg-[#0E1015] text-[#9CA3AF] hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold">1080p Full HD</div>
                <div className="mt-0.5 font-mono text-[10px] opacity-80">8 Mbps · Sharp</div>
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-3 text-sm text-[#E5E7EB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeVoiceover}
                  onChange={(e) => setIncludeVoiceover(e.target.checked)}
                  className="h-4 w-4 accent-[#E5A93C]"
                />
                {copy.exportModal.includeVoiceover}
              </label>
              <label className="flex items-center gap-3 text-sm text-[#E5E7EB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMusic}
                  onChange={(e) => setIncludeMusic(e.target.checked)}
                  className="h-4 w-4 accent-[#E5A93C]"
                />
                {copy.exportModal.includeMusic}
              </label>
            </div>
            <p className="pt-1 text-xs text-[#7E8696]">{copy.exportModal.noteRealtime}</p>
          </div>
        )}

        {rendering && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 text-[#F3F4F6]">
                <Loader2 className="h-4 w-4 animate-spin text-[#E5A93C]" />
                {copy.exportModal.rendering}
              </span>
              <span className="font-mono text-xs text-[#E5A93C] tabular-nums">
                {currentSec.toFixed(1)}s / {totalSec.toFixed(1)}s ({Math.round(progress * 100)}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full bg-[#E5A93C] transition-[width] duration-150"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {downloadUrl && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              {copy.exportModal.doneTitle}
            </div>
            <video
              src={downloadUrl}
              controls
              className="max-h-60 w-full rounded-xl border border-white/[0.1] bg-black"
            />
          </div>
        )}

        {errorMsg && <p className="mt-4 text-sm text-red-400">{errorMsg}</p>}

        <div className="mt-6 flex items-center justify-end gap-3">
          {rendering ? (
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-white/[0.14] px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:bg-white/[0.05] cursor-pointer"
            >
              {copy.exportModal.cancelBtn}
            </button>
          ) : downloadUrl ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-white/[0.14] px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:bg-white/[0.05] cursor-pointer"
              >
                {copy.exportModal.closeBtn}
              </button>
              <a
                href={downloadUrl}
                download={`${safeSlug}-${quality}.webm`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0C0F] hover:bg-[#F0B850]"
              >
                <Download className="h-4 w-4" />
                {copy.exportModal.downloadBtn}
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-white/[0.14] px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:bg-white/[0.05] cursor-pointer"
              >
                {copy.exportModal.closeBtn}
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="rounded-lg bg-[#E5A93C] px-5 py-2 text-sm font-semibold text-[#0B0C0F] hover:bg-[#F0B850] cursor-pointer"
              >
                {copy.exportModal.startBtn}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
