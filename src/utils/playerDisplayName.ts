/**
 * Formats a player's full name into an authentic short football pitch / shirt display name,
 * matching real-world broadcasts and football games instead of blindly taking the last word.
 */

const EXACT_ALIAS_MAP: Record<string, string> = {
  // Real Madrid / La Liga
  'vinicius junior': 'Vini Jr.',
  'vinícius júnior': 'Vini Jr.',
  'vinicius jr': 'Vini Jr.',
  'vinicius jr.': 'Vini Jr.',
  'rodrygo goes': 'Rodrygo',
  'eder militao': 'Militão',
  'éder militão': 'Militão',
  'jude bellingham': 'Bellingham',
  'kylian mbappe': 'Mbappé',
  'kylian mbappé': 'Mbappé',
  'kylian mbappe lottin': 'Mbappé',
  'thibaut courtois': 'Courtois',
  'dani carvajal': 'Carvajal',
  'antonio rudiger': 'Rüdiger',
  'antonio rüdiger': 'Rüdiger',
  'aurelien tchouameni': 'Tchouaméni',
  'aurélien tchouaméni': 'Tchouaméni',
  'eduardo camavinga': 'Camavinga',
  'federico valverde': 'Valverde',
  'fede valverde': 'Valverde',
  'arda guler': 'Arda Güler',
  'arda güler': 'Arda Güler',
  'trent alexander-arnold': 'Trent',
  'marc-andre ter stegen': 'Ter Stegen',
  'marc-andré ter stegen': 'Ter Stegen',
  'lamine yamal': 'Lamine Yamal',
  'pau cubarsi': 'Cubarsí',
  'pau cubarsí': 'Cubarsí',
  'frenkie de jong': 'De Jong',
  'pedri gonzalez': 'Pedri',
  'pedri gonzález': 'Pedri',
  'pablo gavi': 'Gavi',
  'robert lewandowski': 'Lewandowski',
  'jules kounde': 'Koundé',
  'jules koundé': 'Koundé',
  'alejandro balde': 'Balde',
  'raphael raphinha': 'Raphinha',
  'dani olmo': 'Dani Olmo',
  'fermin lopez': 'Fermín',
  'fermín lópez': 'Fermín',
  'ronald araujo': 'Araújo',
  'ronald araújo': 'Araújo',
  'julian alvarez': 'J. Álvarez',
  'julián álvarez': 'J. Álvarez',
  'antoine griezmann': 'Griezmann',
  'jan oblak': 'Oblak',
  'rodrigo de paul': 'De Paul',
  'nico williams': 'N. Williams',
  'inaki williams': 'I. Williams',
  'iñaki williams': 'I. Williams',

  // Premier League
  'erling haaland': 'Haaland',
  'kevin de bruyne': 'De Bruyne',
  'bernardo silva': 'B. Silva',
  'ruben dias': 'Rúben Dias',
  'rúben dias': 'Rúben Dias',
  'josko gvardiol': 'Gvardiol',
  'joško gvardiol': 'Gvardiol',
  'ederson moraes': 'Ederson',
  'phil foden': 'Foden',
  'jeremy doku': 'Doku',
  'jérémy doku': 'Doku',
  'omar marmoush': 'Marmoush',
  'rodri hernandez': 'Rodri',
  'rodrigo hernandez': 'Rodri',
  'mohamed salah': 'M. Salah',
  'virgil van dijk': 'van Dijk',
  'alisson becker': 'Alisson',
  'alexis mac allister': 'Mac Allister',
  'dominik szoboszlai': 'Szoboszlai',
  'ryan gravenberch': 'Gravenberch',
  'luis diaz': 'Luis Díaz',
  'luis díaz': 'Luis Díaz',
  'diogo jota': 'D. Jota',
  'darwin nunez': 'Núñez',
  'darwin núñez': 'Núñez',
  'bukayo saka': 'Saka',
  'martin odegaard': 'Ødegaard',
  'martin ødegaard': 'Ødegaard',
  'declan rice': 'Rice',
  'william saliba': 'Saliba',
  'gabriel magalhaes': 'Gabriel',
  'gabriel magalhães': 'Gabriel',
  'gabriel martinelli': 'Martinelli',
  'kai havertz': 'Havertz',
  'david raya': 'Raya',
  'ben white': 'B. White',
  'bruno fernandes': 'B. Fernandes',
  'marcus rashford': 'Rashford',
  'alejandro garnacho': 'Garnacho',
  'lisandro martinez': 'L. Martínez',
  'lisandro martínez': 'L. Martínez',
  'matthijs de ligt': 'de Ligt',
  'kobbie mainoo': 'Mainoo',
  'rasmus hojlund': 'Højlund',
  'rasmus højlund': 'Højlund',
  'cole palmer': 'Palmer',
  'enzo fernandez': 'Enzo',
  'enzo fernández': 'Enzo',
  'moises caicedo': 'Caicedo',
  'moisés caicedo': 'Caicedo',
  'son heung-min': 'Son',
  'heung-min son': 'Son',
  'emile smith rowe': 'Smith Rowe',
  'jan paul van hecke': 'van Hecke',
  'sepp van den berg': 'van den Berg',
  'lucas paqueta': 'Paquetá',
  'lucas paquetá': 'Paquetá',
  'emiliano martinez': 'E. Martínez',
  'emiliano martínez': 'E. Martínez',
  'bruno guimaraes': 'Bruno G.',
  'bruno guimarães': 'Bruno G.',
  'joao pedro': 'João Pedro',
  'joão pedro': 'João Pedro',
  'pedro neto': 'Pedro Neto',
  'morgan gibbs-white': 'Gibbs-White',
  'callum hudson-odoi': 'Hudson-Odoi',
  'aaron wan-bissaka': 'Wan-Bissaka',
  'james ward-prowse': 'Ward-Prowse',
  'micky van de ven': 'van de Ven',

  // Europe others
  'harry kane': 'Kane',
  'jamal musiala': 'Musiala',
  'joshua kimmich': 'Kimmich',
  'alphonso davies': 'Davies',
  'dayot upamecano': 'Upamecano',
  'kim min-jae': 'Min-jae',
  'min-jae kim': 'Min-jae',
  'manuel neuer': 'Neuer',
  'michael olise': 'Olise',
  'florian wirtz': 'Wirtz',
  'granit xhaka': 'Xhaka',
  'jeremie frimpong': 'Frimpong',
  'ousmane dembele': 'Dembélé',
  'ousmane démbélé': 'Dembélé',
  'bradley barcola': 'Barcola',
  'khvicha kvaratskhelia': 'Kvara',
  'achraf hakimi': 'Hakimi',
  'gianluigi donnarumma': 'Donnarumma',
  'vitinha ferreira': 'Vitinha',
  'joao neves': 'João Neves',
  'joão neves': 'João Neves',
  'lautaro martinez': 'Lautaro',
  'lautaro martínez': 'Lautaro',
  'nicolo barella': 'Barella',
  'nicolò barella': 'Barella',
  'alessandro bastoni': 'Bastoni',
  'hakan calhanoglu': 'Çalhanoğlu',
  'hakan çalhanoğlu': 'Çalhanoğlu',
  'marcus thuram': 'M. Thuram',
  'rafael leao': 'R. Leão',
  'rafael leão': 'R. Leão',
  'theo hernandez': 'Theo',
  'theo hernández': 'Theo',
  'christian pulisic': 'Pulisic',
  'mike maignan': 'Maignan',
  'tijjani reijnders': 'T. Reijnders',
  'eliano reijnders': 'E. Reijnders',
  'cristiano ronaldo': 'C. Ronaldo',
  'lionel messi': 'Messi',
  'neymar jr': 'Neymar Jr.',
  'neymar jr.': 'Neymar Jr.',
  'neymar da silva': 'Neymar Jr.',
  'diogo costa': 'Diogo Costa',
  'joao felix': 'João Félix',
  'joão felix': 'João Félix',
  'joão félix': 'João Félix',
  'n\'golo kante': 'Kanté',
  'ngolo kante': 'Kanté',
  'n\'golo kanté': 'Kanté',

  // Indonesia & Southeast Asia
  'marselino ferdinan': 'Marselino',
  'rizky ridho': 'Rizky Ridho',
  'pratama arhan': 'Arhan',
  'asnawi mangkualam': 'Asnawi',
  'ernando ari': 'Ernando',
  'maarten paes': 'Paes',
  'jay idzes': 'Idzes',
  'thom haye': 'Haye',
  'calvin verdonk': 'Verdonk',
  'ragnar oratmangoen': 'Oratmangoen',
  'mees hilgers': 'Hilgers',
  'justin hubner': 'Hubner',
  'shayne pattynama': 'Pattynama',
  'sandy walsh': 'Walsh',
  'ivar jenner': 'Jenner',
  'rafael struick': 'Struick',
  'ole romeny': 'Romeny',
  'ramadhan sananta': 'Sananta',
  'malik risaldi': 'Malik R.',
  'marc klok': 'Klok',
  'beckham putra': 'Beckham',
  'stefano lilipaly': 'Lilipaly',
  'ricky kambuaya': 'Kambuaya',
  'reza arya pratama': 'Reza Arya',
  'rizky eka pratama': 'Rizky Eka',
  'rizky dwi pangestu': 'Rizky Dwi',
  'fajar fathur rahman': 'Fajar F.',
  'arief catur': 'Arief C.',
  'made andhika wijaya': 'Andhika W.',
  'bagas adi nugroho': 'Bagas Adi',
  'irfan jaya': 'Irfan Jaya',
  'ricky fajrin': 'Ricky Fajrin',
  'terens puhiri': 'Terens',
  'flavio silva': 'Flavio Silva',
  'bruno moreira': 'B. Moreira',
  'adilson maringa': 'Maringá',
  'fitrul dwi rustapa': 'Fitrul',
  'leo guntara': 'Leo Guntara',
  'leo gaucho': 'Leo Gaucho',
  'al-dawsari': 'Al-Dawsari',
};

const MULTI_WORD_PARTICLES = new Set([
  'van den',
  'van der',
  'van de',
  'de la',
  'de los',
  'de las',
  'de el',
  'da silva',
]);

const SINGLE_PARTICLES = new Set([
  'van',
  'von',
  'de',
  'del',
  'della',
  'di',
  'da',
  'dos',
  'das',
  'do',
  'ter',
  'ten',
  'den',
  'der',
  'el',
  'al',
  'la',
  'le',
  'st.',
  'st',
  'mac',
  'mc',
  'bin',
]);

const GENERATIONAL_SUFFIXES = new Set(['jr', 'jr.', 'júnior', 'junior', 'sr', 'sr.', 'ii', 'iii', 'iv']);

const INDONESIAN_COMMON_SURNAMES = new Set([
  'pratama',
  'putra',
  'wijaya',
  'saputra',
  'saputro',
  'setiawan',
  'hidayat',
  'rahman',
  'ramadhan',
  'ramadhani',
  'nugroho',
  'utama',
  'kusuma',
  'pangestu',
  'santoso',
  'maulana',
  'firdaus',
  'hakim',
  'hernawan',
  'siregar',
  'nasution',
]);

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Returns a concise, authentic pitch/shirt name for a football player.
 * E.g. "Kevin De Bruyne" -> "De Bruyne", "Vinícius Júnior" -> "Vini Jr.",
 * "Sepp van den Berg" -> "van den Berg", "Ernando Ari" -> "Ernando".
 */
export function getShortDisplayName(fullName: string, nationality?: string): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const lowerKey = normalizeKey(cleaned);
  if (EXACT_ALIAS_MAP[lowerKey]) {
    return EXACT_ALIAS_MAP[lowerKey];
  }

  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return parts[0];
  }

  // Handle generational suffix like "Neymar Jr." or "Vinícius Júnior"
  const lastLower = parts[parts.length - 1].toLowerCase();
  if (GENERATIONAL_SUFFIXES.has(lastLower) && parts.length >= 2) {
    const suffixClean = lastLower.startsWith('j') ? 'Jr.' : parts[parts.length - 1];
    const baseName = parts[parts.length - 2];
    const combined = `${baseName} ${suffixClean}`;
    if (combined.length <= 15) return combined;
    return `${baseName.slice(0, 10)} ${suffixClean}`;
  }

  // Handle two-word nobiliary particles (e.g. "Sepp van den Berg", "Micky van de Ven")
  if (parts.length >= 4) {
    const twoParticle = `${parts[parts.length - 3]} ${parts[parts.length - 2]}`.toLowerCase();
    if (MULTI_WORD_PARTICLES.has(twoParticle)) {
      return `${parts[parts.length - 3]} ${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
    }
  }

  // Handle single nobiliary particles (e.g. "Frenkie de Jong", "Jan Paul van Hecke", "Marc-André ter Stegen")
  if (parts.length >= 3) {
    const prevLower = parts[parts.length - 2].toLowerCase();
    if (SINGLE_PARTICLES.has(prevLower)) {
      const particleName = `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
      if (particleName.length <= 15) return particleName;
    }
  }

  // Handle double surname / well-known English hyphen-less style ("Smith Rowe" handled via map, fallback Indonesian pattern)
  const isIndonesian =
    (nationality || '').toLowerCase() === 'indonesia' ||
    INDONESIAN_COMMON_SURNAMES.has(lastLower);
  if (isIndonesian && parts.length >= 2) {
    // Indonesian players are typically recognized by first name or first two words
    if (parts.length === 2) {
      const fullTwo = `${parts[0]} ${parts[1]}`;
      if (fullTwo.length <= 12) return fullTwo;
      return parts[0];
    }
    if (parts.length >= 3) {
      const firstTwo = `${parts[0]} ${parts[1]}`;
      if (firstTwo.length <= 12) return firstTwo;
      return `${parts[0]} ${parts[1][0]}.`;
    }
  }

  const last = parts[parts.length - 1];
  // If surname is very short (<= 3 chars like "Li", "Wu", "De", "Al"), keep full 2-word name if short enough
  if (last.length <= 3 && parts.length === 2) {
    const full = `${parts[0]} ${last}`;
    if (full.length <= 13) return full;
  }

  return last;
}
