import type { StoryboardProject, UILanguage } from '../types';

const PROJECT_KEY = 'flowcut_studio_project_v1';
const LANG_KEY = 'flowcut_studio_lang_v1';

export function saveProjectLocally(project: StoryboardProject | null) {
  try {
    if (!project) {
      localStorage.removeItem(PROJECT_KEY);
      return;
    }
    // Strip transient Object URLs (video clips & voiceover blobs live in session memory)
    // and avoid exceeding storage quota with giant data URLs.
    const compact: StoryboardProject = {
      ...project,
      customMusicUrl: undefined,
      scenes: project.scenes.map((s) => ({
        ...s,
        flowClip: undefined,
        voiceoverAudioUrl: undefined,
        voiceoverLoading: false,
        voiceoverError: undefined,
        assignedImageUrl:
          s.assignedImageUrl && s.assignedImageUrl.length < 180_000 ? s.assignedImageUrl : undefined,
      })),
    };
    localStorage.setItem(PROJECT_KEY, JSON.stringify(compact));
  } catch {
    // Gracefully skip if storage quota exceeded
  }
}

export function loadProjectLocally(): StoryboardProject | null {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoryboardProject;
    if (!parsed || !Array.isArray(parsed.scenes)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLanguageLocally(lang: UILanguage) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore
  }
}

export function loadLanguageLocally(): UILanguage {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === 'en' ? 'en' : 'hi';
  } catch {
    return 'hi';
  }
}
