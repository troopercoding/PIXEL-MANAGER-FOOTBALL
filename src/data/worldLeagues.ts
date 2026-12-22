import {
  ClubProfile,
  ClubTrophyRecord,
  CompetitionBracket,
  CompetitionKey,
  CompetitionTableRow,
  ContinentCode,
  FifaCountry,
  KitPattern,
  LeagueData,
} from '../types/game';

export function slugifyClubId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

interface RawLeagueDef {
  key: string;
  name: string;
  country: string;
  continent: ContinentCode;
  flag: string;
  color: string;
  tierStrength: number;
  promoCount: number;
  relegCount: number;
  broadcastCoeff: number;
  divisions: {
    name: string;
    clubs: string[];
  }[];
}

const CLUB_COLOR_MAP: Record<string, [string, string, string?, KitPattern?]> = {
  // England
  'Manchester City': ['#38bdf8', '#0f172a', '#f8fafc', 'solid'],
  Arsenal: ['#ef4444', '#f8fafc', '#1e293b', 'solid'],
  Liverpool: ['#dc2626', '#fbbf24', '#f8fafc', 'solid'],
  Chelsea: ['#2563eb', '#f8fafc', '#0f172a', 'solid'],
  'Manchester United': ['#b91c1c', '#111827', '#f8fafc', 'solid'],
  'Tottenham Hotspur': ['#f8fafc', '#1e293b', '#38bdf8', 'solid'],
  'Newcastle United': ['#111827', '#f8fafc', '#10b981', 'stripes'],
  'Aston Villa': ['#7c2d12', '#38bdf8', '#f8fafc', 'solid'],
  Brighton: ['#0284c7', '#f8fafc', '#facc15', 'stripes'],
  'West Ham United': ['#7f1d1d', '#38bdf8', '#f8fafc', 'hoops'],
  Fulham: ['#f8fafc', '#111827', '#ef4444', 'solid'],
  Brentford: ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  'Crystal Palace': ['#1d4ed8', '#dc2626', '#facc15', 'stripes'],
  Everton: ['#1d4ed8', '#f8fafc', '#facc15', 'solid'],
  Bournemouth: ['#b91c1c', '#111827', '#f8fafc', 'stripes'],
  Wolverhampton: ['#f59e0b', '#111827', '#f8fafc', 'solid'],
  'Nottingham Forest': ['#dc2626', '#f8fafc', '#1e293b', 'solid'],
  'Leicester City': ['#1d4ed8', '#f8fafc', '#facc15', 'solid'],
  'Ipswich Town': ['#1d4ed8', '#f8fafc', '#dc2626', 'solid'],
  Southampton: ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  'Leeds United': ['#f8fafc', '#eab308', '#1d4ed8', 'solid'],
  Burnley: ['#7c2d12', '#38bdf8', '#facc15', 'solid'],
  'Sheffield United': ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  Sunderland: ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  Middlesbrough: ['#dc2626', '#f8fafc', '#1e293b', 'hoops'],
  'Coventry City': ['#38bdf8', '#f8fafc', '#1e3a8a', 'stripes'],
  'Norwich City': ['#facc15', '#16a34a', '#f8fafc', 'halves'],
  Watford: ['#facc15', '#111827', '#dc2626', 'solid'],
  'West Brom': ['#1e3a8a', '#f8fafc', '#facc15', 'stripes'],
  'Blackburn Rovers': ['#2563eb', '#f8fafc', '#dc2626', 'halves'],
  'Bristol City': ['#dc2626', '#f8fafc', '#111827', 'solid'],
  'Hull City': ['#f59e0b', '#111827', '#f8fafc', 'stripes'],
  'Birmingham City': ['#1d4ed8', '#f8fafc', '#facc15', 'solid'],
  Wrexham: ['#dc2626', '#f8fafc', '#16a34a', 'solid'],
  'Bolton Wanderers': ['#f8fafc', '#1e3a8a', '#dc2626', 'solid'],
  'Charlton Athletic': ['#dc2626', '#f8fafc', '#111827', 'solid'],

  // Spain
  'Real Madrid': ['#f8fafc', '#d97706', '#1e3a8a', 'solid'],
  'FC Barcelona': ['#1d4ed8', '#b91c1c', '#facc15', 'stripes'],
  'Atletico Madrid': ['#dc2626', '#f8fafc', '#1e3a8a', 'stripes'],
  'Athletic Bilbao': ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  'Real Sociedad': ['#2563eb', '#f8fafc', '#111827', 'stripes'],
  Villarreal: ['#facc15', '#1e3a8a', '#f8fafc', 'solid'],
  'Real Betis': ['#16a34a', '#f8fafc', '#111827', 'stripes'],
  Sevilla: ['#f8fafc', '#dc2626', '#eab308', 'sash'],
  Valencia: ['#f8fafc', '#111827', '#f97316', 'solid'],
  Girona: ['#dc2626', '#f8fafc', '#1e3a8a', 'stripes'],
  Osasuna: ['#b91c1c', '#1e3a8a', '#f8fafc', 'solid'],
  'Celta Vigo': ['#38bdf8', '#f8fafc', '#dc2626', 'solid'],
  Mallorca: ['#dc2626', '#111827', '#facc15', 'solid'],
  'Rayo Vallecano': ['#f8fafc', '#dc2626', '#111827', 'sash'],
  Getafe: ['#1d4ed8', '#f8fafc', '#dc2626', 'solid'],
  Espanyol: ['#0284c7', '#f8fafc', '#1e3a8a', 'stripes'],
  Alaves: ['#1d4ed8', '#f8fafc', '#111827', 'stripes'],
  'Las Palmas': ['#facc15', '#1d4ed8', '#f8fafc', 'solid'],
  Leganes: ['#f8fafc', '#1d4ed8', '#16a34a', 'stripes'],
  'Real Valladolid': ['#7c3aed', '#f8fafc', '#facc15', 'stripes'],
  Levante: ['#1d4ed8', '#b91c1c', '#facc15', 'stripes'],
  'Real Zaragoza': ['#f8fafc', '#2563eb', '#facc15', 'solid'],
  Cadiz: ['#facc15', '#1d4ed8', '#f8fafc', 'solid'],
  Malaga: ['#0ea5e9', '#f8fafc', '#1e3a8a', 'stripes'],

  // Germany
  'Bayern Munich': ['#dc2626', '#f8fafc', '#1e3a8a', 'solid'],
  'Bayer Leverkusen': ['#111827', '#ef4444', '#f8fafc', 'sash'],
  'Borussia Dortmund': ['#facc15', '#111827', '#f8fafc', 'solid'],
  'RB Leipzig': ['#f8fafc', '#dc2626', '#1e3a8a', 'chevron'],
  'VfB Stuttgart': ['#f8fafc', '#dc2626', '#111827', 'hoops'],
  'Eintracht Frankfurt': ['#dc2626', '#111827', '#f8fafc', 'stripes'],
  'VfL Wolfsburg': ['#22c55e', '#f8fafc', '#14532d', 'chevron'],
  'Borussia Mgladbach': ['#f8fafc', '#16a34a', '#111827', 'stripes'],
  'SC Freiburg': ['#dc2626', '#111827', '#f8fafc', 'stripes'],
  'Werder Bremen': ['#16a34a', '#f8fafc', '#f97316', 'solid'],
  'St. Pauli': ['#78350f', '#f8fafc', '#dc2626', 'solid'],
  'Hamburger SV': ['#2563eb', '#f8fafc', '#111827', 'solid'],
  'FC Koln': ['#f8fafc', '#dc2626', '#111827', 'sash'],
  'Hertha Berlin': ['#2563eb', '#f8fafc', '#1e3a8a', 'stripes'],
  'Schalke 04': ['#1d4ed8', '#f8fafc', '#111827', 'solid'],
  'Dynamo Dresden': ['#facc15', '#111827', '#f8fafc', 'solid'],

  // Italy
  'Inter Milan': ['#1d4ed8', '#0f172a', '#facc15', 'stripes'],
  'AC Milan': ['#dc2626', '#0f172a', '#f8fafc', 'stripes'],
  Juventus: ['#f8fafc', '#111827', '#eab308', 'stripes'],
  Napoli: ['#0ea5e9', '#f8fafc', '#1e3a8a', 'solid'],
  Atalanta: ['#1d4ed8', '#111827', '#f8fafc', 'stripes'],
  'AS Roma': ['#991b1b', '#f59e0b', '#f8fafc', 'solid'],
  Lazio: ['#38bdf8', '#f8fafc', '#1e3a8a', 'solid'],
  Fiorentina: ['#7c3aed', '#f8fafc', '#eab308', 'solid'],
  Bologna: ['#b91c1c', '#1e3a8a', '#f8fafc', 'stripes'],
  Torino: ['#7f1d1d', '#f8fafc', '#111827', 'solid'],
  Udinese: ['#f8fafc', '#111827', '#facc15', 'stripes'],
  Genoa: ['#b91c1c', '#1e3a8a', '#facc15', 'halves'],
  Parma: ['#f8fafc', '#111827', '#facc15', 'chevron'],
  Como: ['#0284c7', '#f8fafc', '#1e3a8a', 'solid'],
  Cagliari: ['#b91c1c', '#1e3a8a', '#f8fafc', 'halves'],
  'Hellas Verona': ['#facc15', '#1e3a8a', '#f8fafc', 'solid'],
  Sassuolo: ['#16a34a', '#111827', '#f8fafc', 'stripes'],
  Palermo: ['#f472b6', '#111827', '#f8fafc', 'solid'],
  Sampdoria: ['#2563eb', '#f8fafc', '#dc2626', 'hoops'],

  // France
  'Paris Saint-Germain': ['#1e3a8a', '#dc2626', '#f8fafc', 'stripes'],
  'AS Monaco': ['#dc2626', '#f8fafc', '#eab308', 'sash'],
  'Olympique Marseille': ['#f8fafc', '#0ea5e9', '#eab308', 'solid'],
  'Lille OSC': ['#dc2626', '#1e3a8a', '#f8fafc', 'chevron'],
  'Olympique Lyon': ['#f8fafc', '#1d4ed8', '#dc2626', 'sash'],
  'RC Lens': ['#facc15', '#dc2626', '#111827', 'stripes'],
  'OGC Nice': ['#dc2626', '#111827', '#f8fafc', 'stripes'],
  'Stade Rennais': ['#dc2626', '#111827', '#f8fafc', 'solid'],
  'Saint-Etienne': ['#16a34a', '#f8fafc', '#111827', 'solid'],

  // Portugal & Netherlands
  'Sporting CP': ['#16a34a', '#f8fafc', '#111827', 'hoops'],
  'SL Benfica': ['#dc2626', '#f8fafc', '#111827', 'solid'],
  'FC Porto': ['#1d4ed8', '#f8fafc', '#facc15', 'stripes'],
  'SC Braga': ['#dc2626', '#f8fafc', '#facc15', 'solid'],
  'PSV Eindhoven': ['#dc2626', '#f8fafc', '#111827', 'stripes'],
  'Ajax Amsterdam': ['#f8fafc', '#dc2626', '#111827', 'stripes'],
  Feyenoord: ['#dc2626', '#f8fafc', '#111827', 'halves'],
  'AZ Alkmaar': ['#dc2626', '#f8fafc', '#111827', 'solid'],
  'FC Twente': ['#dc2626', '#f8fafc', '#1e3a8a', 'solid'],

  // Americas & Asia
  'Inter Miami': ['#f472b6', '#111827', '#f8fafc', 'solid'],
  LAFC: ['#111827', '#eab308', '#f8fafc', 'sash'],
  'LA Galaxy': ['#f8fafc', '#1e3a8a', '#facc15', 'sash'],
  'Seattle Sounders': ['#22c55e', '#1e3a8a', '#f8fafc', 'solid'],
  Flamengo: ['#dc2626', '#111827', '#f8fafc', 'hoops'],
  Palmeiras: ['#15803d', '#f8fafc', '#facc15', 'solid'],
  Botafogo: ['#111827', '#f8fafc', '#eab308', 'stripes'],
  'Sao Paulo': ['#f8fafc', '#dc2626', '#111827', 'hoops'],
  Corinthians: ['#f8fafc', '#111827', '#eab308', 'solid'],
  Santos: ['#f8fafc', '#111827', '#facc15', 'solid'],
  'Al-Hilal': ['#1d4ed8', '#f8fafc', '#38bdf8', 'solid'],
  'Al-Nassr': ['#eab308', '#1d4ed8', '#f8fafc', 'solid'],
  'Al-Ittihad': ['#facc15', '#111827', '#f8fafc', 'stripes'],
  'Al-Ahli': ['#16a34a', '#f8fafc', '#eab308', 'solid'],
  'Vissel Kobe': ['#991b1b', '#f8fafc', '#111827', 'solid'],
  'Urawa Reds': ['#dc2626', '#f8fafc', '#111827', 'solid'],
  'Kawasaki Frontale': ['#38bdf8', '#111827', '#f8fafc', 'stripes'],
  'Yokohama F. Marinos': ['#1d4ed8', '#dc2626', '#f8fafc', 'solid'],
  'Buriram United': ['#1e3a8a', '#f8fafc', '#f97316', 'solid'],
  'Bangkok United': ['#dc2626', '#111827', '#f8fafc', 'solid'],
  'BG Pathum United': ['#0284c7', '#f8fafc', '#1e3a8a', 'solid'],
  'Persib Bandung': ['#1d4ed8', '#f8fafc', '#38bdf8', 'solid'],
  'Persija Jakarta': ['#ea580c', '#f8fafc', '#dc2626', 'solid'],
  'Persebaya Surabaya': ['#16a34a', '#f8fafc', '#facc15', 'solid'],
  'Bali United': ['#dc2626', '#111827', '#f8fafc', 'stripes'],
  'Borneo FC': ['#ea580c', '#111827', '#f8fafc', 'solid'],
  'PSM Makassar': ['#991b1b', '#f8fafc', '#111827', 'solid'],
  'Dewa United': ['#eab308', '#111827', '#f8fafc', 'solid'],
  'Arema FC': ['#1d4ed8', '#f8fafc', '#eab308', 'solid'],
  'Persita Tangerang': ['#7c3aed', '#f8fafc', '#facc15', 'solid'],
  'PSIS Semarang': ['#1d4ed8', '#facc15', '#f8fafc', 'solid'],
  'Persik Kediri': ['#7c3aed', '#facc15', '#f8fafc', 'solid'],
  'Malut United': ['#dc2626', '#111827', '#facc15', 'sash'],
  'Madura United': ['#dc2626', '#f8fafc', '#111827', 'hoops'],
  'Barito Putera': ['#eab308', '#1e3a8a', '#f8fafc', 'solid'],
  'PSS Sleman': ['#15803d', '#f8fafc', '#111827', 'solid'],
  'Persis Solo': ['#dc2626', '#f8fafc', '#facc15', 'solid'],
  'Semen Padang': ['#b91c1c', '#facc15', '#111827', 'solid'],
  'PSBS Biak': ['#0284c7', '#f8fafc', '#facc15', 'solid'],
  'PSIM Yogyakarta': ['#1d4ed8', '#f8fafc', '#facc15', 'solid'],
  'Bhayangkara FC': ['#eab308', '#1e3a8a', '#f8fafc', 'solid'],
  'Sriwijaya FC': ['#eab308', '#16a34a', '#dc2626', 'stripes'],
  'Persela Lamongan': ['#38bdf8', '#1e3a8a', '#f8fafc', 'solid'],
  'PSMS Medan': ['#15803d', '#f8fafc', '#111827', 'solid'],
};

const PALETTE_BANK: [string, string, string, KitPattern][] = [
  ['#2563eb', '#f8fafc', '#facc15', 'stripes'],
  ['#dc2626', '#f8fafc', '#111827', 'solid'],
  ['#16a34a', '#f8fafc', '#0f172a', 'hoops'],
  ['#eab308', '#1e293b', '#f8fafc', 'sash'],
  ['#7c3aed', '#f8fafc', '#facc15', 'solid'],
  ['#ea580c', '#111827', '#f8fafc', 'halves'],
  ['#0284c7', '#f8fafc', '#f97316', 'chevron'],
  ['#be123c', '#f8fafc', '#fbbf24', 'stripes'],
  ['#0d9488', '#f8fafc', '#0f172a', 'solid'],
  ['#4f46e5', '#f8fafc', '#38bdf8', 'sash'],
  ['#991b1b', '#38bdf8', '#f8fafc', 'hoops'],
  ['#15803d', '#facc15', '#111827', 'stripes'],
  ['#1e3a8a', '#dc2626', '#f8fafc', 'halves'],
  ['#d97706', '#0f172a', '#f8fafc', 'chevron'],
  ['#0891b2', '#111827', '#facc15', 'stripes'],
  ['#b91c1c', '#facc15', '#111827', 'solid'],
  ['#059669', '#111827', '#f8fafc', 'sash'],
  ['#6d28d9', '#38bdf8', '#f8fafc', 'hoops'],
  ['#c2410c', '#f8fafc', '#1e293b', 'stripes'],
  ['#1d4ed8', '#eab308', '#f8fafc', 'chevron'],
];

const CLUB_NICKNAMES: Record<string, string> = {
  'Real Madrid': 'Los Blancos',
  'FC Barcelona': 'Blaugrana',
  'Atletico Madrid': 'Los Colchoneros',
  'Manchester City': 'The Citizens',
  Arsenal: 'The Gunners',
  Liverpool: 'The Reds',
  Chelsea: 'The Blues',
  'Manchester United': 'The Red Devils',
  'Bayern Munich': 'Die Roten',
  'Borussia Dortmund': 'Die Schwarzgelben',
  'Paris Saint-Germain': 'Les Parisiens',
  'Inter Milan': 'Nerazzurri',
  'AC Milan': 'Rossoneri',
  Juventus: 'Bianconeri',
  Brighton: 'The Seagulls',
  'Persib Bandung': 'Maung Bandung',
  'Persija Jakarta': 'Macan Kemayoran',
  'Persebaya Surabaya': 'Bajul Ijo',
  'Bali United': 'Serdadu Tridatu',
  'Arema FC': 'Singo Edan',
  'PSM Makassar': 'Juku Eja',
};

const STADIUM_NAMES: Record<string, [string, number]> = {
  'Real Madrid': ['Santiago Bernabeu', 81044],
  'FC Barcelona': ['Spotify Camp Nou', 99354],
  'Atletico Madrid': ['Civitas Metropolitano', 70460],
  'Manchester City': ['Etihad Stadium', 53400],
  Arsenal: ['Emirates Stadium', 60704],
  Liverpool: ['Anfield', 61276],
  Chelsea: ['Stamford Bridge', 40341],
  'Manchester United': ['Old Trafford', 74310],
  Brighton: ['American Express Stadium', 31876],
  'Bayern Munich': ['Allianz Arena', 75024],
  'Bayer Leverkusen': ['BayArena', 30210],
  'Borussia Dortmund': ['Signal Iduna Park', 81365],
  'Paris Saint-Germain': ['Parc des Princes', 47929],
  'Inter Milan': ['San Siro', 75817],
  'AC Milan': ['San Siro', 75817],
  Juventus: ['Allianz Stadium', 41507],
  'Inter Miami': ['Miami Freedom Park', 25000],
  Flamengo: ['Maracana', 78838],
  Palmeiras: ['Allianz Parque', 43713],
  'Al-Hilal': ['Kingdom Arena', 26000],
  'Al-Nassr': ['Al-Awwal Park', 25000],
  'Persib Bandung': ['Gelora Bandung Lautan Api', 38000],
  'Persija Jakarta': ['Jakarta International Stadium', 82000],
  'Persebaya Surabaya': ['Gelora Bung Tomo', 46806],
  'Bali United': ['Kapten I Wayan Dipta', 18000],
  'Arema FC': ['Kanjuruhan Stadium', 42449],
};

const HISTORICAL_CLUB_TROPHIES: Record<string, ClubTrophyRecord[]> = {
  'Real Madrid': [
    { title: '15x UEFA Champions League', season: '1956–2024' },
    { title: '36x La Liga Spanyol', season: '1932–2024' },
    { title: '20x Copa del Rey', season: '1905–2023' },
  ],
  'FC Barcelona': [
    { title: '5x UEFA Champions League', season: '1992–2015' },
    { title: '28x La Liga Spanyol', season: '1929–2025' },
    { title: '31x Copa del Rey', season: '1910–2021' },
  ],
  'Atletico Madrid': [
    { title: '11x La Liga Spanyol', season: '1940–2021' },
    { title: '3x UEFA Europa League', season: '2010–2018' },
  ],
  'Manchester City': [
    { title: '10x Liga Inggris', season: '1937–2024' },
    { title: '1x UEFA Champions League', season: '2022/2023' },
    { title: '1x FIFA Club World Cup', season: '2023' },
  ],
  Liverpool: [
    { title: '20x Liga Inggris', season: '1901–2025' },
    { title: '6x UEFA Champions League', season: '1977–2019' },
  ],
  'Manchester United': [
    { title: '20x Liga Inggris', season: '1908–2013' },
    { title: '3x UEFA Champions League', season: '1968–2008' },
  ],
  Arsenal: [
    { title: '13x Liga Inggris', season: '1931–2004' },
    { title: '14x FA Cup', season: '1930–2020' },
  ],
  Chelsea: [
    { title: '6x Liga Inggris', season: '1955–2017' },
    { title: '2x UEFA Champions League', season: '2012–2021' },
  ],
  'Bayern Munich': [
    { title: '33x Bundesliga', season: '1932–2025' },
    { title: '6x UEFA Champions League', season: '1974–2020' },
  ],
  'Borussia Dortmund': [
    { title: '8x Bundesliga', season: '1956–2012' },
    { title: '1x UEFA Champions League', season: '1996/1997' },
  ],
  'AC Milan': [
    { title: '7x UEFA Champions League', season: '1963–2007' },
    { title: '19x Serie A Italia', season: '1901–2022' },
  ],
  'Inter Milan': [
    { title: '20x Serie A Italia', season: '1910–2024' },
    { title: '3x UEFA Champions League', season: '1964–2010' },
  ],
  Juventus: [
    { title: '36x Serie A Italia', season: '1905–2020' },
    { title: '2x UEFA Champions League', season: '1985–1996' },
  ],
  'Paris Saint-Germain': [
    { title: '13x Ligue 1 Prancis', season: '1986–2025' },
    { title: '1x UEFA Champions League', season: '2024/2025' },
  ],
  'Ajax Amsterdam': [
    { title: '36x Eredivisie', season: '1918–2022' },
    { title: '4x UEFA Champions League', season: '1971–1995' },
  ],
  Flamengo: [
    { title: '3x Copa Libertadores', season: '1981–2022' },
    { title: '8x Brasileirao Serie A', season: '1980–2020' },
  ],
  Palmeiras: [
    { title: '12x Brasileirao Serie A', season: '1960–2023' },
    { title: '3x Copa Libertadores', season: '1999–2021' },
  ],
  'Al-Hilal': [
    { title: '19x Saudi Pro League', season: '1977–2024' },
    { title: '4x AFC Champions League', season: '1991–2021' },
  ],
  'Persib Bandung': [
    { title: '4x Liga Indonesia', season: '1995–2025' },
  ],
  'Persija Jakarta': [
    { title: '11x Kejuaraan Indonesia / Liga 1', season: '1931–2018' },
  ],
  'PSM Makassar': [
    { title: '7x Liga Indonesia', season: '1957–2023' },
  ],
  'Bali United': [
    { title: '2x Liga 1 Indonesia', season: '2019–2022' },
  ],
};

export const RAW_WORLD_LEAGUES: RawLeagueDef[] = [
  {
    key: 'england',
    name: 'Liga Inggris',
    country: 'Inggris',
    continent: 'EROPA',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    color: '#38bdf8',
    tierStrength: 1.0,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 2.5,
    divisions: [
      {
        name: 'Premier League (Div 1)',
        clubs: [
          'Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Manchester United',
          'Tottenham Hotspur', 'Newcastle United', 'Aston Villa', 'Brighton', 'West Ham United',
          'Fulham', 'Brentford', 'Crystal Palace', 'Everton', 'Bournemouth',
          'Wolverhampton', 'Nottingham Forest', 'Leicester City', 'Ipswich Town', 'Southampton',
        ],
      },
      {
        name: 'Championship (Div 2)',
        clubs: [
          'Leeds United', 'Burnley', 'Sheffield United', 'Sunderland', 'Middlesbrough',
          'Coventry City', 'Norwich City', 'Watford', 'West Brom', 'Blackburn Rovers',
          'Bristol City', 'Hull City', 'Stoke City', 'Millwall',
        ],
      },
      {
        name: 'League One (Div 3)',
        clubs: [
          'Birmingham City', 'Wrexham', 'Bolton Wanderers', 'Charlton Athletic', 'Reading',
          'Huddersfield Town', 'Barnsley', 'Wycombe', 'Stockport County', 'Blackpool',
        ],
      },
    ],
  },
  {
    key: 'spain',
    name: 'Liga Spanyol',
    country: 'Spanyol',
    continent: 'EROPA',
    flag: '🇪🇸',
    color: '#f59e0b',
    tierStrength: 0.99,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 2.15,
    divisions: [
      {
        name: 'La Liga (Div 1)',
        clubs: [
          'Real Madrid', 'FC Barcelona', 'Atletico Madrid', 'Athletic Bilbao', 'Real Sociedad',
          'Villarreal', 'Real Betis', 'Sevilla', 'Valencia', 'Girona',
          'Osasuna', 'Celta Vigo', 'Mallorca', 'Rayo Vallecano', 'Getafe',
          'Espanyol', 'Alaves', 'Las Palmas', 'Leganes', 'Real Valladolid',
        ],
      },
      {
        name: 'LaLiga 2 (Div 2)',
        clubs: [
          'Levante', 'Racing Santander', 'Elche', 'Real Oviedo', 'Real Zaragoza',
          'Cadiz', 'Almeria', 'Granada', 'Sporting Gijon', 'Eibar', 'Huesca', 'Malaga',
        ],
      },
      {
        name: 'Primera Federacion (Div 3)',
        clubs: [
          'Hercules', 'Real Murcia', 'UD Ibiza', 'Gimnastic', 'Alcorcon',
          'Ponferradina', 'Cultural Leonesa', 'Real Union', 'Marbella', 'Algeciras',
        ],
      },
    ],
  },
  {
    key: 'germany',
    name: 'Liga Jerman',
    country: 'Jerman',
    continent: 'EROPA',
    flag: '🇩🇪',
    color: '#ef4444',
    tierStrength: 0.97,
    promoCount: 2,
    relegCount: 2,
    broadcastCoeff: 1.95,
    divisions: [
      {
        name: 'Bundesliga (Div 1)',
        clubs: [
          'Bayern Munich', 'Bayer Leverkusen', 'Borussia Dortmund', 'RB Leipzig', 'VfB Stuttgart',
          'Eintracht Frankfurt', 'VfL Wolfsburg', 'Borussia Mgladbach', 'SC Freiburg', 'TSG Hoffenheim',
          'Werder Bremen', 'FC Augsburg', 'Union Berlin', 'Mainz 05', 'Heidenheim',
          'VfL Bochum', 'St. Pauli', 'Holstein Kiel',
        ],
      },
      {
        name: '2. Bundesliga (Div 2)',
        clubs: [
          'Hamburger SV', 'FC Koln', 'Hertha Berlin', 'Schalke 04', 'Fortuna Dusseldorf',
          'Hannover 96', 'Karlsruher SC', 'Nurnberg', 'Paderborn', 'Darmstadt 98', 'Kaiserslautern', 'Magdeburg',
        ],
      },
      {
        name: '3. Liga (Div 3)',
        clubs: [
          'Dynamo Dresden', 'Arminia Bielefeld', '1860 Munich', 'Hansa Rostock', 'FC Ingolstadt',
          'Energie Cottbus', 'Rot-Weiss Essen', 'Saarbrucken', 'SV Sandhausen', 'Alemannia Aachen',
        ],
      },
    ],
  },
  {
    key: 'italy',
    name: 'Liga Italia',
    country: 'Italia',
    continent: 'EROPA',
    flag: '🇮🇹',
    color: '#10b981',
    tierStrength: 0.97,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 2.05,
    divisions: [
      {
        name: 'Serie A (Div 1)',
        clubs: [
          'Inter Milan', 'AC Milan', 'Juventus', 'Napoli', 'Atalanta',
          'AS Roma', 'Lazio', 'Fiorentina', 'Bologna', 'Torino',
          'Udinese', 'Genoa', 'Parma', 'Como', 'Empoli',
          'Cagliari', 'Hellas Verona', 'Lecce', 'Monza', 'Venezia',
        ],
      },
      {
        name: 'Serie B (Div 2)',
        clubs: [
          'Sassuolo', 'Palermo', 'Sampdoria', 'Cremonese', 'Pisa',
          'Spezia', 'Bari', 'Salernitana', 'Brescia', 'Frosinone', 'Modena', 'Cesena',
        ],
      },
      {
        name: 'Serie C (Div 3)',
        clubs: [
          'Catania', 'LR Vicenza', 'Padova', 'Triestina', 'Ternana',
          'Pescara', 'Avellino', 'Benevento', 'Perugia', 'SPAL',
        ],
      },
    ],
  },
  {
    key: 'france',
    name: 'Liga Prancis',
    country: 'Prancis',
    continent: 'EROPA',
    flag: '🇫🇷',
    color: '#60a5fa',
    tierStrength: 0.94,
    promoCount: 2,
    relegCount: 2,
    broadcastCoeff: 1.65,
    divisions: [
      {
        name: 'Ligue 1 (Div 1)',
        clubs: [
          'Paris Saint-Germain', 'AS Monaco', 'Olympique Marseille', 'Lille OSC', 'Olympique Lyon',
          'RC Lens', 'OGC Nice', 'Stade Rennais', 'Stade Brestois', 'Stade de Reims',
          'Toulouse FC', 'RC Strasbourg', 'Montpellier', 'FC Nantes', 'AJ Auxerre',
          'Angers SCO', 'Saint-Etienne', 'Le Havre',
        ],
      },
      {
        name: 'Ligue 2 (Div 2)',
        clubs: [
          'FC Metz', 'FC Lorient', 'Paris FC', 'SC Bastia', 'SM Caen',
          'EA Guingamp', 'AC Ajaccio', 'Grenoble', 'Amiens SC', 'Rodez AF', 'Clermont Foot', 'Troyes',
        ],
      },
      {
        name: 'Championnat National (Div 3)',
        clubs: [
          'Dijon FCO', 'FC Sochaux', 'AS Nancy', 'Valenciennes', 'Le Mans FC',
          'US Orleans', 'Rouen', 'Chateauroux', 'Nimes', 'Versailles',
        ],
      },
    ],
  },
  {
    key: 'portugal',
    name: 'Liga Portugal',
    country: 'Portugal',
    continent: 'EROPA',
    flag: '🇵🇹',
    color: '#22c55e',
    tierStrength: 0.89,
    promoCount: 2,
    relegCount: 2,
    broadcastCoeff: 1.3,
    divisions: [
      {
        name: 'Liga Portugal (Div 1)',
        clubs: [
          'Sporting CP', 'SL Benfica', 'FC Porto', 'SC Braga', 'Vitoria SC',
          'Famalicao', 'Gil Vicente', 'Boavista', 'Rio Ave', 'Moreirense',
          'Santa Clara', 'Casa Pia', 'Estoril Praia', 'FC Arouca', 'SC Farense',
          'Estrela Amadora', 'AVS Futebol', 'CD Nacional',
        ],
      },
      {
        name: 'Liga Portugal 2 (Div 2)',
        clubs: [
          'FC Vizela', 'GD Chaves', 'CS Maritimo', 'Pacos de Ferreira', 'Torreense',
          'Academico Viseu', 'Feirense', 'Penafiel', 'Leixoes', 'Tondela',
        ],
      },
      {
        name: 'Liga 3 (Div 3)',
        clubs: [
          'Belenenses', 'Varzim', 'Braga B', 'Sporting B', 'Academica Coimbra',
          'Fafe', 'Trofense', 'Covilha',
        ],
      },
    ],
  },
  {
    key: 'netherlands',
    name: 'Liga Belanda',
    country: 'Belanda',
    continent: 'EROPA',
    flag: '🇳🇱',
    color: '#fb923c',
    tierStrength: 0.88,
    promoCount: 2,
    relegCount: 2,
    broadcastCoeff: 1.3,
    divisions: [
      {
        name: 'Eredivisie (Div 1)',
        clubs: [
          'PSV Eindhoven', 'Feyenoord', 'Ajax Amsterdam', 'AZ Alkmaar', 'FC Twente',
          'FC Utrecht', 'SC Heerenveen', 'FC Groningen', 'Go Ahead Eagles', 'NEC Nijmegen',
          'Sparta Rotterdam', 'NAC Breda', 'PEC Zwolle', 'Willem II', 'Heracles Almelo',
          'Almere City', 'RKC Waalwijk', 'Fortuna Sittard',
        ],
      },
      {
        name: 'Keuken Kampioen Divisie (Div 2)',
        clubs: [
          'Excelsior', 'Vitesse', 'FC Volendam', 'De Graafschap', 'SC Cambuur',
          'ADO Den Haag', 'Roda JC', 'MVV Maastricht', 'FC Emmen', 'FC Dordrecht',
        ],
      },
      {
        name: 'Tweede Divisie (Div 3)',
        clubs: [
          'VV Katwijk', 'SV Spakenburg', 'Quick Boys', 'Jong Sparta', 'Koninklijke HFC',
          'Rijnsburgse Boys', 'De Treffers', 'HHC Hardenberg',
        ],
      },
    ],
  },
  {
    key: 'brazil',
    name: 'Liga Brasil',
    country: 'Brasil',
    continent: 'AMERIKA',
    flag: '🇧🇷',
    color: '#eab308',
    tierStrength: 0.87,
    promoCount: 4,
    relegCount: 4,
    broadcastCoeff: 1.45,
    divisions: [
      {
        name: 'Brasileirao Serie A (Div 1)',
        clubs: [
          'Palmeiras', 'Flamengo', 'Botafogo', 'Atletico Mineiro', 'Sao Paulo',
          'Internacional', 'Corinthians', 'Santos', 'Fluminense', 'Gremio',
          'Cruzeiro', 'Bahia', 'Fortaleza', 'Athletico Paranaense', 'Vasco da Gama',
          'RB Bragantino', 'EC Vitoria', 'Juventude', 'Criciuma', 'Atletico Goianiense',
        ],
      },
      {
        name: 'Brasileirao Serie B (Div 2)',
        clubs: [
          'Sport Recife', 'Ceara', 'Goias', 'Coritiba', 'America Mineiro',
          'Avai', 'Vila Nova', 'Ponte Preta', 'Guarani', 'Paysandu',
        ],
      },
      {
        name: 'Brasileirao Serie C (Div 3)',
        clubs: [
          'Remo', 'Ferroviaria', 'Volta Redonda', 'Athletic Club', 'Nautico',
          'Figueirense', 'ABC', 'Sampaio Correa',
        ],
      },
    ],
  },
  {
    key: 'mls',
    name: 'Major League Soccer',
    country: 'Amerika Serikat',
    continent: 'AMERIKA',
    flag: '🇺🇸',
    color: '#38bdf8',
    tierStrength: 0.82,
    promoCount: 2,
    relegCount: 2,
    broadcastCoeff: 1.25,
    divisions: [
      {
        name: 'MLS (Div 1)',
        clubs: [
          'Inter Miami', 'LAFC', 'LA Galaxy', 'Columbus Crew', 'FC Cincinnati',
          'Seattle Sounders', 'Atlanta United', 'New York City FC', 'New York Red Bulls', 'Philadelphia Union',
          'Real Salt Lake', 'Orlando City', 'Houston Dynamo', 'Portland Timbers', 'Nashville SC',
          'Austin FC', 'Charlotte FC', 'Toronto FC',
        ],
      },
      {
        name: 'USL Championship (Div 2)',
        clubs: [
          'Louisville City', 'Phoenix Rising', 'Tampa Bay Rowdies', 'Sacramento Republic', 'San Antonio FC',
          'Charleston Battery', 'Indy Eleven', 'Orange County SC',
        ],
      },
      {
        name: 'USL League One (Div 3)',
        clubs: [
          'Union Omaha', 'Greenville Triumph', 'Forward Madison', 'Charlotte Independence', 'One Knoxville',
          'Tormenta FC', 'Spokane Velocity', 'Northern Colorado',
        ],
      },
    ],
  },
  {
    key: 'saudi',
    name: 'Saudi Pro League',
    country: 'Arab Saudi',
    continent: 'ASIA',
    flag: '🇸🇦',
    color: '#10b981',
    tierStrength: 0.83,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 1.4,
    divisions: [
      {
        name: 'Saudi Pro League (Div 1)',
        clubs: [
          'Al-Hilal', 'Al-Nassr', 'Al-Ittihad', 'Al-Ahli', 'Al-Qadsiah',
          'Al-Shabab', 'Al-Ettifaq', 'Al-Taawoun', 'Al-Fateh', 'Al-Fayha',
          'Damac FC', 'Al-Raed', 'Al-Khaleej', 'Al-Riyadh', 'Al-Okhdood',
          'Al-Kholood', 'Al-Orobah', 'Al-Wehda',
        ],
      },
      {
        name: 'Saudi First Division (Div 2)',
        clubs: [
          'Neom SC', 'Al-Hazem', 'Al-Faisaly', 'Al-Batin', 'Abha Club',
          'Al-Tai', 'Al-Adalah', 'Al-Jabalain',
        ],
      },
      {
        name: 'Saudi Second Division (Div 3)',
        clubs: [
          'Al-Diriyah', 'Al-Najma', 'Al-Jandal', 'Al-Safa', 'Ohod Club',
          'Al-Rawdhah', 'Hajer', 'Al-Ansar',
        ],
      },
    ],
  },
  {
    key: 'japan',
    name: 'J1 League (Jepang)',
    country: 'Jepang',
    continent: 'ASIA',
    flag: '🇯🇵',
    color: '#f43f5e',
    tierStrength: 0.79,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 1.15,
    divisions: [
      {
        name: 'J1 League (Div 1)',
        clubs: [
          'Vissel Kobe', 'Sanfrecce Hiroshima', 'Machida Zelvia', 'Gamba Osaka', 'Kashima Antlers',
          'Yokohama F. Marinos', 'Urawa Reds', 'FC Tokyo', 'Cerezo Osaka', 'Nagoya Grampus',
          'Kawasaki Frontale', 'Kashiwa Reysol', 'Albirex Niigata', 'Avispa Fukuoka', 'Tokyo Verdy',
          'Kyoto Sanga', 'Shonan Bellmare', 'Consadole Sapporo',
        ],
      },
      {
        name: 'J2 League (Div 2)',
        clubs: [
          'Shimizu S-Pulse', 'Yokohama FC', 'V-Varen Nagasaki', 'Vegalta Sendai', 'JEF United Chiba',
          'Ventforet Kofu', 'Montedio Yamagata', 'Oita Trinita',
        ],
      },
      {
        name: 'J3 League (Div 3)',
        clubs: [
          'Omiya Ardija', 'FC Imabari', 'Kataller Toyama', 'Matsumoto Yamaga', 'FC Gifu',
          'Fukushima United', 'AC Nagano Parceiro', 'Giravanz Kitakyushu',
        ],
      },
    ],
  },
  {
    key: 'thailand',
    name: 'Thai League',
    country: 'Thailand',
    continent: 'ASIA',
    flag: '🇹🇭',
    color: '#3b82f6',
    tierStrength: 0.73,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 0.95,
    divisions: [
      {
        name: 'Thai League 1 (Div 1)',
        clubs: [
          'Buriram United', 'Bangkok United', 'BG Pathum United', 'Port FC', 'Muangthong United',
          'Ratchaburi FC', 'Chiangrai United', 'PT Prachuap', 'Lamphun Warriors', 'Sukhothai FC',
          'Uthai Thani', 'Nakhon Ratchasima', 'Khon Kaen United', 'Nongbua Pitchaya', 'Rayong FC', 'Nakhon Pathom',
        ],
      },
      {
        name: 'Thai League 2 (Div 2)',
        clubs: [
          'Police Tero', 'Trat FC', 'Ayutthaya United', 'Phrae United', 'Chiangmai United',
          'Nakhon Si United', 'Chonburi FC', 'Lampang FC',
        ],
      },
      {
        name: 'Thai League 3 (Div 3)',
        clubs: [
          'Mahasarakham', 'Sisaket United', 'Bangkok FC', 'Songkhla FC', 'Pattani FC',
          'North Bangkok', 'Maejo United', 'Phitsanulok',
        ],
      },
    ],
  },
  {
    key: 'indonesia',
    name: 'Liga 1 Indonesia',
    country: 'Indonesia',
    continent: 'ASIA',
    flag: '🇮🇩',
    color: '#ef4444',
    tierStrength: 0.72,
    promoCount: 3,
    relegCount: 3,
    broadcastCoeff: 1.0,
    divisions: [
      {
        name: 'Liga 1 (Div 1)',
        clubs: [
          'Persib Bandung', 'Persija Jakarta', 'Persebaya Surabaya', 'Bali United', 'Borneo FC',
          'PSM Makassar', 'Dewa United', 'Arema FC', 'Persita Tangerang', 'PSIS Semarang',
          'Persik Kediri', 'Malut United', 'Madura United', 'Barito Putera', 'PSS Sleman',
          'Persis Solo', 'Semen Padang', 'PSBS Biak',
        ],
      },
      {
        name: 'Liga 2 (Div 2)',
        clubs: [
          'PSIM Yogyakarta', 'Bhayangkara FC', 'Persijap Jepara', 'PSPS Riau', 'Deltras FC',
          'Sriwijaya FC', 'Persela Lamongan', 'PSMS Medan', 'Persiraja Banda Aceh', 'Gresik United',
        ],
      },
      {
        name: 'Liga Nusantara (Div 3)',
        clubs: [
          'Sumut United', 'Tornado FC', 'NZR Sumbersari', 'Persekabpas', 'Persiba Balikpapan',
          'PSGC Ciamis', 'Persikab Bandung', 'Perserang',
        ],
      },
    ],
  },
];

export function buildInitialClubProfile(
  clubName: string,
  leagueKey: string,
  divIndex: number,
  rankIndex: number,
  tierStrength: number,
  _leagueColor: string
): ClubProfile {
  const id = slugifyClubId(clubName);
  const nameHash = Array.from(clubName).reduce(
    (acc, ch, i) => (acc + ch.charCodeAt(0) * (i + 3)) >>> 0,
    0
  );
  const mapped = CLUB_COLOR_MAP[clubName];
  const fallbackPalette = PALETTE_BANK[(nameHash + rankIndex * 3 + divIndex * 7) % PALETTE_BANK.length];
  const primaryColor = mapped ? mapped[0] : fallbackPalette[0];
  const secondaryColor = mapped ? mapped[1] : fallbackPalette[1];
  const thirdColor = mapped?.[2] || fallbackPalette[2];
  const kitPattern: KitPattern = mapped?.[3] || fallbackPalette[3];

  const stadiumInfo = STADIUM_NAMES[clubName];
  // Realistic exponential tier curve:
  // Div 1 giants (tier 1.0) = 90-91, mid-table = 78-84, bottom = 71-73;
  // Indonesia/Thai Div 1 = 58-74; Div 2 & Div 3 step down cleanly without flat compression.
  const topAnchor = 50 + Math.pow(tierStrength, 1.52) * 41;
  const divDrop = divIndex === 0 ? 0 : divIndex === 1 ? 18 : 26;
  const rankSlope = divIndex === 0 ? 0.85 : divIndex === 1 ? 0.72 : 0.65;
  const bracketDrop = divIndex === 0 ? (rankIndex >= 4 ? 1.5 : 0) + (rankIndex >= 10 ? 1.2 : 0) : 0;
  const rawOvr = Math.round(topAnchor - divDrop - rankIndex * rankSlope - bracketDrop);
  const baseOvr = Math.max(52, Math.min(91, rawOvr));

  const budgetBase =
    divIndex === 0
      ? Math.max(1.8, Math.round((Math.max(1, baseOvr - 56) * 4.4 * Math.pow(tierStrength, 1.4)) * 10) / 10)
      : divIndex === 1
      ? Math.max(0.8, Math.round((Math.max(1, baseOvr - 52) * 0.95 * tierStrength) * 10) / 10)
      : Math.max(0.3, Math.round((Math.max(1, baseOvr - 49) * 0.32) * 10) / 10);
  const cashReserveEurM = Math.max(1.0, Math.round(budgetBase * 1.45 * 10) / 10);

  const stadiumCap = stadiumInfo
    ? stadiumInfo[1]
    : Math.max(4500, Math.round(Math.max(2, baseOvr - 48) * 1350 * tierStrength));

  const foundedYear = 1882 + (nameHash % 125);
  const nickname =
    CLUB_NICKNAMES[clubName] ||
    (leagueKey === 'indonesia'
      ? `Laskar ${clubName.split(' ').slice(-1)[0]}`
      : `The ${clubName.split(' ')[0]}s`);

  const trophiesHistory = HISTORICAL_CLUB_TROPHIES[clubName]
    ? [...HISTORICAL_CLUB_TROPHIES[clubName]]
    : divIndex === 0 && rankIndex < 4
    ? [{ title: `1x Juara Regional ${leagueKey.toUpperCase()}`, season: `${1990 + (nameHash % 30)}` }]
    : [];

  const baseCoeffUnit =
    divIndex === 0
      ? Math.max(0.6, (baseOvr - 62) * 0.88 * tierStrength)
      : divIndex === 1
      ? Math.max(0.2, (baseOvr - 58) * 0.12 * tierStrength)
      : 0.08;
  const seasonCoeffHistory = Array.from({ length: 10 }, (_, idx) => {
    const wave = ((nameHash + idx * 7) % 9) * 0.12 - 0.35;
    return Math.max(0.2, Math.round((baseCoeffUnit + wave) * 1000) / 1000);
  });
  const coeff5Y =
    Math.round(seasonCoeffHistory.slice(-5).reduce((s, v) => s + v, 0) * 1000) / 1000;
  const coeff10Y =
    Math.round(seasonCoeffHistory.reduce((s, v) => s + v, 0) * 1000) / 1000;

  return {
    id,
    name: clubName,
    leagueKey,
    divIndex,
    primaryColor,
    secondaryColor,
    thirdColor,
    kitPattern,
    nickname,
    foundedYear,
    baseOvr,
    transferBudgetEurM: budgetBase,
    cashReserveEurM,
    wageBudgetEurK: Math.round(budgetBase * 12 + Math.max(15, baseOvr * 0.6)),
    reputation: Math.min(99, Math.max(36, baseOvr + (divIndex === 0 ? 4 : -4))),
    facilities: {
      stadiumName: stadiumInfo ? stadiumInfo[0] : `Stadion ${clubName.split(' ')[0]}`,
      stadiumCapacity: stadiumCap,
      stadiumLevel: divIndex === 0 ? (baseOvr >= 84 ? 5 : baseOvr >= 72 ? 4 : 3) : divIndex === 1 ? 3 : 2,
      trainingLevel: divIndex === 0 ? (baseOvr >= 84 ? 5 : baseOvr >= 72 ? 3 : 2) : 2,
      youthLevel: divIndex === 0 ? (baseOvr >= 82 ? 4 : 3) : 2,
      gymLevel: divIndex === 0 ? (baseOvr >= 84 ? 4 : baseOvr >= 72 ? 3 : 2) : 2,
      physioLevel: divIndex === 0 ? (baseOvr >= 84 ? 4 : baseOvr >= 72 ? 3 : 2) : 2,
      pitchLevel: divIndex === 0 ? (baseOvr >= 84 ? 5 : 3) : 2,
      merchandiseLevel: divIndex === 0 ? (baseOvr >= 84 ? 4 : baseOvr >= 72 ? 3 : 2) : 2,
    },
    trophiesHistory,
    seasonCoeffHistory,
    seasonCoeffCurrent: 0,
    coeff5Y,
    coeff10Y,
  };
}

export function buildInitialLeaguesMap(): Record<string, LeagueData> {
  const leagues: Record<string, LeagueData> = {};
  for (const def of RAW_WORLD_LEAGUES) {
    const divisions = def.divisions.map((div, divIndex) => {
      const clubs = div.clubs.map((cName, idx) =>
        buildInitialClubProfile(cName, def.key, divIndex, idx, def.tierStrength, def.color)
      );
      return {
        name: div.name,
        clubs,
        standings: clubs.map((c) => ({
          clubId: c.id,
          clubName: c.name,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          gf: 0,
          ga: 0,
          pts: 0,
          form: [],
        })),
        fixtures: [],
      };
    });
    const topClubs = divisions[0]?.clubs || [];
    const activeRep = Math.max(4, Math.min(8, Math.round(def.tierStrength * 7)));
    const assocCoeffHistory = Array.from({ length: 5 }, (_, sIdx) => {
      const avgTop =
        topClubs.slice(0, activeRep).reduce((s, c) => s + (c.seasonCoeffHistory?.[5 + sIdx] || 2), 0) /
        Math.max(1, activeRep);
      return Math.round(avgTop * 1000) / 1000;
    });
    const assocCoeff5Y =
      Math.round(assocCoeffHistory.reduce((s, v) => s + v, 0) * 1000) / 1000;

    leagues[def.key] = {
      key: def.key,
      name: def.name,
      country: def.country,
      continent: def.continent,
      flag: def.flag,
      color: def.color,
      promoCount: def.promoCount,
      relegCount: def.relegCount,
      broadcastCoeff: def.broadcastCoeff,
      assocCoeffHistory,
      assocCoeff5Y,
      divisions,
    };
  }
  return leagues;
}

// Reference: https://inside.fifa.com/fifa-rankings/world-ranking (Late-2026 official Men's FIFA Ranking)
export const INITIAL_FIFA_RANKINGS: FifaCountry[] = [
  { rank: 1, prevRank: 1, name: 'Spanyol', code: 'ESP', flag: '🇪🇸', confederation: 'UEFA', points: 2004.48, ovr: 89, worldCupYears: [2010], trophiesHistory: [{ title: 'Piala Dunia FIFA', year: 2010 }, { title: 'Euro UEFA (4x)', year: 2024 }] },
  { rank: 2, prevRank: 2, name: 'Argentina', code: 'ARG', flag: '🇦🇷', confederation: 'CONMEBOL', points: 1966.13, ovr: 88, worldCupYears: [1978, 1986, 2022], trophiesHistory: [{ title: 'Piala Dunia FIFA (3x)', year: 2022 }, { title: 'Copa America (16x)', year: 2024 }] },
  { rank: 3, prevRank: 3, name: 'Prancis', code: 'FRA', flag: '🇫🇷', confederation: 'UEFA', points: 1950.82, ovr: 88, worldCupYears: [1998, 2018], trophiesHistory: [{ title: 'Piala Dunia FIFA (2x)', year: 2018 }, { title: 'Euro UEFA (2x)', year: 2000 }] },
  { rank: 4, prevRank: 4, name: 'Inggris', code: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', confederation: 'UEFA', points: 1938.90, ovr: 87, worldCupYears: [1966], trophiesHistory: [{ title: 'Piala Dunia FIFA', year: 1966 }] },
  { rank: 5, prevRank: 6, name: 'Portugal', code: 'POR', flag: '🇵🇹', confederation: 'UEFA', points: 1801.28, ovr: 86, trophiesHistory: [{ title: 'Euro UEFA', year: 2016 }, { title: 'UEFA Nations League', year: 2019 }] },
  { rank: 6, prevRank: 5, name: 'Brasil', code: 'BRA', flag: '🇧🇷', confederation: 'CONMEBOL', points: 1800.91, ovr: 86, worldCupYears: [1958, 1962, 1970, 1994, 2002], trophiesHistory: [{ title: 'Piala Dunia FIFA (5x)', year: 2002 }, { title: 'Copa America (9x)', year: 2019 }] },
  { rank: 7, prevRank: 8, name: 'Maroko', code: 'MAR', flag: '🇲🇦', confederation: 'CAF', points: 1791.35, ovr: 83, trophiesHistory: [{ title: 'Piala Afrika (AFCON)', year: 1976 }, { title: 'Semifinal Piala Dunia', year: 2022 }] },
  { rank: 8, prevRank: 7, name: 'Belgia', code: 'BEL', flag: '🇧🇪', confederation: 'UEFA', points: 1790.37, ovr: 83, trophiesHistory: [{ title: 'Peringkat 3 Piala Dunia', year: 2018 }] },
  { rank: 9, prevRank: 9, name: 'Belanda', code: 'NED', flag: '🇳🇱', confederation: 'UEFA', points: 1774.06, ovr: 85, trophiesHistory: [{ title: 'Euro UEFA', year: 1988 }] },
  { rank: 10, prevRank: 11, name: 'Kolombia', code: 'COL', flag: '🇨🇴', confederation: 'CONMEBOL', points: 1735.90, ovr: 83, trophiesHistory: [{ title: 'Copa America', year: 2001 }] },
  { rank: 11, prevRank: 10, name: 'Jerman', code: 'GER', flag: '🇩🇪', confederation: 'UEFA', points: 1730.22, ovr: 85, worldCupYears: [1954, 1974, 1990, 2014], trophiesHistory: [{ title: 'Piala Dunia FIFA (4x)', year: 2014 }, { title: 'Euro UEFA (3x)', year: 1996 }] },
  { rank: 12, prevRank: 14, name: 'Swiss', code: 'SUI', flag: '🇨🇭', confederation: 'UEFA', points: 1726.15, ovr: 81 },
  { rank: 13, prevRank: 15, name: 'Meksiko', code: 'MEX', flag: '🇲🇽', confederation: 'CONCACAF', points: 1723.64, ovr: 80, trophiesHistory: [{ title: 'CONCACAF Gold Cup (12x)', year: 2023 }] },
  { rank: 14, prevRank: 12, name: 'Italia', code: 'ITA', flag: '🇮🇹', confederation: 'UEFA', points: 1712.40, ovr: 83, worldCupYears: [1934, 1938, 1982, 2006], trophiesHistory: [{ title: 'Piala Dunia FIFA (4x)', year: 2006 }, { title: 'Euro UEFA (2x)', year: 2020 }] },
  { rank: 15, prevRank: 13, name: 'Uruguay', code: 'URU', flag: '🇺🇾', confederation: 'CONMEBOL', points: 1702.85, ovr: 82, worldCupYears: [1930, 1950], trophiesHistory: [{ title: 'Piala Dunia FIFA (2x)', year: 1950 }, { title: 'Copa America (15x)', year: 2011 }] },
  { rank: 16, prevRank: 16, name: 'Kroasia', code: 'CRO', flag: '🇭🇷', confederation: 'UEFA', points: 1684.50, ovr: 81, trophiesHistory: [{ title: 'Runner-up Piala Dunia', year: 2018 }] },
  { rank: 17, prevRank: 17, name: 'Jepang', code: 'JPN', flag: '🇯🇵', confederation: 'AFC', points: 1665.20, ovr: 80, trophiesHistory: [{ title: 'Piala Asia AFC (4x)', year: 2011 }] },
  { rank: 18, prevRank: 18, name: 'Amerika Serikat', code: 'USA', flag: '🇺🇸', confederation: 'CONCACAF', points: 1644.10, ovr: 79, trophiesHistory: [{ title: 'CONCACAF Gold Cup (7x)', year: 2021 }] },
  { rank: 19, prevRank: 19, name: 'Senegal', code: 'SEN', flag: '🇸🇳', confederation: 'CAF', points: 1632.75, ovr: 80, trophiesHistory: [{ title: 'Piala Afrika (AFCON)', year: 2021 }] },
  { rank: 20, prevRank: 21, name: 'Korea Selatan', code: 'KOR', flag: '🇰🇷', confederation: 'AFC', points: 1618.40, ovr: 79, trophiesHistory: [{ title: 'Piala Asia AFC (2x)', year: 1960 }] },
  { rank: 21, prevRank: 20, name: 'Denmark', code: 'DEN', flag: '🇩🇰', confederation: 'UEFA', points: 1598.60, ovr: 79, trophiesHistory: [{ title: 'Euro UEFA', year: 1992 }] },
  { rank: 22, prevRank: 22, name: 'Austria', code: 'AUT', flag: '🇦🇹', confederation: 'UEFA', points: 1586.30, ovr: 78 },
  { rank: 23, prevRank: 23, name: 'Iran', code: 'IRN', flag: '🇮🇷', confederation: 'AFC', points: 1569.15, ovr: 77, trophiesHistory: [{ title: 'Piala Asia AFC (3x)', year: 1976 }] },
  { rank: 24, prevRank: 25, name: 'Turki', code: 'TUR', flag: '🇹🇷', confederation: 'UEFA', points: 1561.40, ovr: 79 },
  { rank: 25, prevRank: 24, name: 'Australia', code: 'AUS', flag: '🇦🇺', confederation: 'AFC', points: 1548.80, ovr: 77, trophiesHistory: [{ title: 'Piala Asia AFC', year: 2015 }] },
  { rank: 26, prevRank: 27, name: 'Ekuador', code: 'ECU', flag: '🇪🇨', confederation: 'CONMEBOL', points: 1541.25, ovr: 78 },
  { rank: 27, prevRank: 26, name: 'Ukraina', code: 'UKR', flag: '🇺🇦', confederation: 'UEFA', points: 1534.90, ovr: 77 },
  { rank: 28, prevRank: 29, name: 'Norwegia', code: 'NOR', flag: '🇳🇴', confederation: 'UEFA', points: 1528.45, ovr: 80 },
  { rank: 29, prevRank: 28, name: 'Swedia', code: 'SWE', flag: '🇸🇪', confederation: 'UEFA', points: 1519.70, ovr: 78 },
  { rank: 30, prevRank: 31, name: 'Kanada', code: 'CAN', flag: '🇨🇦', confederation: 'CONCACAF', points: 1514.20, ovr: 77, trophiesHistory: [{ title: 'CONCACAF Gold Cup', year: 2000 }] },
  { rank: 31, prevRank: 30, name: 'Polandia', code: 'POL', flag: '🇵🇱', confederation: 'UEFA', points: 1506.80, ovr: 77 },
  { rank: 32, prevRank: 32, name: 'Mesir', code: 'EGY', flag: '🇪🇬', confederation: 'CAF', points: 1498.55, ovr: 78, trophiesHistory: [{ title: 'Piala Afrika (AFCON 7x)', year: 2010 }] },
  { rank: 33, prevRank: 34, name: 'Nigeria', code: 'NGA', flag: '🇳🇬', confederation: 'CAF', points: 1489.10, ovr: 78, trophiesHistory: [{ title: 'Piala Afrika (AFCON 3x)', year: 2013 }] },
  { rank: 34, prevRank: 33, name: 'Pantai Gading', code: 'CIV', flag: '🇨🇮', confederation: 'CAF', points: 1482.40, ovr: 77, trophiesHistory: [{ title: 'Piala Afrika (AFCON 3x)', year: 2023 }] },
  { rank: 35, prevRank: 35, name: 'Arab Saudi', code: 'KSA', flag: '🇸🇦', confederation: 'AFC', points: 1476.30, ovr: 75, trophiesHistory: [{ title: 'Piala Asia AFC (3x)', year: 1996 }] },
  { rank: 36, prevRank: 36, name: 'Serbia', code: 'SRB', flag: '🇷🇸', confederation: 'UEFA', points: 1468.90, ovr: 76 },
  { rank: 37, prevRank: 38, name: 'Aljazair', code: 'ALG', flag: '🇩🇿', confederation: 'CAF', points: 1461.50, ovr: 76, trophiesHistory: [{ title: 'Piala Afrika (AFCON 2x)', year: 2019 }] },
  { rank: 38, prevRank: 37, name: 'Skotlandia', code: 'SCO', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', confederation: 'UEFA', points: 1452.10, ovr: 76 },
  { rank: 39, prevRank: 40, name: 'Qatar', code: 'QAT', flag: '🇶🇦', confederation: 'AFC', points: 1445.60, ovr: 74, trophiesHistory: [{ title: 'Piala Asia AFC (2x)', year: 2023 }] },
  { rank: 40, prevRank: 39, name: 'Yunani', code: 'GRE', flag: '🇬🇷', confederation: 'UEFA', points: 1438.80, ovr: 75, trophiesHistory: [{ title: 'Euro UEFA', year: 2004 }] },
  { rank: 41, prevRank: 42, name: 'Paraguay', code: 'PAR', flag: '🇵🇾', confederation: 'CONMEBOL', points: 1430.40, ovr: 75, trophiesHistory: [{ title: 'Copa America (2x)', year: 1979 }] },
  { rank: 42, prevRank: 41, name: 'Chili', code: 'CHI', flag: '🇨🇱', confederation: 'CONMEBOL', points: 1421.70, ovr: 74, trophiesHistory: [{ title: 'Copa America (2x)', year: 2016 }] },
  { rank: 43, prevRank: 43, name: 'Peru', code: 'PER', flag: '🇵🇪', confederation: 'CONMEBOL', points: 1412.50, ovr: 73, trophiesHistory: [{ title: 'Copa America (2x)', year: 1975 }] },
  { rank: 44, prevRank: 45, name: 'Kosta Rika', code: 'CRC', flag: '🇨🇷', confederation: 'CONCACAF', points: 1401.80, ovr: 73 },
  { rank: 45, prevRank: 44, name: 'Uzbekistan', code: 'UZB', flag: '🇺🇿', confederation: 'AFC', points: 1394.60, ovr: 74 },
  { rank: 46, prevRank: 46, name: 'Kamerun', code: 'CMR', flag: '🇨🇲', confederation: 'CAF', points: 1385.20, ovr: 75, trophiesHistory: [{ title: 'Piala Afrika (AFCON 5x)', year: 2017 }] },
  { rank: 47, prevRank: 48, name: 'Ghana', code: 'GHA', flag: '🇬🇭', confederation: 'CAF', points: 1372.90, ovr: 74, trophiesHistory: [{ title: 'Piala Afrika (AFCON 4x)', year: 1982 }] },
  { rank: 48, prevRank: 47, name: 'Selandia Baru', code: 'NZL', flag: '🇳🇿', confederation: 'OFC', points: 1304.10, ovr: 71, trophiesHistory: [{ title: 'OFC Nations Cup (6x)', year: 2024 }] },
  { rank: 96, prevRank: 98, name: 'Thailand', code: 'THA', flag: '🇹🇭', confederation: 'AFC', points: 1242.50, ovr: 69, trophiesHistory: [{ title: 'Piala AFF (7x)', year: 2022 }] },
  { rank: 115, prevRank: 122, name: 'Indonesia', code: 'IDN', flag: '🇮🇩', confederation: 'AFC', points: 1196.40, ovr: 72, trophiesHistory: [{ title: 'Medali Emas SEA Games', year: 2023 }] },
];

export function resolveWorldCupHostInfo(
  cycleYear: number,
  rankings: FifaCountry[] = INITIAL_FIFA_RANKINGS
): { hosts: string[]; centenaryHosts: string[] } {
  if (cycleYear === 2026) {
    return { hosts: ['Amerika Serikat', 'Kanada', 'Meksiko'], centenaryHosts: [] };
  }
  if (cycleYear === 2030) {
    return {
      hosts: ['Maroko', 'Portugal', 'Spanyol'],
      centenaryHosts: ['Argentina', 'Paraguay', 'Uruguay'],
    };
  }
  if (cycleYear === 2034) {
    return { hosts: ['Arab Saudi'], centenaryHosts: [] };
  }
  // Post-2034: random/seeded 1 or 2 co-hosts from eligible nations
  const eligible = rankings.filter(
    (c) =>
      ![
        'Amerika Serikat',
        'Kanada',
        'Meksiko',
        'Maroko',
        'Portugal',
        'Spanyol',
        'Arab Saudi',
      ].includes(c.name) && c.rank <= 120
  );
  const pool = eligible.length >= 4 ? eligible : rankings;
  const seed = Math.abs(cycleYear * 97 + 13);
  const twoHosts = seed % 2 === 0;
  const idx1 = seed % pool.length;
  const host1 = pool[idx1].name;
  if (!twoHosts) return { hosts: [host1], centenaryHosts: [] };
  const idx2 = (idx1 + 5 + (seed % 11)) % pool.length;
  const host2 = pool[idx2].name === host1 ? pool[(idx2 + 1) % pool.length].name : pool[idx2].name;
  return { hosts: [host1, host2], centenaryHosts: [] };
}

function createSeededRng(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffledCopy<T>(items: T[], rand: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function addDaysToISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return dateISO;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return Number.isNaN(dt.getTime()) ? dateISO : dt.toISOString().slice(0, 10);
}

function buildPotsFromRows(
  rows: { teamName: string; clubOvr?: number }[],
  potCount = 4,
  rand?: () => number
): { label: string; teams: string[] }[] {
  const sorted = [...rows].sort((a, b) => (b.clubOvr || 75) - (a.clubOvr || 75));
  const chunkSize = Math.max(1, Math.ceil(sorted.length / potCount));
  const pots: { label: string; teams: string[] }[] = [];
  for (let i = 0; i < potCount; i++) {
    const slice = sorted.slice(i * chunkSize, (i + 1) * chunkSize).map((r) => r.teamName);
    if (slice.length === 0) continue;
    pots.push({
      label: `Pot ${i + 1}`,
      teams: rand ? shuffledCopy(slice, rand) : slice,
    });
  }
  return pots;
}

function jitterSchedule(dates: string[], rand: () => number, maxShift = 2): string[] {
  return dates.map((d, idx) => {
    const offset = idx === 0 ? 0 : Math.floor(rand() * (maxShift + 1)) - Math.floor(maxShift / 2);
    return offset === 0 ? d : addDaysToISO(d, offset);
  });
}

function buildLeaguePhaseTable(teams: { name: string; flag: string; ovr: number }[]): CompetitionTableRow[] {
  return teams.map((t) => ({
    teamName: t.name,
    leagueFlag: t.flag,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    pts: 0,
    clubOvr: t.ovr,
  }));
}

function pairFromPotsOrShuffle(
  rows: CompetitionTableRow[],
  rand: () => number
): [string, string][] {
  const ordered = shuffledCopy(rows, rand);
  // Avoid pairing identical flag teams on Matchday 1 when possible
  for (let i = 0; i + 1 < ordered.length; i += 2) {
    const a = ordered[i];
    const b = ordered[i + 1];
    if (a.leagueFlag && b.leagueFlag && a.leagueFlag === b.leagueFlag) {
      const swapIdx = ordered.findIndex(
        (cand, idx) => idx > i + 1 && cand.leagueFlag !== a.leagueFlag
      );
      if (swapIdx >= 0) {
        [ordered[i + 1], ordered[swapIdx]] = [ordered[swapIdx], ordered[i + 1]];
      }
    }
  }
  const pairs: [string, string][] = [];
  for (let i = 0; i + 1 < ordered.length; i += 2) {
    pairs.push([ordered[i].teamName, ordered[i + 1].teamName]);
  }
  return pairs;
}

function drawClubsIntoGroups(
  clubs: { name: string; flag: string; ovr: number }[],
  groupLabels: string[],
  rand: () => number,
  avoidSameFlag = true
): { table: CompetitionTableRow[]; pots: { label: string; teams: string[] }[]; pairs: [string, string][] } {
  const sorted = [...clubs].sort((a, b) => b.ovr - a.ovr);
  const gCount = groupLabels.length;
  const groups: Record<string, { name: string; flag: string; ovr: number }[]> = {};
  for (const g of groupLabels) groups[g] = [];

  const potSize = Math.max(1, Math.ceil(sorted.length / gCount));
  const pots: { label: string; teams: string[] }[] = [];

  for (let p = 0; p < Math.ceil(sorted.length / gCount); p++) {
    const potClubs = shuffledCopy(sorted.slice(p * gCount, (p + 1) * gCount), rand);
    if (potClubs.length === 0) continue;
    pots.push({ label: `Pot ${p + 1}`, teams: potClubs.map((c) => c.name) });

    const groupOrder = shuffledCopy(groupLabels, rand);
    for (const club of potClubs) {
      let chosen = groupOrder.find(
        (g) =>
          groups[g].length <= p &&
          (!avoidSameFlag || !groups[g].some((existing) => existing.flag === club.flag))
      );
      if (!chosen) {
        chosen = groupOrder.find((g) => groups[g].length <= p);
      }
      if (!chosen) {
        chosen = groupOrder.reduce((best, g) =>
          groups[g].length < groups[best].length ? g : best
        );
      }
      groups[chosen].push(club);
    }
  }
  void potSize;

  const table: CompetitionTableRow[] = [];
  const pairs: [string, string][] = [];
  for (const gLabel of groupLabels) {
    const members = shuffledCopy(groups[gLabel], rand);
    members.forEach((m) => {
      table.push({
        teamName: m.name,
        leagueFlag: m.flag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        pts: 0,
        groupName: gLabel,
        clubOvr: m.ovr,
      });
    });
    for (let i = 0; i + 1 < members.length; i += 2) {
      pairs.push([members[i].name, members[i + 1].name]);
    }
  }

  return { table, pots, pairs };
}

export function buildWorldCupGroupStage(
  cycleYear: number,
  rankings: FifaCountry[] = INITIAL_FIFA_RANKINGS,
  seed?: number
): {
  table: CompetitionTableRow[];
  hosts: string[];
  centenaryHosts: string[];
  pairs: [string, string][];
  pots: { label: string; teams: string[] }[];
} {
  const effectiveSeed =
    seed !== undefined
      ? seed
      : ((cycleYear * 2654435761) ^ Math.floor(Math.random() * 1_000_000_000)) >>> 0;
  const rand = createSeededRng(effectiveSeed);
  const { hosts, centenaryHosts } = resolveWorldCupHostInfo(cycleYear, rankings);
  const autoQualifiedNames = Array.from(new Set([...hosts, ...centenaryHosts]));
  const autoCountries = autoQualifiedNames
    .map((n) => rankings.find((r) => r.name === n))
    .filter((c): c is FifaCountry => Boolean(c));

  const others = rankings
    .filter((c) => !autoQualifiedNames.includes(c.name))
    .slice(0, 48 - autoCountries.length);

  const groupLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  const groups: Record<string, FifaCountry[]> = {};
  for (const g of groupLabels) groups[g] = [];

  // Place each host in a STRICTLY SEPARATE group (never same group!)
  const hostGroupOrder = shuffledCopy(groupLabels, rand);
  autoCountries.forEach((hostCountry, idx) => {
    const gLabel = hostGroupOrder[idx % hostGroupOrder.length];
    groups[gLabel].push(hostCountry);
  });

  // Pot 1 (hosts + top remaining), Pot 2, Pot 3, Pot 4
  const pot1Needed = Math.max(0, 12 - autoCountries.length);
  const pot1 = [...autoCountries, ...others.slice(0, pot1Needed)];
  const pot2 = others.slice(pot1Needed, pot1Needed + 12);
  const pot3 = others.slice(pot1Needed + 12, pot1Needed + 24);
  const pot4 = others.slice(pot1Needed + 24, pot1Needed + 36);

  const pots = [
    { label: 'Pot 1', teams: pot1.map((c) => `${c.flag} ${c.name}`) },
    { label: 'Pot 2', teams: pot2.map((c) => `${c.flag} ${c.name}`) },
    { label: 'Pot 3', teams: pot3.map((c) => `${c.flag} ${c.name}`) },
    { label: 'Pot 4', teams: pot4.map((c) => `${c.flag} ${c.name}`) },
  ];

  // Fill remaining Pot 1 slots into groups without hosts
  const openPot1Groups = shuffledCopy(
    groupLabels.filter((g) => groups[g].length === 0),
    rand
  );
  shuffledCopy(others.slice(0, pot1Needed), rand).forEach((team, idx) => {
    const g = openPot1Groups[idx % openPot1Groups.length];
    groups[g].push(team);
  });

  // Draw Pots 2-4 with confederation separation
  [pot2, pot3, pot4].forEach((potTeams, pIdx) => {
    const targetLen = pIdx + 2;
    const pool = shuffledCopy(potTeams, rand);
    const groupOrder = shuffledCopy(groupLabels, rand);
    for (const team of pool) {
      let chosen = groupOrder.find((g) => {
        if (groups[g].length >= targetLen) return false;
        const sameConf = groups[g].filter((m) => m.confederation === team.confederation).length;
        return team.confederation === 'UEFA' ? sameConf < 2 : sameConf < 1;
      });
      if (!chosen) {
        chosen = groupOrder.find((g) => groups[g].length < targetLen);
      }
      if (!chosen) {
        chosen = groupOrder.find((g) => groups[g].length < 4) || groupOrder[0];
      }
      groups[chosen].push(team);
    }
  });

  const table: CompetitionTableRow[] = [];
  const pairs: [string, string][] = [];
  for (const gLabel of groupLabels) {
    const members = groups[gLabel];
    members.forEach((m) => {
      table.push({
        teamName: `${m.flag} ${m.name}`,
        leagueFlag: m.flag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        pts: 0,
        groupName: `Grup ${gLabel}`,
        isHost: autoQualifiedNames.includes(m.name),
        clubOvr: m.ovr,
      });
    });
    if (members.length >= 4) {
      const mShuf = shuffledCopy(members, rand);
      pairs.push([`${mShuf[0].flag} ${mShuf[0].name}`, `${mShuf[1].flag} ${mShuf[1].name}`]);
      pairs.push([`${mShuf[2].flag} ${mShuf[2].name}`, `${mShuf[3].flag} ${mShuf[3].name}`]);
    }
  }

  return { table, hosts, centenaryHosts, pairs, pots };
}

export function buildInitialCompetitions(
  seasonStartYear = 2026,
  rankings: FifaCountry[] = INITIAL_FIFA_RANKINGS,
  seed?: number
): Record<CompetitionKey, CompetitionBracket> {
  const effectiveSeed =
    seed !== undefined
      ? seed
      : ((seasonStartYear * 2654435761) ^ Math.floor(Math.random() * 1_000_000_000) ^ Date.now()) >>> 0;
  const rand = createSeededRng(effectiveSeed);
  const seasonLabel = `${seasonStartYear}/${seasonStartYear + 1}`;

  // Anchored Pot 1 European elite + wide rotating pool so every season/career feels genuinely random
  const euroEliteCore: { name: string; flag: string; ovr: number }[] = [
    { name: 'Real Madrid', flag: '🇪🇸', ovr: 90 }, { name: 'Manchester City', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 89 },
    { name: 'FC Barcelona', flag: '🇪🇸', ovr: 89 }, { name: 'Arsenal', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 88 },
    { name: 'Liverpool', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 88 }, { name: 'Bayern Munich', flag: '🇩🇪', ovr: 88 },
    { name: 'Paris Saint-Germain', flag: '🇫🇷', ovr: 88 }, { name: 'Inter Milan', flag: '🇮🇹', ovr: 87 },
    { name: 'Bayer Leverkusen', flag: '🇩🇪', ovr: 86 }, { name: 'Atletico Madrid', flag: '🇪🇸', ovr: 86 },
  ];

  const euroPoolA: { name: string; flag: string; ovr: number }[] = [
    { name: 'Chelsea', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 86 }, { name: 'Borussia Dortmund', flag: '🇩🇪', ovr: 85 },
    { name: 'Juventus', flag: '🇮🇹', ovr: 85 }, { name: 'AC Milan', flag: '🇮🇹', ovr: 85 },
    { name: 'Napoli', flag: '🇮🇹', ovr: 85 }, { name: 'Sporting CP', flag: '🇵🇹', ovr: 84 },
    { name: 'SL Benfica', flag: '🇵🇹', ovr: 84 }, { name: 'PSV Eindhoven', flag: '🇳🇱', ovr: 83 },
    { name: 'RB Leipzig', flag: '🇩🇪', ovr: 84 }, { name: 'Atalanta', flag: '🇮🇹', ovr: 84 },
    { name: 'AS Monaco', flag: '🇫🇷', ovr: 83 }, { name: 'Lille OSC', flag: '🇫🇷', ovr: 82 },
    { name: 'Newcastle United', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 84 }, { name: 'Aston Villa', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 83 },
    { name: 'Athletic Bilbao', flag: '🇪🇸', ovr: 83 }, { name: 'Villarreal', flag: '🇪🇸', ovr: 82 },
    { name: 'VfB Stuttgart', flag: '🇩🇪', ovr: 82 }, { name: 'Eintracht Frankfurt', flag: '🇩🇪', ovr: 82 },
    { name: 'FC Porto', flag: '🇵🇹', ovr: 83 }, { name: 'Feyenoord', flag: '🇳🇱', ovr: 82 },
    { name: 'Ajax Amsterdam', flag: '🇳🇱', ovr: 82 }, { name: 'Olympique Marseille', flag: '🇫🇷', ovr: 82 },
    { name: 'AS Roma', flag: '🇮🇹', ovr: 82 }, { name: 'Bologna', flag: '🇮🇹', ovr: 80 },
    { name: 'Girona', flag: '🇪🇸', ovr: 80 }, { name: 'Stade Brestois', flag: '🇫🇷', ovr: 79 },
    { name: 'Manchester United', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 84 }, { name: 'Tottenham Hotspur', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 84 },
    { name: 'Lazio', flag: '🇮🇹', ovr: 83 }, { name: 'Real Sociedad', flag: '🇪🇸', ovr: 82 },
    { name: 'Real Betis', flag: '🇪🇸', ovr: 82 }, { name: 'Sevilla', flag: '🇪🇸', ovr: 81 },
    { name: 'Olympique Lyon', flag: '🇫🇷', ovr: 82 }, { name: 'Galatasaray', flag: '🇹🇷', ovr: 82 },
    { name: 'Fenerbahce', flag: '🇹🇷', ovr: 81 }, { name: 'Club Brugge', flag: '🇧🇪', ovr: 81 },
    { name: 'Celtic FC', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', ovr: 80 }, { name: 'RB Salzburg', flag: '🇦🇹', ovr: 80 },
    { name: 'Shakhtar Donetsk', flag: '🇺🇦', ovr: 80 },
  ];

  const euroPoolB: { name: string; flag: string; ovr: number }[] = [
    { name: 'OGC Nice', flag: '🇫🇷', ovr: 81 }, { name: 'SC Braga', flag: '🇵🇹', ovr: 81 },
    { name: 'AZ Alkmaar', flag: '🇳🇱', ovr: 80 }, { name: 'FC Twente', flag: '🇳🇱', ovr: 79 },
    { name: 'Brighton', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 81 }, { name: 'West Ham United', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 80 },
    { name: 'Fiorentina', flag: '🇮🇹', ovr: 81 }, { name: 'SC Freiburg', flag: '🇩🇪', ovr: 80 },
    { name: 'TSG Hoffenheim', flag: '🇩🇪', ovr: 79 }, { name: 'RC Lens', flag: '🇫🇷', ovr: 80 },
    { name: 'Stade Rennais', flag: '🇫🇷', ovr: 80 }, { name: 'Vitoria SC', flag: '🇵🇹', ovr: 78 },
    { name: 'FC Utrecht', flag: '🇳🇱', ovr: 78 }, { name: 'Valencia', flag: '🇪🇸', ovr: 79 },
    { name: 'Celta Vigo', flag: '🇪🇸', ovr: 79 }, { name: 'Fulham', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 79 },
    { name: 'Crystal Palace', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 79 }, { name: 'Torino', flag: '🇮🇹', ovr: 79 },
    { name: 'Udinese', flag: '🇮🇹', ovr: 78 }, { name: 'VfL Wolfsburg', flag: '🇩🇪', ovr: 79 },
    { name: 'Borussia Mgladbach', flag: '🇩🇪', ovr: 79 }, { name: 'Werder Bremen', flag: '🇩🇪', ovr: 78 },
    { name: 'Union Berlin', flag: '🇩🇪', ovr: 78 }, { name: 'Stade de Reims', flag: '🇫🇷', ovr: 78 },
    { name: 'Toulouse FC', flag: '🇫🇷', ovr: 77 }, { name: 'Famalicao', flag: '🇵🇹', ovr: 77 },
    { name: 'SC Heerenveen', flag: '🇳🇱', ovr: 76 }, { name: 'Osasuna', flag: '🇪🇸', ovr: 78 },
    { name: 'Bournemouth', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 79 }, { name: 'Rangers FC', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', ovr: 79 },
    { name: 'RSC Anderlecht', flag: '🇧🇪', ovr: 79 }, { name: 'Olympiacos', flag: '🇬🇷', ovr: 79 },
    { name: 'Slavia Prague', flag: '🇨🇿', ovr: 79 }, { name: 'Young Boys', flag: '🇨🇭', ovr: 78 },
  ];

  const euroPoolC: { name: string; flag: string; ovr: number }[] = [
    { name: 'Nottingham Forest', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 80 }, { name: 'Brentford', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 79 },
    { name: 'Everton', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 78 }, { name: 'Rayo Vallecano', flag: '🇪🇸', ovr: 78 },
    { name: 'Mallorca', flag: '🇪🇸', ovr: 77 }, { name: 'Getafe', flag: '🇪🇸', ovr: 77 },
    { name: 'Genoa', flag: '🇮🇹', ovr: 77 }, { name: 'Parma', flag: '🇮🇹', ovr: 77 },
    { name: 'Como', flag: '🇮🇹', ovr: 77 }, { name: 'Mainz 05', flag: '🇩🇪', ovr: 78 },
    { name: 'FC Augsburg', flag: '🇩🇪', ovr: 77 }, { name: 'Heidenheim', flag: '🇩🇪', ovr: 76 },
    { name: 'RC Strasbourg', flag: '🇫🇷', ovr: 78 }, { name: 'FC Nantes', flag: '🇫🇷', ovr: 76 },
    { name: 'Montpellier', flag: '🇫🇷', ovr: 75 }, { name: 'Gil Vicente', flag: '🇵🇹', ovr: 76 },
    { name: 'Boavista', flag: '🇵🇹', ovr: 75 }, { name: 'Rio Ave', flag: '🇵🇹', ovr: 75 },
    { name: 'FC Groningen', flag: '🇳🇱', ovr: 76 }, { name: 'Go Ahead Eagles', flag: '🇳🇱', ovr: 76 },
    { name: 'NEC Nijmegen', flag: '🇳🇱', ovr: 76 }, { name: 'Sparta Rotterdam', flag: '🇳🇱', ovr: 75 },
    { name: 'Wolverhampton', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 78 }, { name: 'Leicester City', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ovr: 77 },
    { name: 'Espanyol', flag: '🇪🇸', ovr: 76 }, { name: 'Alaves', flag: '🇪🇸', ovr: 76 },
    { name: 'Empoli', flag: '🇮🇹', ovr: 75 }, { name: 'Cagliari', flag: '🇮🇹', ovr: 75 },
    { name: 'St. Pauli', flag: '🇩🇪', ovr: 75 }, { name: 'AJ Auxerre', flag: '🇫🇷', ovr: 75 },
    { name: 'Moreirense', flag: '🇵🇹', ovr: 75 }, { name: 'Santa Clara', flag: '🇵🇹', ovr: 75 },
    { name: 'PEC Zwolle', flag: '🇳🇱', ovr: 74 }, { name: 'Heracles Almelo', flag: '🇳🇱', ovr: 74 },
    { name: 'Casa Pia', flag: '🇵🇹', ovr: 74 }, { name: 'NAC Breda', flag: '🇳🇱', ovr: 74 },
    { name: 'FC Basel', flag: '🇨🇭', ovr: 77 }, { name: 'Gent', flag: '🇧🇪', ovr: 77 },
    { name: 'Panathinaikos', flag: '🇬🇷', ovr: 77 }, { name: 'Besiktas', flag: '🇹🇷', ovr: 78 },
  ];

  // Strictly disjoint random selection for UCL / UEL / UECL (no club plays in two UEFA cups)
  const shuffledA = shuffledCopy(euroPoolA, rand);
  const uclClubs = [...euroEliteCore, ...shuffledA.slice(0, 26)];
  const usedUEFA = new Set(uclClubs.map((c) => c.name));

  const remainingForUel = shuffledCopy(
    [...shuffledA.slice(26), ...euroPoolB].filter((c) => !usedUEFA.has(c.name)),
    rand
  );
  const uelClubs = remainingForUel.slice(0, 36);
  uelClubs.forEach((c) => usedUEFA.add(c.name));

  const remainingForUecl = shuffledCopy(
    [...remainingForUel.slice(36), ...euroPoolC].filter((c) => !usedUEFA.has(c.name)),
    rand
  );
  const ueclClubs = remainingForUecl.slice(0, 36);

  const aclWestPool: { name: string; flag: string; ovr: number }[] = [
    { name: 'Al-Hilal', flag: '🇸🇦', ovr: 84 }, { name: 'Al-Nassr', flag: '🇸🇦', ovr: 82 },
    { name: 'Al-Ittihad', flag: '🇸🇦', ovr: 81 }, { name: 'Al-Ahli', flag: '🇸🇦', ovr: 81 },
    { name: 'Al-Qadsiah', flag: '🇸🇦', ovr: 78 }, { name: 'Al-Shabab', flag: '🇸🇦', ovr: 77 },
    { name: 'Al-Sadd', flag: '🇶🇦', ovr: 78 }, { name: 'Al-Duhail', flag: '🇶🇦', ovr: 77 },
    { name: 'Al-Ain', flag: '🇦🇪', ovr: 79 }, { name: 'Persepolis', flag: '🇮🇷', ovr: 77 },
    { name: 'Pakhtakor', flag: '🇺🇿', ovr: 75 },
  ];
  const aclEastPool: { name: string; flag: string; ovr: number }[] = [
    { name: 'Vissel Kobe', flag: '🇯🇵', ovr: 78 }, { name: 'Sanfrecce Hiroshima', flag: '🇯🇵', ovr: 77 },
    { name: 'Yokohama F. Marinos', flag: '🇯🇵', ovr: 77 }, { name: 'Urawa Reds', flag: '🇯🇵', ovr: 76 },
    { name: 'Kawasaki Frontale', flag: '🇯🇵', ovr: 76 }, { name: 'Ulsan HD', flag: '🇰🇷', ovr: 78 },
    { name: 'Jeonbuk Hyundai', flag: '🇰🇷', ovr: 76 }, { name: 'Buriram United', flag: '🇹🇭', ovr: 74 },
    { name: 'Bangkok United', flag: '🇹🇭', ovr: 73 }, { name: 'Persib Bandung', flag: '🇮🇩', ovr: 74 },
    { name: 'Persija Jakarta', flag: '🇮🇩', ovr: 73 }, { name: 'Johor Darul Tazim', flag: '🇲🇾', ovr: 75 },
    { name: 'Shanghai Port', flag: '🇨🇳', ovr: 76 }, { name: 'BG Pathum United', flag: '🇹🇭', ovr: 73 },
  ];

  const aclWestPick = shuffledCopy(aclWestPool, rand).slice(0, 8);
  const aclEastPick = shuffledCopy(aclEastPool, rand).slice(0, 8);
  const aclTable: CompetitionTableRow[] = [
    ...aclWestPick.map((c) => ({
      teamName: c.name, leagueFlag: c.flag, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0,
      groupName: 'Wilayah Barat', clubOvr: c.ovr,
    })),
    ...aclEastPick.map((c) => ({
      teamName: c.name, leagueFlag: c.flag, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0,
      groupName: 'Wilayah Timur', clubOvr: c.ovr,
    })),
  ];
  const aclPots = [
    { label: 'Pot Barat 1', teams: aclWestPick.slice(0, 4).map((c) => c.name) },
    { label: 'Pot Barat 2', teams: aclWestPick.slice(4, 8).map((c) => c.name) },
    { label: 'Pot Timur 1', teams: aclEastPick.slice(0, 4).map((c) => c.name) },
    { label: 'Pot Timur 2', teams: aclEastPick.slice(4, 8).map((c) => c.name) },
  ];
  const aclPairs: [string, string][] = [];
  const wS = shuffledCopy(aclWestPick, rand);
  const eS = shuffledCopy(aclEastPick, rand);
  for (let i = 0; i < 8; i += 2) {
    aclPairs.push([wS[i].name, wS[i + 1].name]);
    aclPairs.push([eS[i].name, eS[i + 1].name]);
  }

  const libPool: { name: string; flag: string; ovr: number }[] = [
    { name: 'Flamengo', flag: '🇧🇷', ovr: 84 }, { name: 'Palmeiras', flag: '🇧🇷', ovr: 84 },
    { name: 'Botafogo', flag: '🇧🇷', ovr: 82 }, { name: 'Sao Paulo', flag: '🇧🇷', ovr: 81 },
    { name: 'Atletico Mineiro', flag: '🇧🇷', ovr: 81 }, { name: 'Corinthians', flag: '🇧🇷', ovr: 80 },
    { name: 'Internacional', flag: '🇧🇷', ovr: 80 }, { name: 'Fluminense', flag: '🇧🇷', ovr: 79 },
    { name: 'Cruzeiro', flag: '🇧🇷', ovr: 79 }, { name: 'Gremio', flag: '🇧🇷', ovr: 79 },
    { name: 'Fortaleza', flag: '🇧🇷', ovr: 79 }, { name: 'River Plate', flag: '🇦🇷', ovr: 82 },
    { name: 'Boca Juniors', flag: '🇦🇷', ovr: 81 }, { name: 'Racing Club', flag: '🇦🇷', ovr: 80 },
    { name: 'Estudiantes LP', flag: '🇦🇷', ovr: 78 }, { name: 'Penarol', flag: '🇺🇾', ovr: 78 },
    { name: 'Nacional Montevideo', flag: '🇺🇾', ovr: 77 }, { name: 'Colo-Colo', flag: '🇨🇱', ovr: 77 },
    { name: 'LDU Quito', flag: '🇪🇨', ovr: 77 }, { name: 'Atletico Nacional', flag: '🇨🇴', ovr: 77 },
    { name: 'Santos', flag: '🇧🇷', ovr: 78 }, { name: 'Bahia', flag: '🇧🇷', ovr: 78 },
  ];
  const libPicked = shuffledCopy(libPool, rand).slice(0, 16);
  const libDraw = drawClubsIntoGroups(libPicked, ['Grup A', 'Grup B', 'Grup C', 'Grup D'], rand, true);

  const concacafPool: { name: string; flag: string; ovr: number }[] = [
    { name: 'Inter Miami', flag: '🇺🇸', ovr: 82 }, { name: 'Club America', flag: '🇲🇽', ovr: 81 },
    { name: 'Monterrey', flag: '🇲🇽', ovr: 81 }, { name: 'Tigres UANL', flag: '🇲🇽', ovr: 80 },
    { name: 'Cruz Azul', flag: '🇲🇽', ovr: 80 }, { name: 'Pachuca', flag: '🇲🇽', ovr: 78 },
    { name: 'Chivas Guadalajara', flag: '🇲🇽', ovr: 78 }, { name: 'LAFC', flag: '🇺🇸', ovr: 80 },
    { name: 'LA Galaxy', flag: '🇺🇸', ovr: 80 }, { name: 'Columbus Crew', flag: '🇺🇸', ovr: 79 },
    { name: 'FC Cincinnati', flag: '🇺🇸', ovr: 79 }, { name: 'Seattle Sounders', flag: '🇺🇸', ovr: 78 },
    { name: 'Atlanta United', flag: '🇺🇸', ovr: 78 }, { name: 'New York City FC', flag: '🇺🇸', ovr: 78 },
    { name: 'Philadelphia Union', flag: '🇺🇸', ovr: 77 }, { name: 'Orlando City', flag: '🇺🇸', ovr: 77 },
    { name: 'Toluca', flag: '🇲🇽', ovr: 79 }, { name: 'Toronto FC', flag: '🇺🇸', ovr: 75 },
    { name: 'New York Red Bulls', flag: '🇺🇸', ovr: 77 }, { name: 'Real Salt Lake', flag: '🇺🇸', ovr: 76 },
  ];
  const concacafPicked = shuffledCopy(concacafPool, rand).slice(0, 16);
  const concacafTable = buildLeaguePhaseTable(concacafPicked);
  const concacafPots = buildPotsFromRows(concacafTable, 2, rand);
  const concacafPairs = pairFromPotsOrShuffle(concacafTable, rand);

  const cwcPool: { name: string; flag: string; ovr: number }[] = [
    ...shuffledCopy(uclClubs, rand).slice(0, 6),
    ...shuffledCopy(libPool, rand).slice(0, 4),
    ...shuffledCopy(aclWestPool, rand).slice(0, 1),
    ...shuffledCopy(aclEastPool, rand).slice(0, 2),
    ...shuffledCopy(concacafPool, rand).slice(0, 2),
    { name: 'Al Ahly Cairo', flag: '🇪🇬', ovr: 78 },
    { name: 'Mamelodi Sundowns', flag: '🇿🇦', ovr: 76 },
    { name: 'Wydad Casablanca', flag: '🇲🇦', ovr: 75 },
    { name: 'Auckland City', flag: '🇳🇿', ovr: 68 },
  ];
  const uniqueCwcPool = Array.from(new Map(cwcPool.map((c) => [c.name, c])).values());
  const cwcPicked = shuffledCopy(uniqueCwcPool, rand).slice(0, 16);
  const cwcDraw = drawClubsIntoGroups(cwcPicked, ['Grup A', 'Grup B', 'Grup C', 'Grup D'], rand, true);

  const uclTable = buildLeaguePhaseTable(uclClubs);
  const uelTable = buildLeaguePhaseTable(uelClubs);
  const ueclTable = buildLeaguePhaseTable(ueclClubs);

  const uclDates = jitterSchedule(
    [
      `${seasonStartYear}-09-16`, `${seasonStartYear}-10-01`, `${seasonStartYear}-10-22`,
      `${seasonStartYear}-11-05`, `${seasonStartYear}-11-26`, `${seasonStartYear}-12-10`,
      `${seasonStartYear + 1}-01-21`, `${seasonStartYear + 1}-01-29`,
    ],
    rand
  );
  const uelDates = jitterSchedule(
    [
      `${seasonStartYear}-09-24`, `${seasonStartYear}-10-02`, `${seasonStartYear}-10-23`,
      `${seasonStartYear}-11-06`, `${seasonStartYear}-11-27`, `${seasonStartYear}-12-11`,
      `${seasonStartYear + 1}-01-22`, `${seasonStartYear + 1}-01-30`,
    ],
    rand
  );
  const ueclDates = jitterSchedule(
    [
      `${seasonStartYear}-10-03`, `${seasonStartYear}-10-24`, `${seasonStartYear}-11-07`,
      `${seasonStartYear}-11-28`, `${seasonStartYear}-12-12`, `${seasonStartYear}-12-19`,
    ],
    rand
  );
  const aclDates = jitterSchedule(
    [
      `${seasonStartYear}-09-17`, `${seasonStartYear}-10-01`, `${seasonStartYear}-10-22`,
      `${seasonStartYear}-11-05`, `${seasonStartYear}-11-26`, `${seasonStartYear}-12-03`,
    ],
    rand
  );
  const libDates = jitterSchedule(
    [
      `${seasonStartYear}-09-18`, `${seasonStartYear}-10-02`, `${seasonStartYear}-10-23`,
      `${seasonStartYear}-11-06`, `${seasonStartYear}-11-27`, `${seasonStartYear}-12-04`,
    ],
    rand
  );
  const concacafDates = jitterSchedule(
    [
      `${seasonStartYear + 1}-02-18`, `${seasonStartYear + 1}-03-11`,
      `${seasonStartYear + 1}-04-08`, `${seasonStartYear + 1}-05-16`,
    ],
    rand
  );
  const cwcDates = jitterSchedule(
    [
      `${seasonStartYear + 1}-06-15`, `${seasonStartYear + 1}-06-19`, `${seasonStartYear + 1}-06-23`,
    ],
    rand
  );

  const wcCycleYear =
    seasonStartYear <= 2026
      ? 2026
      : 2026 + Math.ceil((seasonStartYear - 2026) / 4) * 4;
  const wcSetup = buildWorldCupGroupStage(wcCycleYear, rankings, effectiveSeed + 997);
  const wcDates = [`${wcCycleYear}-06-12`, `${wcCycleYear}-06-18`, `${wcCycleYear}-06-24`];

  return {
    UCL: {
      key: 'UCL',
      title: `UEFA Champions League ${seasonLabel}`,
      subtitle: 'Format Liga 36 Klub (8 Matchday) → Play-off 9–24 → R16 → Final',
      phase: 'LEAGUE_PHASE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: uclTable,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 8,
      activePairs: pairFromPotsOrShuffle(uclTable, rand),
      pots: buildPotsFromRows(uclTable, 4, rand),
      scheduledDates: uclDates,
      drawDateISO: addDaysToISO(uclDates[0], -15),
      history: [],
    },
    UEL: {
      key: 'UEL',
      title: `UEFA Europa League ${seasonLabel}`,
      subtitle: 'Format Liga 36 Klub (8 Matchday) → Play-off 9–24 → R16 → Final',
      phase: 'LEAGUE_PHASE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: uelTable,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 8,
      activePairs: pairFromPotsOrShuffle(uelTable, rand),
      pots: buildPotsFromRows(uelTable, 4, rand),
      scheduledDates: uelDates,
      drawDateISO: addDaysToISO(uelDates[0], -15),
      history: [],
    },
    UECL: {
      key: 'UECL',
      title: `UEFA Conference League ${seasonLabel}`,
      subtitle: 'Format Liga 36 Klub (6 Matchday) → Play-off 9–24 → R16 → Final',
      phase: 'LEAGUE_PHASE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: ueclTable,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 6,
      activePairs: pairFromPotsOrShuffle(ueclTable, rand),
      pots: buildPotsFromRows(ueclTable, 4, rand),
      scheduledDates: ueclDates,
      drawDateISO: addDaysToISO(ueclDates[0], -15),
      history: [],
    },
    ACL: {
      key: 'ACL',
      title: `AFC Champions League Elite ${seasonLabel}`,
      subtitle: 'Liga Klub Elit Asia (Wilayah Barat & Timur) → R16 → Final',
      phase: 'GROUP_STAGE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: aclTable,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 6,
      activePairs: aclPairs,
      pots: aclPots,
      scheduledDates: aclDates,
      drawDateISO: addDaysToISO(aclDates[0], -15),
      history: [],
    },
    LIBERTADORES: {
      key: 'LIBERTADORES',
      title: `CONMEBOL Copa Libertadores ${seasonLabel}`,
      subtitle: 'Babak Grup Amerika Selatan (Grup A–D) → R16 → Final',
      phase: 'GROUP_STAGE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: libDraw.table,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 6,
      activePairs: libDraw.pairs,
      pots: libDraw.pots,
      scheduledDates: libDates,
      drawDateISO: addDaysToISO(libDates[0], -15),
      history: [],
    },
    CONCACAF: {
      key: 'CONCACAF',
      title: `CONCACAF Champions Cup ${seasonLabel}`,
      subtitle: 'Putaran 1 Amerika Utara & Tengah → Perempat Final → Final',
      phase: 'R16',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear,
      table: concacafTable,
      activePairs: concacafPairs,
      pots: concacafPots,
      scheduledDates: concacafDates,
      drawDateISO: addDaysToISO(concacafDates[0], -15),
      history: [],
    },
    CWC: {
      key: 'CWC',
      title: `FIFA Club World Cup ${seasonStartYear + 1}`,
      subtitle: 'Piala Dunia Antarklub (Grup A–D) → Babak Gugur → Final',
      phase: 'GROUP_STAGE',
      currentRoundIndex: 0,
      cycleYear: seasonStartYear + 1,
      table: cwcDraw.table,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 3,
      activePairs: cwcDraw.pairs,
      pots: cwcDraw.pots,
      scheduledDates: cwcDates,
      drawDateISO: addDaysToISO(cwcDates[0], -15),
      history: [],
    },
    WC: {
      key: 'WC',
      title: `FIFA World Cup ${wcCycleYear}`,
      subtitle: `Piala Dunia 48 Negara (12 Grup A–L, Tuan Rumah Terpisah Grup) → Babak 32 Besar → Final`,
      phase: 'GROUP_STAGE',
      currentRoundIndex: 0,
      cycleYear: wcCycleYear,
      table: wcSetup.table,
      leaguePhaseMatchday: 0,
      totalLeaguePhaseMatchdays: 3,
      hosts: wcSetup.hosts,
      centenaryHosts: wcSetup.centenaryHosts,
      activePairs: wcSetup.pairs,
      pots: wcSetup.pots,
      scheduledDates: wcDates,
      drawDateISO: addDaysToISO(wcDates[0], -15),
      history: [],
    },
  };
}

