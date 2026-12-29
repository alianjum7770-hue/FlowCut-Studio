export type UILanguage = 'hi' | 'en';

export type WorkspaceTab = 'upload' | 'storyboard' | 'timeline' | 'flow';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export type VideoStyle = 'launch' | 'minimal' | 'energetic' | 'story';

export type SceneLayout = 'hero' | 'showcase' | 'features' | 'split' | 'metric' | 'outro';

export type SceneMotion = 'zoom-in' | 'pan-left' | 'pan-right' | 'float-tilt' | 'reveal-up';

export type SceneTransition = 'crossfade' | 'slide-left' | 'dip-black';

export type BackdropPlate = 'obsidian' | 'cobalt' | 'minimal-dark';

export type MusicMood = 'cinematic' | 'upbeat' | 'minimal' | 'warm' | 'custom' | 'none';

export type TtsVoice = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface ExtractedImageAsset {
  id: string;
  name: string;
  path: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface CodeSnippet {
  path: string;
  content: string;
}

export interface ParsedZipSummary {
  projectName: string;
  totalFiles: number;
  archiveSizeBytes: number;
  fileTree: string[];
  packageJson: string;
  readme: string;
  codeSnippets: CodeSnippet[];
  images: ExtractedImageAsset[];
}

export interface FlowVideoClip {
  name: string;
  url: string;
  durationSec: number;
  mimeType: string;
}

export interface VideoScene {
  id: string;
  title: string;
  kicker: string;
  headline: string;
  subtext: string;
  voiceover: string;
  durationSec: number;
  layout: SceneLayout;
  motion: SceneMotion;
  transition: SceneTransition;
  backdropPlate: BackdropPlate;
  preferredImageName: string;
  assignedImageUrl?: string;
  flowPrompt: string;
  flowCameraNote: string;
  /** Real video clip attached from Google Flow (or any MP4/WebM) */
  flowClip?: FlowVideoClip;
  /** Generated voiceover WAV Object URL / data URL */
  voiceoverAudioUrl?: string;
  voiceoverLoading?: boolean;
  voiceoverError?: string;
}

export interface StoryboardProject {
  appTitle: string;
  tagline: string;
  summary: string;
  targetAudience: string;
  primaryColor: string;
  musicMood: MusicMood;
  techStack: string[];
  scenes: VideoScene[];
  aspectRatio: AspectRatio;
  videoStyle: VideoStyle;
  showSubtitles: boolean;
  ttsVoice: TtsVoice;
  customMusicName?: string;
  customMusicUrl?: string;
  musicVolume: number;
  voiceoverVolume: number;
}
