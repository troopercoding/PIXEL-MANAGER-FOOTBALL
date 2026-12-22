import { applyPlayerExpDelta, EXP_CONSTANTS } from './expAndMarket';
import {
  AwardCeremonyRecord,
  AwardWinnerSummary,
  CareerState,
  FormationId,
  FormationSlot,
  NewsItem,
  Player,
  PlayerAward,
  PositionGroup,
} from '../types/game';
import { getEffectiveOvrForSlot, getSlotsForFormation, slotRoleToGroup } from './formations';

export type SupporterMood = 'SENANG' | 'SEDIH' | 'MARAH' | 'KESEL';

export interface SocialCommentWithMood {
  author: string;
  text: string;
  mood: SupporterMood;
}

export function computeFanConfidence(
  wins: number,
  draws: number,
  losses: number,
  currentPos: number,
  totalClubs: number,
  boardConfidence: number
): number {
  const played = wins + draws + losses;
  const rankPct = totalClubs > 1 ? 1 - (currentPos - 1) / (totalClubs - 1) : 0.7;
  if (played === 0) {
    return Math.max(45, Math.min(92, Math.round(boardConfidence * 0.65 + rankPct * 25 + 10)));
  }
  const winRate = wins / played;
  const lossRate = losses / played;
  const score =
    48 +
    winRate * 40 -
    lossRate * 32 +
    (rankPct - 0.4) * 26 +
    (boardConfidence - 60) * 0.25;
  return Math.max(12, Math.min(99, Math.round(score)));
}

export function computeClubSocialMood(
  wins: number,
  draws: number,
  losses: number,
  currentPos: number,
  totalClubs: number
): 'HAPPY' | 'SAD' | 'ANGRY' | 'MIXED' {
  const played = wins + draws + losses;
  const rankRatio = totalClubs > 0 ? currentPos / totalClubs : 0.5;
  if (played === 0) return 'MIXED';
  const winRate = wins / played;
  const lossRate = losses / played;
  if (winRate >= 0.55 || rankRatio <= 0.25) return 'HAPPY';
  if (lossRate >= 0.5 || rankRatio >= 0.75) return 'ANGRY';
  if (lossRate > winRate || rankRatio >= 0.55) return 'SAD';
  return 'MIXED';
}

export function generateClubSocialComments(
  clubName: string,
  managerName: string,
  overallMood: 'HAPPY' | 'SAD' | 'ANGRY' | 'MIXED',
  seed = 0
): { likesCount: string; comments: SocialCommentWithMood[] } {
  const handles = [
    '@ultras_tribun',
    '@reza_suporter',
    '@nabila_fans',
    '@agus_bola90',
    '@dimas_curva',
    '@rina_stadion',
    '@bayu_kop',
    '@sari_jersey',
    '@farhan_awayday',
    '@putri_nordtribun',
    '@aldo_taktik',
    '@maya_matchday',
  ];
  const s = Math.abs(seed);
  const pickAuthor = (idx: number) => handles[(s + idx * 5) % handles.length];
  const pickFrom = <T,>(arr: T[], offset: number): T => arr[(s + offset) % arr.length];

  if (overallMood === 'HAPPY') {
    const happyPool = [
      `Luar biasa ${clubName}! Mainnya rapi banget, optimis juara musim ini!`,
      `Racikan ${managerName} bikin lawan gak berkutik. Gas terus tren positifnya!`,
      `Udah lama gak liat tribun seramai dan sesenang ini. Bangga banget!`,
      `Chemistry tim lagi gacor parah, semua pemain saling nutup ruang!`,
      `Dari menit pertama sampai peluit akhir, mental pemenang ${clubName} kelihatan banget!`,
      `Respek buat ${managerName}, keputusan rotasinya selalu tepat sasaran.`,
      `Ini baru identitas asli ${clubName}. Lawan berikutnya pasti ketar-ketir!`,
    ];
    const slightAnnoyPool = [
      `Senang sih menang terus, tapi kesel dikit tadi beberapa peluang emas malah melayang.`,
      `Mantap tiga poin, cuma kesel sedikit di 10 menit akhir sempat kecolongan fokus.`,
      `Hasil oke, tapi kesel aja wasit tadi gampang banget kasih pelanggaran ringan.`,
    ];
    const emotionalPool = [
      `Makin terharu liat perjuangan tim, teringat musim lalu yang berat banget.`,
      `Sedih terharu liat pemain muda akademi mulai dipercaya tampil penuh.`,
    ];
    return {
      likesCount: `${142 + (s % 128)}.${(s * 3) % 9}K`,
      comments: [
        { author: pickAuthor(0), mood: 'SENANG', text: pickFrom(happyPool, 0) },
        { author: pickAuthor(1), mood: 'SENANG', text: pickFrom(happyPool, 2) },
        { author: pickAuthor(2), mood: 'SENANG', text: pickFrom(happyPool, 4) },
        { author: pickAuthor(3), mood: 'KESEL', text: pickFrom(slightAnnoyPool, 1) },
        { author: pickAuthor(4), mood: 'SEDIH', text: pickFrom(emotionalPool, 0) },
      ],
    };
  }

  if (overallMood === 'ANGRY') {
    const angryPool = [
      `Gak habis pikir sama permainan ${clubName} belakangan ini! Malu sama logo di dada!`,
      `${managerName} wajib evaluasi total sekarang juga! Jangan sampai suporter habis sabar!`,
      `Kalau semangat mainnya begini terus, siap-siap aja disalip rival di klasemen!`,
      `Tiket stadion gak murah loh, tolong kasih permainan yang layak diperjuangkan!`,
    ];
    const annoyedPool = [
      `Kesel banget liat lini belakang sering bolong kayak gak pernah latihan.`,
      `Kapan sih bisa main konsisten 90 menit? Tolong segera benahi taktiknya!`,
      `Umpan pendek gampang banget kepotong lawan, bikin darah tinggi tiap nonton.`,
      `Pergantian pemain telat banget, udah tau tim capek dari menit 60!`,
    ];
    const sadPool = [
      `Sedih rasanya harus begadang cuma buat liat tim kesayangan kalah lagi...`,
      `Jujur capek berharap, tapi hati ini tetap gak bisa ninggalin ${clubName}.`,
    ];
    return {
      likesCount: `${18 + (s % 44)}.${(s * 7) % 9}K`,
      comments: [
        { author: pickAuthor(0), mood: 'MARAH', text: pickFrom(angryPool, 0) },
        { author: pickAuthor(1), mood: 'KESEL', text: pickFrom(annoyedPool, 1) },
        { author: pickAuthor(2), mood: 'SEDIH', text: pickFrom(sadPool, 0) },
        { author: pickAuthor(3), mood: 'MARAH', text: pickFrom(angryPool, 2) },
        { author: pickAuthor(4), mood: 'KESEL', text: pickFrom(annoyedPool, 3) },
      ],
    };
  }

  if (overallMood === 'SAD') {
    const sadPool = [
      `Kecewa sih, padahal awal laga ${clubName} sempet tampil menjanjikan.`,
      `Tetap dukung walau hati lagi nyesek. Semoga pekan depan bangkit.`,
      `Rasanya berat banget liat tim kesulitan cetak gol padahal peluang ada.`,
      `Musim masih panjang, tapi tren kayak gini bikin cemas juga.`,
    ];
    const annoyedPool = [
      `Kesel banget gara-gara buang poin penting di momen-momen akhir!`,
      `Transisi bertahan masih lambat, selalu kecolongan dari serangan balik cepat.`,
    ];
    const angryPool = [
      `Finishing tumpul banget minggu ini, harus ada yang berubah di starting XI!`,
      `Jangan cuma janji di konferensi pers, buktiin langsung di lapangan!`,
    ];
    const hopefulPool = [
      `Minimal pemain muda masih kelihatan semangatnya, masih ada harapan buat ${clubName}.`,
      `Kiper dan lini tengah sebenarnya udah kerja keras, tinggal depannya aja nih.`,
    ];
    return {
      likesCount: `${41 + (s % 55)}.${(s * 5) % 9}K`,
      comments: [
        { author: pickAuthor(0), mood: 'SEDIH', text: pickFrom(sadPool, 0) },
        { author: pickAuthor(1), mood: 'KESEL', text: pickFrom(annoyedPool, 1) },
        { author: pickAuthor(2), mood: 'MARAH', text: pickFrom(angryPool, 0) },
        { author: pickAuthor(3), mood: 'SEDIH', text: pickFrom(sadPool, 2) },
        { author: pickAuthor(4), mood: 'SENANG', text: pickFrom(hopefulPool, 1) },
      ],
    };
  }

  const mixedHappy = [
    `Awal yang cukup oke buat ${clubName}, semoga makin kompak tiap pekan!`,
    `Dukung penuh ${managerName}! Yuk bisa tembus papan atas musim ini.`,
    `Permainan mulai kelihatan polanya, tinggal sedikit lebih tajam di kotak penalti.`,
  ];
  const mixedAnnoy = [
    `Masih kesel soal kedalaman bangku cadangan, butuh tambahan pemain pelapis nih.`,
    `Jadwal padat banget bulan ini, semoga manajemen pintar atur rotasi.`,
  ];
  const mixedSad = [
    `Sayang banget beberapa laga imbang padahal harusnya bisa menang.`,
    `Agak khawatir sama kebugaran pemain inti kalau terus dipaksa main penuh.`,
  ];
  const mixedAngry = [
    `Jangan sampai kehilangan poin konyol lagi ya, rival udah mulai ngegas!`,
    `Harus berani ambil risiko saat lawan parkir bus!`,
  ];
  return {
    likesCount: `${68 + (s % 72)}.${(s * 2) % 9}K`,
    comments: [
      { author: pickAuthor(0), mood: 'SENANG', text: pickFrom(mixedHappy, 0) },
      { author: pickAuthor(1), mood: 'KESEL', text: pickFrom(mixedAnnoy, 0) },
      { author: pickAuthor(2), mood: 'SEDIH', text: pickFrom(mixedSad, 1) },
      { author: pickAuthor(3), mood: 'SENANG', text: pickFrom(mixedHappy, 2) },
      { author: pickAuthor(4), mood: 'MARAH', text: pickFrom(mixedAngry, 0) },
    ],
  };
}

export interface AwardCalendarEvent {
  mmdd: string;
  key: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST';
  title: string;
  shortLabel: string;
  subtitle: string;
}

export const AWARD_CALENDAR_EVENTS: AwardCalendarEvent[] = [
  {
    mmdd: '10-27',
    key: 'BALLON_DOR',
    title: "Pengumuman Ballon d'Or Tahunan",
    shortLabel: "Ballon d'Or",
    subtitle: "3 Besar Ballon d'Or & Best XI Ballon d'Or",
  },
  {
    mmdd: '12-15',
    key: 'FIFA_BEST',
    title: 'Pengumuman FIFA Best Player & Best XI Dunia',
    shortLabel: 'FIFA Best Player',
    subtitle: '3 Besar FIFA Best Player & Best XI Dunia',
  },
  {
    mmdd: '06-30',
    key: 'LEAGUE_BEST',
    title: 'Pengumuman Best Player Liga',
    shortLabel: 'Best Player Liga',
    subtitle: '3 Besar Pemain Terbaik Liga Musim Ini',
  },
];

export function getAwardEventForDate(dateISO: string): AwardCalendarEvent | undefined {
  const mmdd = dateISO.slice(5, 10);
  return AWARD_CALENDAR_EVENTS.find((ev) => ev.mmdd === mmdd);
}

/**
 * Computes added / stoppage time minutes per FIFA Laws of the Game rules:
 * fouls, cards, goals, and substitutions directly increase added minutes.
 */
export function computeStoppageMinutes(
  half: 1 | 2,
  fouls: number,
  yellowReds: number,
  goals: number,
  subs: number
): number {
  const raw =
    (half === 1 ? 1 : 2) +
    Math.floor(fouls / 5) +
    Math.floor(yellowReds * 0.7) +
    Math.floor(goals * 0.5) +
    Math.floor(subs * 0.5);
  return Math.max(half === 1 ? 1 : 2, Math.min(half === 1 ? 5 : 7, raw));
}

/**
 * Computes positional OVR suitability map (for PlayerDetailModal pitch map).
 */
export function computePositionalOvrMap(
  player: Player
): { role: string; ovr: number; isNatural: boolean; x: number; y: number }[] {
  const nodes: { role: string; group: PositionGroup; x: number; y: number }[] = [
    { role: 'ST', group: 'FW', x: 50, y: 10 },
    { role: 'LW', group: 'FW', x: 18, y: 18 },
    { role: 'RW', group: 'FW', x: 82, y: 18 },
    { role: 'CAM', group: 'MF', x: 50, y: 26 },
    { role: 'LM', group: 'MF', x: 16, y: 42 },
    { role: 'CM', group: 'MF', x: 50, y: 42 },
    { role: 'RM', group: 'MF', x: 84, y: 42 },
    { role: 'CDM', group: 'MF', x: 50, y: 58 },
    { role: 'LB', group: 'DF', x: 16, y: 72 },
    { role: 'CB', group: 'DF', x: 50, y: 74 },
    { role: 'RB', group: 'DF', x: 84, y: 72 },
    { role: 'GK', group: 'GK', x: 50, y: 90 },
  ];

  return nodes.map((n) => {
    const evalRes = getEffectiveOvrForSlot(player, n.role);
    return {
      role: n.role,
      ovr: evalRes.effectiveOvr,
      isNatural: evalRes.fitLabel === 'Alami' || n.group === player.pos,
      x: n.x,
      y: n.y,
    };
  });
}

/**
 * Automatically selects the strongest 11 starters + 7 bench players matched to formation slots.
 */
export function pickBestLineupForFormation(
  squad: Player[],
  formation: FormationId,
  customSlots?: FormationSlot[]
): { starterIds: string[]; benchIds: string[] } {
  const slots = getSlotsForFormation(formation, customSlots);
  const available = [...squad];
  const chosenStarterIds: string[] = new Array(slots.length).fill('');
  const usedIds = new Set<string>();

  const scoreCandidateForSlot = (p: Player, roleLabel: string): number => {
    if (p.injuryMatchesLeft > 0) return -999;
    const neededGroup = slotRoleToGroup(roleLabel);
    const evalRes = getEffectiveOvrForSlot(p, roleLabel);
    const exactBonus = evalRes.penalty === 0 ? 8 : 0;
    const gkSafety = neededGroup === 'GK' && p.pos !== 'GK' ? -45 : 0;
    const staminaFactor = (p.fitness - 70) * 0.25;
    return evalRes.effectiveOvr + exactBonus + gkSafety + staminaFactor;
  };

  const slotOrder = [0, ...slots.slice(1).map((_, idx) => idx + 1)];
  for (const sIdx of slotOrder) {
    const slot = slots[sIdx];
    const candidates = available
      .filter((p) => !usedIds.has(p.id))
      .sort((a, b) => scoreCandidateForSlot(b, slot.roleLabel) - scoreCandidateForSlot(a, slot.roleLabel));
    if (candidates[0]) {
      chosenStarterIds[sIdx] = candidates[0].id;
      usedIds.add(candidates[0].id);
    }
  }

  const cleanStarters = chosenStarterIds.filter(Boolean);
  const benchIds = available
    .filter((p) => !usedIds.has(p.id))
    .sort((a, b) => b.ovr + b.fitness * 0.1 - (a.ovr + a.fitness * 0.1))
    .slice(0, 7)
    .map((p) => p.id);

  return { starterIds: cleanStarters, benchIds };
}

export function createTransferSocialNews(
  dateISO: string,
  playerName: string,
  fromClubName: string,
  toClubName: string,
  feeEurM: number,
  isLoan: boolean
): NewsItem {
  const priceTag = isLoan
    ? `kesepakatan pinjaman €${feeEurM.toFixed(1)}M`
    : `mahar transfer €${feeEurM.toFixed(1)}M`;
  const seed = Math.abs(
    Array.from(`${dateISO}${playerName}${toClubName}`).reduce((s, c) => s * 31 + c.charCodeAt(0), 7)
  );
  const headlines = [
    `RESMI! ${toClubName} Daratkan ${playerName} dari ${fromClubName}`,
    `Here We Go! ${playerName} Sah Berseragam ${toClubName}`,
    `Bursa Transfer Meledak: ${playerName} Pilih Proyek ${toClubName}`,
    `Selamat Datang di ${toClubName}, ${playerName}!`,
  ];
  const bodies = [
    `${toClubName} menuntaskan perekrutan ${playerName} dari ${fromClubName} dengan ${priceTag}. Sang pemain langsung diproyeksikan mengisi peran vital dalam skema taktik musim ini.`,
    `Setelah negosiasi intens, ${playerName} resmi meninggalkan ${fromClubName} menuju ${toClubName} (${priceTag}). Kedatangannya langsung memanaskan persaingan di lini utama.`,
    `Manajemen ${toClubName} bergerak cepat mengamankan tanda tangan ${playerName} lewat ${priceTag}. Para pengamat menilai langkah ini bisa menjadi titik balik perburuan trofi.`,
  ];
  const commentSets = [
    [
      { author: 'Budi Santoso', text: 'Angkanya masuk akal, kualitas tim langsung naik.' },
      { author: 'Ayu Lestari', text: 'Tinggal tunggu seberapa cepat dia nyetel sama taktik pelatih.' },
      { author: 'Rafi Pratama', text: 'Rekrutan cerdas buat target juara musim ini!' },
    ],
    [
      { author: 'Hendra Wijaya', text: `Gak nyangka ${toClubName} bisa menang perburuan ${playerName}!` },
      { author: 'Dina Safitri', text: 'Semoga minim cedera dan langsung cetak kontribusi di laga debut.' },
      { author: 'Galih Saputra', text: 'Rival langsung panas lihat pergerakan bursa kita.' },
    ],
  ];
  return {
    id: `newspaper-tx-${Date.now()}-${seed % 999}`,
    dateISO,
    category: 'TRANSFER',
    sourceLabel: isLoan ? 'The Newspaper | Status Pinjaman' : 'The Newspaper | Transfer Resmi',
    clubTag: toClubName,
    playerTag: playerName,
    title: headlines[seed % headlines.length],
    body: bodies[seed % bodies.length],
    likesCount: `${110 + (seed % 185)}.${seed % 9}K`,
    comments: commentSets[seed % commentSets.length],
  };
}

/**
 * Generates journalist hype ("Gorengan Media") in The Newspaper during negotiations,
 * which dynamically shifts a player's perceived market valuation up or down.
 */
export function createTransferMediaHypeNews(
  dateISO: string,
  player: Player,
  clubName: string,
  stage: 'NEGOSIASI' | 'PERANG_BID' | 'BATAL' | 'DIJUAL'
): { newsItem: NewsItem; priceMultiplier: number } {
  const hash = Array.from(player.name).reduce((s, c) => s + c.charCodeAt(0), 0) + Number(dateISO.slice(-2));
  if (stage === 'BATAL') {
    return {
      newsItem: {
        id: `np-cancel-${player.id}-${Date.now()}`,
        dateISO,
        category: 'GOSIP',
        sourceLabel: 'The Newspaper | Meja Negosiasi',
        clubTag: clubName,
        playerTag: player.name,
        title: `Tawaran Dibatalkan! ${clubName} Mundur dari Perburuan ${player.name}`,
        body: `Ketidaksepakatan nilai kontrak membuat ${clubName} membatalkan tawaran untuk ${player.name}. Harga pasar sang pemain sedikit terkoreksi.`,
      },
      priceMultiplier: 0.94,
    };
  }
  if (stage === 'DIJUAL') {
    return {
      newsItem: {
        id: `np-sell-${player.id}-${Date.now()}`,
        dateISO,
        category: 'KETERTARIKAN',
        sourceLabel: 'The Newspaper | Radar Bursa',
        clubTag: clubName,
        playerTag: player.name,
        title: `${player.name} Masuk Daftar Lepas ${clubName}, Klub Peminat Siap Ajukan Bid`,
        body: `Pernyataan manager ${clubName} memicu persaingan penawaran di bursa transfer. Beberapa klub siap bernegosiasi langsung.`,
      },
      priceMultiplier: hash % 2 === 0 ? 1.08 : 0.95,
    };
  }
  const surges = stage === 'PERANG_BID' || hash % 3 !== 0;
  const priceMultiplier = surges ? 1.12 + (hash % 3) * 0.04 : 0.91;
  return {
    newsItem: {
      id: `np-hype-${player.id}-${Date.now()}`,
      dateISO,
      category: surges ? 'RUMOR' : 'GOSIP',
      sourceLabel: 'The Newspaper | Gorengan Media',
      clubTag: clubName,
      playerTag: player.name,
      title: surges
        ? `Gorengan Media: Negosiasi ${clubName} & ${player.name} Bikin Nilai Pasar Meroket!`
        : `Tekanan Media: Isu Gaji & Klausul ${player.name} Picu Dinamika Harga`,
      body: surges
        ? `Pemberitaan masif jurnalis Eropa menyebut ${player.name} incaran panas ${clubName}, mendorong valuasi naik ~${Math.round((priceMultiplier - 1) * 100)}%. Namun keputusan tetap di meja negosiasi.`
        : `Sorotan media terkait tuntutan klausul membuat negosiasi ${player.name} alot dan memengaruhi nilai pasar jangka pendek.`,
      likesCount: `${75 + (hash % 90)}.4K`,
      comments: [
        { author: 'Jurnalis Paddock', text: 'Agen pemain jelas memanfaatkan sorotan media untuk menaikkan nilai tawar.' },
        { author: 'Pengamat Transfer', text: 'Manager harus cerdas pakai rayuan taktik atau klausul buy-back.' },
      ],
    },
    priceMultiplier,
  };
}

export function buildInitialNewspaperItems(
  managerName: string,
  clubName: string,
  divName: string,
  firstMatchDateISO: string,
  starPlayerName: string,
  leaguePlayers: Player[]
): NewsItem[] {
  const prospect = leaguePlayers[2] || leaguePlayers[0];
  const veteran = leaguePlayers[4] || leaguePlayers[1];
  return [
    {
      id: 'np-welcome-1',
      dateISO: '2026-08-01',
      category: 'KLUB',
      sourceLabel: 'The Newspaper | Utama',
      clubTag: clubName,
      involvesUserClub: true,
      title: `${managerName} Resmi Menukangi ${clubName}`,
      body: `Manajemen ${clubName} menargetkan performa terbaik di ${divName}. Laga pembuka dijadwalkan pada ${firstMatchDateISO}.`,
    },
    {
      id: 'np-rumor-1',
      dateISO: '2026-08-01',
      category: 'RUMOR',
      sourceLabel: 'The Newspaper | Transfer Watch',
      clubTag: clubName,
      playerTag: prospect?.name || 'Bintang Muda',
      involvesUserClub: true,
      title: `Rumor Panas: ${clubName} Pantau ${prospect?.name || 'Talenta Eropa'}`,
      body: `Pemandu bakat dilaporkan hadir memantau ${prospect?.name || 'pemain incaran'} untuk memperkuat kedalaman skuad sebelum bursa musim panas ditutup.`,
    },
    {
      id: 'np-podcast-1',
      dateISO: '2026-08-01',
      category: 'PODCAST',
      sourceLabel: 'Podcast Taktik 90 Menit',
      clubTag: clubName,
      involvesUserClub: true,
      title: `Bedah Taktik: Bisakah ${starPlayerName} Jadi Motor Serangan ${clubName}?`,
      body: `Para analis membahas peran ${starPlayerName} dan strategi bola mati ${managerName} menghadapi persaingan ketat musim 2026/2027.`,
    },
    {
      id: 'np-interest-1',
      dateISO: '2026-08-01',
      category: 'KETERTARIKAN',
      sourceLabel: 'Radar Agen Pemain',
      playerTag: veteran?.name || starPlayerName,
      involvesUserClub: false,
      title: `Minat Tinggi: Sejumlah Klub Rival Lirik ${veteran?.name || starPlayerName}`,
      body: `Performa konsisten ${veteran?.name || starPlayerName} menarik perhatian klub papan atas. Kontrak dan menit bermain akan menentukan masa depannya.`,
    },
    {
      id: 'np-gossip-1',
      dateISO: '2026-08-01',
      category: 'GOSIP',
      sourceLabel: `Sosmed Resmi | ${clubName}`,
      clubTag: clubName,
      involvesUserClub: true,
      title: `Reaksi Suporter ${clubName} Menyambut Era Baru ${managerName}`,
      body: `Lini masa suporter ${clubName} ramai membahas persiapan tim, target musim, dan prediksi line-up terbaik untuk laga pembuka.`,
      likesCount: '89.4K',
      comments: generateClubSocialComments(clubName, managerName, 'MIXED', 1).comments,
    },
    {
      id: 'np-conflict-1',
      dateISO: '2026-08-01',
      category: 'KONFLIK',
      sourceLabel: 'Isu Ruang Ganti',
      title: `Isu Kontrak & Menit Bermain Jadi Ujian Awal Manajemen`,
      body: `Beberapa pemain pelapis menuntut kesempatan rotasi agar kebugaran dan moral tim tetap terjaga sepanjang musim.`,
    },
  ];
}

export function createDerbyMatchNewspaperItem(
  dateISO: string,
  rivalryName: string,
  homeClubName: string,
  awayClubName: string,
  homeGoals: number,
  awayGoals: number,
  userClubName: string,
  managerName: string
): NewsItem {
  const isHomeWin = homeGoals > awayGoals;
  const isDraw = homeGoals === awayGoals;
  const winnerName = isHomeWin ? homeClubName : awayClubName;
  const loserName = isHomeWin ? awayClubName : homeClubName;
  const seed = Math.abs(
    Array.from(`${dateISO}${rivalryName}${homeClubName}`).reduce((s, c) => s * 17 + c.charCodeAt(0), 11)
  );

  const drawHeadlines = [
    `DRAMA ${rivalryName.toUpperCase()}: ${homeClubName} ${homeGoals}-${awayGoals} ${awayClubName} Berakhir Panas!`,
    `TAK ADA PEMENANG! ${rivalryName} Berujung Skor Sengit ${homeGoals}-${awayGoals}`,
    `TENSI TINGGI DI ${rivalryName.toUpperCase()}: ${homeClubName} & ${awayClubName} Berbagi Poin`,
  ];
  const winHeadlines = [
    `${rivalryName.toUpperCase()}: ${winnerName} Taklukkan ${loserName} (${homeGoals}-${awayGoals})!`,
    `KOTA BERGETAR! ${winnerName} Menangi Duel Panas ${rivalryName} Atas ${loserName}`,
    `PESTA SUPORTER! ${winnerName} Bungkam ${loserName} ${homeGoals}-${awayGoals} di ${rivalryName}`,
  ];
  const headline = isDraw
    ? drawHeadlines[seed % drawHeadlines.length]
    : winHeadlines[seed % winHeadlines.length];

  const quote = isDraw
    ? `Manager ${managerName}: "Laga sarat gengsi seperti ${rivalryName} selalu menguras emosi. Kedua tim bertarung habis-habisan hingga peluit akhir."`
    : winnerName === userClubName
    ? `Pelatih ${loserName} mengakui: "${winnerName} tampil lebih klinis di momen penentuan ${rivalryName}, tapi rivalitas ini belum berakhir."`
    : `Manager ${managerName}: "Kekalahan di ${rivalryName} menyakitkan bagi suporter. Kami janji bangkit dan membalas pada pertemuan berikutnya!"`;

  return {
    id: `np-derby-${dateISO}-${homeClubName.slice(0, 4)}`,
    dateISO,
    category: 'BREAKING',
    sourceLabel: `Laporan Khusus | ${rivalryName}`,
    clubTag: userClubName,
    involvesUserClub: homeClubName === userClubName || awayClubName === userClubName,
    title: headline,
    body: `${rivalryName} edisi ${dateISO} menyuguhkan duel fisik, psywar antar tribun, dan tempo tinggi sepanjang laga. ${quote}`,
    likesCount: `${104 + (seed % 140)}.${seed % 9}K`,
    comments: [
      { author: 'Kurator Stadion', text: `Atmosfer ${rivalryName} benar-benar luar biasa sepanjang 90 menit!` },
      { author: 'Analis PXF', text: 'Hasil ini langsung memanaskan klasemen dan mentalitas ruang ganti.' },
      { author: 'Reporter Pinggir Lapangan', text: 'Tensi di lorong pemain tadi juga cukup panas usai peluit panjang.' },
    ],
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generatePeriodicNewspaperItem(
  career: CareerState,
  dateISO: string
): NewsItem | null {
  const dayNum = Number(dateISO.slice(-2));
  if (dayNum % 3 !== 0) return null;

  const monthNum = Number(dateISO.slice(5, 7));
  const div = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId) || div?.clubs[0];
  if (!div || !club) return null;

  const squad = career.squads[club.id] || [];
  const seed = hashSeed(`${dateISO}-${club.id}-${career.manager.wins}-${career.manager.losses}`);
  const pick = <T,>(arr: T[], salt = 0): T => arr[(seed + salt) % arr.length];

  const poolSize = Math.max(1, career.transferPool.length);
  const poolTarget = career.transferPool[(seed + dayNum) % poolSize];
  const altPoolTarget = career.transferPool[(seed + monthNum * 5) % poolSize];

  const sortedByOvr = [...squad].sort((a, b) => b.ovr - a.ovr);
  const sortedByGoals = [...squad].sort((a, b) => b.goals - a.goals || b.ovr - a.ovr);
  const sortedByAge = [...squad].sort((a, b) => a.age - b.age);
  const benchCandidates = squad.filter((p) => !career.starterIds.includes(p.id));
  const benchPlayer = benchCandidates[seed % Math.max(1, benchCandidates.length)] || squad[squad.length - 1];
  const tiredOrInjured = squad.find((p) => p.injuryMatchesLeft > 0 || p.fitness < 68);
  const star = sortedByOvr[0];
  const topScorer = sortedByGoals[0] || star;
  const wonderkid = sortedByAge.find((p) => p.age <= 21) || sortedByAge[0] || star;
  const veteran = [...squad].sort((a, b) => b.age - a.age)[0] || star;
  const headCoach = (career.coachingStaff || []).find((s) => s.role === 'HEAD_COACH');

  const rivalPool = div.clubs.filter((c) => c.id !== club.id);
  const rivalClub =
    rivalPool.filter((c) => Math.abs(c.baseOvr - club.baseOvr) <= 6)[seed % Math.max(1, rivalPool.filter((c) => Math.abs(c.baseOvr - club.baseOvr) <= 6).length)] ||
    rivalPool[seed % Math.max(1, rivalPool.length)] ||
    club;
  const otherRival = rivalPool[(seed + 3) % Math.max(1, rivalPool.length)] || rivalClub;

  const currentPos = Math.max(1, div.standings.findIndex((r) => r.clubId === club.id) + 1 || 1);
  const standingRow = div.standings.find((r) => r.clubId === club.id);
  const formArr = standingRow?.form || [];
  const recentWins = formArr.slice(-5).filter((f) => f === 'W').length;
  const recentLosses = formArr.slice(-5).filter((f) => f === 'L').length;
  const totalPlayed = career.manager.wins + career.manager.draws + career.manager.losses;

  const categories = [
    'RUMOR',
    'PODCAST',
    'KONFLIK',
    'BREAKING',
    'PELATIH',
    'KETERTARIKAN',
    'GOSIP',
    'KLUB',
  ] as const;
  const cat = categories[(Math.floor(dayNum / 3) + monthNum + (seed % 3)) % categories.length];

  if (cat === 'RUMOR' && poolTarget) {
    const variants: NewsItem[] = [
      {
        id: `np-rumor-${dateISO}`,
        dateISO,
        category: 'RUMOR',
        sourceLabel: 'The Newspaper | Eksklusif',
        clubTag: club.name,
        playerTag: poolTarget.name,
        involvesUserClub: true,
        title: `Rumor Transfer: ${poolTarget.name} Terbuka Gabung ${club.name}`,
        body: `Agen ${poolTarget.name} (${poolTarget.role}, OVR ${poolTarget.ovr}) disebut siap duduk satu meja dengan ${club.name} jika proyek bermain dan durasi kontrak sesuai.`,
      },
      {
        id: `np-rumor-${dateISO}`,
        dateISO,
        category: 'RUMOR',
        sourceLabel: 'Radar Pemandu Bakat',
        clubTag: club.name,
        playerTag: poolTarget.name,
        involvesUserClub: true,
        title: `Scout ${club.name} Terciduk Pantau ${poolTarget.name} Akhir Pekan Ini`,
        body: `Perwakilan rekrutmen ${club.name} dilaporkan mencatat laporan lengkap performa ${poolTarget.name} (${poolTarget.nationality}). Nilai pasar sang pemain saat ini berkisar €${poolTarget.marketValueEurM.toFixed(1)}M.`,
      },
      {
        id: `np-rumor-${dateISO}`,
        dateISO,
        category: 'RUMOR',
        sourceLabel: 'Jurnal Bursa Eropa',
        clubTag: club.name,
        playerTag: altPoolTarget?.name || poolTarget.name,
        involvesUserClub: true,
        title: `Opsi Alternatif: ${club.name} Bidik ${altPoolTarget?.name || poolTarget.name} Jika Target Utama Buntu`,
        body: `Sumber internal menyebut manajemen ${club.name} menyiapkan daftar pendek cadangan. Nama ${altPoolTarget?.name || poolTarget.name} mencuat karena fleksibilitas posisi dan usia matangnya (${altPoolTarget?.age || poolTarget.age} thn).`,
      },
      {
        id: `np-rumor-${dateISO}`,
        dateISO,
        category: 'RUMOR',
        sourceLabel: 'Gosip Paddock Transfer',
        clubTag: rivalClub.name,
        playerTag: star?.name || poolTarget.name,
        involvesUserClub: Boolean(star),
        title: `Isu Barter Mengejutkan Antara ${club.name} dan ${rivalClub.name}?`,
        body: `Sebuah media lokal melontarkan spekulasi tukar tambah pemain melibatkan ${poolTarget.name} dan salah satu pelapis ${club.name}. Namun manajemen kedua kubu belum memberi komentar resmi.`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'PODCAST' && star) {
    const variants: NewsItem[] = [
      {
        id: `np-pod-${dateISO}`,
        dateISO,
        category: 'PODCAST',
        sourceLabel: 'Podcast Ruang Taktik',
        clubTag: club.name,
        playerTag: star.name,
        involvesUserClub: true,
        title: `Podcast Mingguan: Peluang ${star.name} Masuk Kandidat Best XI & Ballon d'Or`,
        body: `Dengan catatan ${star.goals} gol dan ${star.assists} assist sejauh ini, ${star.name} dinilai memberi dampak taktis dan komersial besar bagi ${club.name}.`,
      },
      {
        id: `np-pod-${dateISO}`,
        dateISO,
        category: 'PODCAST',
        sourceLabel: 'Obrolan Tribun 90 Menit',
        clubTag: club.name,
        involvesUserClub: true,
        title: `Bedah Skema ${career.formation}: Seberapa Efektif Racikan ${career.manager.name}?`,
        body: `Dua mantan kapten liga membedah transisi permainan ${club.name} yang kini menghuni peringkat #${currentPos} ${div.name}. Mereka menyoroti pentingnya stamina lini tengah menghadapi jadwal padat.`,
        likesCount: `${29 + (seed % 38)}.${seed % 9}K`,
      },
      {
        id: `np-pod-${dateISO}`,
        dateISO,
        category: 'PODCAST',
        sourceLabel: 'Suara Akademi & Wonderkid',
        clubTag: club.name,
        playerTag: wonderkid.name,
        involvesUserClub: true,
        title: `Episode Khusus: Masa Depan Cerah ${wonderkid.name} (${wonderkid.age} Thn) di ${club.name}`,
        body: `Para pandit sepakat potensi ${wonderkid.name} (POT ${wonderkid.potential}) bisa melonjak drastis bila diberi menit bermain teratur dan sesi gym yang konsisten musim ini.`,
      },
      {
        id: `np-pod-${dateISO}`,
        dateISO,
        category: 'PODCAST',
        sourceLabel: 'Analisis Data & xG',
        clubTag: club.name,
        playerTag: topScorer.name,
        involvesUserClub: true,
        title: `Statistik Bicara: Ketajaman ${topScorer.name} Jadi Pembeda Utama ${club.name}`,
        body: `Dari posisi #${currentPos} klasemen, kontribusi ${topScorer.name} (${topScorer.goals} gol) dinilai krusial saat ${club.name} memecah kebuntuan melawan pertahanan rendah.`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'KONFLIK' && benchPlayer) {
    const variants: NewsItem[] = [
      {
        id: `np-konflik-${dateISO}`,
        dateISO,
        category: 'KONFLIK',
        sourceLabel: 'Isu Ruang Ganti',
        clubTag: club.name,
        playerTag: benchPlayer.name,
        involvesUserClub: true,
        title: `Isu Internal: ${benchPlayer.name} Ingin Menit Bermain Lebih Banyak`,
        body: `${benchPlayer.name} (${benchPlayer.role}) dikabarkan meminta kejelasan peran dari ${career.manager.name} agar performa dan peluang timnasnya tidak merosot.`,
      },
      {
        id: `np-konflik-${dateISO}`,
        dateISO,
        category: 'KONFLIK',
        sourceLabel: 'Laporan Eksklusif Locker Room',
        clubTag: club.name,
        playerTag: veteran.name,
        involvesUserClub: true,
        title: `Diskusi Panas! ${veteran.name} Minta Standar Disiplin Latihan Ditingkatkan`,
        body: `Sebagai salah satu pemain senior (${veteran.age} thn), ${veteran.name} disebut angkat bicara di sesi evaluasi tim soal konsentrasi pada menit-menit krusial laga.`,
      },
      {
        id: `np-konflik-${dateISO}`,
        dateISO,
        category: 'KONFLIK',
        sourceLabel: 'Polemik Jadwal & Kebugaran',
        clubTag: club.name,
        playerTag: tiredOrInjured?.name || benchPlayer.name,
        involvesUserClub: true,
        title: tiredOrInjured
          ? `Kekhawatiran Medis: Kondisi Fisik ${tiredOrInjured.name} Picu Debat Rotasi`
          : `Beban Jadwal Padat Bikin Suasana Latihan ${club.name} Lebih Tegang`,
        body: tiredOrInjured
          ? `Tim medis ${club.name} mengingatkan risiko cedera lebih parah jika ${tiredOrInjured.name} terus dipaksakan tampil saat kebugarannya belum ideal.`
          : `Beberapa pemain inti disebut mulai merasakan kelelahan jelang rangkaian laga beruntun. Kebijakan rotasi ${career.manager.name} kini jadi sorotan utama.`,
      },
      {
        id: `np-konflik-${dateISO}`,
        dateISO,
        category: 'KONFLIK',
        sourceLabel: 'Meja Negosiasi Kontrak',
        clubTag: rivalClub.name,
        involvesUserClub: false,
        title: `Kericuhan Internal di ${rivalClub.name} Soal Tuntutan Kenaikan Gaji`,
        body: `Salah satu pilar ${rivalClub.name} dilaporkan menunda tanda tangan kontrak baru. Situasi ini berpotensi mengganggu fokus rival sekota di ${div.name}.`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'BREAKING' && poolTarget && rivalClub) {
    const variants: NewsItem[] = [
      {
        id: `np-break-${dateISO}`,
        dateISO,
        category: 'BREAKING',
        sourceLabel: 'PXF Breaking News | Bursa Kejutan',
        clubTag: rivalClub.name,
        playerTag: poolTarget.name,
        involvesUserClub: false,
        title: `BREAKING: ${rivalClub.name} Siapkan Manuver Kejutan untuk ${poolTarget.name}!`,
        body: `Kabar mengejutkan datang dari ${div.name}: ${rivalClub.name} dikabarkan menyodorkan proposal ambisius untuk memboyong ${poolTarget.name} (OVR ${poolTarget.ovr}).`,
        likesCount: `${54 + (seed % 85)}.${seed % 9}K`,
      },
      {
        id: `np-break-${dateISO}`,
        dateISO,
        category: 'BREAKING',
        sourceLabel: 'Laporan Darurat | Otoritas Liga',
        clubTag: div.name,
        involvesUserClub: false,
        title: `BREAKING: Aturan Jadwal Padat ${div.name} Picu Protes Sejumlah Pelatih`,
        body: `Asosiasi pelatih menyuarakan keprihatinan atas mepetnya jeda antar pertandingan pekan ini. Klub dengan kedalaman skuad tipis dinilai paling dirugikan.`,
        likesCount: `${61 + (seed % 70)}.${seed % 9}K`,
      },
      {
        id: `np-break-${dateISO}`,
        dateISO,
        category: 'BREAKING',
        sourceLabel: 'PXF Breaking | Duel Papan Atas',
        clubTag: club.name,
        involvesUserClub: true,
        title:
          recentWins >= 3
            ? `BREAKING: Rekor Apik ${club.name} Bikin Persaingan Juara ${div.name} Makin Panas!`
            : recentLosses >= 3
            ? `BREAKING: Manajemen ${club.name} Gelar Rapat Darurat Evaluasi Tren Negatif!`
            : `BREAKING: ${rivalClub.name} dan ${otherRival.name} Rebutan Posisi Strategis di ${div.name}`,
        body:
          recentWins >= 3
            ? `Meraih ${recentWins} kemenangan dalam 5 laga terakhir membuat ${club.name} jadi sorotan utama media nasional. Para pesaing kini mulai mewaspadai kebangkitan tim asuhan ${career.manager.name}.`
            : recentLosses >= 3
            ? `Setelah menelan ${recentLosses} kekalahan dalam 5 pertandingan terakhir, jajaran direksi ${club.name} meminta laporan evaluasi taktik dan kondisi ruang ganti.`
            : `Selisih poin yang tipis di sekitar peringkat #${currentPos} membuat setiap pertandingan pekan depan bak partai final bagi ${club.name} dan para pesaingnya.`,
        likesCount: `${73 + (seed % 95)}.${seed % 9}K`,
      },
      {
        id: `np-break-${dateISO}`,
        dateISO,
        category: 'BREAKING',
        sourceLabel: 'Kilas Berita Internasional',
        clubTag: otherRival.name,
        involvesUserClub: false,
        title: `BREAKING: ${otherRival.name} Umumkan Rencana Investasi Fasilitas & Akademi Baru`,
        body: `Dewan direksi ${otherRival.name} menyetujui proyek perluasan pusat latihan dan asrama pemain muda guna mendongkrak daya saing lima tahun ke depan.`,
        likesCount: `${49 + (seed % 50)}.${seed % 9}K`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'PELATIH') {
    const variants: NewsItem[] = [
      {
        id: `np-coach-${dateISO}`,
        dateISO,
        category: 'PELATIH',
        sourceLabel: 'Paddock Staf & Kepelatihan',
        clubTag: club.name,
        involvesUserClub: true,
        title: headCoach
          ? `Analisis Staf: Sinergi ${career.manager.name} & ${headCoach.name} di ${club.name}`
          : `Evaluasi Kepelatihan: ${career.manager.name} Pimpin Latihan Langsung ${club.name}`,
        body: headCoach
          ? `Kepala Pelatih ${headCoach.name} (${headCoach.licenseSubTier}) dinilai mampu menerjemahkan filosofi ${career.manager.philosophy} dengan baik di sesi latihan pekan ini.`
          : `Kehadiran langsung manager di lapangan latihan meningkatkan kejelasan instruksi taktik serta kedisiplinan posisi jelang pekan padat.`,
      },
      {
        id: `np-coach-${dateISO}`,
        dateISO,
        category: 'PELATIH',
        sourceLabel: 'Wawancara Eksklusif Ruang Konferensi',
        clubTag: club.name,
        involvesUserClub: true,
        title: `${career.manager.name}: "Mentalitas dan Kerja Keras Lebih Penting dari Nama Besar"`,
        body: `Dalam sesi jumpa pers mingguan, ${career.manager.name} menegaskan seluruh pemain di ${club.name} punya peluang yang sama untuk menembus Starting XI lewat kerja keras di latihan.`,
      },
      {
        id: `np-coach-${dateISO}`,
        dateISO,
        category: 'PELATIH',
        sourceLabel: 'Kursus & Lisensi Eropa',
        clubTag: rivalClub.name,
        involvesUserClub: false,
        title: `Perang Psywar Pelatih ${rivalClub.name}: "Kami Tidak Takut Menghadapi ${club.name}"`,
        body: `Menjelang fase krusial musim ${career.seasonLabel}, kubu ${rivalClub.name} melempar pernyataan percaya diri dan menargetkan poin penuh saat bertemu tim-tim kuat.`,
      },
      {
        id: `np-coach-${dateISO}`,
        dateISO,
        category: 'PELATIH',
        sourceLabel: 'Kolom Taktik & Stat',
        clubTag: club.name,
        involvesUserClub: true,
        title:
          totalPlayed > 0
            ? `Rapor ${career.manager.name}: ${career.manager.wins} Menang dari ${totalPlayed} Laga Bersama ${club.name}`
            : `Persiapan Intensif ${career.manager.name} Fokuskan Transisi Cepat & Bola Mati`,
        body: `Gaya kepelatihan ${career.manager.philosophy} yang dipadukan mentalitas "${career.mentality}" dinilai mulai membentuk karakter permainan yang sulit ditebak lawan.`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'KETERTARIKAN' && poolTarget) {
    const variants: NewsItem[] = [
      {
        id: `np-minat-${dateISO}`,
        dateISO,
        category: 'KETERTARIKAN',
        sourceLabel: 'Pantauan Klub Dunia',
        playerTag: poolTarget.name,
        involvesUserClub: false,
        title: `Ketertarikan Klub: Persaingan Memburu ${poolTarget.name} Memanas`,
        body: `Dua klub dari liga berbeda dikabarkan memantau situasi kontrak ${poolTarget.name} (${poolTarget.nationality}) menjelang dibukanya jendela transfer berikutnya.`,
      },
      {
        id: `np-minat-${dateISO}`,
        dateISO,
        category: 'KETERTARIKAN',
        sourceLabel: 'Radar Agen Pemain',
        playerTag: wonderkid.name,
        clubTag: club.name,
        involvesUserClub: true,
        title: `Klub Elit Eropa Mulai Melirik Talenta Muda ${club.name}, ${wonderkid.name}`,
        body: `Catatan perkembangan ${wonderkid.name} (OVR ${wonderkid.ovr} / POT ${wonderkid.potential}) membuat beberapa pemandu bakat asing rajin memantau laga kandang ${club.name}.`,
        likesCount: `${62 + (seed % 55)}.${seed % 9}K`,
      },
      {
        id: `np-minat-${dateISO}`,
        dateISO,
        category: 'KETERTARIKAN',
        sourceLabel: 'Bursa Amerika & Asia',
        playerTag: altPoolTarget?.name || poolTarget.name,
        involvesUserClub: false,
        title: `Tawaran Gaji Fantastis Siap Menggoda ${altPoolTarget?.name || poolTarget.name}`,
        body: `Sejumlah klub ambisius dari luar Eropa disebut siap menyodorkan kontrak jangka panjang untuk membujuk ${altPoolTarget?.name || poolTarget.name} pindah pada bursa mendatang.`,
      },
      {
        id: `np-minat-${dateISO}`,
        dateISO,
        category: 'KETERTARIKAN',
        sourceLabel: 'Pantauan Spesial Strikers',
        playerTag: topScorer.name,
        clubTag: club.name,
        involvesUserClub: true,
        title: `Nilai Pasar ${topScorer.name} Dipantau Rival Usai Tampil Menjanjikan`,
        body: `Konsistensi ${topScorer.name} bersama ${club.name} memicu ketertarikan awal dari klub papan atas. Kontrak saat ini masih berlangsung hingga ${topScorer.contractUntil}.`,
      },
    ];
    return pick(variants);
  }

  if (cat === 'KLUB') {
    const stadiumName = club.facilities.stadiumName;
    const avgFitness = squad.length
      ? Math.round(squad.reduce((acc, p) => acc + p.fitness, 0) / squad.length)
      : 85;
    const variants: NewsItem[] = [
      {
        id: `np-klub-${dateISO}`,
        dateISO,
        category: 'KLUB',
        sourceLabel: `Buletin Resmi | ${club.name}`,
        clubTag: club.name,
        involvesUserClub: true,
        title: `Atmosfer ${stadiumName} Siap Membakar Semangat Skuad ${club.name}`,
        body: `Panitia pertandingan melaporkan antusiasme tinggi suporter menjelang laga kandang berikutnya. Manajemen berharap dukungan penuh tribun mendongkrak posisi #${currentPos} di ${div.name}.`,
      },
      {
        id: `np-klub-${dateISO}`,
        dateISO,
        category: 'KLUB',
        sourceLabel: 'Laporan Sport Science Klub',
        clubTag: club.name,
        involvesUserClub: true,
        title: `Kebugaran Skuad ${club.name} di Angka ${avgFitness}% Jelang Rangkaian Laga`,
        body: `Program gym (Lv ${club.facilities.gymLevel ?? 2}) dan tim medis (Lv ${club.facilities.physioLevel ?? 2}) membantu menjaga keseimbangan beban latihan seluruh pemain.`,
      },
      {
        id: `np-klub-${dateISO}`,
        dateISO,
        category: 'KLUB',
        sourceLabel: 'Kabar Akademi & Pembinaan',
        clubTag: club.name,
        involvesUserClub: true,
        title: `Akademi ${club.name} (Lv ${club.facilities.youthLevel}) Cetak Kemajuan Signifikan`,
        body: `Sejumlah pemain binaan U-18 hingga U-21 mulai menarik perhatian tim pelatih utama untuk promosi pada evaluasi berikutnya.`,
      },
      {
        id: `np-klub-${dateISO}`,
        dateISO,
        category: 'KLUB',
        sourceLabel: 'Bisnis & Komersial Klub',
        clubTag: club.name,
        involvesUserClub: true,
        title: `Penjualan Jersey ${club.name} Meningkat di Toko Resmi Klub`,
        body: `Antusiasme fans terhadap jersey kandang dan tandang musim ${career.seasonLabel} terus menanjak. Manajemen juga aktif memantau peluang sponsor baru.`,
      },
    ];
    return pick(variants);
  }

  const mood = computeClubSocialMood(
    career.manager.wins,
    career.manager.draws,
    career.manager.losses,
    currentPos,
    div.clubs.length
  );
  const socialFeed = generateClubSocialComments(club.name, career.manager.name, mood, seed);
  const happyTitles = [
    `Suporter ${club.name} Bersorak di Sosmed Usai Tren Positif!`,
    `Tagar #Bangga${club.name.replace(/\s+/g, '')} Trending di Lini Masa!`,
    `Euforia Tribun Menular ke Sosmed: Fans Puji Racikan ${career.manager.name}`,
  ];
  const angryTitles = [
    `Timeline Memanas! Suporter ${club.name} Kritik Keras Performa Tim`,
    `Kolom Komentar ${club.name} Dibanjiri Tuntutan Evaluasi Total`,
    `Fans Mulai Gerah: Tagar Evaluasi ${club.name} Ramai Diperbincangkan`,
  ];
  const sadTitles = [
    `Curahan Hati Suporter ${club.name}: Harap Tim Segera Bangkit`,
    `Nuansa Sendu di Lini Masa ${club.name}, Fans Tetap Beri Dukungan`,
    `Suporter ${club.name} Kecewa Hasil Akhir Tapi Menolak Menyerah`,
  ];
  const mixedTitles = [
    `Diskusi Hangat Fans ${club.name} Soal Strategi & Posisi Klasemen`,
    `Pro Kontra di Sosmed ${club.name}: Perlu Tambah Pemain Baru?`,
    `Prediksi Lini Masa: Bisakah ${club.name} Tembus Papan Atas Musim Ini?`,
  ];
  const moodHeadline =
    mood === 'HAPPY'
      ? pick(happyTitles, 1)
      : mood === 'ANGRY'
      ? pick(angryTitles, 1)
      : mood === 'SAD'
      ? pick(sadTitles, 1)
      : pick(mixedTitles, 1);
  return {
    id: `np-gosip-${dateISO}`,
    dateISO,
    category: 'GOSIP',
    sourceLabel: `Sosmed Klub | ${club.name}`,
    clubTag: club.name,
    involvesUserClub: true,
    title: moodHeadline,
    body: `Warganet dan komunitas suporter ${club.name} ramai mengomentari kiprah tim di peringkat #${currentPos} ${div.name}.`,
    likesCount: socialFeed.likesCount,
    comments: socialFeed.comments,
  };
}

function toAwardSummary(p: Player, clubName: string, fairScore = 0): AwardWinnerSummary {
  return {
    playerId: p.id,
    playerName: p.name,
    nationality: p.nationality,
    clubName,
    pos: p.pos,
    role: p.role,
    ovr: p.ovr,
    goals: p.goals,
    assists: p.assists,
    cleanSheets: p.statsExtra?.cleanSheets || 0,
    saves: p.statsExtra?.saves || 0,
    avgRating: p.avgRating || 6.8,
    fairScore: Math.round(fairScore * 10) / 10,
    marketValueEurM: p.marketValueEurM,
    commercialValueEurM: p.commercialValueEurM ?? Math.round(p.marketValueEurM * 0.25 * 10) / 10,
  };
}

/**
 * Computes deterministic, realistic voting totals and percentages from fair scores
 * so #1 always leads cleanly and runner-ups follow proportionally.
 */
export function assignAwardVotes(
  items: AwardWinnerSummary[],
  totalPoolVotes: number
): AwardWinnerSummary[] {
  if (items.length === 0) return items;
  const maxScore = Math.max(...items.map((x) => x.fairScore ?? x.ovr), 1);
  // Amplify differences around the leader so top contenders split votes realistically
  const weights = items.map((item, idx) => {
    const score = item.fairScore ?? item.ovr;
    const gap = Math.max(0, maxScore - score);
    const base = Math.exp(-gap * 0.085);
    // Guarantee non-increasing tie-breaker bias by rank order
    return base * Math.pow(0.94, idx);
  });
  const sumW = weights.reduce((acc, w) => acc + w, 0) || 1;
  let remainingVotes = totalPoolVotes;
  return items.map((item, idx) => {
    const share = weights[idx] / sumW;
    const rawVotes =
      idx === items.length - 1
        ? Math.max(1, remainingVotes)
        : Math.max(1, Math.round(share * totalPoolVotes));
    remainingVotes = Math.max(0, remainingVotes - rawVotes);
    return {
      ...item,
      voteCount: rawVotes,
      voteSharePct: Math.round((rawVotes / totalPoolVotes) * 1000) / 10,
    };
  });
}

function assignBestXIVotes(
  items: AwardWinnerSummary[],
  panelVoters = 1000
): AwardWinnerSummary[] {
  return items.map((item, idx) => {
    const basePct = Math.max(46, Math.min(94, Math.round(62 + (item.ovr - 80) * 1.6 + ((idx % 3) * 3) - Math.floor(idx / 4) * 2)));
    const voteCount = Math.round((basePct / 100) * panelVoters);
    return {
      ...item,
      voteCount,
      voteSharePct: Math.round((voteCount / panelVoters) * 1000) / 10,
    };
  });
}

/**
 * Computes fair real-world Ballon d'Or / FIFA Best position-specific impact score:
 * - GKs rewarded for clean sheets, saves, avgRating, and titles
 * - Defenders rewarded for clean sheets, tackles, defending impact, avgRating, and titles
 * - Midfielders rewarded for chances created, assists, goals, tackles, avgRating, and titles
 * - Forwards rewarded for goals, assists, chances created, avgRating, and titles
 */
export function computeFairAwardScore(
  p: Player,
  isLeagueChampion: boolean,
  isContinentalChamp: boolean,
  isDiv1: boolean,
  isWorldCupChampNation: boolean
): number {
  const trophyWeight =
    (isLeagueChampion ? 9 : 0) +
    (isContinentalChamp ? 13 : 0) +
    (isWorldCupChampNation ? 14 : 0) +
    (isDiv1 ? 7 : 0);
  const rating = p.avgRating > 0 ? p.avgRating : 6.75;
  const cs = p.statsExtra?.cleanSheets || 0;
  const sv = p.statsExtra?.saves || 0;
  const tk = p.statsExtra?.tackles || 0;
  const cc = p.chancesCreated || 0;

  if (p.pos === 'GK') {
    return (
      p.ovr * 1.28 +
      cs * 1.85 +
      sv * 0.22 +
      rating * 3.8 +
      trophyWeight
    );
  }
  if (p.pos === 'DF') {
    return (
      p.ovr * 1.26 +
      cs * 1.25 +
      tk * 0.42 +
      p.goals * 1.45 +
      p.assists * 1.2 +
      rating * 3.5 +
      trophyWeight
    );
  }
  if (p.pos === 'MF') {
    return (
      p.ovr * 1.24 +
      cc * 0.55 +
      p.assists * 1.42 +
      p.goals * 1.28 +
      tk * 0.25 +
      rating * 3.4 +
      trophyWeight
    );
  }
  return (
    p.ovr * 1.24 +
    p.goals * 1.48 +
    p.assists * 1.12 +
    cc * 0.35 +
    rating * 3.1 +
    trophyWeight
  );
}

/**
 * Evaluates annual Ballon d'Or, FIFA Best Player, World Best XI, and League Best XI.
 */
export function evaluateAnnualAwards(
  career: CareerState,
  overrideYear?: number,
  onlyEvent?: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST'
): {
  record: AwardCeremonyRecord;
  updatedSquads: Record<string, Player[]>;
  sponsorBonusesEurM: Record<string, number>;
  headline: NewsItem;
} {
  const seasonLabel = career.seasonLabel;
  const calendarYear = Number(career.currentDateISO.slice(0, 4));
  const year = overrideYear ?? (calendarYear > 0 ? calendarYear : career.seasonStartYear + 1);

  const continentalChamps = new Set(
    Object.values(career.competitions || {})
      .filter((c) => c.key !== 'WC' && c.champion)
      .map((c) => c.champion!)
  );
  const wcChampion = career.competitions?.WC?.champion || '';

  const allEntries: { player: Player; clubId: string; clubName: string; leagueKey: string; score: number }[] = [];

  const continentalStatsMap = new Map<string, { goals: number; assists: number; saves: number; cleanSheets: number }>();
  for (const comp of Object.values(career.competitions || {})) {
    if (!comp?.playerStats) continue;
    for (const ps of Object.values(comp.playerStats)) {
      const prev = continentalStatsMap.get(ps.playerId) || { goals: 0, assists: 0, saves: 0, cleanSheets: 0 };
      continentalStatsMap.set(ps.playerId, {
        goals: prev.goals + ps.goals,
        assists: prev.assists + ps.assists,
        saves: prev.saves + ps.saves,
        cleanSheets: prev.cleanSheets + ps.cleanSheets,
      });
    }
  }

  for (const lKey of Object.keys(career.leagues)) {
    const league = career.leagues[lKey];
    for (const div of league.divisions) {
      const topTeamId = div.standings[0]?.clubId;
      for (const club of div.clubs) {
        const sq = career.squads[club.id] || [];
        const isChamp = club.id === topTeamId;
        const isCont = continentalChamps.has(club.name);
        for (const p of sq) {
          const isWcNation = wcChampion ? wcChampion.includes(p.nationality) : false;
          const compExtra = continentalStatsMap.get(p.id);
          const compBonus = compExtra
            ? compExtra.goals * 0.65 + compExtra.assists * 0.5 + compExtra.saves * 0.08 + compExtra.cleanSheets * 0.6
            : 0;
          const perfScore =
            computeFairAwardScore(
              p,
              isChamp,
              isCont,
              club.divIndex === 0,
              isWcNation
            ) + compBonus;
          allEntries.push({
            player: p,
            clubId: club.id,
            clubName: club.name,
            leagueKey: lKey,
            score: perfScore,
          });
        }
      }
    }
  }

  allEntries.sort((a, b) => b.score - a.score);
  const ballonWinner = allEntries[0];

  // FIFA Best uses its own calendar-year & international/fair-play/consistency weighting (separate voting pool)
  const fifaRanked = [...allEntries]
    .map((e) => {
      const ratingBonus = (e.player.avgRating || 6.8) * 2.4;
      const gkSaveBonus = e.player.pos === 'GK' ? (e.player.statsExtra?.saves || 0) * 0.14 : 0;
      const assistBonus = e.player.assists * 0.55;
      const wcBonus = wcChampion && wcChampion.includes(e.player.nationality) ? 8 : 0;
      return {
        ...e,
        fifaScore: Math.round((e.score * 0.88 + ratingBonus + gkSaveBonus + assistBonus + wcBonus) * 10) / 10,
      };
    })
    .sort((a, b) => b.fifaScore - a.fifaScore);
  const fifaWinner =
    fifaRanked[1] &&
    fifaRanked[0].player.id === ballonWinner?.player.id &&
    fifaRanked[0].fifaScore - fifaRanked[1].fifaScore <= 6
      ? fifaRanked[1]
      : fifaRanked[0] || ballonWinner;

  const pickBestXI = (pool: typeof allEntries): AwardWinnerSummary[] => {
    const gks = pool.filter((e) => e.player.pos === 'GK').slice(0, 1);
    const dfs = pool.filter((e) => e.player.pos === 'DF').slice(0, 4);
    const mfs = pool.filter((e) => e.player.pos === 'MF').slice(0, 3);
    const fws = pool.filter((e) => e.player.pos === 'FW').slice(0, 3);
    return [...gks, ...dfs, ...mfs, ...fws].map((e) => toAwardSummary(e.player, e.clubName, e.score));
  };

  const worldBestXI = assignBestXIVotes(pickBestXI(allEntries), 1200);
  const userLeagueEntries = allEntries.filter((e) => e.leagueKey === career.userLeagueKey);
  const leagueBestXI = assignBestXIVotes(pickBestXI(userLeagueEntries), 480);

  const ballonNomineesVoted = assignAwardVotes(
    allEntries.slice(0, 10).map((e) => toAwardSummary(e.player, e.clubName, e.score)),
    1500
  );
  const ballonTop3 = ballonNomineesVoted.slice(0, 3);

  const fifaOrderedPool = fifaWinner
    ? [fifaWinner, ...fifaRanked.filter((e) => e.player.id !== fifaWinner.player.id)]
    : fifaRanked;
  const fifaBestNominees = assignAwardVotes(
    fifaOrderedPool.slice(0, 10).map((e) => toAwardSummary(e.player, e.clubName, e.fifaScore)),
    1200
  );
  const fifaTop3 = fifaBestNominees.slice(0, 3);
  const leagueTop3 = assignAwardVotes(
    userLeagueEntries.slice(0, 3).map((e) => toAwardSummary(e.player, e.clubName, e.score)),
    600
  );
  const leagueBestWinner = userLeagueEntries[0];

  const awardMap: Record<string, PlayerAward[]> = {};
  const expBonusMap: Record<string, number> = {};
  const addAward = (
    playerId: string,
    title: PlayerAward['title'],
    valueBoostPct: number,
    expBonus = 0
  ) => {
    if (!awardMap[playerId]) awardMap[playerId] = [];
    awardMap[playerId].push({
      id: `${title}-${year}-${playerId}`,
      title,
      season: seasonLabel,
      year,
      valueBoostPct,
    });
    if (expBonus > 0) {
      expBonusMap[playerId] = (expBonusMap[playerId] || 0) + expBonus;
    }
  };

  if ((!onlyEvent || onlyEvent === 'BALLON_DOR') && ballonWinner) {
    addAward(ballonWinner.player.id, "Ballon d'Or", 18, EXP_CONSTANTS.BALLON_DOR_WINNER);
  }
  if ((!onlyEvent || onlyEvent === 'FIFA_BEST') && fifaWinner) {
    addAward(fifaWinner.player.id, 'FIFA Best Player', 14, EXP_CONSTANTS.FIFA_BEST_WINNER);
  }
  if ((!onlyEvent || onlyEvent === 'LEAGUE_BEST') && leagueBestWinner) {
    addAward(leagueBestWinner.player.id, 'Best Player Liga', 8, EXP_CONSTANTS.LEAGUE_BEST_PLAYER);
  }
  if (!onlyEvent || onlyEvent === 'FIFA_BEST') {
    worldBestXI.forEach((w) => addAward(w.playerId, 'Best XI Dunia', 9, EXP_CONSTANTS.BEST_XI));
  }
  if (!onlyEvent || onlyEvent === 'LEAGUE_BEST') {
    leagueBestXI.forEach((w) => addAward(w.playerId, 'Best XI Liga', 6, 0));
  }

  const sponsorBonusesEurM: Record<string, number> = {};
  const updatedSquads: Record<string, Player[]> = {};

  for (const clubId of Object.keys(career.squads)) {
    updatedSquads[clubId] = career.squads[clubId].map((p) => {
      const wonRaw = awardMap[p.id];
      if (!wonRaw || wonRaw.length === 0) return p;
      const existingIds = new Set((p.awards || []).map((a) => a.id));
      const won = wonRaw.filter((a) => !existingIds.has(a.id));
      if (won.length === 0) return p;
      const totalPct = Math.min(35, won.reduce((s, a) => s + a.valueBoostPct, 0));
      const newVal = Math.round(p.marketValueEurM * (1 + totalPct / 100) * 10) / 10;
      const baseComm = p.commercialValueEurM ?? Math.round(p.marketValueEurM * 0.25 * 10) / 10;
      const newComm = Math.round(baseComm * (1 + (totalPct * 1.4) / 100) * 10) / 10;

      sponsorBonusesEurM[clubId] =
        (sponsorBonusesEurM[clubId] || 0) + Math.round(newComm * 0.35 * 10) / 10;

      const withExp =
        expBonusMap[p.id] && expBonusMap[p.id] > 0
          ? applyPlayerExpDelta(p, expBonusMap[p.id]).player
          : p;

      return {
        ...withExp,
        marketValueEurM: newVal,
        commercialValueEurM: newComm,
        awards: [...(p.awards || []), ...won],
      };
    });
  }

  const ballonDorNominees = ballonNomineesVoted;

  const fallbackWinner: AwardWinnerSummary = {
    playerId: 'award-fallback',
    playerName: 'Pemain Terbaik Musim',
    nationality: 'Indonesia',
    clubName: 'Pilihan Dunia',
    pos: 'FW',
    role: 'Penyerang',
    ovr: 85,
    goals: 15,
    assists: 8,
    cleanSheets: 0,
    saves: 0,
    avgRating: 7.4,
    fairScore: 100,
    voteCount: 412,
    voteSharePct: 41.2,
    marketValueEurM: 50,
    commercialValueEurM: 12.5,
  };

  const ballonSummary = ballonTop3[0] || fallbackWinner;
  const fifaSummary = fifaTop3[0] || ballonSummary;
  const leagueBestSummary = leagueTop3[0] || ballonSummary;

  const record: AwardCeremonyRecord = {
    seasonLabel,
    year,
    announcedDateISO: career.currentDateISO,
    ballonDor: ballonSummary,
    ballonDorTop3: ballonTop3,
    fifaBest: fifaSummary,
    fifaBestTop3: fifaTop3,
    leagueBestPlayer: leagueBestSummary,
    leagueBestTop3: leagueTop3,
    ballonDorNominees,
    fifaBestNominees,
    worldBestXI,
    leagueBestXI,
  };

  const headline: NewsItem = {
    id: `np-awards-${year}`,
    dateISO: career.currentDateISO,
    category: 'BREAKING',
    sourceLabel: 'The Newspaper',
    playerTag: ballonSummary.playerName,
    clubTag: ballonSummary.clubName,
    title: `${ballonSummary.playerName} Raih Ballon d'Or ${year}`,
    body: `${ballonSummary.playerName} (${ballonSummary.clubName}) memenangkan Ballon d'Or ${year} dengan ${ballonSummary.voteCount ?? 0} suara (${ballonSummary.voteSharePct ?? 0}%). FIFA Best diraih ${fifaSummary.playerName}.`,
    likesCount: '512.8K',
    comments: [
      { author: 'Wahyu Ramadhan', text: 'Layak banget menang tahun ini!' },
      { author: 'Nadia Putri', text: 'Harga pasar dan nilai komersilnya langsung naik tajam.' },
    ],
  };

  return { record, updatedSquads, sponsorBonusesEurM, headline };
}

/**
 * Runs a single scheduled award ceremony on its exact calendar date:
 * - Oct 27: Ballon d'Or (Top 3 + Best XI Ballon d'Or, +100 / +20 EXP)
 * - Dec 15: FIFA Best Player (Top 3 + World Best XI, +100 / +20 EXP)
 * - Jun 30: League Best Player (Top 3, +10 EXP + season honors)
 */
export function runScheduledAwardCeremony(
  career: CareerState,
  eventKey: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST'
): {
  updatedCareer: CareerState;
  breakingNews: NewsItem;
} {
  const year = Number(career.currentDateISO.slice(0, 4));
  const res = evaluateAnnualAwards(career, year, eventKey);
  const leagueName = career.leagues[career.userLeagueKey]?.name || 'Liga';

  // Upsert or append award ceremony record for this year
  const existingIdx = (career.awardsHistory || []).findIndex((r) => r.year === year);
  const nextHistory = [...(career.awardsHistory || [])];
  if (existingIdx >= 0) {
    nextHistory[existingIdx] = {
      ...nextHistory[existingIdx],
      ...res.record,
      year,
      announcedDateISO: career.currentDateISO,
    };
  } else {
    nextHistory.unshift({ ...res.record, year, announcedDateISO: career.currentDateISO });
  }

  let breakingNews: NewsItem;
  if (eventKey === 'BALLON_DOR') {
    const t = res.record.ballonDorTop3 || [res.record.ballonDor];
    breakingNews = {
      id: `np-bdor-${year}-${career.currentDateISO}`,
      dateISO: career.currentDateISO,
      category: 'BREAKING',
      sourceLabel: "Ballon d'Or",
      playerTag: t[0]?.playerName,
      clubTag: t[0]?.clubName,
      involvesUserClub: true,
      title: `${t[0]?.playerName} Raih Ballon d'Or ${year}`,
      body: `Hasil voting Ballon d'Or ${year}: 1. ${t[0]?.playerName} (${t[0]?.voteCount ?? 0} suara), 2. ${t[1]?.playerName || '-'} (${t[1]?.voteCount ?? 0} suara), 3. ${t[2]?.playerName || '-'} (${t[2]?.voteCount ?? 0} suara).`,
      likesCount: '842.6K',
      comments: [
        { author: 'Pengamat Bola', text: 'Persaingan voting tahun ini sangat ketat.' },
        { author: 'Raka Pratama', text: 'Nilai pasar langsung naik, layak masuk sejarah!' },
      ],
    };
  } else if (eventKey === 'FIFA_BEST') {
    const t = res.record.fifaBestTop3 || [res.record.fifaBest];
    const xiNames = res.record.worldBestXI.slice(0, 4).map((w) => w.playerName).join(', ');
    breakingNews = {
      id: `np-fifabest-${year}-${career.currentDateISO}`,
      dateISO: career.currentDateISO,
      category: 'BREAKING',
      sourceLabel: 'FIFA Best',
      playerTag: t[0]?.playerName,
      clubTag: t[0]?.clubName,
      involvesUserClub: true,
      title: `${t[0]?.playerName} Menangi FIFA Best ${year}`,
      body: `Voting FIFA Best ${year}: 1. ${t[0]?.playerName} (${t[0]?.voteCount ?? 0} suara), 2. ${t[1]?.playerName || '-'} (${t[1]?.voteCount ?? 0} suara), 3. ${t[2]?.playerName || '-'} (${t[2]?.voteCount ?? 0} suara). Best XI Dunia diisi ${xiNames} dan lainnya.`,
      likesCount: '719.4K',
      comments: [
        { author: 'Sinta Wijaya', text: 'Susunan Best XI Dunia tahun ini solid semua.' },
        { author: 'Fajar Nugroho', text: 'Bonus sponsor dan nilai komersil ikut terdongkrak.' },
      ],
    };
  } else {
    const t = res.record.leagueBestTop3 || (res.record.leagueBestPlayer ? [res.record.leagueBestPlayer] : []);
    breakingNews = {
      id: `np-leaguebest-${year}-${career.currentDateISO}`,
      dateISO: career.currentDateISO,
      category: 'BREAKING',
      sourceLabel: leagueName,
      playerTag: t[0]?.playerName,
      clubTag: t[0]?.clubName,
      involvesUserClub: true,
      title: `${t[0]?.playerName} Terbaik di ${leagueName} ${year}`,
      body: `Hasil voting pemain terbaik ${leagueName} ${year}: 1. ${t[0]?.playerName} (${t[0]?.voteCount ?? 0} suara), 2. ${t[1]?.playerName || '-'} (${t[1]?.voteCount ?? 0} suara), 3. ${t[2]?.playerName || '-'} (${t[2]?.voteCount ?? 0} suara).`,
      likesCount: '412.9K',
      comments: [
        { author: 'Suporter Fanatik', text: 'Konsisten sepanjang musim!' },
        { author: 'Analis Taktik', text: 'Tambahan EXP bikin perkembangannya makin cepat.' },
      ],
    };
  }

  const announcedAwards = {
    ballonDorYears: [...(career.announcedAwards?.ballonDorYears || [])],
    fifaBestYears: [...(career.announcedAwards?.fifaBestYears || [])],
    leagueBestYears: [...(career.announcedAwards?.leagueBestYears || [])],
  };
  if (eventKey === 'BALLON_DOR' && !announcedAwards.ballonDorYears.includes(year)) {
    announcedAwards.ballonDorYears.push(year);
  } else if (eventKey === 'FIFA_BEST' && !announcedAwards.fifaBestYears.includes(year)) {
    announcedAwards.fifaBestYears.push(year);
  } else if (eventKey === 'LEAGUE_BEST' && !announcedAwards.leagueBestYears.includes(year)) {
    announcedAwards.leagueBestYears.push(year);
  }

  return {
    updatedCareer: {
      ...career,
      squads: res.updatedSquads,
      awardsHistory: nextHistory.slice(0, 12),
      announcedAwards,
      news: [breakingNews, ...career.news.slice(0, 35)],
    },
    breakingNews,
  };
}
