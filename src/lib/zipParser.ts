import JSZip from 'jszip';
import type { CodeSnippet, ExtractedImageAsset, ParsedZipSummary } from '../types';

const MAX_ZIP_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_ENTRIES = 5000;
const MAX_IMAGES = 14;
const MAX_SNIPPETS = 8;

const SKIP_DIRS = [
  'node_modules/',
  '.git/',
  'dist/',
  'build/',
  '.next/',
  '__pycache__/',
  '.gradle/',
  'vendor/',
  'pods/',
  'coverage/',
  '.expo/',
  'android/build/',
  'ios/pods/',
];

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.vue', '.svelte', '.html', '.css', '.py', '.kt',
  '.java', '.swift', '.dart', '.json', '.md',
]);

const IMAGE_EXTENSIONS: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function getExt(filePath: string): string {
  const idx = filePath.lastIndexOf('.');
  return idx >= 0 ? filePath.slice(idx).toLowerCase() : '';
}

function shouldSkipPath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  if (lower.includes('__macosx/') || lower.endsWith('.ds_store')) return true;
  if (lower.includes('..')) return true;
  return SKIP_DIRS.some((dir) => lower.includes(`/${dir}`) || lower.startsWith(dir));
}

function scoreImagePath(filePath: string): number {
  const lower = filePath.toLowerCase();
  let score = 0;
  if (lower.includes('screenshot') || lower.includes('preview') || lower.includes('demo')) score += 10;
  if (lower.includes('hero') || lower.includes('banner') || lower.includes('cover')) score += 8;
  if (lower.includes('mockup') || lower.includes('screen')) score += 7;
  if (lower.includes('public/') || lower.includes('assets/') || lower.includes('images/')) score += 4;
  if (lower.includes('icon') || lower.includes('favicon') || lower.includes('logo')) score += 2;
  if (lower.includes('mipmap-mdpi') || lower.includes('mipmap-hdpi')) score -= 6;
  return score;
}

function scoreCodePath(filePath: string): number {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('app.tsx') || lower.endsWith('app.jsx') || lower.endsWith('main.dart') || lower.endsWith('mainactivity.kt')) return 12;
  if (lower.endsWith('index.html') || lower.endsWith('metadata.json')) return 10;
  if (lower.includes('/pages/') || lower.includes('/screens/') || lower.includes('/views/')) return 8;
  if (lower.includes('/components/')) return 5;
  if (lower.endsWith('package-lock.json') || lower.endsWith('pnpm-lock.yaml') || lower.endsWith('yarn.lock')) return -100;
  if (lower.endsWith('.json') || lower.endsWith('.md')) return 1;
  return 3;
}

function loadImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

async function compressImageIfNeeded(rawDataUrl: string, mime: string): Promise<{ dataUrl: string; width: number; height: number }> {
  const dims = await loadImageDimensions(rawDataUrl);
  if (dims.width === 0 || dims.height === 0) return { dataUrl: rawDataUrl, width: 0, height: 0 };

  const maxSide = 1280;
  if (dims.width <= maxSide && dims.height <= maxSide && rawDataUrl.length < 450_000) {
    return { dataUrl: rawDataUrl, width: dims.width, height: dims.height };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, width: dims.width, height: dims.height });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const outputMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';
      const compressed = canvas.toDataURL(outputMime, 0.86);
      resolve({ dataUrl: compressed, width: w, height: h });
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, width: dims.width, height: dims.height });
    img.src = rawDataUrl;
  });
}

export async function parseAppZip(file: File): Promise<ParsedZipSummary> {
  if (file.size > MAX_ZIP_SIZE_BYTES) {
    throw new Error('ZIP file exceeds the 100 MB limit.');
  }

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const rawEntries = Object.keys(zip.files).filter((key) => !zip.files[key].dir && !shouldSkipPath(key));
  if (rawEntries.length > MAX_ENTRIES) {
    // Keep going with the first MAX_ENTRIES sorted entries to stay responsive
    rawEntries.length = MAX_ENTRIES;
  }

  // Strip common top-level wrapper folder when computing cleaner relative paths
  const splitPaths = rawEntries.map((p) => p.split('/'));
  const firstSegment = splitPaths[0]?.[0];
  const hasSingleRoot =
    firstSegment &&
    splitPaths.length > 1 &&
    splitPaths.every((parts) => parts.length > 1 && parts[0] === firstSegment);

  const normalize = (fullPath: string) =>
    hasSingleRoot ? fullPath.slice(firstSegment.length + 1) : fullPath;

  const baseName = file.name.replace(/\.zip$/i, '').replace(/[-_]+/g, ' ').trim();
  const projectName = hasSingleRoot
    ? firstSegment.replace(/[-_]+/g, ' ').trim() || baseName || 'My App'
    : baseName || 'My App';

  let packageJson = '';
  let readme = '';
  const codeCandidates: Array<{ fullPath: string; relPath: string; score: number }> = [];
  const imageCandidates: Array<{ fullPath: string; relPath: string; mime: string; score: number }> = [];

  for (const fullPath of rawEntries) {
    const relPath = normalize(fullPath);
    const lower = relPath.toLowerCase();
    const ext = getExt(relPath);

    if (lower === 'package.json' || lower.endsWith('/package.json')) {
      if (!packageJson || lower === 'package.json') {
        packageJson = (await zip.files[fullPath].async('string')).slice(0, 2500);
      }
      continue;
    }

    if (/^(readme|readme\.md|readme\.txt)$/i.test(relPath) || /\/readme(\.md|\.txt)?$/i.test(lower)) {
      if (!readme || !relPath.includes('/')) {
        readme = (await zip.files[fullPath].async('string')).slice(0, 4000);
      }
      continue;
    }

    if (IMAGE_EXTENSIONS[ext]) {
      imageCandidates.push({
        fullPath,
        relPath,
        mime: IMAGE_EXTENSIONS[ext],
        score: scoreImagePath(relPath),
      });
      continue;
    }

    if (CODE_EXTENSIONS.has(ext)) {
      const score = scoreCodePath(relPath);
      if (score > 0) {
        codeCandidates.push({ fullPath, relPath, score });
      }
    }
  }

  codeCandidates.sort((a, b) => b.score - a.score);
  const codeSnippets: CodeSnippet[] = [];
  for (const candidate of codeCandidates.slice(0, MAX_SNIPPETS)) {
    try {
      const text = await zip.files[candidate.fullPath].async('string');
      if (text.trim().length > 20) {
        codeSnippets.push({
          path: candidate.relPath,
          content: text.slice(0, 1600),
        });
      }
    } catch {
      // Skip unreadable entry
    }
  }

  imageCandidates.sort((a, b) => b.score - a.score);
  const images: ExtractedImageAsset[] = [];
  for (const candidate of imageCandidates.slice(0, MAX_IMAGES)) {
    try {
      const base64 = await zip.files[candidate.fullPath].async('base64');
      if (base64.length > 5_000_000) continue; // skip extremely large raw textures
      const rawUrl = `data:${candidate.mime};base64,${base64}`;
      const processed = await compressImageIfNeeded(rawUrl, candidate.mime);
      // Skip tiny 16px favicons when better images exist
      if (processed.width > 0 && processed.width < 64 && processed.height < 64) continue;
      images.push({
        id: `img-${images.length}-${Date.now()}`,
        name: candidate.relPath.split('/').pop() || candidate.relPath,
        path: candidate.relPath,
        dataUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
      });
    } catch {
      // Skip unreadable image
    }
  }

  return {
    projectName,
    totalFiles: rawEntries.length,
    archiveSizeBytes: file.size,
    fileTree: rawEntries.map(normalize).slice(0, 120),
    packageJson,
    readme,
    codeSnippets,
    images,
  };
}
