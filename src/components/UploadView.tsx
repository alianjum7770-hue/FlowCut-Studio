import { useRef, useState, type DragEvent } from 'react';
import { ArrowRight, CheckCircle2, FileArchive, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { STUDIO_ASSETS } from '../lib/assets';
import type { CopyBundle } from '../lib/i18n';
import type { AspectRatio, ParsedZipSummary, VideoStyle } from '../types';

interface UploadViewProps {
  copy: CopyBundle;
  zipSummary: ParsedZipSummary | null;
  parsingZip: boolean;
  generating: boolean;
  appName: string;
  briefNotes: string;
  videoStyle: VideoStyle;
  aspectRatio: AspectRatio;
  targetScenes: number;
  hasRestoredProject: boolean;
  onSelectZip: (file: File) => void;
  onClearZip: () => void;
  onAppNameChange: (val: string) => void;
  onBriefNotesChange: (val: string) => void;
  onStyleChange: (val: VideoStyle) => void;
  onRatioChange: (val: AspectRatio) => void;
  onScenesCountChange: (val: number) => void;
  onGenerate: () => void;
  onOpenExisting: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadView({
  copy,
  zipSummary,
  parsingZip,
  generating,
  appName,
  briefNotes,
  videoStyle,
  aspectRatio,
  targetScenes,
  hasRestoredProject,
  onSelectZip,
  onClearZip,
  onAppNameChange,
  onBriefNotesChange,
  onStyleChange,
  onRatioChange,
  onScenesCountChange,
  onGenerate,
  onOpenExisting,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectZip(file);
  };

  const canGenerate = Boolean(zipSummary || briefNotes.trim().length >= 12);

  const styleOptions: Array<{ id: VideoStyle; label: string }> = [
    { id: 'launch', label: copy.styles.launch },
    { id: 'minimal', label: copy.styles.minimal },
    { id: 'energetic', label: copy.styles.energetic },
    { id: 'story', label: copy.styles.story },
  ];

  const ratioOptions: AspectRatio[] = ['16:9', '9:16', '1:1'];

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-10 lg:py-14">
      {/* Split Hero: Left Typographic Narrative + Right Studio Visual */}
      <section className="grid items-stretch gap-10 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-medium tracking-wide text-[#E5A93C]">{copy.hero.kicker}</p>
          <h1
            className="mt-4 font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[#F8FAFC] sm:text-[2.85rem]"
            style={{ textWrap: 'balance' }}
          >
            {copy.hero.title}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#A1A8B6]">
            {copy.hero.subtitle}
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#7E8696]">
            {copy.hero.freeNote}
          </p>

          {hasRestoredProject && (
            <div className="mt-6 flex items-center gap-4 text-sm text-[#D1D5DB]">
              <span>{copy.hero.recentProjectNote}</span>
              <button
                type="button"
                onClick={onOpenExisting}
                className="inline-flex items-center gap-1.5 font-medium text-[#E5A93C] hover:text-[#F3C063] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.storyboard.openTimeline}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13151B] lg:col-span-6 min-h-[260px]">
          <img
            src={STUDIO_ASSETS.heroBackdrop}
            alt="Minimalist dark cinema editing suite desk"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0F]/80 via-[#0B0C0F]/20 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#D1D5DB]">
            <span>ZIP Inspector</span>
            <span aria-hidden="true">·</span>
            <span>AI Storyboard</span>
            <span aria-hidden="true">·</span>
            <span>Google Flow Prompt Bridge</span>
            <span aria-hidden="true">·</span>
            <span>Free Browser Export</span>
          </div>
        </div>
      </section>

      {/* Main Production Composer */}
      <section className="mt-12 grid gap-8 lg:grid-cols-12">
        {/* Left: ZIP Dropzone & Brief Input */}
        <div className="lg:col-span-7">
          {!zipSummary ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
              }}
              className={`flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-8 py-12 text-center transition-colors ${
                dragging
                  ? 'border-[#E5A93C] bg-[#E5A93C]/[0.06]'
                  : 'border-white/[0.16] bg-[#13151B] hover:border-white/[0.28] hover:bg-[#161922]'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onSelectZip(file);
                  e.target.value = '';
                }}
              />

              {parsingZip ? (
                <>
                  <Loader2 className="h-9 w-9 animate-spin text-[#E5A93C]" />
                  <p className="mt-4 text-sm font-medium text-[#F3F4F6]">{copy.hero.parsingZip}</p>
                </>
              ) : (
                <>
                  <UploadCloud className="h-10 w-10 text-[#E5A93C]" />
                  <h2 className="mt-4 font-display text-xl font-semibold text-[#F3F4F6]">
                    {copy.hero.dropTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#9CA3AF]">{copy.hero.dropSubtitle}</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      inputRef.current?.click();
                    }}
                    className="mt-6 rounded-lg border border-white/[0.14] bg-[#1D202A] px-5 py-2.5 text-sm font-medium text-[#F3F4F6] transition-colors hover:border-[#E5A93C]/50 hover:text-[#F8E2B5] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copy.hero.chooseZip}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.1] bg-[#13151B] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                <div className="flex items-start gap-3.5">
                  <FileArchive className="mt-0.5 h-6 w-6 shrink-0 text-[#E5A93C]" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-semibold text-[#F3F4F6]">
                        {zipSummary.projectName}
                      </h2>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    </div>
                    <p className="mt-1 text-xs text-[#9CA3AF] tabular-nums">
                      {copy.hero.zipLoaded} · {zipSummary.totalFiles} {copy.common.files} ·{' '}
                      {zipSummary.images.length} {copy.common.images} ·{' '}
                      {formatBytes(zipSummary.archiveSizeBytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearZip}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#D1D5DB] transition-colors hover:border-white/[0.25] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {copy.hero.clearZip}
                </button>
              </div>

              <div className="mt-5">
                <h3 className="flex items-center gap-2 text-sm font-medium text-[#E5E7EB]">
                  <ImageIcon className="h-4 w-4 text-[#9CA3AF]" />
                  {copy.hero.extractedImages}
                </h3>
                {zipSummary.images.length > 0 ? (
                  <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {zipSummary.images.slice(0, 8).map((img) => (
                      <div key={img.id} className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#0E1015]">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          referrerPolicy="no-referrer"
                          className="aspect-video w-full object-cover"
                        />
                        <p className="truncate px-2 py-1.5 text-[11px] text-[#9CA3AF]">{img.name}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-[#9CA3AF]">{copy.hero.noImagesFound}</p>
                )}
              </div>
            </div>
          )}

          {/* Optional Direct Brief */}
          <div className="mt-6">
            <label className="block text-sm font-medium text-[#D1D5DB]">
              {copy.hero.orBrief}
            </label>
            <div className="mt-3 grid gap-3">
              <input
                type="text"
                value={appName}
                onChange={(e) => onAppNameChange(e.target.value)}
                placeholder={copy.hero.appNamePlaceholder}
                className="w-full rounded-lg border border-white/[0.1] bg-[#13151B] px-4 py-2.5 text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E5A93C] focus:outline-none"
              />
              <textarea
                rows={3}
                value={briefNotes}
                onChange={(e) => onBriefNotesChange(e.target.value)}
                placeholder={copy.hero.briefPlaceholder}
                className="w-full resize-none rounded-lg border border-white/[0.1] bg-[#13151B] px-4 py-3 text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Video Direction Settings */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#13151B] p-6 lg:col-span-5">
          <div className="space-y-6">
            {/* Style selector */}
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">{copy.hero.styleLabel}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {styleOptions.map((opt) => {
                  const active = videoStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onStyleChange(opt.id)}
                      className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#E5A93C] bg-[#E5A93C]/[0.12] text-[#F9E3B4]'
                          : 'border-white/[0.08] bg-[#0E1015] text-[#9CA3AF] hover:border-white/[0.18] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">{copy.hero.ratioLabel}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {ratioOptions.map((r) => {
                  const active = aspectRatio === r;
                  const meta = r === '16:9' ? 'YouTube / Web' : r === '9:16' ? 'Reels / Shorts' : 'Feed';
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onRatioChange(r)}
                      className={`flex flex-col items-center rounded-lg border px-3 py-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#E5A93C] bg-[#E5A93C]/[0.12] text-[#F9E3B4]'
                          : 'border-white/[0.08] bg-[#0E1015] text-[#9CA3AF] hover:border-white/[0.18] hover:text-[#F3F4F6]'
                      }`}
                    >
                      <span className="font-mono text-sm font-semibold tabular-nums">{r}</span>
                      <span className="mt-0.5 text-[11px] opacity-80 whitespace-nowrap">{meta}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scene count */}
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#E5E7EB]">{copy.hero.scenesLabel}</span>
                <span className="font-mono font-semibold text-[#E5A93C] tabular-nums">
                  {targetScenes} · ~{targetScenes * 5} {copy.common.seconds}
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={7}
                step={1}
                value={targetScenes}
                onChange={(e) => onScenesCountChange(Number(e.target.value))}
                className="mt-3 w-full accent-[#E5A93C] cursor-pointer"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[#6B7280] tabular-nums">
                <span>4</span>
                <span>5</span>
                <span>6</span>
                <span>7</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!canGenerate || generating}
            onClick={onGenerate}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-3 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {copy.hero.generatingBtn}
              </>
            ) : (
              <>
                {copy.hero.generateBtn}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
