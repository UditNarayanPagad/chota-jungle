import { useCallback, useEffect, useState } from 'react';
import { animalSoundSynth } from './audio/animalSoundSynth';
import {
  ParentSettingsModal,
  type ParentSettingsState,
} from './components/ParentSettingsModal';
import { PlayStage } from './components/PlayStage';
import { SelectionPage } from './components/SelectionPage';
import {
  DEFAULT_PROGRESS,
  loadRangerProgress,
  saveRangerProgress,
  type CreatureId,
  type RangerProgress,
} from './data/creatures';

const INITIAL_SETTINGS: ParentSettingsState = {
  graphicsQuality: 'high',
  micMode: 'auto',
  language: 'en',
  liveChatEnabled: false,
  mixAnimalSound: true,
  narrationEnabled: false,
  volume: 0.85,
  muted: false,
  playTimerMinutes: 0,
};

export function App() {
  const [selectedCreature, setSelectedCreature] = useState<CreatureId | null>(null);
  const [settings, setSettings] = useState<ParentSettingsState>(INITIAL_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [progress, setProgress] = useState<RangerProgress>(() => loadRangerProgress());
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [timerEnded, setTimerEnded] = useState(false);

  // Sync audio volume & mute to Web Audio synthesizer
  useEffect(() => {
    animalSoundSynth.setVolume(settings.volume);
    animalSoundSynth.setMuted(settings.muted);
  }, [settings.volume, settings.muted]);

  // Optional Play Timer countdown
  useEffect(() => {
    if (settings.playTimerMinutes <= 0) {
      setRemainingSeconds(null);
      setTimerEnded(false);
      return;
    }
    setRemainingSeconds(settings.playTimerMinutes * 60);
    setTimerEnded(false);
  }, [settings.playTimerMinutes]);

  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setTimerEnded(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [remainingSeconds]);

  const handleEarnProgress = useCallback(
    (kind: 'feed' | 'talk' | 'call' | 'dance' | 'discover', detail?: string) => {
      if (!selectedCreature) return;
      setProgress((prev) => {
        const next: RangerProgress = {
          stars: prev.stars,
          fedCreatures: [...prev.fedCreatures],
          talkedCreatures: [...prev.talkedCreatures],
          heardCalls: [...prev.heardCalls],
          dancedCreatures: [...prev.dancedCreatures],
          discoveredFacts: [...prev.discoveredFacts],
        };

        let earnedNew = false;
        if (kind === 'feed') {
          if (!next.fedCreatures.includes(selectedCreature)) {
            next.fedCreatures.push(selectedCreature);
            next.stars += 2;
            earnedNew = true;
          } else {
            next.stars += 1;
          }
        } else if (kind === 'talk') {
          if (!next.talkedCreatures.includes(selectedCreature)) {
            next.talkedCreatures.push(selectedCreature);
            next.stars += 2;
            earnedNew = true;
          } else {
            next.stars += 1;
          }
        } else if (kind === 'call' && detail && !next.heardCalls.includes(detail)) {
          next.heardCalls.push(detail);
          next.stars += 1;
          earnedNew = true;
        } else if (kind === 'dance' && !next.dancedCreatures.includes(selectedCreature)) {
          next.dancedCreatures.push(selectedCreature);
          next.stars += 1;
          earnedNew = true;
        } else if (kind === 'discover' && !next.discoveredFacts.includes(selectedCreature)) {
          next.discoveredFacts.push(selectedCreature);
          next.stars += 2;
          earnedNew = true;
        }

        if (earnedNew) {
          animalSoundSynth.playStarChime();
        }
        saveRangerProgress(next);
        return next;
      });
    },
    [selectedCreature]
  );

  const handleResetProgress = () => {
    const fresh = { ...DEFAULT_PROGRESS };
    setProgress(fresh);
    saveRangerProgress(fresh);
  };

  return (
    <div className="w-full h-full">
      {selectedCreature === null ? (
        <SelectionPage
          progress={progress}
          language={settings.language}
          onToggleLanguage={() =>
            setSettings((s) => ({ ...s, language: s.language === 'en' ? 'hi' : 'en' }))
          }
          onSelectCreature={(id) => setSelectedCreature(id)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <PlayStage
          creatureId={selectedCreature}
          settings={settings}
          progress={progress}
          onToggleLanguage={() =>
            setSettings((s) => ({ ...s, language: s.language === 'en' ? 'hi' : 'en' }))
          }
          onToggleLiveChat={() =>
            setSettings((s) => ({ ...s, liveChatEnabled: !s.liveChatEnabled }))
          }
          onBackToSelection={() => setSelectedCreature(null)}
          onOpenParentSettings={() => setSettingsOpen(true)}
          onEarnProgress={handleEarnProgress}
        />
      )}

      <ParentSettingsModal
        open={settingsOpen}
        settings={settings}
        remainingSeconds={remainingSeconds}
        onChange={setSettings}
        onResetProgress={handleResetProgress}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Cozy Gentle Play Timer Bedtime Notice */}
      {timerEnded && (
        <div className="fixed inset-0 z-50 bg-indigo-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] rounded-[32px] p-7 max-w-md w-full text-center shadow-2xl border-4 border-amber-300 animate-pop-in">
            <h2 className="font-display text-3xl font-bold text-[#2C2116] mb-2">
              Time for a Jungle Nap!
            </h2>
            <p className="font-semibold text-[#5C4630] mb-5">
              All the animals and birds in Chota Jungle are getting sleepy. See you again soon, Junior Ranger!
            </p>
            <button
              onClick={() => {
                setTimerEnded(false);
                setSettings((s) => ({ ...s, playTimerMinutes: 0 }));
              }}
              className="btn-tactile px-6 py-2 bg-amber-400 text-[#2C2116] text-base"
            >
              Parents: Add More Play Time
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
