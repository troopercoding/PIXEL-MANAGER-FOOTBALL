export interface PlayerVisualTrait {
  skin: string;
  hair: string;
  styleIdx: number;
}

/**
 * Skin tone palette (realistic pixel football tones):
 * 0: Fair Northern European (#f7d7c2)
 * 1: Warm Mediterranean / East Asian Light (#eac09e)
 * 2: Southeast Asian / Tan / Latino (#d8a47c)
 * 3: Warm Olive / North African / Mixed (#ba7f54)
 * 4: Rich Brown (#8b5636)
 * 5: Deep Brown (#563321)
 */
export const SKIN_TONES = [
  '#f7d7c2',
  '#eac09e',
  '#d8a47c',
  '#ba7f54',
  '#8b5636',
  '#563321',
] as const;

export const HAIR_TONES = [
  '#14151c', // 0: Jet Black
  '#2c1f16', // 1: Dark Brown
  '#5a3d28', // 2: Chestnut Brown
  '#a67b41', // 3: Dark Blonde / Dirty Blonde
  '#dfc370', // 4: Bright Blonde
  '#8b3a22', // 5: Auburn / Ginger
] as const;

/**
 * Explicit skin & hair mapping for prominent real-world players so they match
 * their real-life appearance cleanly on avatar cards and 2.5D sprites.
 */
const REAL_PLAYER_APPEARANCE: Record<string, { skinIdx: number; hairIdx: number }> = {
  // European Light / Fair
  'erling haaland': { skinIdx: 0, hairIdx: 4 },
  'kevin de bruyne': { skinIdx: 0, hairIdx: 3 },
  'phil foden': { skinIdx: 0, hairIdx: 1 },
  'cole palmer': { skinIdx: 0, hairIdx: 2 },
  'declan rice': { skinIdx: 0, hairIdx: 1 },
  'martin odegaard': { skinIdx: 0, hairIdx: 3 },
  'harry kane': { skinIdx: 0, hairIdx: 3 },
  'florian wirtz': { skinIdx: 0, hairIdx: 2 },
  'robert lewandowski': { skinIdx: 0, hairIdx: 1 },
  'frenkie de jong': { skinIdx: 0, hairIdx: 4 },
  'scott mctominay': { skinIdx: 0, hairIdx: 2 },
  'luca modric': { skinIdx: 0, hairIdx: 3 },
  'luka modric': { skinIdx: 0, hairIdx: 3 },
  'gianluigi donnarumma': { skinIdx: 1, hairIdx: 1 },
  'alisson becker': { skinIdx: 1, hairIdx: 2 },
  'thibaut courtois': { skinIdx: 0, hairIdx: 2 },
  'federico valverde': { skinIdx: 1, hairIdx: 1 },
  'pedri gonzalez': { skinIdx: 1, hairIdx: 1 },
  'pedri': { skinIdx: 1, hairIdx: 1 },
  'pablo gavi': { skinIdx: 1, hairIdx: 1 },
  'gavi': { skinIdx: 1, hairIdx: 1 },
  'julian alvarez': { skinIdx: 1, hairIdx: 1 },
  'lautaro martinez': { skinIdx: 1, hairIdx: 0 },
  'lionel messi': { skinIdx: 1, hairIdx: 1 },
  'cristiano ronaldo': { skinIdx: 2, hairIdx: 0 },
  'bruno fernandes': { skinIdx: 1, hairIdx: 1 },
  'bernardo silva': { skinIdx: 1, hairIdx: 1 },
  'ruben dias': { skinIdx: 1, hairIdx: 1 },
  'joao neves': { skinIdx: 1, hairIdx: 1 },
  'vitinha': { skinIdx: 1, hairIdx: 1 },
  'nicolo barella': { skinIdx: 1, hairIdx: 2 },
  'alessandro bastoni': { skinIdx: 0, hairIdx: 2 },
  'jamal musiala': { skinIdx: 3, hairIdx: 0 },

  // Mixed / Latino / Olive / Tan
  'jude bellingham': { skinIdx: 3, hairIdx: 0 },
  'trent alexander-arnold': { skinIdx: 3, hairIdx: 0 },
  'cole palmer ': { skinIdx: 0, hairIdx: 2 },
  'lamine yamal': { skinIdx: 3, hairIdx: 0 },
  'mohamed salah': { skinIdx: 3, hairIdx: 0 },
  'achraf hakimi': { skinIdx: 2, hairIdx: 0 },
  'omar marmoush': { skinIdx: 2, hairIdx: 0 },
  'virgil van dijk': { skinIdx: 3, hairIdx: 0 },
  'cody gakpo': { skinIdx: 3, hairIdx: 0 },
  'raphinha': { skinIdx: 3, hairIdx: 0 },
  'neymar jr': { skinIdx: 2, hairIdx: 0 },
  'luis diaz': { skinIdx: 2, hairIdx: 0 },
  'darwin nunez': { skinIdx: 2, hairIdx: 1 },
  'gabriel magalhaes': { skinIdx: 2, hairIdx: 0 },
  'rodrigo hernandez': { skinIdx: 1, hairIdx: 1 },
  'rodri': { skinIdx: 1, hairIdx: 1 },
  'rodrygo goes': { skinIdx: 3, hairIdx: 0 },
  'rodrygo': { skinIdx: 3, hairIdx: 0 },
  'savinho': { skinIdx: 3, hairIdx: 0 },
  'estevao willian': { skinIdx: 3, hairIdx: 0 },
  'kyle walker': { skinIdx: 3, hairIdx: 0 },
  'marcus rashford': { skinIdx: 4, hairIdx: 0 },
  'jadon sancho': { skinIdx: 3, hairIdx: 0 },
  'morgan gibbs-white': { skinIdx: 3, hairIdx: 0 },
  'levi colwill': { skinIdx: 3, hairIdx: 0 },
  'jarrod bowen': { skinIdx: 0, hairIdx: 2 },

  // Dark Brown / Deep Brown / African / Afro-European / Afro-Brazilian
  'kylian mbappe': { skinIdx: 4, hairIdx: 0 },
  'vinicius junior': { skinIdx: 5, hairIdx: 0 },
  'bukayo saka': { skinIdx: 5, hairIdx: 0 },
  'ousmane dembele': { skinIdx: 5, hairIdx: 0 },
  'william saliba': { skinIdx: 4, hairIdx: 0 },
  'aurelien tchouameni': { skinIdx: 4, hairIdx: 0 },
  'eduardo camavinga': { skinIdx: 5, hairIdx: 0 },
  'ibrahima konate': { skinIdx: 5, hairIdx: 0 },
  'victor osimhen': { skinIdx: 5, hairIdx: 3 },
  'rafael leao': { skinIdx: 5, hairIdx: 0 },
  'mike maignan': { skinIdx: 5, hairIdx: 0 },
  'n\'golo kante': { skinIdx: 5, hairIdx: 0 },
  'kobbie mainoo': { skinIdx: 4, hairIdx: 0 },
  'nico williams': { skinIdx: 5, hairIdx: 0 },
  'jeremie frimpong': { skinIdx: 5, hairIdx: 0 },
  'jeremy doku': { skinIdx: 5, hairIdx: 0 },
  'moises caicedo': { skinIdx: 5, hairIdx: 0 },
  'ryan gravenberch': { skinIdx: 4, hairIdx: 0 },
  'gabriel jesus': { skinIdx: 3, hairIdx: 0 },
  'bruno guimaraes': { skinIdx: 2, hairIdx: 0 },
  'alexander isak': { skinIdx: 4, hairIdx: 0 },
  'dayot upamecano': { skinIdx: 5, hairIdx: 0 },
  'michael olise': { skinIdx: 4, hairIdx: 0 },
  'alphonso davies': { skinIdx: 5, hairIdx: 0 },
  'antonio rudiger': { skinIdx: 5, hairIdx: 0 },
  'sadio mane': { skinIdx: 5, hairIdx: 0 },
  'kalidou koulibaly': { skinIdx: 5, hairIdx: 0 },
  'jules kounde': { skinIdx: 4, hairIdx: 0 },
  'serhou guirassy': { skinIdx: 5, hairIdx: 0 },
  'karim adeyemi': { skinIdx: 4, hairIdx: 0 },
  'victor boniface': { skinIdx: 5, hairIdx: 0 },
  'ademola lookman': { skinIdx: 5, hairIdx: 0 },
  'yamine yamal': { skinIdx: 3, hairIdx: 0 },
  'nicolas jackson': { skinIdx: 5, hairIdx: 0 },
  'ollie watkins': { skinIdx: 3, hairIdx: 0 },
  'ivan toney': { skinIdx: 3, hairIdx: 0 },
  'eberechi eze': { skinIdx: 5, hairIdx: 0 },
  'marc guehi': { skinIdx: 5, hairIdx: 0 },
  'destiny udogie': { skinIdx: 5, hairIdx: 0 },
  'brennan johnson': { skinIdx: 3, hairIdx: 0 },
  'amad diallo': { skinIdx: 5, hairIdx: 0 },
  'leny yoro': { skinIdx: 4, hairIdx: 0 },
  'bradley barcola': { skinIdx: 4, hairIdx: 0 },
  'desire doue': { skinIdx: 4, hairIdx: 0 },
  'warren zaire-emery': { skinIdx: 4, hairIdx: 0 },

  // Asian / Southeast Asian / Indonesia National Team
  'son heung-min': { skinIdx: 1, hairIdx: 0 },
  'kaoru mitoma': { skinIdx: 1, hairIdx: 0 },
  'takefusa kubo': { skinIdx: 1, hairIdx: 0 },
  'wataru endo': { skinIdx: 1, hairIdx: 0 },
  'kim min-jae': { skinIdx: 1, hairIdx: 0 },
  'lee kang-in': { skinIdx: 1, hairIdx: 0 },
  'mehdi taremi': { skinIdx: 2, hairIdx: 0 },
  'akram afif': { skinIdx: 2, hairIdx: 0 },
  'salem al-dawsari': { skinIdx: 2, hairIdx: 0 },
  'marselino ferdinan': { skinIdx: 2, hairIdx: 0 },
  'pratama arhan': { skinIdx: 2, hairIdx: 0 },
  'asnawi mangkualam': { skinIdx: 2, hairIdx: 0 },
  'rizky ridho': { skinIdx: 2, hairIdx: 0 },
  'yakob sayuri': { skinIdx: 3, hairIdx: 0 },
  'yance sayuri': { skinIdx: 3, hairIdx: 0 },
  'ramadhan sananta': { skinIdx: 2, hairIdx: 0 },
  'witan sulaeman': { skinIdx: 2, hairIdx: 0 },
  'egy maulana vikri': { skinIdx: 2, hairIdx: 0 },
  'hoki caraka': { skinIdx: 2, hairIdx: 0 },
  'hokky caraka': { skinIdx: 2, hairIdx: 0 },
  'maarten paes': { skinIdx: 0, hairIdx: 2 },
  'jay idzes': { skinIdx: 1, hairIdx: 1 },
  'thom haye': { skinIdx: 1, hairIdx: 1 },
  'calvin verdonk': { skinIdx: 1, hairIdx: 1 },
  'kevin diks': { skinIdx: 1, hairIdx: 1 },
  'mees hilgers': { skinIdx: 1, hairIdx: 1 },
  'ivar jenner': { skinIdx: 1, hairIdx: 1 },
  'justin hubner': { skinIdx: 1, hairIdx: 2 },
  'rafael struick': { skinIdx: 1, hairIdx: 1 },
  'nathan tjoe-a-on': { skinIdx: 2, hairIdx: 0 },
  'ragnar oratmangoen': { skinIdx: 2, hairIdx: 0 },
  'ole romeny': { skinIdx: 1, hairIdx: 2 },
  'eliano reijnders': { skinIdx: 2, hairIdx: 0 },
  'sandro walsh': { skinIdx: 1, hairIdx: 1 },
  'sandy walsh': { skinIdx: 1, hairIdx: 1 },
  'jordi amat': { skinIdx: 1, hairIdx: 1 },
  'shayne pattynama': { skinIdx: 2, hairIdx: 0 },
  'beckham putra': { skinIdx: 2, hairIdx: 0 },
  'marc klok': { skinIdx: 1, hairIdx: 2 },
  'ilija spasojevic': { skinIdx: 1, hairIdx: 1 },
  'stefano lilipaly': { skinIdx: 2, hairIdx: 0 },
  'ernando ari': { skinIdx: 2, hairIdx: 0 },
  'nado argawinata': { skinIdx: 2, hairIdx: 0 },
  'nadeo argawinata': { skinIdx: 2, hairIdx: 0 },
  'muhammad ferarri': { skinIdx: 2, hairIdx: 0 },
  'rachmat irianto': { skinIdx: 2, hairIdx: 0 },
  'ricky kambuaya': { skinIdx: 3, hairIdx: 0 },
  'boaz solossa': { skinIdx: 4, hairIdx: 0 },
  'yanto basna': { skinIdx: 4, hairIdx: 0 },
  'malik risaldi': { skinIdx: 2, hairIdx: 0 },
  'septian david': { skinIdx: 2, hairIdx: 0 },
  'chanathip songkrasin': { skinIdx: 2, hairIdx: 0 },
  'supachai chaided': { skinIdx: 2, hairIdx: 0 },
  'theerathon bunmathan': { skinIdx: 2, hairIdx: 0 },
};

/**
 * Country skin-tone distributions weighted realistically (higher density on dominant local tone,
 * while retaining realistic multicultural diversity in European/American nations).
 */
const COUNTRY_SKIN_POOL: Record<string, readonly number[]> = {
  // Southeast Asia & Indonesia
  Indonesia: [2, 2, 2, 3, 1, 2],
  Thailand: [2, 2, 1, 2, 3],
  Malaysia: [2, 2, 3, 1],
  Vietnam: [1, 2, 1, 2],
  Singapura: [1, 2, 2, 3],
  Filipina: [2, 2, 3, 1],

  // East Asia
  Jepang: [1, 1, 1, 0, 2],
  'Korea Selatan': [1, 1, 1, 0],
  Tiongkok: [1, 1, 0, 2],

  // Middle East / North Africa
  'Arab Saudi': [2, 2, 3, 3, 1],
  Qatar: [2, 3, 2, 4],
  Maroko: [2, 2, 3, 1],
  Mesir: [2, 3, 3, 2],
  Iran: [1, 2, 2, 1],

  // Northern / Central / Eastern Europe
  Inggris: [0, 0, 0, 1, 3, 4],
  Jerman: [0, 0, 0, 1, 2, 3],
  Belanda: [0, 0, 1, 3, 4],
  Belgia: [0, 0, 1, 3, 4],
  Norwegia: [0, 0, 0, 0, 1],
  Swedia: [0, 0, 0, 1, 3],
  Denmark: [0, 0, 0, 0, 1],
  Polandia: [0, 0, 0, 1],
  Skotlandia: [0, 0, 0, 1],
  Irlandia: [0, 0, 0, 1],
  Austria: [0, 0, 0, 1],
  Swiss: [0, 0, 1, 3],
  Kroasia: [0, 0, 1, 1],
  Serbia: [0, 0, 1, 1],
  Ukraina: [0, 0, 0, 1],

  // Western / Southern Europe
  Spanyol: [1, 1, 0, 1, 2],
  Italia: [1, 0, 1, 1, 2],
  Portugal: [1, 1, 2, 3, 4],
  Prancis: [0, 1, 3, 4, 5, 4],
  Turki: [1, 1, 2, 0],
  Yunani: [1, 1, 0, 2],

  // Americas
  Argentina: [1, 1, 0, 2, 1],
  Brasil: [2, 3, 4, 1, 5, 2],
  Kolombia: [2, 3, 4, 2, 1],
  Uruguay: [1, 1, 2, 0, 3],
  Ekuador: [3, 4, 5, 2],
  Meksiko: [2, 2, 3, 1],
  'Amerika Serikat': [0, 1, 3, 4, 2],
  Kanada: [0, 1, 3, 4],

  // Sub-Saharan Africa
  Nigeria: [5, 5, 4, 5, 4],
  Senegal: [5, 5, 4, 5],
  Ghana: [5, 5, 4, 5],
  Kamerun: [5, 5, 4, 5],
  'Pantai Gading': [5, 5, 4, 5],
  Mali: [5, 5, 4, 5],
  'Afrika Selatan': [5, 4, 5, 3],
};

const COUNTRY_HAIR_POOL: Record<string, readonly number[]> = {
  Indonesia: [0, 0, 0, 1],
  Thailand: [0, 0, 1],
  Jepang: [0, 0, 1],
  'Korea Selatan': [0, 0, 1],
  'Arab Saudi': [0, 0, 1],
  Nigeria: [0, 0, 0, 1],
  Senegal: [0, 0, 0, 1],
  Ghana: [0, 0, 0, 1],
  Kamerun: [0, 0, 0, 1],
  'Pantai Gading': [0, 0, 0, 1],
  Brasil: [0, 1, 0, 2],
  Argentina: [0, 1, 1, 2, 3],
  Spanyol: [0, 1, 1, 2],
  Italia: [1, 0, 2, 1],
  Portugal: [0, 1, 1, 2],
  Prancis: [0, 1, 2, 0, 3],
  Inggris: [1, 2, 3, 0, 4, 5],
  Jerman: [2, 1, 3, 4, 0],
  Belanda: [2, 3, 4, 1, 0],
  Norwegia: [4, 3, 2],
  Swedia: [4, 3, 2, 1],
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Infers realistic skin tone and hair color from real-world player identity first,
 * then nationality & name patterns when unseeded.
 */
export function resolvePlayerAppearance(
  name: string,
  nationality?: string
): PlayerVisualTrait {
  const cleanName = (name || '').trim().toLowerCase();
  const hash = hashString(cleanName);
  const styleIdx = hash % 6;

  // 1. Direct real-world player appearance override
  const exact = REAL_PLAYER_APPEARANCE[cleanName];
  if (exact) {
    return {
      skin: SKIN_TONES[exact.skinIdx],
      hair: HAIR_TONES[exact.hairIdx],
      styleIdx,
    };
  }

  // 2. Surname / eastern-Indonesian ethnic hint (e.g. Papuan / Maluku names -> richer brown)
  if (
    nationality === 'Indonesia' &&
    /(solossa|sayuri|kambuaya|rumakiek|wanewar|basna|ferdinan|pahabol|koromat|wangai|bonai|mandowen)/i.test(
      cleanName
    )
  ) {
    return {
      skin: SKIN_TONES[3 + (hash % 2)], // #ba7f54 or #8b5636
      hair: HAIR_TONES[0],
      styleIdx,
    };
  }

  // 3. Naturalized / Dutch-Indonesian heritage hint
  if (
    nationality === 'Indonesia' &&
    /(van |verdonk|paes|idzes|haye|hilgers|jenner|hubner|struick|oratmangoen|walsh|pattynama|klok|reijnders)/i.test(
      cleanName
    )
  ) {
    return {
      skin: SKIN_TONES[1 + (hash % 2)],
      hair: HAIR_TONES[1 + (hash % 2)],
      styleIdx,
    };
  }

  // 4. Nationality demographic weighted selection
  const skinPool = (nationality && COUNTRY_SKIN_POOL[nationality]) || [0, 1, 2, 1, 3];
  const skinIdx = skinPool[hash % skinPool.length];

  let hairIdx: number;
  if (skinIdx >= 4) {
    // Rich/deep brown skin overwhelmingly has dark/jet black hair
    hairIdx = (hash >> 3) % 7 === 0 ? 1 : 0;
  } else {
    const hairPool = (nationality && COUNTRY_HAIR_POOL[nationality]) || [0, 1, 2, 1, 3];
    hairIdx = hairPool[(hash >> 3) % hairPool.length];
  }

  return {
    skin: SKIN_TONES[skinIdx],
    hair: HAIR_TONES[hairIdx],
    styleIdx,
  };
}
