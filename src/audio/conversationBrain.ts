import type { CreatureConfig, CreatureId } from '../data/creatures';
import type { Language } from '../data/hindi';

export interface LiveReply {
  /** What the animal adds after repeating the child's sentence */
  addition: string;
  /** Best authentic species call to weave in */
  callId: string;
  /** Optional fun action hint the stage can react to */
  suggestedAction?: 'dance' | 'activity' | 'sleep' | 'sound';
  /** Language of the reply */
  lang: Language;
}

interface SpeciesVoiceFlair {
  soundEn: string;
  soundHi: string;
  favFoodEn: string;
  favFoodHi: string;
  playEn: string;
  playHi: string;
  selfIntroEn: string;
  selfIntroHi: string;
  happyCall: string;
  playCall: string;
  softCall: string;
}

const FLAIR: Record<CreatureId, SpeciesVoiceFlair> = {
  shera: {
    soundEn: 'Bhow-bhow!',
    soundHi: 'भौ-भौ!',
    favFoodEn: 'warm roti and crunchy biscuits',
    favFoodHi: 'गरम रोटी और कुरकुरे बिस्कुट',
    playEn: 'play fetch in the village courtyard',
    playHi: 'आँगन में गेंद से खेलें',
    selfIntroEn: 'I am Shera, your playful Indian puppy friend!',
    selfIntroHi: 'मैं शेरा हूँ, तुम्हारा प्यारा देसी पिल्ला दोस्त!',
    happyCall: 'shera_happy',
    playCall: 'shera_alert',
    softCall: 'shera_yip',
  },
  gaju: {
    soundEn: 'Paa-roo!',
    soundHi: 'पूँ-ऊ-ऊ!',
    favFoodEn: 'sweet juicy sugarcane and bananas',
    favFoodHi: 'मीठा रसीला गन्ना और केले',
    playEn: 'splash rainbow water by the Kerala river',
    playHi: 'नदी किनारे पानी की फुहार उड़ाएँ',
    selfIntroEn: 'I am Gaju, the happy baby Indian elephant!',
    selfIntroHi: 'मैं गजू हूँ, नन्हा भारतीय हाथी!',
    happyCall: 'gaju_trumpet',
    playCall: 'gaju_snort',
    softCall: 'gaju_rumble',
  },
  raja: {
    soundEn: 'Grrr-roar!',
    soundHi: 'ग्रर्र-दहाड़!',
    favFoodEn: 'sweet berry milk and honey snacks',
    favFoodHi: 'मीठा बेरी दूध और शहद वाला नाश्ता',
    playEn: 'pounce after glowing jungle butterflies',
    playHi: 'जंगल में तितलियों के पीछे उछलें',
    selfIntroEn: 'I am Raja, the brave little Bengal tiger cub!',
    selfIntroHi: 'मैं राजा हूँ, बहादुर नन्हा बंगाल बाघ!',
    happyCall: 'raja_roar',
    playCall: 'raja_chuff',
    softCall: 'raja_purr',
  },
  mayur: {
    soundEn: 'May-AWE!',
    soundHi: 'मैं-आओ!',
    favFoodEn: 'golden corn and wild forest berries',
    favFoodHi: 'सुनहरा मक्का और जंगली बेरियाँ',
    playEn: 'fan my rainbow feathers in monsoon rain',
    playHi: 'मानसून की बारिश में पंख फैलाकर नाचें',
    selfIntroEn: 'I am Mayur, the royal Indian peacock!',
    selfIntroHi: 'मैं मयूर हूँ, भारत का सुंदर मोर!',
    happyCall: 'mayur_call',
    playCall: 'mayur_song',
    softCall: 'mayur_rustle',
  },
  mitthu: {
    soundEn: 'Kee-kee!',
    soundHi: 'की-की!',
    favFoodEn: 'crunchy red chilies and sweet mangoes',
    favFoodHi: 'कुरकुरी लाल मिर्च और मीठे आम',
    playEn: 'zoom around the mango orchard whistling',
    playHi: 'आम के बाग में उड़कर सीटी बजाएँ',
    selfIntroEn: 'I am Mitthu, the chatty green Indian parakeet!',
    selfIntroHi: 'मैं मिट्ठू हूँ, प्यारा हरा भारतीय तोता!',
    happyCall: 'mitthu_squawk',
    playCall: 'mitthu_whistle',
    softCall: 'mitthu_trill',
  },
  chintu: {
    soundEn: 'Khee-khee!',
    soundHi: 'ख़ी-ख़ी!',
    favFoodEn: 'ripe yellow bananas and roasted peanuts',
    favFoodHi: 'मीठे पीले केले और भुनी मूँगफली',
    playEn: 'swing on banyan vines and do a backflip',
    playHi: 'बरगद की बेल पर झूलें और कलाबाज़ी खाएँ',
    selfIntroEn: 'I am Chintu, your mischievous temple monkey friend!',
    selfIntroHi: 'मैं चिंटू हूँ, तुम्हारा नटखट बंदर दोस्त!',
    happyCall: 'chintu_chatter',
    playCall: 'chintu_whoop',
    softCall: 'chintu_smack',
  },
};

let fallbackCursor = 0;

function pick<T>(arr: T[]): T {
  const item = arr[fallbackCursor % arr.length];
  fallbackCursor += 1;
  return item;
}

/** Detect if the spoken/typed text is Hindi (Devanagari or common Hinglish keywords) */
function detectPreferredLang(text: string, currentLang: Language): Language {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (
    /\b(namaste|kaise|kaisa|tumhara|naam|bhook|khana|khel|naach|gaana|barish|dost|pyaar|shabash|shukriya|dhanyawad|accha|bahut|batao|sunao|chalo|aao)\b/i.test(
      text
    )
  ) {
    return 'hi';
  }
  return currentLang;
}

/**
 * Builds a joyful, species-authentic conversational addition after the animal repeats
 * what the child spoke. Supports English, Devanagari Hindi, and Hinglish.
 */
export function buildLiveReply(
  creature: CreatureConfig,
  transcript: string,
  activeLang: Language
): LiveReply {
  const clean = transcript.trim();
  const lang = clean ? detectPreferredLang(clean, activeLang) : activeLang;
  const f = FLAIR[creature.id];
  const lower = clean.toLowerCase();

  // 1. Greeting
  if (
    /(hello|hi\b|hey\b|namaste|namaskar|good morning|good evening|नमस्ते|नमस्कार|हेलो|हाय|सुप्रभात)/i.test(
      lower
    )
  ) {
    return {
      lang,
      callId: f.happyCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} नमस्ते मेरे प्यारे दोस्त! ${f.selfIntroHi} चलो ${f.playHi}!`
          : `${f.soundEn} Namaste, my best friend! ${f.selfIntroEn} Let's ${f.playEn}!`,
    };
  }

  // 2. How are you
  if (/(how are you|kaise ho|kaisi ho|kya haal|कैसे हो|कैसी हो|क्या हाल|theek ho|ठीक हो)/i.test(lower)) {
    return {
      lang,
      callId: f.happyCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} मैं बिल्कुल बढ़िया और खुश हूँ! तुम कैसे हो, दोस्त?`
          : `${f.soundEn} I am feeling super happy and full of energy! How are you today?`,
    };
  }

  // 3. Name / Who are you
  if (/(your name|who are you|tumhara naam|aapka naam|kaun ho|तुम्हारा नाम|आपका नाम|कौन हो|मेरा नाम|my name)/i.test(lower)) {
    return {
      lang,
      callId: f.softCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} ${f.selfIntroHi} तुम्हारे साथ दोस्ती करके बहुत अच्छा लगा!`
          : `${f.soundEn} ${f.selfIntroEn} I am so happy to be your jungle buddy!`,
    };
  }

  // 4. Hungry / Food
  if (
    /(hungry|food|eat|yum|yummy|treat|roti|milk|curd|biscuit|sugarcane|ganna|banana|kela|coconut|nariyal|berry|honey|corn|makka|chili|mirch|guava|amrood|mango|aam|peanut|bhook|khana|khila|भूख|खाना|रोटी|दूध|गन्ना|केला|नारियल|आम|मिर्च|मक्का|मूँगफली|खिला)/i.test(
      lower
    )
  ) {
    return {
      lang,
      callId: f.happyCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} अरे वाह, खाने की बात सुनकर मेरे पेट में गुड़गुड़ हो रही है! मुझे ${f.favFoodHi} बहुत पसंद हैं!`
          : `${f.soundEn} Ooh, my tummy is rumbling! I would love some ${f.favFoodEn} right now!`,
    };
  }

  // 5. Dance / Song / Music
  if (/(dance|sing|song|music|naach|nacho|gaana|gao|नाच|नाचो|गाना|गाओ|संगीत)/i.test(lower)) {
    return {
      lang,
      callId: f.playCall,
      suggestedAction: 'dance',
      addition:
        lang === 'hi'
          ? `${f.soundHi} चलो ढोल और बाँसुरी की ताल पर साथ में नाचते और गाते हैं!`
          : `${f.soundEn} Yay! Let's tap our feet and dance together to the jungle rhythm!`,
    };
  }

  // 6. Play / Trick / Activity
  if (
    /(play|ball|fetch|jump|pounce|swing|flip|splash|water|fly|butterfly|khel|khelo|gend|kood|jhool|खेल|खेलो|गेंद|कूद|झूल|पानी|तितली|उड़)/i.test(
      lower
    )
  ) {
    return {
      lang,
      callId: f.playCall,
      suggestedAction: 'activity',
      addition:
        lang === 'hi'
          ? `${f.soundHi} हाँ-हाँ, खेलने में बड़ा मज़ा आएगा! चलो ${f.playHi}!`
          : `${f.soundEn} Yes! Playtime is my favorite! Watch me ${f.playEn}!`,
    };
  }

  // 7. Rain / Weather
  if (/(rain|monsoon|sun|sunny|sunset|sky|cloud|barish|mausam|dhoop|बारिश|मानसून|बादल|धूप|मौसम)/i.test(lower)) {
    return {
      lang,
      callId: f.playCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} छोटा जंगल का मौसम कितना सुंदर है! ऊपर आसमान के बटन से मौसम बदलकर देखो!`
          : `${f.soundEn} The weather in Chota Jungle feels magical! Try tapping the sky buttons above!`,
    };
  }

  // 8. Love / Cute / Friend
  if (/(love|friend|cute|sweet|good boy|good girl|best|pyaar|pyara|dost|accha|shabash|प्यार|प्यारा|दोस्त|अच्छा|शाबाश)/i.test(lower)) {
    return {
      lang,
      callId: f.softCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} तुम दुनिया के सबसे अच्छे दोस्त हो! मुझे हल्के से सहलाओ ना!`
          : `${f.soundEn} Aww, you are the sweetest friend ever! Give me a gentle head pat!`,
    };
  }

  // 9. Sleep / Night
  if (/(sleep|nap|tired|night|moon|star|so ja|neend|raat|सो जा|नींद|रात|शुभ रात्रि)/i.test(lower)) {
    return {
      lang,
      callId: f.softCall,
      suggestedAction: 'sleep',
      addition:
        lang === 'hi'
          ? `${f.soundHi} तारों भरी रात में झपकी लेना बड़ा आरामदायक है! शुभ रात्रि दोस्त!`
          : `${f.soundEn} A cozy nap under the glowing fireflies sounds wonderful! Sweet dreams!`,
    };
  }

  // 10. Sound / Speak / Roar / Bark
  if (/(bark|roar|trumpet|squawk|whistle|chatter|sound|voice|speak|awaz|bolo|bhaunk|dahad|आवाज़|बोलो|भौंक|दहाड़|सीटी)/i.test(lower)) {
    return {
      lang,
      callId: f.happyCall,
      suggestedAction: 'sound',
      addition:
        lang === 'hi'
          ? `${f.soundHi} सुनो मेरी असली आवाज़! क्या तुम भी मेरे जैसी आवाज़ निकाल सकते हो?`
          : `${f.soundEn} Listen to my real jungle voice! Can you make that sound with me?`,
    };
  }

  // 11. Thanks / Bye
  if (/(thank|thanks|bye|goodbye|tata|dhanyawad|shukriya|धन्यवाद|शुक्रिया|बाय|टाटा)/i.test(lower)) {
    return {
      lang,
      callId: f.softCall,
      addition:
        lang === 'hi'
          ? `${f.soundHi} बहुत-बहुत धन्यवाद दोस्त! फिर जल्दी मिलने आना!`
          : `${f.soundEn} Thank you so much, buddy! Come play with me again soon!`,
    };
  }

  // 12. General playful response when child says any custom sentence (or when transcript is empty)
  const genericEn = [
    `${f.soundEn} Haha, I loved repeating that! Tell me another fun story, or feed me ${f.favFoodEn}!`,
    `${f.soundEn} Ooh, you have such a cheerful voice! Want to ${f.playEn} with me?`,
    `${f.soundEn} Heehee! That sounded awesome in my jungle voice! Say something else!`,
    `${f.soundEn} Yay! I love chatting with you! Tap my belly to tickle me or tell me more!`,
  ];

  const genericHi = [
    `${f.soundHi} हाहा, तुम्हारी बात दोहराकर बहुत मज़ा आया! कुछ और मज़ेदार बोलो ना!`,
    `${f.soundHi} वाह, तुम्हारी आवाज़ कितनी प्यारी है! क्या हम ${f.playHi}?`,
    `${f.soundHi} हीही! मेरी आवाज़ में सुनकर मज़ा आया ना? मुझे ${f.favFoodHi} भी खिलाओ!`,
    `${f.soundHi} अरे वाह! तुमसे बातें करना मेरा सबसे पसंदीदा काम है! और बताओ!`,
  ];

  return {
    lang,
    callId: pick([f.happyCall, f.playCall, f.softCall]),
    addition: lang === 'hi' ? pick(genericHi) : pick(genericEn),
  };
}
