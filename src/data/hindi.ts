import type { CreatureConfig, CreatureId, DiscoveryFact, FoodItem, VocalCall } from './creatures';

export type Language = 'en' | 'hi';

interface HindiCreature {
  name: string; // Devanagari display name
  species: string;
  greeting: string;
  foodReaction: Record<string, string>;
  callExplanation: Record<string, string>;
  callLabel: Record<string, string>;
  foodName: Record<string, string>;
  facts: [
    { title: string; text: string },
    { title: string; text: string },
    { title: string; text: string },
  ];
  quickPhrases: string[];
  habitatName: string;
  activityLine: string;
}

export const HINDI: Record<CreatureId, HindiCreature> = {
  shera: {
    name: 'शेरा',
    species: 'देसी पिल्ला',
    greeting: 'नमस्ते! मैं शेरा हूँ। भौ-भौ! मुझे सहलाओ, या मुझसे बात करो!',
    foodReaction: {
      roti: 'वाह! गरम गरम नरम रोटी!',
      milk_bowl: 'गटक-गटक! ठंडा मलाईदार दही!',
      biscuit_bone: 'कुर-कुर! मेरा पसंदीदा बिस्कुट!',
    },
    callLabel: { shera_happy: 'खुशी वाला भौ-भौ', shera_alert: 'पहरेदार भौंक', shera_yip: 'प्यारी कूँ-कूँ' },
    callExplanation: {
      shera_happy: 'जब कुत्ते खेलने के लिए खुश होते हैं, तो पूँछ हिलाकर उछल-उछलकर भौंकते हैं!',
      shera_alert: 'गहरी और ज़ोरदार भौंक पूरे आँगन को बताती है कि कोई नया आया है!',
      shera_yip: 'पिल्ले प्यार या खाने के लिए धीमी, ऊँची कूँ-कूँ करते हैं!',
    },
    foodName: { roti: 'गरम रोटी', milk_bowl: 'दूध और दही', biscuit_bone: 'बिस्कुट' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'देसी कुत्ते भारत के गाँवों और शहरों में खुशी से रहते हैं, और अक्सर ठंडे नीम के पेड़ के नीचे सोते हैं!' },
      { title: 'मुझे क्या पसंद है खाना', text: 'शेरा को गरम घर की रोटी, दही-चावल और कुरकुरे बिस्कुट बहुत पसंद हैं।' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'देसी कुत्ते दुनिया की सबसे पुरानी और समझदार नस्लों में से हैं। उनके खड़े कान दूर के कदमों की आहट भी सुन लेते हैं!' },
    ],
    quickPhrases: ['नमस्ते! भौ-भौ!', 'चलो गेंद खेलें!', 'मुझे रोटी चाहिए!', 'मेरे साथ गाना गाओ!'],
    habitatName: 'गाँव का आँगन',
    activityLine: 'शेरा गेंद के पीछे दौड़ा, पकड़ी और घूम गया!',
  },
  gaju: {
    name: 'गजू',
    species: 'हाथी का बच्चा',
    greeting: 'नमस्ते नन्हे दोस्त! मैं गजू हूँ। पूँ-ऊ-ऊ! नदी में छपाक करें?',
    foodReaction: {
      sugarcane: 'म्म्म! मीठा रसीला गन्ना!',
      banana_bunch: 'वाह! मीठे पीले केले!',
      coconut: 'आहा! ठंडा ठंडा नारियल पानी!',
    },
    callLabel: { gaju_trumpet: 'खुशी की चिंघाड़', gaju_rumble: 'पेट की गुड़गुड़', gaju_snort: 'पानी की फुहार' },
    callExplanation: {
      gaju_trumpet: 'हाथी जब बहुत खुश होते हैं तो सूँड़ से तेज़ बिगुल जैसी आवाज़ निकालते हैं!',
      gaju_rumble: 'हल्की गहरी गुड़गुड़ से हाथी का परिवार जंगल में दूर तक बातें करता है!',
      gaju_snort: 'हाथी के बच्चे नदी किनारे सूँड़ से हवा और पानी की फुहारें उड़ाना पसंद करते हैं!',
    },
    foodName: { sugarcane: 'गन्ना', banana_bunch: 'केले', coconut: 'नारियल' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'भारतीय हाथी केरल, कर्नाटक और असम के काज़ीरंगा के घने बाँस के जंगलों और ठंडी नदियों को पसंद करते हैं!' },
      { title: 'मुझे क्या पसंद है खाना', text: 'हाथी अपनी लचीली सूँड़ से मीठा गन्ना, बाँस, केले और नारियल उठाते हैं!' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'हाथी की सूँड़ में चालीस हज़ार से ज़्यादा छोटी माँसपेशियाँ होती हैं। यह नाक, हाथ और पानी की पाइप, तीनों का काम करती है!' },
    ],
    quickPhrases: ['नमस्ते नन्हे दोस्त!', 'नदी में छपाक करें!', 'मुझे मीठा गन्ना पसंद है!', 'चलो नाचें!'],
    habitatName: 'केरल की नदी का किनारा',
    activityLine: 'गजू ने सूँड़ से पानी की रंगीन फुहार उड़ाई!',
  },
  raja: {
    name: 'राजा',
    species: 'बाघ का बच्चा',
    greeting: 'नमस्ते! मैं राजा हूँ। ग्रर्र! मेरे साथ खेलोगे?',
    foodReaction: {
      berry_milk: 'गुर्र-र! मीठा जंगली दूध!',
      forest_drumstick: 'ग्रर्र-यम! शेर जैसी ताकत!',
      honey_snack: 'कुरमुर! सुनहरा मीठा शहद!',
    },
    callLabel: { raja_roar: 'नन्हीं दहाड़', raja_chuff: 'प्यार की फुफकार', raja_purr: 'खुशी की घुरघुर' },
    callExplanation: {
      raja_roar: 'बाघ के बच्चे बहादुर दिखने और दोस्तों को बताने के लिए दहाड़ने की प्रैक्टिस करते हैं!',
      raja_chuff: 'असली बाघ दोस्तों से नरम फुफकार से मिलते हैं, जिसे चफ़िंग कहते हैं। मतलब: मुझे तुम पसंद हो!',
      raja_purr: 'पेट भरा और मन खुश हो तो बाघ का बच्चा गरम घुरघुर की आवाज़ निकालता है!',
    },
    foodName: { berry_milk: 'बेरी और दूध', forest_drumstick: 'जंगल की दावत', honey_snack: 'शहद वाला नाश्ता' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'बंगाल के बाघ जिम कॉर्बेट और सुंदरबन के ऊँची सुनहरी घास और साल के जंगलों में रहते हैं!' },
      { title: 'मुझे क्या पसंद है खाना', text: 'छोटे शावक गरम दूध पीकर और पौष्टिक खाना खाकर ताकतवर बनते हैं और जंगल घूमना सीखते हैं।' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'इंसानों की उँगलियों के निशान की तरह, किन्हीं दो बाघों की धारियाँ एक जैसी नहीं होतीं। और बाघ को तैरना बहुत पसंद है!' },
    ],
    quickPhrases: ['ग्रर्र! नमस्ते!', 'देखो मेरी छलाँग!', 'मैं बहादुर शावक हूँ!', 'मेरा पेट गुदगुदाओ!'],
    habitatName: 'साल का जंगल',
    activityLine: 'राजा ने तितली पर झपट्टा मारा और उछल पड़ा!',
  },
  mayur: {
    name: 'मयूर',
    species: 'भारतीय मोर',
    greeting: 'नमस्ते! मैं मयूर हूँ। मैं-आओ! बारिश में मेरे पंखों का नाच देखोगे?',
    foodReaction: {
      wild_berries: 'आहा! मीठी रसीली जंगली बेरियाँ!',
      golden_corn: 'चुग-चुग! सुनहरे मक्के के दाने!',
      green_sprouts: 'कुरकुरे हरे अंकुर, मानसून जैसे ताज़े!',
    },
    callLabel: { mayur_call: 'मोर की पुकार', mayur_rustle: 'पंखों की सरसराहट', mayur_song: 'बारिश का गीत' },
    callExplanation: {
      mayur_call: 'जब ठंडे मानसून के बादल आते हैं, तो मोर अपनी गूँजती "मैं-आओ" पुकार लगाते हैं!',
      mayur_rustle: 'मयूर अपने चमकीले पंख हिलाकर जादुई सरसराहट की ताल बनाता है!',
      mayur_song: 'हल्की बूँदों और खिलते कमल का स्वागत करता मीठा गीत!',
    },
    foodName: { wild_berries: 'जंगली बेरियाँ', golden_corn: 'सुनहरा मक्का', green_sprouts: 'हरे अंकुर' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'मोर भारत का राष्ट्रीय पक्षी है! वह बरगद के बगीचों, खेतों और जंगलों में दिखता है।' },
      { title: 'मुझे क्या पसंद है खाना', text: 'मोर सुबह की धूप में सुनहरे दाने, जंगली बेरियाँ, ताज़े अंकुर और फूलों की पंखुड़ियाँ चुगते हैं।' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'मोर के पंखों में छोटे-छोटे क्रिस्टल जैसे पैटर्न होते हैं, जो धूप में नीला, हरा और सुनहरा इंद्रधनुष बनाते हैं!' },
    ],
    quickPhrases: ['मैं-आओ! नमस्ते!', 'मेरे पंखों का नाच देखो!', 'मुझे मानसून की बारिश पसंद है!', 'मुझे सुनहरा मक्का खिलाओ!'],
    habitatName: 'बरगद का बगीचा',
    activityLine: 'मयूर ने पंख फैलाकर बारिश में नाचना शुरू किया!',
  },
  mitthu: {
    name: 'मिट्ठू',
    species: 'तोता',
    greeting: 'नमस्ते! मैं मिट्ठू हूँ। की-की! मुझसे कुछ भी बोलो, मैं दोहराऊँगा!',
    foodReaction: {
      red_chili: 'की-की! तीखी कुरकुरी मिर्ची!',
      pink_guava: 'वाह! रसीला गुलाबी अमरूद!',
      ripe_mango: 'फलों का राजा! मीठा आम!',
    },
    callLabel: { mitthu_squawk: 'की-की पुकार', mitthu_whistle: 'मीठी सीटी', mitthu_trill: 'चटर-पटर' },
    callExplanation: {
      mitthu_squawk: 'तोते आम के बागों में झुंड में उड़ते हुए "की-की" की तेज़ पुकार लगाते हैं!',
      mitthu_whistle: 'मिट्ठू को मीठी सीटियाँ और खुशी की धुनें सीखना बहुत पसंद है!',
      mitthu_trill: 'तेज़ खुशी की चटर-पटर का मतलब है कि मिट्ठू बात करने और तुम्हारी नकल करने को उत्सुक है!',
    },
    foodName: { red_chili: 'लाल हरी मिर्च', pink_guava: 'अमरूद', ripe_mango: 'मीठा आम' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'गुलाबी गले वाले तोते भारत के लगभग हर शहर के पार्कों, आम के बागों और अमरूद के पेड़ों में रहते हैं!' },
      { title: 'मुझे क्या पसंद है खाना', text: 'तोते लाल मिर्च खूब खाते हैं। उन्हें इंसानों जैसा तीखापन महसूस नहीं होता! साथ ही मीठे आम और अमरूद भी।' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'मिट्ठू एक पंजे में फल पकड़कर चम्मच की तरह उठाता है और अपनी मुड़ी लाल चोंच से कुतरता है!' },
    ],
    quickPhrases: ['मिट्ठू! नमस्ते!', 'मुझे लाल मिर्च दो!', 'मुझसे बात करो! की-की!', 'चलो सीटी बजाएँ!'],
    habitatName: 'आम और अमरूद का बाग',
    activityLine: 'मिट्ठू ने आम की डाली के चारों ओर गोल चक्कर लगाया और सीटी बजाई!',
  },
  chintu: {
    name: 'चिंटू',
    species: 'बंदर',
    greeting: 'नमस्ते! मैं चिंटू हूँ। ख़ी-ख़ी-ख़ी! चलो बेल पर झूलें!',
    foodReaction: {
      monkey_bananas: 'ऊ-ऊ! मीठा पीला केला!',
      monkey_mango: 'ख़ी-ख़ी! रसीला मीठा आम!',
      peanuts: 'कट-कट! मज़ेदार मूँगफली!',
    },
    callLabel: { chintu_chatter: 'हँसी की चटर-पटर', chintu_whoop: 'ऊ-ऊ आ-आ', chintu_smack: 'प्यार की चुम्मी' },
    callExplanation: {
      chintu_chatter: 'बंदर मज़ेदार चीज़ें देखकर या पकड़म-पकड़ाई खेलने के लिए तेज़-तेज़ हँसते और चटर-पटर करते हैं!',
      chintu_whoop: 'उछलती हुई ऊ-ऊ की पुकार बरगद के पेड़ों में गूँजकर सारे दोस्तों को बुलाती है!',
      chintu_smack: 'बंदर होंठ चटकाकर कहते हैं: नमस्ते दोस्त, चलो दोस्ती करें!',
    },
    foodName: { monkey_bananas: 'पीले केले', monkey_mango: 'रसीला आम', peanuts: 'भुनी मूँगफली' },
    facts: [
      { title: 'मैं भारत में कहाँ रहता हूँ', text: 'भारतीय बंदर धूप वाले बरगद के पेड़, हम्पी जैसी चट्टानी पहाड़ियाँ और पुराने पत्थर के आँगन पसंद करते हैं!' },
      { title: 'मुझे क्या पसंद है खाना', text: 'चिंटू फुर्ती से केला छीलता है और भुनी मूँगफली अपने फूले गालों की थैली में छिपा लेता है!' },
      { title: 'प्रकृति का मज़ेदार राज़', text: 'बंदर की लंबी घुमावदार पूँछ संतुलन की छड़ी जैसी है, जिससे वह डाल से डाल पर आराम से कूदता है!' },
    ],
    quickPhrases: ['ख़ी-ख़ी! नमस्ते!', 'मेरी कलाबाज़ी देखो!', 'केला खिलाओ!', 'चलो बेल पर झूलें!'],
    habitatName: 'हम्पी के मंदिर की सीढ़ियाँ',
    activityLine: 'चिंटू बेल पर झूला और कलाबाज़ी खाकर उतरा!',
  },
};

/** Language-aware read accessors so UI code stays tiny. */
export function creatureDisplayName(creature: CreatureConfig, lang: Language): string {
  return lang === 'hi' ? HINDI[creature.id].name : creature.name;
}

export function creatureSpecies(creature: CreatureConfig, lang: Language): string {
  return lang === 'hi' ? HINDI[creature.id].species : creature.species;
}

export function habitatLabel(creature: CreatureConfig, lang: Language): string {
  return lang === 'hi' ? HINDI[creature.id].habitatName : creature.habitatName;
}

export function greetingFor(creature: CreatureConfig, lang: Language): string {
  return lang === 'hi'
    ? HINDI[creature.id].greeting
    : `Namaste! I'm ${creature.name}. Tap me to pet, or press Talk!`;
}

export function foodLabel(creature: CreatureConfig, food: FoodItem, lang: Language): string {
  return lang === 'hi' ? (HINDI[creature.id].foodName[food.id] ?? food.hindiName) : food.name;
}

export function foodReaction(creature: CreatureConfig, food: FoodItem, lang: Language): string {
  return lang === 'hi' ? (HINDI[creature.id].foodReaction[food.id] ?? food.reactionText) : food.reactionText;
}

export function callLabel(creature: CreatureConfig, call: VocalCall, lang: Language): string {
  return lang === 'hi' ? (HINDI[creature.id].callLabel[call.id] ?? call.label) : call.label;
}

export function callExplanation(creature: CreatureConfig, call: VocalCall, lang: Language): string {
  return lang === 'hi' ? (HINDI[creature.id].callExplanation[call.id] ?? call.explanation) : call.explanation;
}

export function factsFor(
  creature: CreatureConfig,
  lang: Language
): { fact: DiscoveryFact; title: string; text: string }[] {
  return creature.facts.map((fact, i) => ({
    fact,
    title: lang === 'hi' ? HINDI[creature.id].facts[i].title : fact.title,
    text: lang === 'hi' ? HINDI[creature.id].facts[i].text : fact.text,
  }));
}

export function quickPhrasesFor(creature: CreatureConfig, lang: Language): string[] {
  return lang === 'hi' ? HINDI[creature.id].quickPhrases : creature.quickPhrases;
}

export function activityLine(creature: CreatureConfig, lang: Language): string {
  return lang === 'hi'
    ? HINDI[creature.id].activityLine
    : `${creature.activity.label} ${creature.activity.description}`;
}
