import type { UILanguage } from '../types';

export interface CopyBundle {
  nav: {
    upload: string;
    storyboard: string;
    timeline: string;
    flow: string;
    exportBtn: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    freeNote: string;
    dropTitle: string;
    dropSubtitle: string;
    chooseZip: string;
    orBrief: string;
    briefPlaceholder: string;
    appNamePlaceholder: string;
    styleLabel: string;
    ratioLabel: string;
    scenesLabel: string;
    generateBtn: string;
    generatingBtn: string;
    parsingZip: string;
    zipLoaded: string;
    clearZip: string;
    extractedImages: string;
    noImagesFound: string;
    recentProjectNote: string;
  };
  styles: {
    launch: string;
    minimal: string;
    energetic: string;
    story: string;
  };
  storyboard: {
    heading: string;
    subheading: string;
    addScene: string;
    generateAllVo: string;
    generatingVo: string;
    sceneLabel: string;
    kicker: string;
    headline: string;
    subtext: string;
    voiceover: string;
    duration: string;
    layout: string;
    motion: string;
    transition: string;
    backdrop: string;
    visual: string;
    attachFlow: string;
    removeFlow: string;
    flowAttached: string;
    genVo: string;
    playVo: string;
    moveUp: string;
    moveDown: string;
    delete: string;
    openTimeline: string;
    openFlow: string;
    emptyTitle: string;
    emptyAction: string;
  };
  timeline: {
    play: string;
    pause: string;
    restart: string;
    subtitles: string;
    musicLabel: string;
    uploadMusic: string;
    clearMusic: string;
    voiceLabel: string;
    inspectorTitle: string;
    selectSceneHint: string;
    visualTrack: string;
    voiceTrack: string;
    musicTrack: string;
    totalDuration: string;
    attachClip: string;
    useScreenshot: string;
    noneScreenshot: string;
  };
  flow: {
    heading: string;
    subheading: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    openFlowSite: string;
    copyAll: string;
    copiedAll: string;
    downloadPack: string;
    downloadAllFrames: string;
    downloadingZip: string;
    downloadFrame: string;
    cleanFrame: string;
    titledFrame: string;
    framePreview: string;
    chooseRefImage: string;
    frameHint: string;
    copyPrompt: string;
    copied: string;
    refinePlaceholder: string;
    refineBtn: string;
    refining: string;
    dropClipHere: string;
    replaceClip: string;
    removeClip: string;
    honestyNote: string;
    emptyTitle: string;
    emptyAction: string;
  };
  exportModal: {
    title: string;
    subtitle: string;
    resolution: string;
    frameRate: string;
    format: string;
    duration: string;
    includeMusic: string;
    includeVoiceover: string;
    startBtn: string;
    rendering: string;
    cancelBtn: string;
    doneTitle: string;
    doneSubtitle: string;
    downloadBtn: string;
    closeBtn: string;
    noteRealtime: string;
  };
  moods: {
    cinematic: string;
    upbeat: string;
    minimal: string;
    warm: string;
    custom: string;
    none: string;
  };
  common: {
    seconds: string;
    files: string;
    images: string;
    errorTitle: string;
    dismiss: string;
    resetProject: string;
  };
}

export const COPY: Record<UILanguage, CopyBundle> = {
  hi: {
    nav: {
      upload: 'अपलोड',
      storyboard: 'स्टोरीबोर्ड',
      timeline: 'टाइमलाइन',
      flow: 'Flow प्रॉम्प्ट्स',
      exportBtn: 'वीडियो एक्सपोर्ट',
    },
    hero: {
      kicker: 'फ्री ब्राउज़र वीडियो डायरेक्टर · Google Flow ब्रिज',
      title: 'अपनी ऐप ZIP फ़ाइल से प्रोफेशनल प्रोमो वीडियो बनाएं',
      subtitle:
        'अपनी एप्लिकेशन की .zip फ़ाइल अपलोड करें। AI आपके कोड और स्क्रीनशॉट्स से स्टोरीबोर्ड, हिंदी/इंग्लिश वॉइसओवर और Google Flow के लिए तैयार प्रॉम्प्ट्स बनाएगा — बिना किसी पेड API की के।',
      freeNote:
        'Google Flow में अपने अकाउंट से फ्री वीडियो क्लिप बनाकर सीधे इस टाइमलाइन में ड्रॉप करें और फाइनल .webm वीडियो एक्सपोर्ट करें।',
      dropTitle: 'यहाँ अपनी ऐप की .zip फ़ाइल छोड़ें',
      dropSubtitle: 'अधिकतम 100 MB · कोड, README और स्क्रीनशॉट्स अपने-आप स्कैन होंगे',
      chooseZip: '.zip फ़ाइल चुनें',
      orBrief: 'या बिना ZIP के अपने ऐप का विवरण लिखें',
      briefPlaceholder: 'अपना ऐप क्या करता है, मुख्य फीचर्स और किसके लिए है — 2 से 4 लाइनों में लिखें...',
      appNamePlaceholder: 'ऐप का नाम (जैसे: TaskSaathi)',
      styleLabel: 'वीडियो स्टाइल',
      ratioLabel: 'आस्पेक्ट रेशियो',
      scenesLabel: 'सीन संख्या',
      generateBtn: 'स्टोरीबोर्ड और वीडियो बनाएं',
      generatingBtn: 'स्टोरीबोर्ड तैयार हो रहा है...',
      parsingZip: 'ZIP फ़ाइल पढ़ी जा रही है...',
      zipLoaded: 'ZIP सफलतापूर्वक पढ़ ली गई',
      clearZip: 'फ़ाइल बदलें',
      extractedImages: 'मिले हुए स्क्रीनशॉट्स / एसेट्स',
      noImagesFound: 'ZIP में कोई इमेज नहीं मिली — स्टूडियो सिनेमैटिक बैकड्रॉप अपने-आप उपयोग करेगा।',
      recentProjectNote: 'पिछला सेव किया गया प्रोजेक्ट खुला है।',
    },
    styles: {
      launch: 'प्रोडक्ट लॉन्च',
      minimal: 'मिनिमल',
      energetic: 'तेज़ / रील्स',
      story: 'स्टोरीलाइन',
    },
    storyboard: {
      heading: 'सीन-बाय-सीन स्टोरीबोर्ड',
      subheading: 'हर सीन का टेक्स्ट, वॉइसओवर, मोशन और स्क्रीनशॉट या Google Flow क्लिप यहीं से एडिट करें।',
      addScene: 'नया सीन जोड़ें',
      generateAllVo: 'सभी वॉइसओवर बनाएं',
      generatingVo: 'बन रहा है...',
      sceneLabel: 'सीन',
      kicker: 'छोटा लेबल',
      headline: 'मुख्य हेडलाइन',
      subtext: 'सब-टेक्स्ट',
      voiceover: 'वॉइसओवर स्क्रिप्ट',
      duration: 'अवधि',
      layout: 'लेआउट',
      motion: 'कैमरा मोशन',
      transition: 'ट्रांज़िशन',
      backdrop: 'बैकड्रॉप',
      visual: 'सीन विज़ुअल',
      attachFlow: 'Flow क्लिप (.mp4) जोड़ें',
      removeFlow: 'क्लिप हटाएं',
      flowAttached: 'Flow वीडियो क्लिप जुड़ी है',
      genVo: 'वॉइसओवर बनाएं',
      playVo: 'सुनें',
      moveUp: 'ऊपर',
      moveDown: 'नीचे',
      delete: 'हटाएं',
      openTimeline: 'टाइमलाइन में देखें',
      openFlow: 'Flow प्रॉम्प्ट्स खोलें',
      emptyTitle: 'अभी कोई स्टोरीबोर्ड नहीं है',
      emptyAction: 'ऐप अपलोड करें',
    },
    timeline: {
      play: 'प्ले',
      pause: 'पॉज़',
      restart: 'शुरू से',
      subtitles: 'सबटाइटल',
      musicLabel: 'बैकग्राउंड म्यूज़िक',
      uploadMusic: 'MP3 जोड़ें',
      clearMusic: 'हटाएं',
      voiceLabel: 'वॉइसओवर आवाज़',
      inspectorTitle: 'सीन इंस्पेक्टर',
      selectSceneHint: 'एडिट करने के लिए टाइमलाइन पर किसी भी सीन पर क्लिक करें।',
      visualTrack: 'विज़ुअल / Flow क्लिप',
      voiceTrack: 'वॉइसओवर ट्रैक',
      musicTrack: 'म्यूज़िक बेड',
      totalDuration: 'कुल समय',
      attachClip: 'Flow .mp4 / .webm जोड़ें',
      useScreenshot: 'ZIP स्क्रीनशॉट चुनें',
      noneScreenshot: 'केवल सिनेमैटिक बैकड्रॉप',
    },
    flow: {
      heading: 'Google Flow फ्री वर्कफ़्लो ब्रिज',
      subheading: 'अपने किसी भी Google अकाउंट से Google Flow में फ्री वीडियो क्लिप बनाएं और सीधे यहाँ जोड़ दें।',
      step1Title: '1. प्रॉम्प्ट कॉपी करें',
      step1Body: 'हर सीन के लिए AI ने Veo / Flow के अनुकूल कैमरा, लाइटिंग और एक्शन प्रॉम्प्ट तैयार किया है।',
      step2Title: '2. Google Flow में बनाएं',
      step2Body: 'अपने ब्राउज़र में Google Flow खोलें (जो भी अकाउंट आप चुनें), प्रॉम्प्ट पेस्ट करें और क्लिप डाउनलोड करें।',
      step3Title: '3. यहाँ वापस ड्रॉप करें',
      step3Body: 'डाउनलोड की गई .mp4 या .webm क्लिप को उसी सीन में अपलोड करें — स्टूडियो उसे वॉइसओवर व टेक्स्ट के साथ जोड़ देगा।',
      openFlowSite: 'Google Flow खोलें',
      copyAll: 'सभी प्रॉम्प्ट्स कॉपी करें',
      copiedAll: 'सभी कॉपी हो गए',
      downloadPack: 'सीन पैक (.json)',
      downloadAllFrames: 'सभी इमेजेज़ + प्रॉम्प्ट्स (.zip)',
      downloadingZip: 'ZIP बन रही है...',
      downloadFrame: 'इमेज डाउनलोड (.png)',
      cleanFrame: 'क्लीन फ्रेम (Flow के लिए)',
      titledFrame: 'टेक्स्ट सहित फ्रेम',
      framePreview: 'Flow रेफरेंस इमेज (Start Frame)',
      chooseRefImage: 'दूसरा स्क्रीनशॉट चुनें',
      frameHint: 'Google Flow में "Frames to Video" या "Ingredients" में यही इमेज अपलोड करें।',
      copyPrompt: 'प्रॉम्प्ट कॉपी करें',
      copied: 'कॉपी हो गया',
      refinePlaceholder: 'बदलाव लिखें (जैसे: ड्रोन शॉट, सुनहरी लाइटिंग...)',
      refineBtn: 'सुधारें',
      refining: 'सुधार हो रहा है...',
      dropClipHere: 'इस सीन के लिए Flow .mp4 अपलोड करें',
      replaceClip: 'क्लिप बदलें',
      removeClip: 'हटाएं',
      honestyNote:
        'नोट: Google Flow अपने आप अकाउंट स्विच या ऑटो-एपीआई कनेक्शन की सुविधा नहीं देता, इसलिए यह स्टूडियो आपको 1-क्लिक प्रॉम्प्ट कॉपी और क्लिप री-इम्पोर्ट ब्रिज देता है ताकि आप 100% फ्री और सुरक्षित तरीके से काम कर सकें।',
      emptyTitle: 'पहले अपना ऐप प्रोजेक्ट बनाएं',
      emptyAction: 'अपलोड पर जाएं',
    },
    exportModal: {
      title: 'फाइनल वीडियो एक्सपोर्ट करें',
      subtitle: 'यह रेंडर आपके ब्राउज़र में ही बिल्कुल फ्री तैयार होगा (कोई वॉटरमार्क नहीं)।',
      resolution: 'रेज़ॉल्यूशन',
      frameRate: 'फ्रेम रेट',
      format: 'फॉर्मेट',
      duration: 'कुल अवधि',
      includeMusic: 'बैकग्राउंड म्यूज़िक जोड़ें',
      includeVoiceover: 'वॉइसओवर ऑडियो जोड़ें',
      startBtn: 'रेंडर शुरू करें',
      rendering: 'वीडियो रिकॉर्ड हो रहा है...',
      cancelBtn: 'रद्द करें',
      doneTitle: 'आपका वीडियो तैयार है',
      doneSubtitle: 'प्रीव्यू देखें और सीधे अपने कंप्यूटर या फ़ोन में सेव करें।',
      downloadBtn: 'वीडियो डाउनलोड करें (.webm)',
      closeBtn: 'बंद करें',
      noteRealtime: 'रेंडर असली समय में चलता है — कृपया एक्सपोर्ट के दौरान यह टैब खुला रखें।',
    },
    moods: {
      cinematic: 'सिनेमैटिक पल्स',
      upbeat: 'अपबीट टेक',
      minimal: 'मिनिमल एम्बिएंट',
      warm: 'वॉर्म स्टूडियो',
      custom: 'कस्टम MP3',
      none: 'म्यूज़िक बंद',
    },
    common: {
      seconds: 'से.',
      files: 'फ़ाइलें',
      images: 'इमेजेज़',
      errorTitle: 'त्रुटि',
      dismiss: 'बंद करें',
      resetProject: 'नया प्रोजेक्ट',
    },
  },
  en: {
    nav: {
      upload: 'Upload',
      storyboard: 'Storyboard',
      timeline: 'Timeline',
      flow: 'Flow Prompts',
      exportBtn: 'Export Video',
    },
    hero: {
      kicker: 'Free Browser Video Director · Google Flow Bridge',
      title: 'Turn your app ZIP into a polished promo video',
      subtitle:
        'Drop your app .zip archive. AI reads your source code and screenshots to build a directed storyboard, voiceover script, and Google Flow-ready prompts — with zero paid API key needed.',
      freeNote:
        'Generate extra cinematic clips in Google Flow using your own free account, drop them into the timeline, and export a crisp .webm video right in your browser.',
      dropTitle: 'Drop your app .zip file here',
      dropSubtitle: 'Up to 100 MB · Scans code, README, and app screenshots locally',
      chooseZip: 'Choose .zip file',
      orBrief: 'Or describe your app directly without a ZIP',
      briefPlaceholder: 'Describe what your app does, its key features, and target users in 2–4 lines...',
      appNamePlaceholder: 'App name (e.g. TaskSaathi)',
      styleLabel: 'Video Style',
      ratioLabel: 'Aspect Ratio',
      scenesLabel: 'Scenes',
      generateBtn: 'Generate Storyboard',
      generatingBtn: 'Directing storyboard...',
      parsingZip: 'Reading ZIP archive...',
      zipLoaded: 'ZIP scanned locally',
      clearZip: 'Replace file',
      extractedImages: 'Extracted Screenshots / Assets',
      noImagesFound: 'No image assets found inside the ZIP — studio backdrop plates will be used automatically.',
      recentProjectNote: 'Saved project restored from this browser.',
    },
    styles: {
      launch: 'Product Launch',
      minimal: 'Minimal',
      energetic: 'Fast Reel',
      story: 'Storyline',
    },
    storyboard: {
      heading: 'Scene-by-Scene Storyboard',
      subheading: 'Edit headlines, voiceover lines, camera motion, screenshots, or attach Google Flow video clips per scene.',
      addScene: 'Add Scene',
      generateAllVo: 'Generate All Voiceovers',
      generatingVo: 'Generating...',
      sceneLabel: 'Scene',
      kicker: 'Kicker',
      headline: 'Headline',
      subtext: 'Subtext',
      voiceover: 'Voiceover Script',
      duration: 'Duration',
      layout: 'Layout',
      motion: 'Camera Motion',
      transition: 'Transition',
      backdrop: 'Backdrop',
      visual: 'Scene Visual',
      attachFlow: 'Attach Flow Clip (.mp4)',
      removeFlow: 'Remove clip',
      flowAttached: 'Flow clip attached',
      genVo: 'Generate Voice',
      playVo: 'Play',
      moveUp: 'Up',
      moveDown: 'Down',
      delete: 'Delete',
      openTimeline: 'Open Timeline',
      openFlow: 'Open Flow Prompts',
      emptyTitle: 'No storyboard yet',
      emptyAction: 'Upload an app',
    },
    timeline: {
      play: 'Play',
      pause: 'Pause',
      restart: 'Restart',
      subtitles: 'Subtitles',
      musicLabel: 'Soundtrack',
      uploadMusic: 'Upload MP3',
      clearMusic: 'Remove',
      voiceLabel: 'Narrator Voice',
      inspectorTitle: 'Scene Inspector',
      selectSceneHint: 'Click any clip on the timeline to adjust its visuals and motion.',
      visualTrack: 'Visual / Flow Clip',
      voiceTrack: 'Voiceover Track',
      musicTrack: 'Music Bed',
      totalDuration: 'Total',
      attachClip: 'Attach Flow .mp4 / .webm',
      useScreenshot: 'ZIP Screenshot',
      noneScreenshot: 'Cinematic backdrop only',
    },
    flow: {
      heading: 'Google Flow Free Workflow Bridge',
      subheading: 'Use your own Google account inside Google Flow to generate free AI clips and drop them right back here.',
      step1Title: '1. Copy the Prompt',
      step1Body: 'Every scene comes with a tailored Veo / Flow prompt covering lens, movement, lighting, and framing.',
      step2Title: '2. Generate in Google Flow',
      step2Body: 'Open Google Flow in your browser with any Google account you choose, paste the prompt, and download the clip.',
      step3Title: '3. Drop Clip Back Here',
      step3Body: 'Attach the downloaded .mp4 or .webm to the matching scene — FlowCut merges it with voiceover and titles.',
      openFlowSite: 'Open Google Flow',
      copyAll: 'Copy All Prompts',
      copiedAll: 'Copied all',
      downloadPack: 'Scene Pack (.json)',
      downloadAllFrames: 'All Frames + Prompts (.zip)',
      downloadingZip: 'Building ZIP...',
      downloadFrame: 'Download Image (.png)',
      cleanFrame: 'Clean Frame (for Flow)',
      titledFrame: 'With Headline',
      framePreview: 'Flow Reference Image (Start Frame)',
      chooseRefImage: 'Swap screenshot',
      frameHint: 'Upload this image to Google Flow under "Frames to Video" or "Ingredients".',
      copyPrompt: 'Copy Prompt',
      copied: 'Copied',
      refinePlaceholder: 'Request a tweak (e.g. slower dolly, golden rim light...)',
      refineBtn: 'Refine',
      refining: 'Refining...',
      dropClipHere: 'Attach Flow .mp4 for this scene',
      replaceClip: 'Replace clip',
      removeClip: 'Remove',
      honestyNote:
        'Note: Google Flow does not offer programmatic multi-account switching or a public ZIP-to-video API. This 1-click prompt and clip re-import bridge keeps the workflow completely free and under your own control.',
      emptyTitle: 'Create a project first',
      emptyAction: 'Go to Upload',
    },
    exportModal: {
      title: 'Export Final Video',
      subtitle: 'Rendered directly in your browser for free with zero watermark.',
      resolution: 'Resolution',
      frameRate: 'Frame Rate',
      format: 'Format',
      duration: 'Duration',
      includeMusic: 'Include soundtrack bed',
      includeVoiceover: 'Include voiceover audio',
      startBtn: 'Start Render',
      rendering: 'Recording video...',
      cancelBtn: 'Cancel',
      doneTitle: 'Your video is ready',
      doneSubtitle: 'Preview below and save directly to your device.',
      downloadBtn: 'Download Video (.webm)',
      closeBtn: 'Close',
      noteRealtime: 'Rendering runs in real time — keep this browser tab open until complete.',
    },
    moods: {
      cinematic: 'Cinematic Pulse',
      upbeat: 'Upbeat Tech',
      minimal: 'Minimal Ambient',
      warm: 'Warm Studio',
      custom: 'Custom MP3',
      none: 'No Music',
    },
    common: {
      seconds: 's',
      files: 'files',
      images: 'images',
      errorTitle: 'Error',
      dismiss: 'Dismiss',
      resetProject: 'New Project',
    },
  },
};
