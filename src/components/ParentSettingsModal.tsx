import React from 'react';
import { animalSoundSynth } from '../audio/animalSoundSynth';
import type { GraphicsQuality, MicMode } from '../data/creatures';
import type { Language } from '../data/hindi';

export interface ParentSettingsState {
  graphicsQuality: GraphicsQuality;
  micMode: MicMode;
  language: Language;
  liveChatEnabled: boolean;
  mixAnimalSound: boolean;
  narrationEnabled: boolean;
  volume: number;
  muted: boolean;
  playTimerMinutes: number; // 0 = off
}

interface ParentSettingsModalProps {
  open: boolean;
  settings: ParentSettingsState;
  remainingSeconds: number | null;
  onChange: (next: ParentSettingsState) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const ParentSettingsModal: React.FC<ParentSettingsModalProps> = ({
  open,
  settings,
  remainingSeconds,
  onChange,
  onResetProgress,
  onClose,
}) => {
  if (!open) return null;

  const update = <K extends keyof ParentSettingsState>(key: K, value: ParentSettingsState[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-settings-title"
        className="bg-[#FFFDF7] rounded-[30px] p-6 max-w-lg w-full shadow-2xl border-2 border-amber-200 max-h-[90vh] overflow-y-auto animate-pop-in"
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 id="parent-settings-title" className="font-display text-2xl font-bold text-[#2C2116]">
              Parents Settings
            </h2>
            <p className="text-xs font-bold text-[#6C5742]">
              Customize 3D graphics, microphone mode, and safe audio controls
            </p>
          </div>
          <button
            id="btn-close-parent-settings"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-5">
          {/* 1. Graphics Preset Switcher */}
          <div>
            <label className="block font-display text-sm font-bold text-[#2C2116] mb-2">
              3D Graphics Quality
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'high', title: 'High / Ultra', sub: '2048px Shadows' },
                  { id: 'balanced', title: 'Balanced', sub: '1024px Smooth' },
                  { id: 'eco', title: 'Eco Battery', sub: '512px Light' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  id={`btn-quality-${opt.id}`}
                  onClick={() => update('graphicsQuality', opt.id)}
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    settings.graphicsQuality === opt.id
                      ? 'bg-amber-100 border-amber-500 text-[#2C2116]'
                      : 'bg-white border-amber-200 text-[#5C4630]'
                  }`}
                >
                  <div className="font-display font-bold text-sm">{opt.title}</div>
                  <div className="text-[11px] font-semibold opacity-75">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Microphone Mode */}
          <div>
            <label className="block font-display text-sm font-bold text-[#2C2116] mb-2">
              Talking-Tom Microphone Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-micmode-auto"
                onClick={() => update('micMode', 'auto')}
                className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                  settings.micMode === 'auto'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                    : 'bg-white border-amber-200 text-[#5C4630]'
                }`}
              >
                <div className="font-display font-bold text-sm">Auto-Listen (Default)</div>
                <div className="text-[11px] font-semibold opacity-75">
                  Listens automatically &amp; replies after pause
                </div>
              </button>
              <button
                id="btn-micmode-hold"
                onClick={() => update('micMode', 'hold')}
                className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                  settings.micMode === 'hold'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                    : 'bg-white border-amber-200 text-[#5C4630]'
                }`}
              >
                <div className="font-display font-bold text-sm">Hold-to-Talk</div>
                <div className="text-[11px] font-semibold opacity-75">
                  Best for lively or noisy rooms
                </div>
              </button>
            </div>
          </div>

          {/* 2b. Voice & Text Language (English / Hindi) */}
          <div>
            <label className="block font-display text-sm font-bold text-[#2C2116] mb-2">
              Voice &amp; Story Language (English / हिंदी)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-lang-en"
                onClick={() => update('language', 'en')}
                className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                  settings.language === 'en'
                    ? 'bg-amber-100 border-amber-500 text-[#2C2116]'
                    : 'bg-white border-amber-200 text-[#5C4630]'
                }`}
              >
                <div className="font-display font-bold text-sm">English (India)</div>
                <div className="text-[11px] font-semibold opacity-75">
                  English speech, facts &amp; replies
                </div>
              </button>
              <button
                id="btn-lang-hi"
                onClick={() => update('language', 'hi')}
                className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                  settings.language === 'hi'
                    ? 'bg-amber-100 border-amber-500 text-[#2C2116]'
                    : 'bg-white border-amber-200 text-[#5C4630]'
                }`}
              >
                <div className="font-display font-bold text-sm">हिंदी (Hindi)</div>
                <div className="text-[11px] font-semibold opacity-75">
                  हिंदी आवाज़, बातें और कहानियाँ
                </div>
              </button>
            </div>
            {settings.language === 'hi' && !animalSoundSynth.hasVoice('hi') && (
              <p className="mt-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-1.5 border border-amber-200">
                Note: This browser does not have an installed Hindi speech voice yet—Hindi bubbles and authentic animal sounds will still play cleanly.
              </p>
            )}
          </div>

          {/* 3. Live Chat, Mix Animal Sound & Read-Aloud Narration Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              id="btn-toggle-live-chat"
              onClick={() => update('liveChatEnabled', !settings.liveChatEnabled)}
              className="flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-amber-200 cursor-pointer"
            >
              <div className="text-left pr-2">
                <div className="font-display font-bold text-sm text-[#2C2116]">Live Reply</div>
                <div className="text-[11px] font-semibold text-[#6C5742]">Repeat + add reply</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                  settings.liveChatEnabled ? 'bg-emerald-500 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {settings.liveChatEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              id="btn-toggle-mix-animal"
              onClick={() => update('mixAnimalSound', !settings.mixAnimalSound)}
              className="flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-amber-200 cursor-pointer"
            >
              <div className="text-left pr-2">
                <div className="font-display font-bold text-sm text-[#2C2116]">Animal Call</div>
                <div className="text-[11px] font-semibold text-[#6C5742]">Mix Bhow/Chirp</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                  settings.mixAnimalSound ? 'bg-emerald-500 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {settings.mixAnimalSound ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              id="btn-toggle-narration"
              onClick={() => update('narrationEnabled', !settings.narrationEnabled)}
              className="flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-amber-200 cursor-pointer"
            >
              <div className="text-left pr-2">
                <div className="font-display font-bold text-sm text-[#2C2116]">Narration</div>
                <div className="text-[11px] font-semibold text-[#6C5742]">Read food aloud</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                  settings.narrationEnabled ? 'bg-emerald-500 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {settings.narrationEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* 4. Kid-Safe Volume Control */}
          <div className="p-3.5 rounded-2xl bg-white border-2 border-amber-200">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-sm text-[#2C2116]">
                Safe Volume ({Math.round(settings.volume * 100)}%)
              </span>
              <button
                onClick={() => update('muted', !settings.muted)}
                className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                  settings.muted ? 'bg-rose-500 text-white' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {settings.muted ? 'Muted' : 'Sound ON'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => update('volume', parseFloat(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* 5. Optional Play Timer */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-display text-sm font-bold text-[#2C2116]">
                Optional Play Timer
              </label>
              {remainingSeconds !== null && remainingSeconds > 0 && (
                <span className="text-xs font-extrabold text-amber-800">
                  {Math.floor(remainingSeconds / 60)}m {remainingSeconds % 60}s left
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[0, 10, 20, 30].map((mins) => (
                <button
                  key={mins}
                  onClick={() => update('playTimerMinutes', mins)}
                  className={`py-2 rounded-xl border-2 font-display text-sm font-bold cursor-pointer ${
                    settings.playTimerMinutes === mins
                      ? 'bg-sky-100 border-sky-500 text-sky-950'
                      : 'bg-white border-amber-200 text-[#5C4630]'
                  }`}
                >
                  {mins === 0 ? 'Off' : `${mins} min`}
                </button>
              ))}
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-3 border-t border-amber-200">
            <button
              onClick={onResetProgress}
              className="text-xs font-extrabold text-rose-600 hover:underline cursor-pointer"
            >
              Reset Ranger Stars
            </button>
            <button
              onClick={onClose}
              className="btn-tactile px-6 py-2 bg-amber-400 text-[#2C2116] text-base"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
