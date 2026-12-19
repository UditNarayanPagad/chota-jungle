import React, { useEffect, useState } from 'react';
import { animalSoundSynth } from '../audio/animalSoundSynth';
import {
  CREATURES,
  type CreatureCategory,
  type CreatureConfig,
  type CreatureId,
  type RangerProgress,
} from '../data/creatures';
import {
  creatureDisplayName,
  creatureSpecies,
  greetingFor,
  habitatLabel,
  type Language,
} from '../data/hindi';
import { renderCreaturePortraits } from '../three/previewRenderer';
import { SpeakerIcon, StarBadgeIcon } from './CreatureIcons';

interface SelectionPageProps {
  progress: RangerProgress;
  language: Language;
  onToggleLanguage: () => void;
  onSelectCreature: (id: CreatureId) => void;
  onOpenSettings: () => void;
}

type FilterOption = 'all' | CreatureCategory;

export const SelectionPage: React.FC<SelectionPageProps> = ({
  progress,
  language,
  onToggleLanguage,
  onSelectCreature,
  onOpenSettings,
}) => {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [portraits, setPortraits] = useState<Partial<Record<CreatureId, string>>>({});
  const [playingCardId, setPlayingCardId] = useState<CreatureId | null>(null);

  const isHi = language === 'hi';

  useEffect(() => {
    let active = true;
    void renderCreaturePortraits()
      .then((rendered) => {
        if (active) setPortraits(rendered);
      })
      .catch(() => {
        // Fallback smoothly if WebGL preview unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredCreatures = CREATURES.filter((c) =>
    filter === 'all' ? true : c.category === filter
  );

  const handleHearVoice = (e: React.MouseEvent, creature: CreatureConfig) => {
    e.stopPropagation();
    animalSoundSynth.ensureContext();
    animalSoundSynth.playAnimalCall(creature.calls[0].id, 0.95);
    // Also greet softly in the active language so kids hear Hindi / English voices right on the gallery!
    window.setTimeout(() => {
      const shortHello = isHi
        ? `नमस्ते! मैं ${creatureDisplayName(creature, 'hi')} हूँ!`
        : `Namaste! I am ${creature.name}!`;
      animalSoundSynth.speak(shortHello, {
        lang: language,
        pitch: creature.voiceProfile.speechPitch,
        rate: creature.voiceProfile.speechRate,
      });
    }, 360);
    setPlayingCardId(creature.id);
    window.setTimeout(() => {
      setPlayingCardId((prev) => (prev === creature.id ? null : prev));
    }, 1500);
  };

  return (
    <div className="min-h-[100dvh] w-full storybook-bg flex flex-col">
      {/* HEADER */}
      <header className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 safe-top pt-4 sm:pt-6 pb-3 sm:pb-4 flex flex-col gap-3.5 sm:gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg flex items-center justify-center border-2 border-white shrink-0">
              <svg viewBox="0 0 36 36" className="w-7 h-7 sm:w-9 sm:h-9">
                <circle cx="18" cy="18" r="14" fill="#FEF08A" opacity="0.35" />
                <path d="M18 6c-6 4-10 10-8 17 2 5 7 7 8 7s6-2 8-7c2-7-2-13-8-17z" fill="#15803D" />
                <path d="M18 10v19M18 17l-4-3M18 22l5-3" stroke="#FEF9C3" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#2C2116] leading-tight truncate">
                {isHi ? 'छोटा जंगल — Chota Jungle' : 'Chota Jungle'}
              </h1>
              <p className="font-display text-xs sm:text-base font-semibold text-amber-800 leading-snug">
                {isHi
                  ? 'भारतीय जानवर और पक्षी दोस्त — बात करने और खेलने के लिए दोस्त चुनें!'
                  : 'Indian Animal & Bird Friends — Choose a friend to talk & play!'}
              </p>
            </div>
          </div>

          {/* Language Toggle, Ranger Badge & Parents Button */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <button
              id="btn-home-lang"
              onClick={() => {
                animalSoundSynth.playPop(580);
                onToggleLanguage();
              }}
              title="Switch English / Hindi Voices"
              className="btn-tactile px-3.5 sm:px-4 py-1.5 sm:py-2 bg-white text-[#2C2116] border-2 border-amber-300 text-xs sm:text-sm font-extrabold"
            >
              <span className={!isHi ? 'text-orange-600' : 'opacity-50'}>EN</span>
              <span className="opacity-40">/</span>
              <span className={isHi ? 'text-orange-600' : 'opacity-65'}>हिंदी</span>
            </button>

            <div className="hud-glass rounded-full px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2">
              <StarBadgeIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              <div>
                <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-amber-800 leading-none">
                  {isHi ? 'जूनियर रेंजर' : 'Junior Ranger'}
                </div>
                <div className="font-display text-sm sm:text-base font-bold text-[#2C2116] leading-tight">
                  {progress.stars} {isHi ? 'सितारे' : 'Stars'}
                </div>
              </div>
            </div>

            <button
              id="btn-home-settings"
              onClick={() => {
                animalSoundSynth.playPop(500);
                onOpenSettings();
              }}
              className="rounded-full px-3 sm:px-3.5 py-2 bg-white/85 hover:bg-white text-xs font-extrabold text-[#6C5742] border border-amber-900/15 shadow-sm cursor-pointer"
            >
              {isHi ? 'माता-पिता' : 'Parents'}
            </button>
          </div>
        </div>

        {/* FILTER PILLS: ALL FRIENDS / ANIMALS / BIRDS */}
        <nav aria-label="Filter Indian friends" className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: isHi ? 'सभी दोस्त' : 'All Friends', count: CREATURES.length },
              {
                id: 'animal',
                label: isHi ? 'जानवर' : 'Animals',
                count: CREATURES.filter((c) => c.category === 'animal').length,
              },
              {
                id: 'bird',
                label: isHi ? 'पक्षी' : 'Birds',
                count: CREATURES.filter((c) => c.category === 'bird').length,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                id={`filter-${tab.id}`}
                onClick={() => {
                  animalSoundSynth.playPop(560);
                  setFilter(tab.id);
                }}
                className={`btn-tactile px-4 sm:px-6 py-1.5 sm:py-2 text-sm sm:text-lg whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-white'
                    : 'bg-white text-[#4A3826] border-2 border-amber-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                    active ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* CREATURE CARDS GRID (1-col phone, 2-col tablet, 3-col desktop) */}
      <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 pb-10 safe-bottom flex-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredCreatures.map((creature) => {
            const portrait = portraits[creature.id];
            const isSpeaking = playingCardId === creature.id;
            const visited =
              progress.fedCreatures.includes(creature.id) ||
              progress.talkedCreatures.includes(creature.id);

            return (
              <article
                key={creature.id}
                id={`card-creature-${creature.id}`}
                onClick={() => {
                  animalSoundSynth.playPop(660);
                  onSelectCreature(creature.id);
                }}
                className={`group relative rounded-[28px] sm:rounded-[32px] bg-gradient-to-br ${creature.cardGradient} p-4 sm:p-5 border-2 border-white shadow-[0_12px_30px_rgba(44,33,22,0.10)] hover:shadow-[0_18px_40px_rgba(44,33,22,0.16)] transition-all duration-200 hover:-translate-y-1.5 cursor-pointer flex flex-col justify-between`}
              >
                {/* Top Habitat & Category Badges */}
                <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                  <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/90 text-xs font-extrabold text-[#4A3826] shadow-xs truncate">
                    {habitatLabel(creature, language)}
                  </span>
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white shrink-0"
                    style={{ backgroundColor: creature.accentColor }}
                  >
                    {creature.category === 'bird'
                      ? isHi
                        ? 'पक्षी'
                        : 'Bird'
                      : isHi
                        ? 'जानवर'
                        : 'Animal'}
                  </span>
                </div>

                {/* Live-Lit 3D Model Portrait Preview */}
                <div className="relative mx-auto w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center my-0.5 sm:my-1">
                  <div
                    className="absolute inset-4 rounded-full opacity-35 blur-xl transition-transform duration-300 group-hover:scale-110"
                    style={{ backgroundColor: creature.secondaryColor }}
                  />
                  {portrait ? (
                    <img
                      src={portrait}
                      alt={`3D ${creature.name} the ${creature.species}`}
                      className={`relative z-10 w-full h-full object-contain drop-shadow-[0_12px_14px_rgba(44,33,22,0.22)] transition-transform duration-300 group-hover:scale-108 ${
                        isSpeaking ? 'scale-110' : 'animate-float-gentle'
                      }`}
                    />
                  ) : (
                    <div className="relative z-10 w-32 h-32 rounded-full bg-white/70 flex items-center justify-center font-display text-xl font-bold text-amber-900">
                      {creatureDisplayName(creature, language)}
                    </div>
                  )}

                  {visited && (
                    <div
                      title="You played with this friend!"
                      className="absolute top-1 right-1 z-20 w-9 h-9 rounded-full bg-white shadow-md flex items-center justify-center"
                    >
                      <StarBadgeIcon className="w-5 h-5" />
                    </div>
                  )}
                </div>

                {/* Name & Tagline */}
                <div className="text-center mb-4">
                  <div className="flex items-baseline justify-center gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2C2116]">
                      {creatureDisplayName(creature, language)}
                    </h2>
                    <span className="font-display text-base font-bold text-amber-800">
                      • {isHi ? creatureSpecies(creature, 'hi') : creature.hindiName}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#5C4630] mt-0.5 line-clamp-2">
                    {isHi ? greetingFor(creature, 'hi') : creature.tagline}
                  </p>
                </div>

                {/* Actions: Hear Voice + Big Play & Talk Button */}
                <div className="flex items-center gap-2.5">
                  <button
                    id={`btn-hear-${creature.id}`}
                    onClick={(e) => handleHearVoice(e, creature)}
                    title={`Hear ${creature.name}'s Voice`}
                    className={`btn-tactile px-4 py-2 text-sm border-2 shrink-0 ${
                      isSpeaking
                        ? 'bg-amber-400 text-[#2C2116] border-white scale-105'
                        : 'bg-white text-[#2C2116] border-amber-200'
                    }`}
                  >
                    <SpeakerIcon className="w-5 h-5" />
                    <span>{isHi ? 'सुनो' : 'Hear'}</span>
                  </button>

                  <button
                    id={`btn-play-${creature.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      animalSoundSynth.playPop(720);
                      onSelectCreature(creature.id);
                    }}
                    className="btn-tactile flex-1 px-5 py-2 text-base sm:text-lg text-white"
                    style={{ backgroundColor: creature.accentColor }}
                  >
                    <span>{isHi ? 'खेलें और बात करें!' : 'Play & Talk!'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
};
