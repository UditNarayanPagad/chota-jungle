export type CreatureId =
  | 'shera'
  | 'gaju'
  | 'raja'
  | 'mayur'
  | 'mitthu'
  | 'chintu';

export type CreatureCategory = 'animal' | 'bird';

export type WeatherMode = 'sunny' | 'sunset' | 'monsoon' | 'night';

export type GraphicsQuality = 'high' | 'balanced' | 'eco';

export type MicMode = 'auto' | 'hold';

export type AnimationState =
  | 'idle'
  | 'listen'
  | 'talk'
  | 'eat'
  | 'pet'
  | 'tickle'
  | 'vocalize'
  | 'dance'
  | 'trick'
  | 'sleep';

export type FoodMeshType =
  | 'roti'
  | 'milk_bowl'
  | 'biscuit_bone'
  | 'sugarcane'
  | 'banana_bunch'
  | 'coconut'
  | 'berry_milk'
  | 'forest_drumstick'
  | 'honey_snack'
  | 'wild_berries'
  | 'golden_corn'
  | 'green_sprouts'
  | 'red_chili'
  | 'pink_guava'
  | 'ripe_mango'
  | 'peanuts';

export interface FoodItem {
  id: string;
  name: string;
  hindiName: string;
  meshType: FoodMeshType;
  accentColor: string;
  crunchStyle: 'crunch' | 'slurp' | 'nibble' | 'chomp';
  reactionText: string;
}

export interface VocalCall {
  id: string;
  label: string;
  onomatopoeia: string;
  explanation: string;
  intensity: number; // 0.5 - 1.2 for animation mouth & wave rings
  durationMs: number;
  color: string;
}

export interface VoiceDSPProfile {
  playbackRate: number;
  formantFreq: number;
  formantQ: number;
  formantGain: number;
  highShelfFreq: number;
  highShelfGain: number;
  lowShelfFreq: number;
  lowShelfGain: number;
  lfoFreq: number; // Hz for growl / warble / shimmer
  lfoDepth: number; // 0 to 0.45
  tagPlacement: 'start' | 'end' | 'both';
  tagCallId: string;
  speechPitch: number; // For Web Speech fallback
  speechRate: number;
  description: string;
}

export interface DiscoveryFact {
  title: string;
  category: 'habitat' | 'food' | 'secret';
  text: string;
  badgeColor: string;
}

export interface CreatureConfig {
  id: CreatureId;
  name: string;
  hindiName: string;
  species: string;
  category: CreatureCategory;
  tagline: string;
  habitatName: string;
  habitatRegion: string;
  cardGradient: string;
  accentColor: string;
  secondaryColor: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    belly: string;
    eye: string;
    nose: string;
  };
  foods: [FoodItem, FoodItem, FoodItem];
  calls: [VocalCall, VocalCall, VocalCall];
  voiceProfile: VoiceDSPProfile;
  activity: {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    color: string;
  };
  facts: [DiscoveryFact, DiscoveryFact, DiscoveryFact];
  quickPhrases: string[];
  cameraTargetY: number;
  cameraDistance: number;
}

export const CREATURES: CreatureConfig[] = [
  {
    id: 'shera',
    name: 'Shera',
    hindiName: 'Indie Puppy',
    species: 'Indian Pariah Dog',
    category: 'animal',
    tagline: 'Playful village courtyard buddy!',
    habitatName: 'Village Courtyard',
    habitatRegion: 'Sunlit Indian Village',
    cardGradient: 'from-amber-100 via-orange-50 to-yellow-100',
    accentColor: '#EA580C',
    secondaryColor: '#F59E0B',
    palette: {
      primary: '#D9823B',
      secondary: '#B45E22',
      accent: '#E11D48',
      belly: '#FDE8C8',
      eye: '#3B2314',
      nose: '#2A1B12',
    },
    foods: [
      {
        id: 'roti',
        name: 'Warm Roti',
        hindiName: 'Garam Roti',
        meshType: 'roti',
        accentColor: '#D97706',
        crunchStyle: 'chomp',
        reactionText: 'Yum! Warm soft roti!',
      },
      {
        id: 'milk_bowl',
        name: 'Milk & Curd',
        hindiName: 'Doodh-Dahi',
        meshType: 'milk_bowl',
        accentColor: '#38BDF8',
        crunchStyle: 'slurp',
        reactionText: 'Slurp-slurp! Cool creamy curd!',
      },
      {
        id: 'biscuit_bone',
        name: 'Crunchy Biscuit',
        hindiName: 'Parle Treat',
        meshType: 'biscuit_bone',
        accentColor: '#B45309',
        crunchStyle: 'crunch',
        reactionText: 'Cronch! My favorite biscuit!',
      },
    ],
    calls: [
      {
        id: 'shera_happy',
        label: 'Happy Bark',
        onomatopoeia: 'Bhow-Bhow!',
        explanation: 'Dogs give quick, bouncy barks with a wagging tail when they are excited to play with you!',
        intensity: 1.0,
        durationMs: 1100,
        color: '#F97316',
      },
      {
        id: 'shera_alert',
        label: 'Alert Guard Bark',
        onomatopoeia: 'WOOF! WOOF!',
        explanation: 'A deeper, strong bark lets the whole courtyard know someone new is visiting!',
        intensity: 1.15,
        durationMs: 1200,
        color: '#DC2626',
      },
      {
        id: 'shera_yip',
        label: 'Puppy Whine & Yip',
        onomatopoeia: 'Yip-Yip~',
        explanation: 'Puppies make soft high yips when they want gentle cuddles or a yummy treat!',
        intensity: 0.75,
        durationMs: 1050,
        color: '#F59E0B',
      },
    ],
    voiceProfile: {
      playbackRate: 1.22,
      formantFreq: 1350,
      formantQ: 2.2,
      formantGain: 6,
      highShelfFreq: 2800,
      highShelfGain: 4,
      lowShelfFreq: 240,
      lowShelfGain: 2,
      lfoFreq: 9,
      lfoDepth: 0.08,
      tagPlacement: 'end',
      tagCallId: 'shera_happy',
      speechPitch: 1.35,
      speechRate: 1.15,
      description: 'Energetic puppy voice with a playful Bhow!',
    },
    activity: {
      id: 'fetch_spin',
      label: 'Fetch & Spin!',
      shortLabel: 'Fetch Ball',
      description: 'Toss the bright ball for Shera to chase, catch, and spin!',
      color: '#EA580C',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'Indian Pariah dogs (Indies) live happily across Indian villages and towns, often napping under cool Neem trees!',
        badgeColor: '#F59E0B',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Shera loves warm homemade rotis, curd-rice, and crunchy dog biscuits shared by kind neighbors.',
        badgeColor: '#EA580C',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'Indies are one of the oldest and smartest dog breeds in the world—they have upright ears that hear footsteps from far away!',
        badgeColor: '#16A34A',
      },
    ],
    quickPhrases: ['Namaste! Bhow-bhow!', "Let's play fetch!", "I'm hungry for roti!", 'Sing a song with me!'],
    cameraTargetY: 0.74,
    cameraDistance: 4.0,
  },
  {
    id: 'gaju',
    name: 'Gaju',
    hindiName: 'Haathi Baby',
    species: 'Baby Indian Elephant',
    category: 'animal',
    tagline: 'Gentle river splasher with a wiggly trunk!',
    habitatName: 'Kaziranga Riverbank',
    habitatRegion: 'Kerala & Assam Rivers',
    cardGradient: 'from-sky-100 via-teal-50 to-emerald-100',
    accentColor: '#0D9488',
    secondaryColor: '#0284C7',
    palette: {
      primary: '#7D8996',
      secondary: '#5B6773',
      accent: '#E89EB5',
      belly: '#9BA6B2',
      eye: '#1F1B18',
      nose: '#6E7A86',
    },
    foods: [
      {
        id: 'sugarcane',
        name: 'Fresh Sugarcane',
        hindiName: 'Meetha Ganna',
        meshType: 'sugarcane',
        accentColor: '#65A30D',
        crunchStyle: 'crunch',
        reactionText: 'Mmmm! Sweet juicy sugarcane!',
      },
      {
        id: 'banana_bunch',
        name: 'Banana Bunch',
        hindiName: 'Pake Kele',
        meshType: 'banana_bunch',
        accentColor: '#EAB308',
        crunchStyle: 'chomp',
        reactionText: 'Yummy sweet yellow bananas!',
      },
      {
        id: 'coconut',
        name: 'Green Coconut',
        hindiName: 'Nariyal',
        meshType: 'coconut',
        accentColor: '#16A34A',
        crunchStyle: 'slurp',
        reactionText: 'Refreshing cool coconut!',
      },
    ],
    calls: [
      {
        id: 'gaju_trumpet',
        label: 'Big Trunk Trumpet',
        onomatopoeia: 'PAAA-ROO!',
        explanation: 'Elephants blow air loudly through their long trunk like a musical horn when they feel super joyful!',
        intensity: 1.2,
        durationMs: 1450,
        color: '#0EA5E9',
      },
      {
        id: 'gaju_rumble',
        label: 'Belly Rumble',
        onomatopoeia: 'Hummm-Brrr...',
        explanation: 'A deep, gentle tummy rumble helps elephant families talk to each other across the forest!',
        intensity: 0.8,
        durationMs: 1500,
        color: '#0D9488',
      },
      {
        id: 'gaju_snort',
        label: 'Playful Water Snort',
        onomatopoeia: 'Pffft-Snort!',
        explanation: 'Baby elephants love blowing tickly air bubbles and mist through their trunks by the river!',
        intensity: 0.9,
        durationMs: 950,
        color: '#2563EB',
      },
    ],
    voiceProfile: {
      playbackRate: 0.78,
      formantFreq: 420,
      formantQ: 3.0,
      formantGain: 7,
      highShelfFreq: 2200,
      highShelfGain: -4,
      lowShelfFreq: 180,
      lowShelfGain: 8,
      lfoFreq: 6,
      lfoDepth: 0.12,
      tagPlacement: 'start',
      tagCallId: 'gaju_trumpet',
      speechPitch: 0.65,
      speechRate: 0.9,
      description: 'Deep booming elephant voice with a cute mini trumpet!',
    },
    activity: {
      id: 'water_splash',
      label: 'River Rainbow Splash!',
      shortLabel: 'Water Splash',
      description: 'Gaju dips his trunk in the river and sprays a sparkling rainbow mist!',
      color: '#0284C7',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'Indian Elephants love lush bamboo forests and cool rivers in Kerala, Karnataka, and Assam’s Kaziranga!',
        badgeColor: '#0D9488',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Elephants use their strong flexible trunk to pick sweet sugarcane, bamboo shoots, bananas, and coconuts!',
        badgeColor: '#65A30D',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'An elephant’s trunk has over 40,000 tiny muscles—it works like a nose, a hand, and a water hose all in one!',
        badgeColor: '#0284C7',
      },
    ],
    quickPhrases: ['Namaste little friend!', 'Splash in the river!', 'I love sweet sugarcane!', 'Let us dance!'],
    cameraTargetY: 1.02,
    cameraDistance: 5.4,
  },
  {
    id: 'raja',
    name: 'Raja',
    hindiName: 'Baagh Cub',
    species: 'Bengal Tiger Cub',
    category: 'animal',
    tagline: 'Bouncy striped cub of the Sal forest!',
    habitatName: 'Corbett Sal Forest',
    habitatRegion: 'Jim Corbett & Sundarbans',
    cardGradient: 'from-orange-100 via-amber-50 to-lime-100',
    accentColor: '#D97706',
    secondaryColor: '#B45309',
    palette: {
      primary: '#F08024',
      secondary: '#241811',
      accent: '#FBBF24',
      belly: '#FFF3DF',
      eye: '#D97706',
      nose: '#D97272',
    },
    foods: [
      {
        id: 'berry_milk',
        name: 'Berry Milk Bowl',
        hindiName: 'Jungle Doodh',
        meshType: 'berry_milk',
        accentColor: '#EC4899',
        crunchStyle: 'slurp',
        reactionText: 'Purrr! Sweet forest milk!',
      },
      {
        id: 'forest_drumstick',
        name: 'Cub Treat Snack',
        hindiName: 'Jungle Treat',
        meshType: 'forest_drumstick',
        accentColor: '#B45309',
        crunchStyle: 'chomp',
        reactionText: 'Grrr-yum! Strong cub power!',
      },
      {
        id: 'honey_snack',
        name: 'Honey Cub Biscuit',
        hindiName: 'Shahad Snack',
        meshType: 'honey_snack',
        accentColor: '#F59E0B',
        crunchStyle: 'crunch',
        reactionText: 'Crunch! Golden honey goodness!',
      },
    ],
    calls: [
      {
        id: 'raja_roar',
        label: 'Playful Cub Roar',
        onomatopoeia: 'Grrr-ROAR!',
        explanation: 'Tiger cubs practice their mighty roar to sound brave and tell friends where they are!',
        intensity: 1.2,
        durationMs: 1350,
        color: '#EA580C',
      },
      {
        id: 'raja_chuff',
        label: 'Friendly Chuffing',
        onomatopoeia: 'Pff-Pff-Chuff!',
        explanation: 'Real tigers greet friends with a soft puffing sound called "prusten" or chuffing—it means "I like you!"',
        intensity: 0.85,
        durationMs: 1100,
        color: '#D97706',
      },
      {
        id: 'raja_purr',
        label: 'Cozy Cub Purr',
        onomatopoeia: 'Mrrr-Purrr~',
        explanation: 'When a tiger cub is super happy and full after eating, it makes a warm rumbling purr!',
        intensity: 0.65,
        durationMs: 1300,
        color: '#65A30D',
      },
    ],
    voiceProfile: {
      playbackRate: 0.9,
      formantFreq: 680,
      formantQ: 2.5,
      formantGain: 6,
      highShelfFreq: 2600,
      highShelfGain: 2,
      lowShelfFreq: 210,
      lowShelfGain: 6,
      lfoFreq: 26,
      lfoDepth: 0.22,
      tagPlacement: 'start',
      tagCallId: 'raja_roar',
      speechPitch: 0.88,
      speechRate: 0.98,
      description: 'Warm growly cub voice with a soft velvet rumble!',
    },
    activity: {
      id: 'butterfly_pounce',
      label: 'Butterfly Pounce!',
      shortLabel: 'Pounce Play',
      description: 'Glowing Monarch butterflies flutter past while Raja crouches and leaps!',
      color: '#D97706',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'Bengal Tigers live in India’s tall golden grass and Sal forests like Jim Corbett and the Sundarbans!',
        badgeColor: '#15803D',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Young cubs drink warm milk and grow strong with tasty protein meals as they learn to explore the jungle.',
        badgeColor: '#D97706',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'Just like human fingerprints, no two Bengal Tigers have the exact same stripes—and tigers LOVE swimming in cool streams!',
        badgeColor: '#EA580C',
      },
    ],
    quickPhrases: ['Grrr! Namaste!', 'Watch me pounce!', 'I am a brave cub!', 'Tickle my tummy!'],
    cameraTargetY: 0.68,
    cameraDistance: 4.4,
  },
  {
    id: 'mayur',
    name: 'Mayur',
    hindiName: 'Mor',
    species: 'Indian Peacock',
    category: 'bird',
    tagline: 'Royal monsoon dancer with shimmering feathers!',
    habitatName: 'Banyan Lotus Garden',
    habitatRegion: 'Royal Indian Gardens',
    cardGradient: 'from-teal-100 via-cyan-50 to-emerald-100',
    accentColor: '#0F766E',
    secondaryColor: '#0284C7',
    palette: {
      primary: '#0B63B6',
      secondary: '#0F9D78',
      accent: '#EAB308',
      belly: '#0A4E8F',
      eye: '#1C1917',
      nose: '#D4A359',
    },
    foods: [
      {
        id: 'wild_berries',
        name: 'Wild Forest Berries',
        hindiName: 'Jungli Ber',
        meshType: 'wild_berries',
        accentColor: '#9333EA',
        crunchStyle: 'nibble',
        reactionText: 'Sweet juicy royal berries!',
      },
      {
        id: 'golden_corn',
        name: 'Golden Corn & Grains',
        hindiName: 'Makka Dana',
        meshType: 'golden_corn',
        accentColor: '#EAB308',
        crunchStyle: 'nibble',
        reactionText: 'Peck-peck! Golden corn kernels!',
      },
      {
        id: 'green_sprouts',
        name: 'Fresh Green Sprouts',
        hindiName: 'Hari Koplein',
        meshType: 'green_sprouts',
        accentColor: '#16A34A',
        crunchStyle: 'crunch',
        reactionText: 'Crisp monsoon sprouts!',
      },
    ],
    calls: [
      {
        id: 'mayur_call',
        label: 'Iconic Peacock Call',
        onomatopoeia: 'May-AWE! May-AWE!',
        explanation: 'Peacocks sing their echoing "May-AWE!" call especially when cool monsoon clouds roll in!',
        intensity: 1.15,
        durationMs: 1500,
        color: '#0D9488',
      },
      {
        id: 'mayur_rustle',
        label: 'Feather Fan Rattle',
        onomatopoeia: 'Shhh-Shimmer!',
        explanation: 'Mayur shakes his shimmering tail plumes together to make a magical rustling dance rhythm!',
        intensity: 0.9,
        durationMs: 1250,
        color: '#0284C7',
      },
      {
        id: 'mayur_song',
        label: 'Monsoon Song',
        onomatopoeia: 'Pee-Hoo~ Pee-Hoo!',
        explanation: 'A sweet melodious bird song welcoming gentle raindrops and blooming lotus flowers!',
        intensity: 0.95,
        durationMs: 1300,
        color: '#16A34A',
      },
    ],
    voiceProfile: {
      playbackRate: 1.15,
      formantFreq: 1850,
      formantQ: 3.2,
      formantGain: 7,
      highShelfFreq: 3200,
      highShelfGain: 6,
      lowShelfFreq: 280,
      lowShelfGain: -2,
      lfoFreq: 7.5,
      lfoDepth: 0.14,
      tagPlacement: 'end',
      tagCallId: 'mayur_call',
      speechPitch: 1.25,
      speechRate: 1.05,
      description: 'Melodic shimmering royal bird voice!',
    },
    activity: {
      id: 'monsoon_fan',
      label: 'Monsoon Feather Fan!',
      shortLabel: 'Fan Dance',
      description: 'Sparkling rainclouds appear while Mayur opens his full emerald-and-gold fan!',
      color: '#0F766E',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'The Indian Peacock is India’s National Bird! You can spot peacocks in banyan gardens, farms, and forests all over India.',
        badgeColor: '#0D9488',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Peacocks peck at golden grains, wild berries, fresh sprouts, and flower petals in the morning sun.',
        badgeColor: '#EAB308',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'Peacock tail feathers have tiny crystal patterns that catch sunlight and sparkle blue, green, and gold like a rainbow!',
        badgeColor: '#0284C7',
      },
    ],
    quickPhrases: ['May-AWE! Namaste!', 'Watch my feathers dance!', 'I love monsoon rain!', 'Feed me golden corn!'],
    cameraTargetY: 1.38,
    cameraDistance: 6.2,
  },
  {
    id: 'mitthu',
    name: 'Mitthu',
    hindiName: 'Tota',
    species: 'Rose-Ringed Parakeet',
    category: 'bird',
    tagline: 'Chatty emerald parrot of the mango orchard!',
    habitatName: 'Mango & Guava Orchard',
    habitatRegion: 'Sunny Indian Orchards',
    cardGradient: 'from-lime-100 via-emerald-50 to-rose-100',
    accentColor: '#16A34A',
    secondaryColor: '#E11D48',
    palette: {
      primary: '#4ADE50',
      secondary: '#15803D',
      accent: '#E11D48',
      belly: '#86EFAC',
      eye: '#18181B',
      nose: '#DC2626',
    },
    foods: [
      {
        id: 'red_chili',
        name: 'Red & Green Chilies',
        hindiName: 'Lal Mirchi',
        meshType: 'red_chili',
        accentColor: '#DC2626',
        crunchStyle: 'crunch',
        reactionText: 'Kee-Kee! Spicy crunchy mirchi!',
      },
      {
        id: 'pink_guava',
        name: 'Pink Guava',
        hindiName: 'Meetha Amrood',
        meshType: 'pink_guava',
        accentColor: '#FB7185',
        crunchStyle: 'nibble',
        reactionText: 'Yum! Juicy pink guava!',
      },
      {
        id: 'ripe_mango',
        name: 'Sweet Ripe Mango',
        hindiName: 'Aam',
        meshType: 'ripe_mango',
        accentColor: '#F59E0B',
        crunchStyle: 'nibble',
        reactionText: 'King of fruits! Sweet mango!',
      },
    ],
    calls: [
      {
        id: 'mitthu_squawk',
        label: 'Cheerful Squawk',
        onomatopoeia: 'Kee-Kee! Kraa!',
        explanation: 'Parakeets call out bright "Kee-Kee!" notes as they zoom in flocks across mango orchards!',
        intensity: 1.1,
        durationMs: 1000,
        color: '#16A34A',
      },
      {
        id: 'mitthu_whistle',
        label: 'Melodic Whistle',
        onomatopoeia: 'Wheee-Woo!',
        explanation: 'Mitthu loves learning sweet musical whistles and copying cheerful tunes!',
        intensity: 0.9,
        durationMs: 1150,
        color: '#E11D48',
      },
      {
        id: 'mitthu_trill',
        label: 'Chatty Chirp-Trill',
        onomatopoeia: 'Chirp-Chirp-Trrr!',
        explanation: 'A fast happy chatter means Mitthu is super excited to talk and mimic your words!',
        intensity: 0.85,
        durationMs: 1100,
        color: '#F59E0B',
      },
    ],
    voiceProfile: {
      playbackRate: 1.48,
      formantFreq: 2450,
      formantQ: 3.6,
      formantGain: 9,
      highShelfFreq: 3500,
      highShelfGain: 8,
      lowShelfFreq: 350,
      lowShelfGain: -7,
      lfoFreq: 16,
      lfoDepth: 0.14,
      tagPlacement: 'both',
      tagCallId: 'mitthu_squawk',
      speechPitch: 1.75,
      speechRate: 1.28,
      description: 'Classic hilarious fast chirpy talking parrot voice!',
    },
    activity: {
      id: 'orchard_loop',
      label: 'Orchard Loop & Whistle!',
      shortLabel: 'Fly Loop',
      description: 'Mitthu flaps in a joyful aerial loop around the mango branch while whistling!',
      color: '#16A34A',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'Rose-Ringed Parakeets live in leafy parks, mango orchards, and guava groves across almost every town in India!',
        badgeColor: '#16A34A',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Parrots love munching bright red chilies—they don’t even feel spicy heat like humans do—plus sweet mangoes and guavas!',
        badgeColor: '#E11D48',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'Mitthu can hold fruit in one foot like a tiny spoon while nibbling with his curved red beak!',
        badgeColor: '#F59E0B',
      },
    ],
    quickPhrases: ['Mitthu! Namaste!', 'Give me a red chili!', 'Talk to me! Kee-kee!', 'Let us whistle!'],
    cameraTargetY: 1.24,
    cameraDistance: 3.8,
  },
  {
    id: 'chintu',
    name: 'Chintu',
    hindiName: 'Bandar',
    species: 'Indian Temple Monkey',
    category: 'animal',
    tagline: 'Bouncy acrobat of the Hampi banyan steps!',
    habitatName: 'Hampi Banyan Steps',
    habitatRegion: 'Heritage Stone Temples',
    cardGradient: 'from-rose-100 via-amber-50 to-orange-100',
    accentColor: '#C2410C',
    secondaryColor: '#EC4899',
    palette: {
      primary: '#9A633A',
      secondary: '#6B4021',
      accent: '#E11D74',
      belly: '#EED0B0',
      eye: '#26170D',
      nose: '#D9A782',
    },
    foods: [
      {
        id: 'monkey_bananas',
        name: 'Ripe Yellow Bananas',
        hindiName: 'Meethe Kele',
        meshType: 'banana_bunch',
        accentColor: '#EAB308',
        crunchStyle: 'chomp',
        reactionText: 'Ooh-ooh! Sweet yellow banana!',
      },
      {
        id: 'monkey_mango',
        name: 'Juicy Mango',
        hindiName: 'Rasila Aam',
        meshType: 'ripe_mango',
        accentColor: '#F97316',
        crunchStyle: 'slurp',
        reactionText: 'Khee-khee! Juicy sweet mango!',
      },
      {
        id: 'peanuts',
        name: 'Roasted Peanuts',
        hindiName: 'Moongfali',
        meshType: 'peanuts',
        accentColor: '#B45309',
        crunchStyle: 'crunch',
        reactionText: 'Crack-crunch! Yummy peanuts!',
      },
    ],
    calls: [
      {
        id: 'chintu_chatter',
        label: 'Excited Chatter',
        onomatopoeia: 'Khee-Khee-Khee!',
        explanation: 'Monkeys giggle and chatter fast when they spot yummy treats or want to play tag!',
        intensity: 1.05,
        durationMs: 1100,
        color: '#EA580C',
      },
      {
        id: 'chintu_whoop',
        label: 'Playful Whoop',
        onomatopoeia: 'Ooh-Ooh Aah-Aah!',
        explanation: 'Bouncy whoops echo through the banyan trees to call all their monkey friends together!',
        intensity: 1.15,
        durationMs: 1200,
        color: '#D97706',
      },
      {
        id: 'chintu_smack',
        label: 'Curious Lip-Smack',
        onomatopoeia: 'Mwah-Smack-Smack!',
        explanation: 'Monkeys gently smack their lips to say "Hello friend, let’s be buddies!"',
        intensity: 0.75,
        durationMs: 950,
        color: '#EC4899',
      },
    ],
    voiceProfile: {
      playbackRate: 1.32,
      formantFreq: 1680,
      formantQ: 2.8,
      formantGain: 7,
      highShelfFreq: 2900,
      highShelfGain: 5,
      lowShelfFreq: 260,
      lowShelfGain: -3,
      lfoFreq: 13,
      lfoDepth: 0.18,
      tagPlacement: 'end',
      tagCallId: 'chintu_chatter',
      speechPitch: 1.5,
      speechRate: 1.22,
      description: 'Bouncy mischievous voice with a giggling Khee-Khee!',
    },
    activity: {
      id: 'vine_flip',
      label: 'Vine Swing & Backflip!',
      shortLabel: 'Vine Flip',
      description: 'Chintu grabs a banyan vine, swings high, and sticks a joyful backflip!',
      color: '#C2410C',
    },
    facts: [
      {
        title: 'Where I Live in India',
        category: 'habitat',
        text: 'Indian monkeys love sunny banyan trees, rocky hills like Hampi, and ancient carved stone courtyards!',
        badgeColor: '#C2410C',
      },
      {
        title: 'What I Love to Eat',
        category: 'food',
        text: 'Chintu peels bananas with nimble fingers and hides roasted peanuts inside his puffy cheek pouches!',
        badgeColor: '#EAB308',
      },
      {
        title: 'Fun Nature Secret',
        category: 'secret',
        text: 'A monkey’s long curly tail works like a balancing pole so it can leap smoothly from branch to branch!',
        badgeColor: '#EC4899',
      },
    ],
    quickPhrases: ['Khee-khee! Namaste!', 'Watch my backflip!', 'Banana time please!', 'Let us swing on vines!'],
    cameraTargetY: 0.62,
    cameraDistance: 3.6,
  },
];

export const CREATURE_MAP: Record<CreatureId, CreatureConfig> = CREATURES.reduce(
  (acc, creature) => {
    acc[creature.id] = creature;
    return acc;
  },
  {} as Record<CreatureId, CreatureConfig>
);

export interface RangerProgress {
  stars: number;
  fedCreatures: CreatureId[];
  talkedCreatures: CreatureId[];
  heardCalls: string[];
  dancedCreatures: CreatureId[];
  discoveredFacts: CreatureId[];
}

const PROGRESS_STORAGE_KEY = 'chota_jungle_ranger_progress_v1';

export const DEFAULT_PROGRESS: RangerProgress = {
  stars: 0,
  fedCreatures: [],
  talkedCreatures: [],
  heardCalls: [],
  dancedCreatures: [],
  discoveredFacts: [],
};

export function loadRangerProgress(): RangerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<RangerProgress>;
    return {
      stars: typeof parsed.stars === 'number' ? parsed.stars : 0,
      fedCreatures: Array.isArray(parsed.fedCreatures) ? parsed.fedCreatures : [],
      talkedCreatures: Array.isArray(parsed.talkedCreatures) ? parsed.talkedCreatures : [],
      heardCalls: Array.isArray(parsed.heardCalls) ? parsed.heardCalls : [],
      dancedCreatures: Array.isArray(parsed.dancedCreatures) ? parsed.dancedCreatures : [],
      discoveredFacts: Array.isArray(parsed.discoveredFacts) ? parsed.discoveredFacts : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveRangerProgress(progress: RangerProgress): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}
