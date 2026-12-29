import type { AspectRatio, BackdropPlate, StoryboardProject, VideoScene } from '../types';
import { STUDIO_ASSETS } from './assets';

export interface RenderDimensions {
  width: number;
  height: number;
}

export type ExportQuality = 'standard' | 'hd';

export function getDimensions(aspectRatio: AspectRatio, quality: ExportQuality = 'standard'): RenderDimensions {
  const hd = quality === 'hd';
  if (aspectRatio === '9:16') return hd ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return hd ? { width: 1080, height: 1080 } : { width: 900, height: 900 };
  return hd ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

export function getTotalDuration(scenes: VideoScene[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0);
}

export function locateSceneAtTime(
  scenes: VideoScene[],
  timeSec: number
): { index: number; scene: VideoScene; localTime: number; progress: number; startSec: number } | null {
  if (!scenes.length) return null;
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(1, scenes[i].durationSec);
    if (timeSec < cursor + dur || i === scenes.length - 1) {
      const localTime = Math.max(0, Math.min(dur, timeSec - cursor));
      return {
        index: i,
        scene: scenes[i],
        localTime,
        progress: dur > 0 ? localTime / dur : 0,
        startSec: cursor,
      };
    }
    cursor += dur;
  }
  return null;
}

export class MediaCache {
  private images = new Map<string, HTMLImageElement>();
  private videos = new Map<string, HTMLVideoElement>();
  private grainCanvas: HTMLCanvasElement | null = null;

  loadImage(src: string): HTMLImageElement | null {
    if (!src) return null;
    const existing = this.images.get(src);
    if (existing) {
      return existing.complete && existing.naturalWidth > 0 ? existing : null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    this.images.set(src, img);
    return null;
  }

  async ensureImage(src: string): Promise<HTMLImageElement | null> {
    if (!src) return null;
    const existing = this.images.get(src);
    if (existing && existing.complete && existing.naturalWidth > 0) return existing;
    return new Promise((resolve) => {
      const img = existing ?? new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      if (!existing) {
        img.src = src;
        this.images.set(src, img);
      }
    });
  }

  getVideo(src: string): HTMLVideoElement | null {
    if (!src) return null;
    const existing = this.videos.get(src);
    if (existing) return existing;
    const vid = document.createElement('video');
    vid.src = src;
    vid.muted = true;
    vid.playsInline = true;
    vid.loop = true;
    vid.crossOrigin = 'anonymous';
    vid.preload = 'auto';
    this.videos.set(src, vid);
    return vid;
  }

  getGrainTile(): HTMLCanvasElement | null {
    if (this.grainCanvas) return this.grainCanvas;
    if (typeof document === 'undefined') return null;
    const size = 160;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    // Deterministic crisp luminance grain for subtle cinema texture
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(rand() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 20;
    }
    ctx.putImageData(imgData, 0, 0);
    this.grainCanvas = c;
    return c;
  }

  disposeVideo(src: string) {
    const v = this.videos.get(src);
    if (v) {
      v.pause();
      v.removeAttribute('src');
      v.load();
      this.videos.delete(src);
    }
  }

  disposeAll() {
    this.videos.forEach((v) => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
    this.videos.clear();
  }
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutQuint(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 5);
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  scale = 1,
  offsetX = 0,
  offsetY = 0
) {
  const sw = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
  const sh = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
  if (!sw || !sh) return;

  const targetRatio = dw / dh;
  const srcRatio = sw / sh;
  let drawW = dw;
  let drawH = dh;
  if (srcRatio > targetRatio) {
    drawH = dh;
    drawW = dh * srcRatio;
  } else {
    drawW = dw;
    drawH = dw / srcRatio;
  }

  drawW *= scale;
  drawH *= scale;

  const x = dx + (dw - drawW) / 2 + offsetX;
  const y = dy + (dh - drawH) / 2 + offsetY;
  ctx.drawImage(media, x, y, drawW, drawH);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  if (!text) return [];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(rest);
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function plateSrc(plate: BackdropPlate): string | null {
  if (plate === 'obsidian') return STUDIO_ASSETS.plateObsidian;
  if (plate === 'cobalt') return STUDIO_ASSETS.plateCobalt;
  return null;
}

/**
 * Draws subtle ambient drifting bokeh/dust particles for living cinema depth.
 */
function drawAmbientParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  accent: string
) {
  ctx.save();
  const count = 14;
  for (let i = 0; i < count; i++) {
    const seedX = ((i * 197.3) % 100) / 100;
    const seedY = ((i * 311.7) % 100) / 100;
    const depth = 0.4 + (i % 4) * 0.25;
    const px = ((seedX + progress * 0.045 * depth) % 1.08 - 0.04) * w;
    const py = ((seedY - progress * 0.03 * depth + 1) % 1.08 - 0.04) * h;
    const r = (1.1 + (i % 3) * 0.9) * (w / 1280);
    const alpha = (0.1 + 0.14 * Math.sin(progress * Math.PI * 2 + i)) * depth;

    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.8, r), 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? accent : '#FFFFFF';
    ctx.globalAlpha = Math.max(0, Math.min(0.28, alpha));
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Subtle organic film grain overlay for rich photographic depth.
 */
function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  cache: MediaCache
) {
  const tile = cache.getGrainTile();
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  const shiftX = Math.floor(progress * 97) % 160;
  const shiftY = Math.floor(progress * 53) % 160;
  ctx.translate(-shiftX, -shiftY);
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = pattern;
  ctx.fillRect(shiftX, shiftY, w, h);
  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: VideoScene,
  progress: number,
  accent: string,
  cache: MediaCache,
  enableAtmosphere: boolean
) {
  // Base dark obsidian gradient canvas
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#07080B');
  bgGrad.addColorStop(0.5, '#10131B');
  bgGrad.addColorStop(1, '#090B0F');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle accent key-light pool that breathes across the frame
  const glowX = w * (0.24 + progress * 0.24);
  const glowY = h * (0.34 + Math.sin(progress * Math.PI) * 0.08);
  const radial = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(w, h) * 0.62);
  radial.addColorStop(0, `${accent}30`);
  radial.addColorStop(0.55, `${accent}0C`);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, w, h);

  // Check if real Google Flow video clip is attached
  if (scene.flowClip?.url) {
    const vid = cache.getVideo(scene.flowClip.url);
    if (vid && vid.readyState >= 2 && vid.videoWidth > 0) {
      ctx.save();
      drawCover(ctx, vid, 0, 0, w, h, 1.02 + progress * 0.045, 0, 0);
      ctx.restore();

      // Measured cinema scrim for crisp foreground typography
      const scrim = ctx.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, 'rgba(7,8,11,0.38)');
      scrim.addColorStop(0.45, 'rgba(7,8,11,0.22)');
      scrim.addColorStop(1, 'rgba(7,8,11,0.82)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);
      if (enableAtmosphere) drawFilmGrain(ctx, w, h, progress, cache);
      return;
    }
  }

  // Otherwise render curated studio backdrop plate with smooth Ken Burns camera drift
  const platePath = plateSrc(scene.backdropPlate);
  if (platePath) {
    const img = cache.loadImage(platePath);
    if (img) {
      const scale = scene.motion === 'zoom-in' ? 1.04 + progress * 0.1 : 1.09;
      const panX =
        scene.motion === 'pan-left'
          ? (0.5 - progress) * w * 0.055
          : scene.motion === 'pan-right'
          ? (progress - 0.5) * w * 0.055
          : 0;
      const panY = scene.motion === 'reveal-up' ? (0.5 - progress) * h * 0.03 : 0;
      ctx.save();
      ctx.globalAlpha = 0.6;
      drawCover(ctx, img, 0, 0, w, h, scale, panX, panY);
      ctx.restore();
    }
  }

  if (enableAtmosphere) {
    // Diagonal keynote specular sweep
    const sweepPos = (progress * 1.4 - 0.2) * w;
    const sweep = ctx.createLinearGradient(sweepPos - w * 0.18, 0, sweepPos + w * 0.18, h * 0.6);
    sweep.addColorStop(0, 'rgba(255,255,255,0)');
    sweep.addColorStop(0.5, 'rgba(255,255,255,0.035)');
    sweep.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);

    drawAmbientParticles(ctx, w, h, progress, accent);
  }

  // Subtle architectural edge vignette
  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.24,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.74
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,6,9,0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (enableAtmosphere) drawFilmGrain(ctx, w, h, progress, cache);
}

function drawFramedScreenshot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  progress: number,
  accent: string,
  motion: VideoScene['motion'],
  staticSnapshot = false
) {
  const s = boxW / 560; // Proportional scaling for HD vs standard
  const enter = staticSnapshot ? 1 : easeOutQuint(clamp01((progress - 0.08) / 0.34));
  const yOffset = staticSnapshot
    ? 0
    : (1 - enter) * 34 * s + (motion === 'float-tilt' ? Math.sin(progress * Math.PI * 2) * 5 * s : 0);
  const scale = staticSnapshot ? 1 : (0.97 + enter * 0.03) * (motion === 'zoom-in' ? 1 + progress * 0.045 : 1);

  ctx.save();
  ctx.globalAlpha = enter;
  ctx.translate(x + boxW / 2, y + boxH / 2 + yOffset);
  if (!staticSnapshot && motion === 'float-tilt') {
    ctx.rotate(((progress - 0.5) * 1.6 * Math.PI) / 180);
  }
  ctx.scale(scale, scale);

  const rx = -boxW / 2;
  const ry = -boxH / 2;
  const radius = Math.max(10, Math.round(16 * s));

  // Subtle rim glow behind frame
  ctx.shadowColor = `${accent}2E`;
  ctx.shadowBlur = Math.round(52 * s);
  ctx.shadowOffsetY = Math.round(8 * s);
  drawRoundedRect(ctx, rx, ry, boxW, boxH, radius);
  ctx.fillStyle = '#141720';
  ctx.fill();

  // Deep studio drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = Math.round(48 * s);
  ctx.shadowOffsetY = Math.round(24 * s);
  drawRoundedRect(ctx, rx, ry, boxW, boxH, radius);
  ctx.fillStyle = '#141720';
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Crisp metallic hairline bezel
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();

  // Minimal chrome header bar
  const barH = Math.max(20, Math.round(26 * s));
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  drawRoundedRect(ctx, rx + 1, ry + 1, boxW - 2, barH, Math.max(8, radius - 1));
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(rx + Math.round((18 + i * 14) * s), ry + barH / 2 + 1, Math.max(2.5, 3.5 * s), 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? `${accent}B0` : 'rgba(255,255,255,0.2)';
    ctx.fill();
  }

  // Clipped screenshot viewport with gentle internal Ken Burns drift
  const pad = Math.max(4, Math.round(6 * s));
  ctx.save();
  drawRoundedRect(ctx, rx + pad, ry + barH + pad * 0.6, boxW - pad * 2, boxH - barH - pad * 1.6, Math.max(6, Math.round(10 * s)));
  ctx.clip();
  drawCover(
    ctx,
    img,
    rx + pad,
    ry + barH + pad * 0.6,
    boxW - pad * 2,
    boxH - barH - pad * 1.6,
    staticSnapshot ? 1.01 : 1.02 + progress * 0.04,
    0,
    0
  );

  // Subtle glass reflection sheen moving across the screen
  if (!staticSnapshot) {
    const sheenX = (progress * 1.5 - 0.35) * boxW;
    const sheenGrad = ctx.createLinearGradient(rx + sheenX - 80 * s, ry, rx + sheenX + 80 * s, ry + boxH);
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
    sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(rx, ry, boxW, boxH);
  }
  ctx.restore();

  ctx.restore();
}

export interface RenderSceneOptions {
  includeText?: boolean;
  includeSubtitles?: boolean;
  sceneNumber?: number;
  staticSnapshot?: boolean;
}

export function renderSingleScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: VideoScene,
  progress: number,
  project: StoryboardProject,
  cache: MediaCache,
  options?: RenderSceneOptions
) {
  const includeText = options?.includeText ?? true;
  const includeSubtitles = options?.includeSubtitles ?? project.showSubtitles;
  const staticSnapshot = options?.staticSnapshot ?? false;
  const accent = project.primaryColor || '#E5A93C';
  const portrait = h > w;
  const square = Math.abs(w - h) < 10;

  // Staggered choreography curves
  const enterKicker = staticSnapshot ? 1 : easeOutCubic(clamp01(progress / 0.18));
  const enterHeadline = staticSnapshot ? 1 : easeOutQuint(clamp01((progress - 0.06) / 0.28));
  const enterSub = staticSnapshot ? 1 : easeOutCubic(clamp01((progress - 0.14) / 0.28));
  const exitAlpha = staticSnapshot ? 1 : progress > 0.91 ? clamp01((1 - progress) / 0.09) : 1;

  drawBackdrop(ctx, w, h, scene, progress, accent, cache, !staticSnapshot);

  const hasFlowClip = Boolean(scene.flowClip?.url);
  const assignedImg = scene.assignedImageUrl ? cache.loadImage(scene.assignedImageUrl) : null;
  const padX = portrait ? Math.round(w * 0.072) : square ? Math.round(w * 0.065) : Math.round(w * 0.068);
  const unit = w / 1280;

  // Clean keyframe mode (for Google Flow Image-to-Video): centered hero screenshot without text clutter
  if (!includeText) {
    if (assignedImg) {
      const frameW = portrait ? w - padX * 2 : square ? w * 0.8 : w * 0.72;
      const frameH = portrait ? h * 0.54 : square ? h * 0.62 : h * 0.72;
      drawFramedScreenshot(
        ctx,
        assignedImg,
        (w - frameW) / 2,
        (h - frameH) / 2,
        frameW,
        frameH,
        0.5,
        accent,
        'zoom-in',
        true
      );
    }
    return;
  }

  ctx.save();
  ctx.globalAlpha = exitAlpha;

  const isSplitOrShowcase =
    !hasFlowClip && assignedImg && (scene.layout === 'showcase' || scene.layout === 'split' || scene.layout === 'features');

  if (isSplitOrShowcase && assignedImg && !portrait) {
    // 2-column cinematic keynote split: Staggered typography left, glossy framed app screenshot right
    const leftW = w * 0.42;
    const textX = padX;
    const centerY = h * 0.47;

    if (scene.kicker) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterKicker;
      ctx.font = `600 ${Math.round(w * 0.013)}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = accent;
      ctx.textAlign = 'left';
      const kText =
        scene.layout === 'features' && options?.sceneNumber
          ? `${String(options.sceneNumber).padStart(2, '0')} · ${scene.kicker}`
          : scene.kicker;
      ctx.fillText(kText, textX, centerY - 114 * unit + (1 - enterKicker) * 16 * unit);
      // Animated hairline rule under kicker
      ctx.fillRect(textX, centerY - 96 * unit, Math.round(52 * unit * enterKicker), Math.max(2, Math.round(2.5 * unit)));
      ctx.restore();
    }

    // Headline
    ctx.save();
    ctx.globalAlpha = exitAlpha * enterHeadline;
    const hSize = Math.round(w * 0.044);
    ctx.font = `700 ${hSize}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    const hLines = wrapLines(ctx, scene.headline, leftW - 12 * unit, 3);
    const lh = Math.round(hSize * 1.24);
    let yCursor = centerY - 38 * unit + (1 - enterHeadline) * 24 * unit;
    hLines.forEach((line) => {
      ctx.fillText(line, textX, yCursor);
      yCursor += lh;
    });
    ctx.restore();

    // Subtext
    if (scene.subtext) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterSub;
      const sSize = Math.round(w * 0.0185);
      ctx.font = `400 ${sSize}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = 'rgba(229, 231, 235, 0.84)';
      ctx.textAlign = 'left';
      const sLines = wrapLines(ctx, scene.subtext, leftW - 16 * unit, 3);
      let sY = yCursor + Math.round(14 * unit) + (1 - enterSub) * 18 * unit;
      sLines.forEach((line) => {
        ctx.fillText(line, textX, sY);
        sY += Math.round(sSize * 1.5);
      });
      ctx.restore();
    }

    // Right framed screenshot
    const frameW = w * 0.45;
    const frameH = h * 0.62;
    drawFramedScreenshot(
      ctx,
      assignedImg,
      w - padX - frameW + 20 * unit,
      (h - frameH) / 2,
      frameW,
      frameH,
      progress,
      accent,
      scene.motion,
      staticSnapshot
    );
  } else if (!hasFlowClip && assignedImg && portrait) {
    // Vertical Reels layout: crisp top title + large floating device showcase below
    const pScale = w / 720;
    ctx.textAlign = 'center';
    if (scene.kicker) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterKicker;
      ctx.font = `600 ${Math.round(22 * pScale)}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = accent;
      ctx.fillText(scene.kicker, w / 2, Math.round(160 * pScale) + (1 - enterKicker) * 16 * pScale);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = exitAlpha * enterHeadline;
    const hSize = Math.round(54 * pScale);
    ctx.font = `700 ${hSize}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    const hLines = wrapLines(ctx, scene.headline, w - padX * 2, 3);
    let yCursor = Math.round(230 * pScale) + (1 - enterHeadline) * 24 * pScale;
    hLines.forEach((line) => {
      ctx.fillText(line, w / 2, yCursor);
      yCursor += Math.round(hSize * 1.22);
    });
    ctx.restore();

    if (scene.subtext) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterSub;
      const sSize = Math.round(25 * pScale);
      ctx.font = `400 ${sSize}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = 'rgba(229,231,235,0.84)';
      const sLines = wrapLines(ctx, scene.subtext, w - padX * 2, 2);
      yCursor += Math.round(10 * pScale);
      sLines.forEach((line) => {
        ctx.fillText(line, w / 2, yCursor + (1 - enterSub) * 14 * pScale);
        yCursor += Math.round(sSize * 1.48);
      });
      ctx.restore();
    }

    const frameW = w - padX * 2;
    const frameH = Math.min(Math.round(540 * pScale), h - yCursor - Math.round(170 * pScale));
    if (frameH > Math.round(200 * pScale)) {
      drawFramedScreenshot(
        ctx,
        assignedImg,
        padX,
        yCursor + Math.round(32 * pScale),
        frameW,
        frameH,
        progress,
        accent,
        scene.motion,
        staticSnapshot
      );
    }
  } else {
    // Full-bleed Hero / Flow Video / Highlight / Outro centerpiece
    const alignLeft = hasFlowClip && !portrait;
    ctx.textAlign = alignLeft ? 'left' : 'center';
    const tx = alignLeft ? padX : w / 2;
    const baseY = hasFlowClip ? h * (portrait ? 0.56 : 0.62) : h * 0.45;
    const maxTextW = alignLeft ? w * 0.68 : w - padX * 2.1;
    const pScale = portrait ? w / 720 : unit;

    if ((scene.layout === 'hero' || scene.layout === 'metric') && !hasFlowClip) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterKicker;
      ctx.fillStyle = accent;
      const barW = Math.round(58 * pScale * enterKicker);
      ctx.fillRect(tx - barW / 2, baseY - Math.round(118 * pScale), barW, Math.max(2, Math.round(3 * pScale)));
      ctx.restore();
    }

    if (scene.kicker) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterKicker;
      ctx.font = `600 ${portrait ? Math.round(22 * pScale) : Math.round(w * 0.0155)}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = accent;
      ctx.fillText(scene.kicker, tx, baseY - Math.round(70 * pScale) + (1 - enterKicker) * 16 * pScale);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = exitAlpha * enterHeadline;
    const hSize = portrait ? Math.round(62 * pScale) : Math.round(w * (hasFlowClip ? 0.048 : scene.layout === 'metric' ? 0.062 : 0.058));
    ctx.font = `700 ${hSize}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.52)';
    ctx.shadowBlur = hasFlowClip ? Math.round(26 * pScale) : Math.round(14 * pScale);

    const hLines = wrapLines(ctx, scene.headline, maxTextW, 3);
    let yCursor = baseY + (1 - enterHeadline) * Math.round(26 * pScale);
    hLines.forEach((line) => {
      ctx.fillText(line, tx, yCursor);
      yCursor += Math.round(hSize * 1.22);
    });
    ctx.restore();

    if (scene.subtext) {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterSub;
      const sSize = portrait ? Math.round(26 * pScale) : Math.round(w * 0.02);
      ctx.font = `400 ${sSize}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = 'rgba(243,244,246,0.88)';
      const sLines = wrapLines(ctx, scene.subtext, maxTextW * 0.92, 2);
      let sY = yCursor + Math.round(14 * pScale) + (1 - enterSub) * Math.round(18 * pScale);
      sLines.forEach((line) => {
        ctx.fillText(line, tx, sY);
        sY += Math.round(sSize * 1.48);
      });
      yCursor = sY;
      ctx.restore();
    }

    // Outro brand lockup with subtle animated hairline rule
    if (scene.layout === 'outro') {
      ctx.save();
      ctx.globalAlpha = exitAlpha * enterSub;
      const lockY = yCursor + Math.round(30 * pScale);
      const lineW = Math.round(120 * pScale * enterSub);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      if (alignLeft) {
        ctx.fillRect(tx, lockY - Math.round(24 * pScale), lineW, 1.5);
      } else {
        ctx.fillRect(tx - lineW / 2, lockY - Math.round(24 * pScale), lineW, 1.5);
      }
      ctx.font = `600 ${portrait ? Math.round(24 * pScale) : Math.round(20 * pScale)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = accent;
      ctx.fillText(project.appTitle, tx, lockY);
      ctx.restore();
    }
  }

  ctx.restore();

  // Optional crisp bottom subtitle bar matching voiceover
  if (includeSubtitles && scene.voiceover) {
    ctx.save();
    const pScale = portrait ? w / 720 : unit;
    const subFontSize = portrait ? Math.round(22 * pScale) : Math.max(15, Math.round(w * 0.015));
    ctx.font = `500 ${subFontSize}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
    const subLines = wrapLines(ctx, scene.voiceover, w - padX * 2.2, 2);
    const lineH = subFontSize * 1.46;
    const blockH = subLines.length * lineH + Math.round(18 * pScale);
    const blockY = h - blockH - Math.round((portrait ? 58 : 30) * pScale);

    ctx.fillStyle = 'rgba(8, 10, 14, 0.78)';
    const maxLineW = Math.max(...subLines.map((l) => ctx.measureText(l).width), 80);
    drawRoundedRect(ctx, (w - maxLineW) / 2 - Math.round(22 * pScale), blockY, maxLineW + Math.round(44 * pScale), blockH, Math.round(9 * pScale));
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();

    ctx.fillStyle = '#F9FAFB';
    ctx.textAlign = 'center';
    subLines.forEach((line, i) => {
      ctx.fillText(line, w / 2, blockY + Math.round(9 * pScale) + (i + 0.78) * lineH);
    });
    ctx.restore();
  }
}

/**
 * Renders the composed timeline frame at timeSec with cinema transitions & progress hairline.
 */
export function renderTimelineFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: StoryboardProject,
  timeSec: number,
  cache: MediaCache
) {
  ctx.clearRect(0, 0, w, h);

  const info = locateSceneAtTime(project.scenes, timeSec);
  if (!info) {
    ctx.fillStyle = '#0B0C0F';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const transitionWindow = 0.5;
  const remaining = info.scene.durationSec - info.localTime;
  const nextScene = project.scenes[info.index + 1];

  renderSingleScene(ctx, w, h, info.scene, info.progress, project, cache, {
    sceneNumber: info.index + 1,
  });

  if (nextScene && remaining < transitionWindow) {
    const t = clamp01(1 - remaining / transitionWindow);
    const eased = easeOutQuint(t);
    if (info.scene.transition === 'dip-black') {
      ctx.fillStyle = `rgba(5,6,8,${Math.min(1, t * 1.2)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (info.scene.transition === 'slide-left') {
      ctx.save();
      ctx.translate(w * (1 - eased), 0);
      renderSingleScene(ctx, w, h, nextScene, 0.03, project, cache, {
        sceneNumber: info.index + 2,
      });
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = easeOutCubic(t);
      renderSingleScene(ctx, w, h, nextScene, 0.03, project, cache, {
        sceneNumber: info.index + 2,
      });
      ctx.restore();
    }
  }

  // Ultra-clean global playback progress hairline
  const total = getTotalDuration(project.scenes);
  const overallProgress = total > 0 ? clamp01(timeSec / total) : 0;

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, h - 3, w, 3);
  ctx.fillStyle = project.primaryColor || '#E5A93C';
  ctx.fillRect(0, h - 3, w * overallProgress, 3);
}

/**
 * Renders a crisp standalone PNG reference keyframe for a scene (great for Google Flow Image-to-Video).
 */
export async function renderSceneKeyframeCanvas(
  project: StoryboardProject,
  scene: VideoScene,
  options: { includeText?: boolean } = {}
): Promise<HTMLCanvasElement> {
  const { width, height } = getDimensions(project.aspectRatio, 'standard');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const cache = new MediaCache();
  const platePath = plateSrc(scene.backdropPlate);
  await Promise.all([
    platePath ? cache.ensureImage(platePath) : Promise.resolve(null),
    scene.assignedImageUrl ? cache.ensureImage(scene.assignedImageUrl) : Promise.resolve(null),
  ]);

  const sceneWithoutVideo: VideoScene = { ...scene, flowClip: undefined };
  renderSingleScene(ctx, width, height, sceneWithoutVideo, 0.5, project, cache, {
    includeText: options.includeText ?? false,
    includeSubtitles: false,
    staticSnapshot: true,
  });

  return canvas;
}

export async function renderSceneKeyframeBlob(
  project: StoryboardProject,
  scene: VideoScene,
  options: { includeText?: boolean } = {}
): Promise<Blob> {
  const canvas = await renderSceneKeyframeCanvas(project, scene, options);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export PNG frame.'));
      },
      'image/png',
      1
    );
  });
}

export async function renderSceneKeyframeDataUrl(
  project: StoryboardProject,
  scene: VideoScene,
  options: { includeText?: boolean } = {}
): Promise<string> {
  const canvas = await renderSceneKeyframeCanvas(project, scene, options);
  return canvas.toDataURL('image/png');
}
