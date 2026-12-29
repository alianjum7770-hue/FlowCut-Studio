import { useEffect, useState } from 'react';
import { AlertCircle, Film, Globe, LayoutGrid, RotateCcw, Sparkles, UploadCloud, X } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { FlowBridgeView } from './components/FlowBridgeView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StoryboardView } from './components/StoryboardView';
import { TimelineView } from './components/TimelineView';
import { TopBar } from './components/TopBar';
import { UploadView } from './components/UploadView';
import { COPY } from './lib/i18n';
import {
  loadLanguageLocally,
  loadProjectLocally,
  saveLanguageLocally,
  saveProjectLocally,
} from './lib/storage';
import { parseAppZip } from './lib/zipParser';
import type {
  AspectRatio,
  ExtractedImageAsset,
  MusicMood,
  ParsedZipSummary,
  StoryboardProject,
  UILanguage,
  VideoScene,
  VideoStyle,
  WorkspaceTab,
} from './types';

function probeVideoDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.onloadedmetadata = () => {
      resolve(Number.isFinite(vid.duration) ? vid.duration : 5);
    };
    vid.onerror = () => resolve(5);
    vid.src = url;
  });
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export default function App() {
  const [language, setLanguage] = useState<UILanguage>(() => loadLanguageLocally());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('upload');
  const [project, setProject] = useState<StoryboardProject | null>(() => loadProjectLocally());
  const [hasRestoredProject, setHasRestoredProject] = useState<boolean>(() => Boolean(loadProjectLocally()));

  const [zipSummary, setZipSummary] = useState<ParsedZipSummary | null>(null);
  const [extractedImages, setExtractedImages] = useState<ExtractedImageAsset[]>([]);
  const [parsingZip, setParsingZip] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingAllVo, setGeneratingAllVo] = useState(false);

  const [appName, setAppName] = useState('');
  const [briefNotes, setBriefNotes] = useState('');
  const [videoStyle, setVideoStyle] = useState<VideoStyle>('launch');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [targetScenes, setTargetScenes] = useState(5);

  const [exportOpen, setExportOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const copy = COPY[language];

  useEffect(() => {
    saveLanguageLocally(language);
  }, [language]);

  useEffect(() => {
    saveProjectLocally(project);
  }, [project]);

  const handleSelectZip = async (file: File) => {
    setErrorBanner(null);
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setErrorBanner(
        language === 'hi'
          ? 'कृपया केवल .zip फ़ाइल चुनें।'
          : 'Please choose a valid .zip archive.'
      );
      return;
    }
    setParsingZip(true);
    try {
      const parsed = await parseAppZip(file);
      setZipSummary(parsed);
      setExtractedImages(parsed.images);
      if (!appName.trim()) setAppName(parsed.projectName);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to read ZIP file.');
    } finally {
      setParsingZip(false);
    }
  };

  const handleGenerateStoryboard = async () => {
    setErrorBanner(null);
    setGenerating(true);
    try {
      const response = await fetch('/api/analyze-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: appName.trim() || zipSummary?.projectName || 'My App',
          language,
          videoStyle,
          aspectRatio,
          targetScenes,
          briefNotes,
          fileTree: zipSummary?.fileTree || [],
          imageNames: zipSummary?.images.map((i) => i.name) || [],
          readme: zipSummary?.readme || '',
          packageJson: zipSummary?.packageJson || '',
          codeSnippets: zipSummary?.codeSnippets || [],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate storyboard.');
      }

      const rawScenes = Array.isArray(data.scenes) ? data.scenes : [];
      const images = zipSummary?.images || [];

      // Bind extracted real app screenshots to scenes cleanly
      const boundScenes: VideoScene[] = rawScenes.map((scene: VideoScene, idx: number) => {
        let matched = images.find(
          (img) =>
            scene.preferredImageName &&
            img.name.toLowerCase() === scene.preferredImageName.toLowerCase()
        );
        if (!matched && images.length > 0 && scene.layout !== 'hero' && scene.layout !== 'outro') {
          matched = images[idx % images.length];
        }
        return {
          ...scene,
          assignedImageUrl: matched?.dataUrl,
        };
      });

      const nextProject: StoryboardProject = {
        appTitle: data.appTitle || appName.trim() || 'My App',
        tagline: data.tagline || '',
        summary: data.summary || '',
        targetAudience: data.targetAudience || '',
        primaryColor: data.primaryColor || '#E5A93C',
        musicMood: (data.musicMood as MusicMood) || 'cinematic',
        techStack: Array.isArray(data.techStack) ? data.techStack : [],
        scenes: boundScenes,
        aspectRatio,
        videoStyle,
        showSubtitles: true,
        ttsVoice: 'Kore',
        musicVolume: 0.22,
        voiceoverVolume: 0.95,
      };

      setProject(nextProject);
      setHasRestoredProject(false);
      setActiveTab('storyboard');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Storyboard generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdateProject = (patch: Partial<StoryboardProject>) => {
    setProject((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleUpdateScene = (sceneId: string, patch: Partial<VideoScene>) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
      };
    });
  };

  const handleAddScene = () => {
    setProject((prev) => {
      if (!prev) return prev;
      const newScene: VideoScene = {
        id: `scene-${Date.now()}`,
        title: language === 'hi' ? 'नया सीन' : 'New Scene',
        kicker: prev.appTitle,
        headline: language === 'hi' ? 'आपका मुख्य फीचर' : 'Key Feature Spotlight',
        subtext: language === 'hi' ? 'इस सीन का विवरण यहाँ लिखें।' : 'Describe this feature clearly.',
        voiceover: language === 'hi' ? 'अब देखें यह सुविधा कैसे काम करती है।' : 'See how smoothly this feature works.',
        durationSec: 5,
        layout: 'showcase',
        motion: 'zoom-in',
        transition: 'crossfade',
        backdropPlate: 'obsidian',
        preferredImageName: '',
        assignedImageUrl: extractedImages[0]?.dataUrl,
        flowPrompt: `Clean cinematic product film shot representing ${prev.appTitle}, dark obsidian architectural studio lighting, subtle warm amber rim light, smooth slow dolly push-in, shallow depth of field, ${prev.aspectRatio} framing, no text overlay.`,
        flowCameraNote: language === 'hi' ? 'स्लो पुश-इन शॉट, डार्क स्टूडियो लाइटिंग' : 'Slow push-in dolly shot with warm rim light',
      };
      return { ...prev, scenes: [...prev.scenes, newScene] };
    });
  };

  const handleDeleteScene = (sceneId: string) => {
    setProject((prev) => {
      if (!prev || prev.scenes.length <= 1) return prev;
      const target = prev.scenes.find((s) => s.id === sceneId);
      if (target?.flowClip?.url) URL.revokeObjectURL(target.flowClip.url);
      if (target?.voiceoverAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(target.voiceoverAudioUrl);
      return { ...prev, scenes: prev.scenes.filter((s) => s.id !== sceneId) };
    });
  };

  const handleMoveScene = (sceneId: string, direction: 'up' | 'down') => {
    setProject((prev) => {
      if (!prev) return prev;
      const idx = prev.scenes.findIndex((s) => s.id === sceneId);
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.scenes.length) return prev;
      const next = [...prev.scenes];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, scenes: next };
    });
  };

  const handleAttachFlowClip = async (sceneId: string, file: File) => {
    const url = URL.createObjectURL(file);
    const dur = await probeVideoDuration(url);
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: prev.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          if (s.flowClip?.url) URL.revokeObjectURL(s.flowClip.url);
          return {
            ...s,
            durationSec: Math.max(3, Math.min(12, Math.round(dur * 2) / 2)),
            flowClip: {
              name: file.name,
              url,
              durationSec: dur,
              mimeType: file.type || 'video/mp4',
            },
          };
        }),
      };
    });
  };

  const handleRemoveFlowClip = (sceneId: string) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: prev.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          if (s.flowClip?.url) URL.revokeObjectURL(s.flowClip.url);
          return { ...s, flowClip: undefined };
        }),
      };
    });
  };

  const handleUploadMusic = (file: File) => {
    const url = URL.createObjectURL(file);
    setProject((prev) => {
      if (!prev) return prev;
      if (prev.customMusicUrl) URL.revokeObjectURL(prev.customMusicUrl);
      return {
        ...prev,
        musicMood: 'custom',
        customMusicName: file.name,
        customMusicUrl: url,
      };
    });
  };

  const handleClearMusic = () => {
    setProject((prev) => {
      if (!prev) return prev;
      if (prev.customMusicUrl) URL.revokeObjectURL(prev.customMusicUrl);
      return {
        ...prev,
        musicMood: 'cinematic',
        customMusicName: undefined,
        customMusicUrl: undefined,
      };
    });
  };

  const handleGenerateVoiceover = async (sceneId: string) => {
    if (!project) return;
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene || !scene.voiceover.trim()) return;

    handleUpdateScene(sceneId, { voiceoverLoading: true, voiceoverError: undefined });
    try {
      const response = await fetch('/api/generate-voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scene.voiceover,
          language,
          voice: project.ttsVoice,
          style: 'Clear, confident commercial product launch narrator',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Voiceover generation failed.');
      }
      const audioUrl = base64ToBlobUrl(data.base64, data.mimeType || 'audio/wav');
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          scenes: prev.scenes.map((s) => {
            if (s.id !== sceneId) return s;
            if (s.voiceoverAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(s.voiceoverAudioUrl);
            return {
              ...s,
              voiceoverAudioUrl: audioUrl,
              voiceoverLoading: false,
              voiceoverError: undefined,
            };
          }),
        };
      });
    } catch (err) {
      handleUpdateScene(sceneId, {
        voiceoverLoading: false,
        voiceoverError: err instanceof Error ? err.message : 'Voiceover failed.',
      });
    }
  };

  const handleGenerateAllVoiceovers = async () => {
    if (!project) return;
    setGeneratingAllVo(true);
    try {
      for (const scene of project.scenes) {
        if (scene.voiceover.trim()) {
          await handleGenerateVoiceover(scene.id);
        }
      }
    } finally {
      setGeneratingAllVo(false);
    }
  };

  const handleRefinePrompt = async (sceneId: string, instruction: string) => {
    if (!project) return;
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    setErrorBanner(null);

    const response = await fetch('/api/refine-flow-prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appTitle: project.appTitle,
        sceneTitle: scene.title,
        currentPrompt: scene.flowPrompt,
        instruction,
        aspectRatio: project.aspectRatio,
        language,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setErrorBanner(data.error || 'Could not refine prompt.');
      return;
    }
    handleUpdateScene(sceneId, {
      flowPrompt: data.flowPrompt,
      flowCameraNote: data.flowCameraNote || scene.flowCameraNote,
    });
  };

  const handleResetProject = () => {
    if (project) {
      project.scenes.forEach((s) => {
        if (s.flowClip?.url) URL.revokeObjectURL(s.flowClip.url);
        if (s.voiceoverAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(s.voiceoverAudioUrl);
      });
      if (project.customMusicUrl) URL.revokeObjectURL(project.customMusicUrl);
    }
    setProject(null);
    setZipSummary(null);
    setExtractedImages([]);
    setAppName('');
    setBriefNotes('');
    setHasRestoredProject(false);
    setActiveTab('upload');
  };

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F3F4F6]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportClick={() => setExportOpen(true)}
        hasProject={Boolean(project)}
        copy={copy}
      />

      {/* Secondary Workspace Toolbar (Project meta + Install App + Language Switch + Reset) */}
      <div className="border-b border-white/[0.06] bg-[#0D0F14]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-2 text-xs">
          <div className="flex items-center gap-3 text-[#7E8696] truncate">
            {project ? (
              <>
                <span className="font-medium text-[#D1D5DB] truncate max-w-[160px]">{project.appTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{project.aspectRatio}</span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline font-mono tabular-nums">
                  {project.scenes.reduce((s, x) => s + x.durationSec, 0).toFixed(1)} {copy.common.seconds}
                </span>
              </>
            ) : (
              <span className="truncate">{copy.hero.kicker}</span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton language={language} />
            {project && (
              <button
                type="button"
                onClick={handleResetProject}
                className="inline-flex items-center gap-1.5 text-[#9CA3AF] hover:text-[#F3F4F6] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.common.resetProject}</span>
              </button>
            )}
            <div className="flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#13151B] p-0.5">
              <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#7E8696]" />
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'hi' ? 'bg-[#E5A93C] text-[#0B0C0F]' : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'en' ? 'bg-[#E5A93C] text-[#0B0C0F]' : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Global Error Banner */}
      {errorBanner && (
        <div className="mx-auto mt-4 max-w-[1440px] px-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-red-500/30 bg-red-950/35 px-4 py-3 text-sm text-red-200">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label={copy.common.dismiss}
              className="text-red-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Active Workspace View */}
      <main className="pb-24 md:pb-16">
        {activeTab === 'upload' && (
          <UploadView
            copy={copy}
            zipSummary={zipSummary}
            parsingZip={parsingZip}
            generating={generating}
            appName={appName}
            briefNotes={briefNotes}
            videoStyle={videoStyle}
            aspectRatio={aspectRatio}
            targetScenes={targetScenes}
            hasRestoredProject={hasRestoredProject}
            onSelectZip={handleSelectZip}
            onClearZip={() => {
              setZipSummary(null);
              setExtractedImages([]);
            }}
            onAppNameChange={setAppName}
            onBriefNotesChange={setBriefNotes}
            onStyleChange={setVideoStyle}
            onRatioChange={setAspectRatio}
            onScenesCountChange={setTargetScenes}
            onGenerate={handleGenerateStoryboard}
            onOpenExisting={() => setActiveTab('timeline')}
          />
        )}

        {activeTab === 'storyboard' && (
          <StoryboardView
            project={project}
            extractedImages={extractedImages}
            copy={copy}
            generatingAllVo={generatingAllVo}
            onUpdateScene={handleUpdateScene}
            onAddScene={handleAddScene}
            onDeleteScene={handleDeleteScene}
            onMoveScene={handleMoveScene}
            onGenerateVoiceover={handleGenerateVoiceover}
            onGenerateAllVoiceovers={handleGenerateAllVoiceovers}
            onAttachFlowClip={handleAttachFlowClip}
            onRemoveFlowClip={handleRemoveFlowClip}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineView
            project={project}
            extractedImages={extractedImages}
            copy={copy}
            onUpdateProject={handleUpdateProject}
            onUpdateScene={handleUpdateScene}
            onAttachFlowClip={handleAttachFlowClip}
            onRemoveFlowClip={handleRemoveFlowClip}
            onUploadMusic={handleUploadMusic}
            onClearMusic={handleClearMusic}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'flow' && (
          <FlowBridgeView
            project={project}
            extractedImages={extractedImages}
            language={language}
            copy={copy}
            onUpdateScene={handleUpdateScene}
            onAttachFlowClip={handleAttachFlowClip}
            onRemoveFlowClip={handleRemoveFlowClip}
            onRefinePrompt={handleRefinePrompt}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}
      </main>

      {/* Mobile App-Like Bottom Tab Bar (hidden on desktop) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0B0C0F]/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-4">
          {([
            { id: 'upload' as WorkspaceTab, Icon: UploadCloud, label: copy.nav.upload },
            { id: 'storyboard' as WorkspaceTab, Icon: LayoutGrid, label: copy.nav.storyboard },
            { id: 'timeline' as WorkspaceTab, Icon: Film, label: copy.nav.timeline },
            { id: 'flow' as WorkspaceTab, Icon: Sparkles, label: copy.nav.flow },
          ]).map(({ id, Icon, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#E5A93C]' : 'text-[#8B93A3]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-[78px]">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator language={language} />

      <ExportModal
        open={exportOpen}
        project={project}
        copy={copy}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
