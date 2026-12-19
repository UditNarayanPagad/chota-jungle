import React, { useCallback, useEffect, useRef, useState } from 'react';
import { animalSoundSynth } from '../audio/animalSoundSynth';
import {
  getPreferredMicActive,
  VoiceMimicEngine,
  type MicErrorReason,
  type VoiceEngineState,
} from '../audio/voiceMimicEngine';
import {
  CREATURE_MAP,
  type CreatureId,
  type FoodItem,
  type GraphicsQuality,
  type MicMode,
  type RangerProgress,
  type VocalCall,
  type WeatherMode,
} from '../data/creatures';
import {
  activityLine,
  callExplanation,
  callLabel,
  creatureDisplayName,
  creatureSpecies,
  factsFor,
  foodLabel,
  foodReaction,
  greetingFor,
  habitatLabel,
  quickPhrasesFor,
  type Language,
} from '../data/hindi';
import type { HitZone } from '../three/creatureBuilder';
import { SceneManager } from '../three/sceneManager';
import {
  BookDiscoverIcon,
  CameraIcon,
  FeedBowlIcon,
  FoodIllustration,
  MicIcon,
  MoonSleepIcon,
  MusicNoteIcon,
  SparkleWandIcon,
  SpeakerIcon,
  StarBadgeIcon,
  WeatherIcon,
} from './CreatureIcons';

export interface PlayStageSettings {
  graphicsQuality: GraphicsQuality;
  micMode: MicMode;
  language: Language;
  liveChatEnabled: boolean;
  mixAnimalSound: boolean;
  narrationEnabled: boolean;
  volume: number;
  muted: boolean;
}

interface PlayStageProps {
  creatureId: CreatureId;
  settings: PlayStageSettings;
  progress: RangerProgress;
  onToggleLanguage: () => void;
  onToggleLiveChat: () => void;
  onBackToSelection: () => void;
  onOpenParentSettings: () => void;
  onEarnProgress: (kind: 'feed' | 'talk' | 'call' | 'dance' | 'discover', detail?: string) => void;
}

type OpenTray = 'none' | 'feed' | 'sounds' | 'talk' | 'discover';

const WEATHER_OPTIONS: { mode: WeatherMode; labelEn: string; labelHi: string }[] = [
  { mode: 'sunny', labelEn: 'Sunny', labelHi: 'धूप' },
  { mode: 'sunset', labelEn: 'Sunset', labelHi: 'शाम' },
  { mode: 'monsoon', labelEn: 'Monsoon', labelHi: 'बारिश' },
  { mode: 'night', labelEn: 'Night', labelHi: 'रात' },
];

export const PlayStage: React.FC<PlayStageProps> = ({
  creatureId,
  settings,
  progress,
  onToggleLanguage,
  onToggleLiveChat,
  onBackToSelection,
  onOpenParentSettings,
  onEarnProgress,
}) => {
  const creature = CREATURE_MAP[creatureId];
  const isHi = settings.language === 'hi';

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const voiceRef = useRef<VoiceMimicEngine | null>(null);
  const actionResetTimerRef = useRef<number | null>(null);
  const parentHoldTimerRef = useRef<number | null>(null);
  const ambienceStartedRef = useRef(false);

  // Keep latest settings/props in refs so SceneManager & VoiceEngine callbacks never read stale closures
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onEarnProgressRef = useRef(onEarnProgress);
  onEarnProgressRef.current = onEarnProgress;

  const [weather, setWeather] = useState<WeatherMode>('sunny');
  const [openTray, setOpenTray] = useState<OpenTray>('none');
  const [tummyStars, setTummyStars] = useState(2);
  const [isDancing, setIsDancing] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);

  const [voiceState, setVoiceState] = useState<VoiceEngineState>('idle');
  const [micErrorReason, setMicErrorReason] = useState<MicErrorReason | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [autoMicActive, setAutoMicActive] = useState(false);
  const [activeCall, setActiveCall] = useState<VocalCall | null>(null);

  const [heardTranscript, setHeardTranscript] = useState<string>('');
  const [chatInput, setChatInput] = useState<string>('');

  const [bubbleText, setBubbleText] = useState<string>(() =>
    greetingFor(creature, settings.language)
  );
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [parentHoldProgress, setParentHoldProgress] = useState(0);

  const showBubble = useCallback((text: string) => {
    setBubbleText(text);
  }, []);

  const ensureAmbience = useCallback(
    (w: WeatherMode) => {
      if (!ambienceStartedRef.current) {
        ambienceStartedRef.current = true;
      }
      animalSoundSynth.ensureContext();
      animalSoundSynth.setAmbience(creatureId, w);
    },
    [creatureId]
  );

  const scheduleReturnToIdle = useCallback((ms: number) => {
    if (actionResetTimerRef.current !== null) {
      clearTimeout(actionResetTimerRef.current);
    }
    actionResetTimerRef.current = window.setTimeout(() => {
      sceneRef.current?.setAnimationState('idle');
    }, ms);
  }, []);

  // Update welcome greeting cleanly when creature or language switches
  useEffect(() => {
    setBubbleText(greetingFor(creature, settings.language));
  }, [creature, settings.language]);

  // --- Shift 3D Camera Framing when side/bottom drawer opens so the animal & food are NEVER covered! ---
  const syncCameraShift = useCallback((tray: OpenTray) => {
    const manager = sceneRef.current;
    if (!manager) return;
    if (tray === 'none') {
      manager.setViewOffsetShift(0, 0);
      return;
    }
    const w = window.innerWidth;
    if (w >= 640) {
      const drawerHalf = Math.min(168, Math.max(105, Math.round(w * 0.145)));
      manager.setViewOffsetShift(drawerHalf, 0);
    } else {
      manager.setViewOffsetShift(0, 98);
    }
  }, []);

  useEffect(() => {
    syncCameraShift(openTray);
    const onResize = () => syncCameraShift(openTray);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [openTray, syncCameraShift]);

  // --- Mount Three.js SceneManager ---
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    ambienceStartedRef.current = false;

    const manager = new SceneManager(container, creatureId, settingsRef.current.graphicsQuality, {
      onCreatureTap: (zone: HitZone) => {
        ensureAmbience(weather);
        setIsDancing(false);
        setIsSleeping(false);
        animalSoundSynth.stopDanceMusic();
        const lang = settingsRef.current.language;
        const name = creatureDisplayName(creature, lang);

        if (zone === 'head') {
          animalSoundSynth.playPetSound(creatureId);
          manager.setAnimationState('pet');
          showBubble(
            lang === 'hi'
              ? `${name} को प्यार से सहलाना बहुत पसंद है!`
              : `${name} loves gentle head pats!`
          );
          scheduleReturnToIdle(1700);
        } else if (zone === 'belly') {
          animalSoundSynth.playTickleGiggle(creatureId);
          manager.setAnimationState('tickle');
          showBubble(
            lang === 'hi'
              ? `हीही! ${name} के पेट में गुदगुदी हो रही है!`
              : `Hehe! That tickles ${name}'s tummy!`
          );
          scheduleReturnToIdle(1700);
        } else {
          animalSoundSynth.playAnimalCall(creature.calls[0].id, 0.78);
          manager.setAnimationState('vocalize');
          manager.emitSoundWaveRings(creature.accentColor);
          showBubble(
            lang === 'hi'
              ? `${creature.calls[0].onomatopoeia} मज़ेदार झूमना!`
              : `${creature.calls[0].onomatopoeia} Playful wiggle!`
          );
          scheduleReturnToIdle(1400);
        }
      },
      onFoodArrived: (food: FoodItem) => {
        animalSoundSynth.playEatSound(food.crunchStyle);
        const lang = settingsRef.current.language;
        const reaction = foodReaction(creature, food, lang);
        showBubble(reaction);
        setTummyStars((prev) => Math.min(5, prev + 1));
        onEarnProgressRef.current('feed');
        if (settingsRef.current.narrationEnabled) {
          animalSoundSynth.speak(reaction, {
            lang,
            pitch: creature.voiceProfile.speechPitch,
            rate: 1.0,
          });
        }
        scheduleReturnToIdle(1900);
      },
    });

    sceneRef.current = manager;
    try {
      ensureAmbience('sunny');
    } catch {
      // Will unlock on first user interaction
    }

    return () => {
      if (actionResetTimerRef.current !== null) {
        clearTimeout(actionResetTimerRef.current);
      }
      animalSoundSynth.stopDanceMusic();
      animalSoundSynth.stopAmbience();
      animalSoundSynth.cancelSpeech();
      manager.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatureId]);

  // Keep Graphics Quality synced live
  useEffect(() => {
    sceneRef.current?.applyQualityPreset(settings.graphicsQuality);
  }, [settings.graphicsQuality]);

  // --- Mount Instant Talking-Tom / Talking-Cactus VoiceMimicEngine ---
  const pendingActionRef = useRef<'dance' | 'activity' | 'sleep' | 'sound' | null>(null);

  useEffect(() => {
    const engine = new VoiceMimicEngine(creature, {
      onStateChange: (nextState) => {
        setVoiceState(nextState);
        const lang = settingsRef.current.language;
        const name = creatureDisplayName(creature, lang);

        if (nextState === 'listening') {
          setIsDancing(false);
          setIsSleeping(false);
          animalSoundSynth.stopDanceMusic();
          sceneRef.current?.setAnimationState('listen');
          showBubble(
            lang === 'hi'
              ? `${name} ध्यान से सुन रहा है... बोलते रहो!`
              : `${name} is listening carefully... keep talking!`
          );
        } else if (nextState === 'processing') {
          showBubble(
            lang === 'hi'
              ? `${name} दोहराने जा रहा है...`
              : `${name} heard you! Repeating now...`
          );
        } else if (nextState === 'speaking') {
          sceneRef.current?.setAnimationState('talk');
          sceneRef.current?.emitSoundWaveRings(creature.accentColor);
          if (!settingsRef.current.liveChatEnabled) {
            showBubble(
              lang === 'hi'
                ? `${name} तुम्हारी आवाज़ दोहरा रहा है!`
                : `${name} is repeating you in its voice!`
            );
          }
        } else if (nextState === 'armed') {
          setMicErrorReason(null);
          sceneRef.current?.setAnimationState('idle');
        } else if (nextState === 'idle') {
          sceneRef.current?.setLipSyncLevel(0);
          sceneRef.current?.setAnimationState('idle');
        } else if (nextState === 'unavailable') {
          setAutoMicActive(false);
          setOpenTray('talk');
        }
      },
      onError: (reason) => {
        setMicErrorReason(reason);
        const lang = settingsRef.current.language;
        if (reason === 'iframe-blocked') {
          showBubble(
            lang === 'hi'
              ? 'यह प्रिव्यू विंडो माइक ब्लॉक करती है — सीधे बात करने के लिए इसे नए ब्राउज़र टैब में खोलें, या नीचे चैट करें!'
              : 'Preview pane blocks mic access — open in a full browser tab to talk directly, or chat on the right!'
          );
        } else if (reason === 'permission-denied') {
          showBubble(
            lang === 'hi'
              ? 'ब्राउज़र में माइक बंद है — ऊपर URL बार के लॉक आइकन से Microphone Allow करें!'
              : 'Mic blocked in browser — click the lock/settings icon in the address bar → Microphone → Allow!'
          );
        } else if (reason === 'no-device') {
          showBubble(
            lang === 'hi'
              ? 'इस डिवाइस पर कोई माइक नहीं मिला — नीचे लिखकर बात करें!'
              : 'No microphone found on this device — type or tap Quick Talk on the right!'
          );
        } else {
          showBubble(
            lang === 'hi'
              ? 'माइक उपलब्ध नहीं है — ब्राउज़र में माइक Allow करें या दाईं ओर लिखें!'
              : 'Mic unavailable — allow mic access in browser settings or use Chat on the right!'
          );
        }
      },
      onInputLevel: (lvl) => setMicLevel(lvl),
      onLipSyncLevel: (lvl) => sceneRef.current?.setLipSyncLevel(lvl),
      onTranscript: (text) => {
        setHeardTranscript(text);
      },
      onLiveReply: (heard, reply) => {
        if (heard) setHeardTranscript(heard);
        showBubble(reply.addition);
        sceneRef.current?.emitSoundWaveRings(creature.accentColor);
        pendingActionRef.current = reply.suggestedAction ?? null;
      },
      onSpokeComplete: () => {
        onEarnProgressRef.current('talk');
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        if (action === 'activity') {
          sceneRef.current?.triggerSignatureActivity(2.4);
          scheduleReturnToIdle(2500);
        } else if (action === 'dance') {
          setIsDancing(true);
          animalSoundSynth.startDanceMusic();
          sceneRef.current?.setAnimationState('dance');
        } else if (action === 'sleep') {
          setIsSleeping(true);
          sceneRef.current?.setAnimationState('sleep');
        }
      },
    });
    engine.setMixAnimalSound(settingsRef.current.mixAnimalSound);
    engine.setLiveChatEnabled(settingsRef.current.liveChatEnabled);
    engine.setLanguage(settingsRef.current.language);
    voiceRef.current = engine;

    // Auto-resume Direct Talking immediately if mic was already active or already granted!
    let cancelled = false;
    const maybeAutoStart = async () => {
      if (settingsRef.current.micMode !== 'auto') return;
      if (getPreferredMicActive()) {
        const ok = await engine.startAutoListen();
        if (!cancelled && ok) setAutoMicActive(true);
        return;
      }
      // Also check if browser microphone permission is already 'granted' for zero-tap Talking Tom experience!
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (!cancelled && status.state === 'granted') {
            const ok = await engine.startAutoListen();
            if (!cancelled && ok) setAutoMicActive(true);
          }
        }
      } catch {
        // Permissions API unsupported — user taps Mic once
      }
    };
    void maybeAutoStart();

    return () => {
      cancelled = true;
      engine.dispose();
      voiceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatureId]);

  useEffect(() => {
    voiceRef.current?.setMixAnimalSound(settings.mixAnimalSound);
  }, [settings.mixAnimalSound]);

  useEffect(() => {
    voiceRef.current?.setLiveChatEnabled(settings.liveChatEnabled);
  }, [settings.liveChatEnabled]);

  useEffect(() => {
    voiceRef.current?.setLanguage(settings.language);
  }, [settings.language]);

  // --- Weather Switcher ---
  const handleWeatherChange = (nextWeather: WeatherMode) => {
    animalSoundSynth.playPop(560);
    setWeather(nextWeather);
    sceneRef.current?.setWeather(nextWeather);
    ensureAmbience(nextWeather);

    if (nextWeather === 'monsoon' && creatureId === 'mayur') {
      animalSoundSynth.playAnimalCall('mayur_call', 0.9);
      sceneRef.current?.triggerSignatureActivity(3.2);
      showBubble(
        isHi
          ? 'मानसून की बारिश! मयूर अपने चमकीले पंख फैलाकर नाच रहा है!'
          : 'Monsoon rain! Mayur loves fanning his shimmering feathers!'
      );
    } else if (nextWeather === 'night') {
      showBubble(
        isHi
          ? 'चमकते तारे और जुगनू! क्या प्यारी झपकी का समय है?'
          : 'Twinkling stars & glowing fireflies! Time for a cozy nap?'
      );
    } else if (nextWeather === 'sunset') {
      showBubble(isHi ? 'सुनहरी भारतीय शाम का आसमान!' : 'Golden Indian sunset sky!');
    } else {
      showBubble(
        isHi ? 'छोटा जंगल में सुनहरी सुबह की धूप!' : 'Bright sunny morning in Chota Jungle!'
      );
    }
  };

  // --- Feed Food ---
  const handleFeed = (food: FoodItem) => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(640);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    sceneRef.current?.feedFood(food);
  };

  // --- Sound Lab Vocalizations ---
  const handlePlayCall = (call: VocalCall) => {
    ensureAmbience(weather);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    setActiveCall(call);
    animalSoundSynth.playAnimalCall(call.id, 1.0);
    sceneRef.current?.setAnimationState('vocalize');
    sceneRef.current?.emitSoundWaveRings(call.color);
    const expl = callExplanation(creature, call, settings.language);
    showBubble(`${call.onomatopoeia} — ${expl}`);
    if (settings.narrationEnabled) {
      window.setTimeout(() => {
        animalSoundSynth.speak(expl, { lang: settings.language, pitch: 1.08, rate: 0.96 });
      }, Math.min(call.durationMs, 900));
    }
    onEarnProgress('call', call.id);
    scheduleReturnToIdle(call.durationMs + 350);
  };

  // --- Signature Activity ---
  const handleSignatureActivity = () => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(700);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    setOpenTray('none');
    animalSoundSynth.playAnimalCall(creature.calls[0].id, 0.85);
    sceneRef.current?.triggerSignatureActivity(2.9);
    showBubble(activityLine(creature, settings.language));
    if (creatureId === 'mayur') {
      setWeather('monsoon');
      sceneRef.current?.setWeather('monsoon');
      animalSoundSynth.setAmbience(creatureId, 'monsoon');
    }
    scheduleReturnToIdle(2950);
  };

  // --- Dance Mode ---
  const handleToggleDance = () => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(620);
    setIsSleeping(false);
    const name = creatureDisplayName(creature, settings.language);
    if (isDancing) {
      setIsDancing(false);
      animalSoundSynth.stopDanceMusic();
      sceneRef.current?.setAnimationState('idle');
      showBubble(isHi ? 'कितना मज़ेदार नाच था!' : 'What a fun dance!');
    } else {
      setOpenTray('none');
      setIsDancing(true);
      animalSoundSynth.startDanceMusic();
      sceneRef.current?.setAnimationState('dance');
      showBubble(isHi ? `${name} के साथ नाच पार्टी!` : `Dance party with ${name}!`);
      onEarnProgress('dance');
    }
  };

  // --- Sleep Mode ---
  const handleToggleSleep = () => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(420);
    setIsDancing(false);
    animalSoundSynth.stopDanceMusic();
    const name = creatureDisplayName(creature, settings.language);
    if (isSleeping) {
      setIsSleeping(false);
      sceneRef.current?.setAnimationState('idle');
      animalSoundSynth.playPetSound(creatureId);
      showBubble(isHi ? `सुप्रभात ${name}!` : `Good morning ${name}!`);
    } else {
      setOpenTray('none');
      setIsSleeping(true);
      sceneRef.current?.setAnimationState('sleep');
      showBubble(
        isHi
          ? `श्श्श... ${name} प्यारी झपकी ले रहा है। Zzz...`
          : `Shhh... ${name} is taking a cozy nap. Zzz...`
      );
    }
  };

  // --- Direct Talking-Tom / Talking-Cactus Mic Button ---
  const handleAutoMicToggle = async () => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(660);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();

    if (voiceState === 'listening') {
      // Tapping while speaking immediately repeats what you just said!
      voiceRef.current?.forceFinishAndRepeat();
      return;
    }

    if (autoMicActive) {
      voiceRef.current?.stopAutoListen(true);
      setAutoMicActive(false);
      showBubble(isHi ? 'माइक बंद है। फिर से बात करने के लिए माइक दबाएँ!' : 'Mic paused. Tap Talk anytime!');
    } else {
      const ok = await voiceRef.current?.startAutoListen();
      if (ok) {
        setAutoMicActive(true);
        const name = creatureDisplayName(creature, settings.language);
        showBubble(
          isHi
            ? `बोलिए! ${name} सुन रहा है और बिल्कुल आपकी तरह दोहराएगा!`
            : `Speak now! ${name} is listening and will repeat everything you say!`
        );
      }
    }
  };

  const handleHoldMicStart = async () => {
    ensureAmbience(weather);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    await voiceRef.current?.startHoldToTalk();
  };

  const handleHoldMicEnd = () => {
    voiceRef.current?.stopHoldToTalk();
  };

  const handleQuickPhrase = (phrase: string) => {
    ensureAmbience(weather);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    voiceRef.current?.speakQuickPhrase(phrase);
  };

  const handleSendChatSentence = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    ensureAmbience(weather);
    setIsDancing(false);
    setIsSleeping(false);
    animalSoundSynth.stopDanceMusic();
    setChatInput('');
    voiceRef.current?.interactWithSentence(trimmed, true);
  };

  // --- Snap a Photo Postcard ---
  const handleSnapPhoto = () => {
    animalSoundSynth.playStarChime();
    const url = sceneRef.current?.captureSnapshotDataUrl();
    if (url) {
      setSnapshotUrl(url);
    }
  };

  const handleDownloadSnapshot = () => {
    if (!snapshotUrl) return;
    const link = document.createElement('a');
    link.href = snapshotUrl;
    link.download = `chota-jungle-${creature.id}-postcard.png`;
    link.click();
  };

  // --- Kid-Safe 2-Second Hold Parent Gate ---
  const startParentHold = () => {
    const start = performance.now();
    if (parentHoldTimerRef.current !== null) clearInterval(parentHoldTimerRef.current);
    parentHoldTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / 2000) * 100);
      setParentHoldProgress(pct);
      if (pct >= 100) {
        if (parentHoldTimerRef.current !== null) clearInterval(parentHoldTimerRef.current);
        setParentHoldProgress(0);
        onOpenParentSettings();
      }
    }, 40);
  };

  const cancelParentHold = () => {
    if (parentHoldTimerRef.current !== null) {
      clearInterval(parentHoldTimerRef.current);
      parentHoldTimerRef.current = null;
    }
    setParentHoldProgress(0);
  };

  const toggleTray = (tray: OpenTray) => {
    ensureAmbience(weather);
    animalSoundSynth.playPop(540);
    setOpenTray((prev) => {
      const next = prev === tray ? 'none' : tray;
      if (next === 'discover') {
        onEarnProgress('discover');
      }
      return next;
    });
  };

  const displayName = creatureDisplayName(creature, settings.language);
  const displayFacts = factsFor(creature, settings.language);
  const displayPhrases = quickPhrasesFor(creature, settings.language);
  const drawerOpen = openTray !== 'none';

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-sky-200">
      {/* 3D Interactive Habitat Viewport */}
      <div
        ref={mountRef}
        id="chota-jungle-canvas-stage"
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* TOP BAR HUD + SPEECH BUBBLE STACK (flex-col guarantees zero overlap between weather pill and speech bubble at every viewport!) */}
      <div className="pointer-events-none absolute top-0 inset-x-0 z-30 safe-top px-2 sm:px-3.5 pb-1 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          {/* Top-Left: Switch Friend + Creature Name + Happy Tummy Meter */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              id="btn-switch-friend"
              onClick={() => {
                animalSoundSynth.playPop(480);
                onBackToSelection();
              }}
              title={isHi ? 'दोस्त बदलें' : 'Switch Friend'}
              className="btn-tactile px-2.5 sm:px-4 py-1 sm:py-1.5 bg-[#FFFDF7] text-[#2C2116] border-2 border-amber-300 text-xs sm:text-base shrink-0"
            >
              <span aria-hidden="true" className="text-base sm:text-lg leading-none">
                ←
              </span>
              <span className="hidden sm:inline">{isHi ? 'दोस्त बदलें' : 'Switch Friend'}</span>
            </button>

            <div className="hud-glass rounded-2xl sm:rounded-3xl px-2.5 sm:px-3.5 py-1 sm:py-1.5 flex items-center gap-2 min-w-0">
              <div className="min-w-0">
                <div className="flex items-baseline gap-1">
                  <h1 className="font-display text-sm sm:text-lg font-bold text-[#2C2116] leading-tight truncate">
                    {displayName}
                  </h1>
                  <span className="hidden sm:inline text-xs font-bold text-amber-700 truncate">
                    ({isHi ? creatureSpecies(creature, 'hi') : creature.hindiName})
                  </span>
                </div>
                <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5" title="Happy Tummy Meter">
                  <span className="hidden sm:inline text-[10px] font-extrabold text-amber-800 uppercase tracking-wide mr-0.5">
                    {isHi ? 'पेट' : 'Tummy'}
                  </span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <StarBadgeIcon key={n} filled={n <= tummyStars} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  ))}
                </div>
              </div>
              <div className="h-6 w-px bg-amber-900/15 shrink-0" />
              <div className="flex items-center gap-0.5 sm:gap-1 bg-amber-100/90 px-1.5 sm:px-2 py-0.5 rounded-full shrink-0">
                <StarBadgeIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="font-display font-bold text-xs sm:text-sm text-amber-900">
                  {progress.stars}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Center: Weather & Time-of-Day Sky Bar (shifts left cleanly when right drawer is open on medium screens) */}
          <div
            className={`order-3 lg:order-none w-full lg:w-auto flex justify-center transition-all duration-300 ${
              drawerOpen ? 'sm:pr-[275px] md:pr-[328px] lg:pr-0' : ''
            }`}
          >
            <div className="pointer-events-auto hud-glass rounded-full p-0.5 sm:p-1 flex items-center gap-0.5">
              {WEATHER_OPTIONS.map((w) => {
                const active = weather === w.mode;
                const label = isHi ? w.labelHi : w.labelEn;
                return (
                  <button
                    key={w.mode}
                    id={`btn-weather-${w.mode}`}
                    onClick={() => handleWeatherChange(w.mode)}
                    title={label}
                    className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full font-display text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-[#2C2116] shadow-sm scale-105'
                        : 'text-[#5C4630] hover:bg-amber-100/80'
                    }`}
                  >
                    <WeatherIcon mode={w.mode} className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="hidden xl:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Top-Right: EN/हिं Language Toggle, Discover Facts, Snap Photo, Parents Hold */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              id="btn-stage-lang"
              onClick={() => {
                animalSoundSynth.playPop(580);
                onToggleLanguage();
              }}
              title="Switch English / Hindi Voices"
              className="btn-tactile px-2 sm:px-3 py-1 sm:py-1.5 bg-[#FFFDF7] text-[#2C2116] border-2 border-amber-300 text-[11px] sm:text-sm font-extrabold"
            >
              <span className={!isHi ? 'text-orange-600' : 'opacity-45'}>EN</span>
              <span className="opacity-35">/</span>
              <span className={isHi ? 'text-orange-600' : 'opacity-65'}>हिं</span>
            </button>

            <button
              id="btn-discover-facts"
              onClick={() => toggleTray('discover')}
              title={isHi ? 'जानो!' : 'Discover Facts'}
              className={`btn-tactile px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm border-2 ${
                openTray === 'discover'
                  ? 'bg-emerald-500 text-white border-emerald-200'
                  : 'bg-[#FFFDF7] text-emerald-800 border-emerald-300'
              }`}
            >
              <BookDiscoverIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden md:inline">{isHi ? 'जानो!' : 'Discover!'}</span>
            </button>

            <button
              id="btn-snap-photo"
              onClick={handleSnapPhoto}
              title="Snap a Postcard Photo"
              className="btn-tactile px-2.5 sm:px-3 py-1 sm:py-1.5 bg-[#FFFDF7] text-sky-800 border-2 border-sky-300 text-xs sm:text-sm"
            >
              <CameraIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden md:inline">{isHi ? 'फोटो' : 'Photo'}</span>
            </button>

            <button
              id="btn-parents-gate"
              onPointerDown={startParentHold}
              onPointerUp={cancelParentHold}
              onPointerLeave={cancelParentHold}
              onPointerCancel={cancelParentHold}
              title="Parents: Hold for 2 seconds to open Settings"
              className="relative overflow-hidden rounded-full px-2 sm:px-2.5 py-1.5 sm:py-2 bg-white/85 hover:bg-white text-[10px] sm:text-[11px] font-bold text-[#6C5742] border border-amber-900/15 cursor-pointer shrink-0"
            >
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/65 transition-all duration-75"
                style={{ width: `${parentHoldProgress}%` }}
              />
              <span className="relative z-10 hidden sm:inline">{isHi ? 'माता-पिता (2s)' : 'Parents (2s)'}</span>
              <span className="relative z-10 sm:hidden">⚙ 2s</span>
            </button>
          </div>
        </div>

        {/* CHEERFUL SPEECH / LIVE INTERACTION BUBBLE (Flows cleanly below top/weather bars with zero overlap!) */}
        <div
          className={`flex justify-center transition-all duration-300 ${
            drawerOpen ? 'sm:pr-[275px] md:pr-[328px]' : ''
          }`}
        >
          <div className="pointer-events-auto hud-glass animate-pop-in rounded-[22px] sm:rounded-[26px] px-3 sm:px-4 py-1 sm:py-1.5 max-w-[92vw] sm:max-w-lg flex items-center gap-2 shadow-md">
            <div className="flex flex-col text-center sm:text-left min-w-0">
              {heardTranscript && openTray === 'talk' && (
                <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-800 leading-tight truncate">
                  {isHi ? `आपने कहा: “${heardTranscript}”` : `You said: “${heardTranscript}”`}
                </span>
              )}
              <span className="font-display text-xs sm:text-sm md:text-base font-semibold text-[#2C2116] leading-snug">
                {bubbleText}
              </span>
            </div>
            <button
              id="btn-read-bubble"
              onClick={() =>
                animalSoundSynth.speak(bubbleText, {
                  lang: settings.language,
                  pitch: creature.voiceProfile.speechPitch,
                  rate: 0.96,
                })
              }
              title={isHi ? 'बोलकर सुनाओ' : 'Read Aloud'}
              className="shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 flex items-center justify-center cursor-pointer transition-transform active:scale-90"
            >
              <SpeakerIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>

      {/*
        SIDE FLOATING DRAWER (Landscape Phones, Tablets & Desktops >= 640px)
        COMPACT HORIZONTAL BOTTOM STRIP (Portrait Phones < 640px)
        Leaves the 3D animal & flying food 100% unobstructed on every device!
      */}
      {drawerOpen && (
        <aside
          id="side-action-drawer"
          className="pointer-events-none fixed sm:absolute z-20 bottom-[136px] inset-x-2 sm:inset-x-auto sm:right-3 sm:top-[64px] lg:top-[76px] sm:bottom-[146px] sm:w-[264px] md:w-[316px] max-h-[38vh] sm:max-h-none flex flex-col justify-end sm:justify-center"
        >
          {/* 1. FEED TRAY (3 Authentic Indian Habitat Foods — vertical cards on right side!) */}
          {openTray === 'feed' && (
            <div className="pointer-events-auto hud-glass animate-pop-in rounded-[26px] p-3.5 shadow-xl max-h-full overflow-y-auto">
              <div className="flex items-center justify-between mb-2.5 px-1">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#2C2116] leading-tight">
                    {isHi ? `${displayName} को खिलाएँ!` : `Feed ${displayName}!`}
                  </h2>
                  <p className="text-[11px] font-bold text-amber-800">
                    {isHi ? 'उछालने के लिए किसी भी भोजन पर टैप करें' : 'Tap a treat to toss it!'}
                  </p>
                </div>
                <button
                  id="btn-close-tray"
                  onClick={() => setOpenTray('none')}
                  className="w-8 h-8 rounded-full bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0">
                {creature.foods.map((food) => (
                  <button
                    key={food.id}
                    id={`btn-food-${food.id}`}
                    onClick={() => handleFeed(food)}
                    className="flex-1 min-w-[120px] sm:min-w-0 flex sm:flex-row flex-col items-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-white hover:bg-amber-50 border-2 border-amber-200 shadow-xs transition-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer text-center sm:text-left"
                  >
                    <div
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${food.accentColor}22` }}
                    >
                      <FoodIllustration type={food.meshType} className="w-10 h-10 sm:w-12 sm:h-12" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm sm:text-base text-[#2C2116] leading-tight">
                        {foodLabel(creature, food, settings.language)}
                      </div>
                      <div className="text-xs font-bold text-amber-700 mt-0.5">
                        {isHi ? food.name : food.hindiName}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. SOUND LAB TRAY ("How I Sound" — 3 Authentic Species Calls) */}
          {openTray === 'sounds' && (
            <div className="pointer-events-auto hud-glass animate-pop-in rounded-[26px] p-3.5 shadow-xl max-h-full overflow-y-auto">
              <div className="flex items-center justify-between mb-2.5 px-1">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#2C2116] leading-tight">
                    {isHi ? `${displayName} की आवाज़ें` : `How ${displayName} Sounds`}
                  </h2>
                  <p className="text-[11px] font-bold text-sky-800">
                    {isHi ? 'सुनने के लिए टैप करें!' : 'Tap any call to listen & learn!'}
                  </p>
                </div>
                <button
                  id="btn-close-tray"
                  onClick={() => setOpenTray('none')}
                  className="w-8 h-8 rounded-full bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0">
                {creature.calls.map((call) => {
                  const selected = activeCall?.id === call.id;
                  return (
                    <button
                      key={call.id}
                      id={`btn-call-${call.id}`}
                      onClick={() => handlePlayCall(call)}
                      className={`min-w-[165px] sm:min-w-0 flex flex-col items-start text-left gap-1 p-3 rounded-2xl border-2 transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
                        selected
                          ? 'bg-amber-50 border-amber-400 shadow-sm'
                          : 'bg-white border-amber-200 hover:bg-amber-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#2C2116] leading-tight">
                          {callLabel(creature, call, settings.language)}
                        </span>
                        <span
                          className="px-2.5 py-0.5 rounded-full text-white font-display font-bold text-xs shrink-0"
                          style={{ backgroundColor: call.color }}
                        >
                          {call.onomatopoeia}
                        </span>
                      </div>
                      <span className="text-xs text-[#6C5742] leading-snug line-clamp-2">
                        {callExplanation(creature, call, settings.language)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. LIVE TALK & CONVERSATION TRAY */}
          {openTray === 'talk' && (
            <div className="pointer-events-auto hud-glass animate-pop-in rounded-[26px] p-3.5 shadow-xl max-h-full overflow-y-auto">
              <div className="flex items-start justify-between gap-2 mb-2 px-0.5">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#2C2116] leading-tight">
                    {isHi ? `${displayName} से लाइव बात करें!` : `Live Talk with ${displayName}!`}
                  </h2>
                  <p className="text-[11px] font-bold text-amber-800 leading-snug">
                    {isHi
                      ? 'कुछ भी बोलो — दोस्त दोहराकर अपनी आवाज़ में जवाब देगा!'
                      : 'Speak or type a sentence — repeats + replies in its own voice!'}
                  </p>
                </div>
                <button
                  id="btn-close-tray"
                  onClick={() => setOpenTray('none')}
                  className="w-8 h-8 rounded-full bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              {/* Status + Live Repeat+Reply toggle pill */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5">
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    voiceState === 'listening'
                      ? 'bg-rose-500 text-white'
                      : voiceState === 'speaking'
                        ? 'bg-emerald-500 text-white'
                        : voiceState === 'processing'
                          ? 'bg-sky-500 text-white'
                          : voiceState === 'armed'
                            ? 'bg-amber-400 text-[#2C2116]'
                            : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {voiceState === 'listening'
                    ? isHi
                      ? 'सुन रहा है...'
                      : 'Listening...'
                    : voiceState === 'speaking'
                      ? isHi
                        ? 'बोल रहा है!'
                        : 'Talking Back!'
                      : voiceState === 'processing'
                        ? isHi
                          ? 'सोच रहा है...'
                          : 'Thinking...'
                        : voiceState === 'armed'
                          ? isHi
                            ? 'ऑटो-माइक चालू'
                            : 'Auto-Listen ON'
                          : voiceState === 'unavailable'
                            ? isHi
                              ? 'लिखें या टैप करें'
                              : 'Type or Tap Below'
                            : settings.micMode === 'hold'
                              ? isHi
                                ? 'माइक दबाकर बोलें'
                                : 'Hold Mic to Speak'
                              : isHi
                                ? 'बात करने के लिए तैयार'
                                : 'Ready for Live Talk'}
                </span>

                <button
                  id="btn-live-reply-toggle"
                  onClick={() => {
                    animalSoundSynth.playPop(600);
                    onToggleLiveChat();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition-colors ${
                    settings.liveChatEnabled
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      : 'bg-white text-stone-600 border-stone-200'
                  }`}
                >
                  {settings.liveChatEnabled
                    ? isHi
                      ? 'जवाब जोड़ें: ON'
                      : 'Add Reply: ON'
                    : isHi
                      ? 'केवल दोहराएँ'
                      : 'Repeat Only'}
                </button>
              </div>

              {micErrorReason && (
                <div className="mb-2.5 rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-2 text-[11px] font-semibold text-amber-950 flex flex-col gap-1.5">
                  <p className="leading-snug">
                    {micErrorReason === 'iframe-blocked'
                      ? isHi
                        ? 'यह प्रिव्यू फ़्रेम माइक की अनुमति नहीं देता। सीधे बोलने के लिए ऊपर "Open in New Tab" से पूरे ब्राउज़र टैब में खोलें।'
                        : 'This embedded preview blocks the microphone. Open Chota Jungle in a full browser tab (HTTPS) to talk directly!'
                      : micErrorReason === 'permission-denied'
                        ? isHi
                          ? 'ब्राउज़र एड्रेस बार में लॉक/सेटिंग्स आइकन दबाएँ → Microphone → Allow चुनें → फिर Retry दबाएँ।'
                          : 'Click the lock/tune icon in your browser address bar → set Microphone to Allow → then tap Retry Mic.'
                        : micErrorReason === 'no-device'
                          ? isHi
                            ? 'कोई माइक्रोफ़ोन नहीं मिला। आप नीचे लिखकर या बटन दबाकर बात कर सकते हैं।'
                            : 'No microphone was detected on this device. You can still type or tap Quick Talk below!'
                          : isHi
                            ? 'माइक शुरू नहीं हो सका। अनुमति देकर फिर कोशिश करें।'
                            : 'Could not access microphone. Check browser mic permissions and try again.'}
                  </p>
                  <button
                    id="btn-retry-mic"
                    type="button"
                    onClick={() => void handleAutoMicToggle()}
                    className="self-start px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-500 text-[#2C2116] font-display font-bold text-xs cursor-pointer"
                  >
                    {isHi ? 'माइक फिर से कोशिश करें' : 'Retry Mic'}
                  </button>
                </div>
              )}

              {/* Type-a-Sentence Live Chat Bar (works on every laptop/browser even without mic!) */}
              <form onSubmit={handleSendChatSentence} className="flex items-center gap-1.5 mb-2.5">
                <input
                  id="input-live-sentence"
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    isHi ? 'कोई वाक्य लिखें (जैसे: नमस्ते!)' : 'Say or type: "Hello! Let\'s play!"'
                  }
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border-2 border-amber-200 focus:border-amber-400 focus:outline-none text-xs sm:text-sm font-semibold text-[#2C2116] placeholder:text-[#9A846B]"
                />
                <button
                  id="btn-send-sentence"
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 text-white font-display font-bold text-xs sm:text-sm shadow-xs active:scale-95 cursor-pointer shrink-0"
                >
                  {isHi ? 'बोलो!' : 'Say!'}
                </button>
              </form>

              {/* Quick Talk Bubbles in active language */}
              <div className="grid grid-cols-2 gap-1.5">
                {displayPhrases.map((phrase, idx) => (
                  <button
                    key={phrase}
                    id={`btn-quick-phrase-${idx}`}
                    onClick={() => handleQuickPhrase(phrase)}
                    className="px-2.5 py-2 rounded-xl bg-white hover:bg-amber-50 border-2 border-amber-200 font-display text-xs sm:text-sm font-semibold text-[#2C2116] leading-tight transition-transform active:scale-95 cursor-pointer text-left"
                  >
                    “{phrase}”
                  </button>
                ))}
              </div>

              {isHi && !animalSoundSynth.hasVoice('hi') && (
                <p className="mt-2 text-[10px] font-semibold text-amber-900 bg-amber-50/90 rounded-xl px-2.5 py-1.5 border border-amber-200">
                  हिंदी टेक्स्ट और जानवरों की असली आवाज़ें चालू हैं (बोलती हिंदी के लिए ब्राउज़र में Hindi voice इंस्टॉल होनी चाहिए)।
                </p>
              )}
            </div>
          )}

          {/* 4. DISCOVER EDUCATIONAL FACTS TRAY */}
          {openTray === 'discover' && (
            <div className="pointer-events-auto hud-glass animate-pop-in rounded-[26px] p-3.5 shadow-xl max-h-full overflow-y-auto">
              <div className="flex items-center justify-between mb-2.5 px-1">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#2C2116] leading-tight">
                    {isHi ? `${displayName} के बारे में जानो!` : `Discover ${displayName}!`}
                  </h2>
                  <p className="text-[11px] font-bold text-emerald-700">
                    {habitatLabel(creature, settings.language)}
                  </p>
                </div>
                <button
                  id="btn-close-tray"
                  onClick={() => setOpenTray('none')}
                  className="w-8 h-8 rounded-full bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0">
                {displayFacts.map(({ fact, title, text }) => (
                  <div
                    key={fact.category}
                    className="min-w-[220px] sm:min-w-0 bg-white rounded-2xl p-3 border-2 border-amber-100 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span
                        className="inline-block px-2.5 py-0.5 rounded-full text-white font-display text-[11px] font-bold mb-1"
                        style={{ backgroundColor: fact.badgeColor }}
                      >
                        {title}
                      </span>
                      <p className="text-xs font-semibold text-[#3F3021] leading-relaxed">{text}</p>
                    </div>
                    <button
                      onClick={() =>
                        animalSoundSynth.speak(`${title}. ${text}`, {
                          lang: settings.language,
                          pitch: 1.08,
                          rate: 0.95,
                        })
                      }
                      className="self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 font-display text-[11px] font-bold cursor-pointer"
                    >
                      <SpeakerIcon className="w-3.5 h-3.5" />
                      <span>{isHi ? 'सुनाओ' : 'Read to Me'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* FLOATING TALKING-TOM / TALKING-CACTUS DIRECT VOICE WIDGET (Centered above lifted dock on phones, bottom-left on tablets/laptops) */}
      <div
        className={`pointer-events-none absolute inset-x-0 sm:inset-x-auto sm:left-3 md:left-4 bottom-[136px] sm:bottom-[142px] z-20 flex justify-center sm:justify-start px-2 sm:px-0 transition-opacity duration-200 ${
          drawerOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="pointer-events-auto hud-glass rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 flex items-center gap-1.5 sm:gap-2 shadow-md border border-white/80 max-w-full">
          <button
            id="btn-direct-talk-pill"
            onClick={handleAutoMicToggle}
            className={`flex items-center gap-1.5 sm:gap-2 rounded-full px-2.5 py-1 font-display text-[11px] sm:text-sm font-bold transition-all cursor-pointer ${
              voiceState === 'listening'
                ? 'bg-rose-500 text-white shadow-sm'
                : voiceState === 'speaking'
                  ? 'bg-amber-400 text-[#2C2116]'
                  : autoMicActive
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 hover:bg-rose-600 text-white'
            }`}
          >
            {/* 5-bar Live Mic Equalizer */}
            <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
              {[0.45, 0.8, 1.0, 0.72, 0.5].map((mult, idx) => {
                const barH =
                  voiceState === 'listening' || autoMicActive
                    ? Math.max(22, Math.min(100, Math.round(18 + micLevel * mult * 95)))
                    : 26;
                return (
                  <span
                    key={idx}
                    className="w-[3px] rounded-full bg-current transition-all duration-75"
                    style={{ height: `${barH}%` }}
                  />
                );
              })}
            </span>
            <span className="whitespace-nowrap">
              {voiceState === 'listening'
                ? isHi
                  ? 'सुन रहा है • दोहराएँ!'
                  : 'Hearing you • Repeat!'
                : voiceState === 'speaking'
                  ? isHi
                    ? 'दोहरा रहा है!'
                    : 'Repeating You!'
                  : autoMicActive
                    ? isHi
                      ? 'बोलिए — सुन रहा है'
                      : 'Listening — Speak!'
                    : isHi
                      ? 'सीधे बात करें'
                      : 'Tap & Talk'}
            </span>
          </button>

          <button
            id="btn-stage-reply-mode"
            onClick={() => {
              animalSoundSynth.playPop(600);
              onToggleLiveChat();
            }}
            title={
              settings.liveChatEnabled
                ? 'Mode: Repeats your voice + adds a smart reply'
                : 'Mode: Instant Talking-Tom / Cactus repeat'
            }
            className={`px-2 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition-colors shrink-0 ${
              settings.liveChatEnabled
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-amber-100/90 text-amber-900'
            }`}
          >
            {settings.liveChatEnabled
              ? isHi
                ? '+जवाब'
                : '+Reply'
              : isHi
                ? 'दोहराएँ'
                : 'Echo'}
          </button>

          <button
            id="btn-open-chat"
            onClick={() => toggleTray('talk')}
            title={isHi ? 'लिखें या बटन से बोलें' : 'Type or Quick Talk Bubbles'}
            className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition-colors shrink-0 ${
              openTray === 'talk'
                ? 'bg-sky-500 text-white'
                : 'bg-white/90 text-[#4A3826] hover:bg-amber-50'
            }`}
          >
            {isHi ? 'चैट' : 'Chat'}
          </button>
        </div>
      </div>

      {/* BOTTOM TACTILE KID CONTROL DOCK (Raised cleanly above host corner badges like Netlify on all screens!) */}
      <div className="pointer-events-none absolute bottom-[62px] sm:bottom-[58px] inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] px-2 sm:px-3 flex justify-center">
        <div className="pointer-events-auto hud-glass rounded-[24px] sm:rounded-[28px] px-1.5 sm:px-3 py-1.5 sm:py-2 grid grid-cols-6 sm:flex items-center gap-1 sm:gap-2.5 w-full max-w-[440px] sm:w-auto sm:max-w-full">
          {/* 1. DIRECT TALKING-TOM / TALKING-CACTUS MIC BUTTON */}
          <div className="relative flex items-center justify-center">
            {(voiceState === 'listening' || autoMicActive) && (
              <span
                className="pointer-events-none absolute inset-0 rounded-[18px] sm:rounded-[22px] bg-rose-400/50 animate-pulse-ring"
                style={{ transform: `scale(${1 + micLevel * 0.48})` }}
              />
            )}
            {settings.micMode === 'auto' ? (
              <button
                id="btn-talk-mic"
                onClick={handleAutoMicToggle}
                className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
                  voiceState === 'listening'
                    ? 'bg-rose-500 text-white ring-2 sm:ring-4 ring-rose-200'
                    : autoMicActive
                      ? 'bg-emerald-500 text-white ring-2 sm:ring-4 ring-emerald-200'
                      : 'bg-gradient-to-b from-rose-400 to-rose-500 text-white'
                }`}
              >
                <MicIcon className="w-5 h-5 sm:w-7 sm:h-7" />
                <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">
                  {voiceState === 'listening'
                    ? isHi
                      ? 'दोहराएँ!'
                      : 'Repeat!'
                    : autoMicActive
                      ? isHi
                        ? 'माइक'
                        : 'Mic ON'
                      : isHi
                        ? 'बात'
                        : 'Talk!'}
                </span>
              </button>
            ) : (
              <button
                id="btn-talk-mic"
                onPointerDown={handleHoldMicStart}
                onPointerUp={handleHoldMicEnd}
                onPointerLeave={handleHoldMicEnd}
                onPointerCancel={handleHoldMicEnd}
                className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
                  voiceState === 'listening'
                    ? 'bg-rose-600 text-white scale-105 ring-2 sm:ring-4 ring-rose-200'
                    : 'bg-gradient-to-b from-rose-400 to-rose-500 text-white'
                }`}
              >
                <MicIcon className="w-5 h-5 sm:w-7 sm:h-7" />
                <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">
                  {voiceState === 'listening'
                    ? isHi
                      ? 'छोड़ें!'
                      : 'Release!'
                    : isHi
                      ? 'दबाएँ'
                      : 'Hold'}
                </span>
              </button>
            )}
          </div>

          {/* 2. FEED BUTTON */}
          <button
            id="btn-open-feed"
            onClick={() => toggleTray('feed')}
            className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
              openTray === 'feed'
                ? 'bg-amber-500 text-white ring-2 sm:ring-4 ring-amber-200'
                : 'bg-gradient-to-b from-amber-300 to-amber-400 text-[#2C2116]'
            }`}
          >
            <FeedBowlIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">{isHi ? 'खिलाएँ' : 'Feed'}</span>
          </button>

          {/* 3. HOW I SOUND (SOUND LAB) BUTTON */}
          <button
            id="btn-open-sounds"
            onClick={() => toggleTray('sounds')}
            className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
              openTray === 'sounds'
                ? 'bg-sky-600 text-white ring-2 sm:ring-4 ring-sky-200'
                : 'bg-gradient-to-b from-sky-400 to-sky-500 text-white'
            }`}
          >
            <SpeakerIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">{isHi ? 'आवाज़' : 'Sounds'}</span>
          </button>

          {/* 4. SIGNATURE HABITAT ACTIVITY BUTTON */}
          <button
            id="btn-signature-activity"
            onClick={handleSignatureActivity}
            className="btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 text-white"
            style={{ backgroundColor: creature.activity.color }}
          >
            <SparkleWandIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap truncate max-w-full">
              {isHi ? 'खेलें!' : creature.activity.shortLabel}
            </span>
          </button>

          {/* 5. DANCE PARTY BUTTON */}
          <button
            id="btn-toggle-dance"
            onClick={handleToggleDance}
            className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
              isDancing
                ? 'bg-fuchsia-600 text-white ring-2 sm:ring-4 ring-fuchsia-300'
                : 'bg-gradient-to-b from-emerald-400 to-emerald-500 text-white'
            }`}
          >
            <MusicNoteIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">
              {isDancing ? (isHi ? 'रुकें' : 'Stop') : isHi ? 'नाचें' : 'Dance'}
            </span>
          </button>

          {/* 6. COZY SLEEP / WAKE BUTTON */}
          <button
            id="btn-toggle-sleep"
            onClick={handleToggleSleep}
            className={`btn-icon-round w-full sm:w-auto px-1 sm:px-4 py-1 sm:py-2 ${
              isSleeping
                ? 'bg-indigo-600 text-white ring-2 sm:ring-4 ring-indigo-300'
                : 'bg-gradient-to-b from-indigo-400 to-indigo-500 text-white'
            }`}
          >
            <MoonSleepIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-xs mt-0.5 whitespace-nowrap">
              {isSleeping ? (isHi ? 'जागें' : 'Wake') : isHi ? 'सोएँ' : 'Nap'}
            </span>
          </button>
        </div>
      </div>

      {/* PHOTO POSTCARD MODAL */}
      {snapshotUrl && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] rounded-[32px] p-5 max-w-lg w-full shadow-2xl border-4 border-amber-300 animate-pop-in">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-2xl font-bold text-[#2C2116]">
                {isHi ? 'छोटा जंगल पोस्टकार्ड!' : 'Chota Jungle Postcard!'}
              </h2>
              <button
                onClick={() => setSnapshotUrl(null)}
                className="w-10 h-10 rounded-full bg-amber-100 font-bold text-amber-900 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden border-4 border-white shadow-md bg-sky-100">
              <img
                src={snapshotUrl}
                alt={`${creature.name} in ${creature.habitatName}`}
                className="w-full h-auto block"
              />
            </div>
            <p className="font-display text-center text-base font-semibold text-amber-800 mt-3">
              {displayName} ({isHi ? creatureSpecies(creature, 'hi') : creature.hindiName}) —{' '}
              {habitatLabel(creature, settings.language)}
            </p>
            <div className="flex justify-center gap-3 mt-4">
              <button
                id="btn-download-postcard"
                onClick={handleDownloadSnapshot}
                className="btn-tactile px-6 py-2 bg-emerald-500 text-white text-base"
              >
                {isHi ? 'फोटो सेव करें (PNG)' : 'Save PNG Photo'}
              </button>
              <button
                onClick={() => setSnapshotUrl(null)}
                className="btn-tactile px-6 py-2 bg-amber-200 text-[#2C2116] text-base"
              >
                {isHi ? 'वापस खेलें' : 'Back to Play'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
