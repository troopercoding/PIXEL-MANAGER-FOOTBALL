import type {
  ClubPolicy,
  ClubProfile,
  CoachingLicenseTier,
  CoachingStaffMember,
  ConfederationCode,
  ContinentCode,
  LeagueRuleConfig,
  RivalryDefinition,
  StaffRole,
  StaffTier,
} from '../types/game';

export interface LicenseTierMeta {
  subTier: string;
  baseTier: CoachingLicenseTier;
  minCourseCostEurM: number;
  courseDays: number;
  label: string;
  description: string;
}

export const CONFEDERATION_LABELS: Record<ConfederationCode, string> = {
  UEFA: 'UEFA (Eropa)',
  AFC: 'AFC (Asia)',
  CONCACAF: 'CONCACAF (Amerika Utara & Tengah)',
  CONMEBOL: 'CONMEBOL (Amerika Selatan)',
  CAF: 'CAF (Afrika)',
  OFC: 'OFC (Oseania)',
};

export const CONFEDERATION_LICENSES: Record<ConfederationCode, LicenseTierMeta[]> = {
  UEFA: [
    { subTier: 'UEFA C', baseTier: 'C', minCourseCostEurM: 0.08, courseDays: 10, label: 'UEFA C Diploma', description: 'Lisensi dasar kepelatihan klub semi-pro & divisi bawah Eropa.' },
    { subTier: 'UEFA B', baseTier: 'B', minCourseCostEurM: 0.22, courseDays: 18, label: 'UEFA B Licence', description: 'Syarat minimum klub divisi 2 & akademi elit.' },
    { subTier: 'UEFA A', baseTier: 'A', minCourseCostEurM: 0.55, courseDays: 28, label: 'UEFA A Licence', description: 'Lisensi kepelatihan klub divisi utama Eropa & staf senior.' },
    { subTier: 'UEFA Pro', baseTier: 'PRO', minCourseCostEurM: 1.25, courseDays: 42, label: 'UEFA Pro Licence', description: 'Lisensi tertinggi dunia untuk menangani klub elit & Liga Champions.' },
  ],
  AFC: [
    { subTier: 'AFC C', baseTier: 'C', minCourseCostEurM: 0.06, courseDays: 10, label: 'AFC C Coaching Certificate', description: 'Lisensi dasar pelatih klub regional Asia & pembinaan usia muda.' },
    { subTier: 'AFC B', baseTier: 'B', minCourseCostEurM: 0.16, courseDays: 16, label: 'AFC B Coaching Diploma', description: 'Lisensi resmi untuk asisten divisi 1 atau pelatih divisi 2 Asia.' },
    { subTier: 'AFC A', baseTier: 'A', minCourseCostEurM: 0.40, courseDays: 26, label: 'AFC A Coaching Diploma', description: 'Syarat utama menangani klub Liga 1, J-League, dan Liga Saudi.' },
    { subTier: 'AFC Pro', baseTier: 'PRO', minCourseCostEurM: 0.95, courseDays: 38, label: 'AFC Pro Diploma', description: 'Lisensi puncak Asia setara standar konfederasi AFC Champions League Elite.' },
  ],
  CONCACAF: [
    { subTier: 'CONCACAF Grassroots', baseTier: 'C', minCourseCostEurM: 0.04, courseDays: 7, label: 'CONCACAF Grassroots', description: 'Sertifikasi pengenalan akar rumput & pengembangan teknik dasar.' },
    { subTier: 'CONCACAF D', baseTier: 'C', minCourseCostEurM: 0.08, courseDays: 10, label: 'CONCACAF D Licence', description: 'Lisensi kompetitif tingkat awal untuk liga lokal.' },
    { subTier: 'CONCACAF C', baseTier: 'B', minCourseCostEurM: 0.16, courseDays: 14, label: 'CONCACAF C Licence', description: 'Lisensi menengah untuk klub regional & pengembangan taktik.' },
    { subTier: 'CONCACAF B', baseTier: 'B', minCourseCostEurM: 0.28, courseDays: 20, label: 'CONCACAF B Licence', description: 'Lisensi senior untuk divisi 2 & staf utama MLS.' },
    { subTier: 'CONCACAF A Youth', baseTier: 'A', minCourseCostEurM: 0.42, courseDays: 24, label: 'CONCACAF A Youth', description: 'Spesialis kepelatihan elite akademi & tim nasional kelompok umur.' },
    { subTier: 'CONCACAF A Senior', baseTier: 'A', minCourseCostEurM: 0.52, courseDays: 28, label: 'CONCACAF A Senior', description: 'Lisensi kepala pelatih divisi utama liga CONCACAF.' },
    { subTier: 'CONCACAF Pro', baseTier: 'PRO', minCourseCostEurM: 1.05, courseDays: 40, label: 'CONCACAF Pro Licence', description: 'Lisensi profesional penuh diakui di ajang kontinental & Piala Dunia Antarklub.' },
  ],
  CONMEBOL: [
    { subTier: 'CONMEBOL C', baseTier: 'C', minCourseCostEurM: 0.06, courseDays: 10, label: 'Licencia C CONMEBOL', description: 'Lisensi pembinaan pemain muda & divisi awal Amerika Selatan.' },
    { subTier: 'CONMEBOL B', baseTier: 'B', minCourseCostEurM: 0.18, courseDays: 18, label: 'Licencia B CONMEBOL', description: 'Lisensi profesional menengah untuk klub divisi 2.' },
    { subTier: 'CONMEBOL A', baseTier: 'A', minCourseCostEurM: 0.46, courseDays: 26, label: 'Licencia A CONMEBOL', description: 'Syarat pelatih kepala klub divisi utama Brasil & Argentina.' },
    { subTier: 'CONMEBOL PRO', baseTier: 'PRO', minCourseCostEurM: 1.10, courseDays: 40, label: 'Licencia PRO CONMEBOL', description: 'Lisensi tertinggi Amerika Selatan untuk Copa Libertadores & klub top dunia.' },
  ],
  CAF: [
    { subTier: 'CAF C', baseTier: 'C', minCourseCostEurM: 0.05, courseDays: 10, label: 'CAF C Licence', description: 'Lisensi dasar kepelatihan klub regional Afrika.' },
    { subTier: 'CAF B', baseTier: 'B', minCourseCostEurM: 0.15, courseDays: 16, label: 'CAF B Licence', description: 'Lisensi resmi pelatih divisi 2 & staf utama liga Afrika.' },
    { subTier: 'CAF A', baseTier: 'A', minCourseCostEurM: 0.38, courseDays: 24, label: 'CAF A Licence', description: 'Lisensi kepelatihan klub divisi teratas CAF.' },
    { subTier: 'CAF Pro', baseTier: 'PRO', minCourseCostEurM: 0.90, courseDays: 36, label: 'CAF Pro Licence', description: 'Lisensi tertinggi CAF untuk Liga Champions Afrika & turnamen global.' },
  ],
  OFC: [
    { subTier: 'OFC C', baseTier: 'C', minCourseCostEurM: 0.04, courseDays: 8, label: 'OFC C Licence', description: 'Lisensi pembinaan dasar sepak bola Oseania.' },
    { subTier: 'OFC B', baseTier: 'B', minCourseCostEurM: 0.14, courseDays: 15, label: 'OFC B Licence', description: 'Lisensi kepelatihan kompetitif klub Oseania.' },
    { subTier: 'OFC A', baseTier: 'A', minCourseCostEurM: 0.35, courseDays: 22, label: 'OFC A Licence', description: 'Lisensi pelatih divisi utama kompetisi OFC.' },
    { subTier: 'OFC Pro', baseTier: 'PRO', minCourseCostEurM: 0.85, courseDays: 34, label: 'OFC Pro Licence', description: 'Lisensi profesional tertinggi konfederasi Oseania.' },
  ],
};

export function continentToConfederation(continent: ContinentCode | string, leagueKey?: string): ConfederationCode {
  const c = String(continent).toUpperCase();
  const k = String(leagueKey || '').toLowerCase();
  if (c === 'ASIA') return 'AFC';
  if (c === 'AMERIKA' || c.includes('AMERICA')) {
    if (k === 'mls' || k === 'usa' || c.includes('UTARA') || c.includes('NORTH')) return 'CONCACAF';
    return 'CONMEBOL';
  }
  return 'UEFA';
}

export function getNextLicenseMeta(confed: ConfederationCode, currentSubTier: string): LicenseTierMeta | null {
  const list = CONFEDERATION_LICENSES[confed] || CONFEDERATION_LICENSES.UEFA;
  const idx = list.findIndex((x) => x.subTier === currentSubTier);
  if (idx < 0) return list[1] || null;
  return list[idx + 1] || null;
}

export function subTierToBaseLicense(confed: ConfederationCode, subTier: string): CoachingLicenseTier {
  const meta = (CONFEDERATION_LICENSES[confed] || CONFEDERATION_LICENSES.UEFA).find((x) => x.subTier === subTier);
  if (meta) return meta.baseTier;
  if (subTier.toUpperCase().includes('PRO')) return 'PRO';
  if (subTier.toUpperCase().includes(' A')) return 'A';
  if (subTier.toUpperCase().includes(' B')) return 'B';
  return 'C';
}

export function getRequiredBaseLicenseForClub(club: Pick<ClubProfile, 'baseOvr' | 'divIndex'>): CoachingLicenseTier {
  if (club.baseOvr >= 80) return 'PRO';
  if (club.baseOvr >= 72 || club.divIndex === 0) return 'A';
  if (club.baseOvr >= 63 || club.divIndex === 1) return 'B';
  return 'C';
}

export function canCoachClubWithConfedLicense(
  confed: ConfederationCode,
  subTier: string,
  baseLicense: CoachingLicenseTier,
  club: Pick<ClubProfile, 'baseOvr' | 'divIndex' | 'leagueKey' | 'name'>,
  targetConfed?: ConfederationCode
): { allowed: boolean; reason: string; requiredTier: CoachingLicenseTier } {
  const order: Record<CoachingLicenseTier, number> = { C: 1, B: 2, A: 3, PRO: 4 };
  const resolvedBase = subTier ? subTierToBaseLicense(confed, subTier) : baseLicense;
  const requiredTier = getRequiredBaseLicenseForClub(club);
  const crossRegion = targetConfed && targetConfed !== confed;

  if (order[resolvedBase] < order[requiredTier]) {
    return {
      allowed: false,
      requiredTier,
      reason: `Klub ${club.name} (OVR ${club.baseOvr}) menuntut minimal lisensi setara ${requiredTier}. Lisensi Anda (${subTier || baseLicense}) belum memenuhi standar.`,
    };
  }

  // Cross-confederation acceptance: Pro is accepted globally; UEFA/CONMEBOL A accepted at A-level clubs; AFC/CONCACAF A may need recognition in top-80 UEFA clubs (already covered by PRO gate above)
  if (crossRegion && subTier === 'CONCACAF A Youth' && club.divIndex === 0) {
    return {
      allowed: false,
      requiredTier: 'PRO',
      reason: `${subTier} khusus pembinaan akademi; liga senior ${targetConfed} mewajibkan lisensi Senior A atau Pro.`,
    };
  }

  return {
    allowed: true,
    requiredTier,
    reason: crossRegion
      ? `Diterima via penyetaraan lintas konfederasi (${confed} → ${targetConfed}).`
      : `Lisensi ${subTier || baseLicense} terverifikasi penuh.`,
  };
}

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  HEAD_COACH: 'Kepala Pelatih',
  ATTACKING: 'Pelatih Penyerang',
  DEFENDING: 'Pelatih Bertahan',
  MIDFIELD: 'Pelatih Gelandang',
  FITNESS: 'Pelatih Fisik',
  PHYSIO: 'Fisioterapis',
  GYM: 'Pelatih Gym',
  GOALKEEPING: 'Pelatih Kiper',
  SET_PIECE: 'Pelatih Bola Mati',
  MENTAL: 'Pelatih Mental',
  YOUTH: 'Pelatih Akademi',
};

export interface StaffRoleProfile {
  pros: string;
  cons: string;
  impactArea: string;
}

export const STAFF_ROLE_PROFILES: Record<StaffRole, StaffRoleProfile> = {
  HEAD_COACH: {
    pros: 'Meningkatkan adaptasi taktik & progres latihan harian',
    cons: 'Biaya gaji & pesangon tertinggi di ruang ganti',
    impactArea: 'Taktik & Latihan Tim',
  },
  ATTACKING: {
    pros: 'Pertajam finishing, peluang gol & atribut SHO/DRI',
    cons: 'Porsi bertahan sedikit terabaikan saat transisi',
    impactArea: 'Serangan & Finishing',
  },
  DEFENDING: {
    pros: 'Perkokoh lini belakang, tekel bersih & atribut DEF',
    cons: 'Tempo serangan sedikit lebih berhati-hati',
    impactArea: 'Pertahanan & Marking',
  },
  MIDFIELD: {
    pros: 'Dominasi penguasaan bola, visi & umpan progresif',
    cons: 'Beban fisik gelandang sedikit lebih tinggi',
    impactArea: 'Kontrol Tengah & PAS',
  },
  FITNESS: {
    pros: 'Stamina pulih lebih cepat & tekan risiko cedera otot',
    cons: 'Bisa menurunkan kesegaran jika latihan terlalu keras',
    impactArea: 'Stamina & Kebugaran',
  },
  PHYSIO: {
    pros: 'Percepat pemulihan cedera & jaga kondisi pasca laga',
    cons: 'Tidak langsung menambah atribut taktik/teknik',
    impactArea: 'Pemulihan & Medis',
  },
  GYM: {
    pros: 'Boost latihan kekuatan Gym, duel fisik & atribut PHY',
    cons: 'Risiko kelelahan otot jika beban terlalu berat',
    impactArea: 'Gym & Kekuatan Fisik',
  },
  GOALKEEPING: {
    pros: 'Asah refleks, positioning & distribusi bola kiper',
    cons: 'Dampak terbatas hanya untuk posisi GK',
    impactArea: 'Kiper & Refleks',
  },
  SET_PIECE: {
    pros: 'Dongkrak peluang gol dari sepak pojok & tendangan bebas',
    cons: 'Perlu waktu adaptasi untuk variasi skema',
    impactArea: 'Bola Mati & Corner',
  },
  MENTAL: {
    pros: 'Jaga moral skuad, fokus laga besar & kurangi kartu',
    cons: 'Dampak fisik & taktik murni tidak sebesar spesialis',
    impactArea: 'Mental & Harmoni',
  },
  YOUTH: {
    pros: 'Percepat pertumbuhan OVR pemain muda & akademi',
    cons: 'Kurang terasa langsung untuk pemain senior puncak',
    impactArea: 'Akademi & Wonderkid',
  },
};

export const STAFF_TIER_RANGES: Record<StaffTier, { label: string; min: number; max: number }> = {
  1: { label: 'Tier 1 (Lokal / Pemula)', min: 45, max: 59 },
  2: { label: 'Tier 2 (Regional / Profesional)', min: 60, max: 74 },
  3: { label: 'Tier 3 (Nasional / Top League)', min: 75, max: 86 },
  4: { label: 'Tier 4 (Kelas Dunia)', min: 87, max: 99 },
};

export const CLUB_POLICY_OPTIONS: { key: ClubPolicy; label: string; summary: string }[] = [
  { key: 'BALANCED', label: 'Seimbang (Balanced)', summary: 'Menjaga keseimbangan target prestasi, finansial, dan pembinaan akademi.' },
  { key: 'YOUTH_PATHWAY', label: 'Jalur Akademi (Youth Pathway)', summary: 'Prioritas menit bermain pemain <21 tahun & percepatan pertumbuhan akademi (+15%).' },
  { key: 'CONTENDER', label: 'Pengejar Trofi (Win Now)', summary: 'Fokus performa tim senior & ketajaman taktik maksimal untuk juara liga/kontinental.' },
  { key: 'TRANSFER_PROFIT', label: 'Model Bisnis Transfer', summary: 'Mengoptimalkan nilai jual pemain muda & kontrol ketat batas gaji staf.' },
];

export const INITIAL_COACHING_STAFF_CATALOG: CoachingStaffMember[] = [
  // Tier 4 World-Class Head Coaches & Specialists
  { id: 'st-ancelotti', name: 'Carlo Ancelotti', nationality: 'Italia', role: 'HEAD_COACH', tier: 4, ability: 95, adaptability: 94, motivation: 96, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Fluid Counter & Man-Management', specialty: 'Liga Champions & Turnamen Besar', weeklyWageEurK: 175, contractUntilYear: 2027, currentClubName: 'Real Madrid', buyoutEurM: 9.5, morale: 85, loyalty: 88, trophiesWon: 28, age: 67 },
  { id: 'st-guardiola', name: 'Pep Guardiola', nationality: 'Spanyol', role: 'HEAD_COACH', tier: 4, ability: 97, adaptability: 90, motivation: 92, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Juego de Posición (Tiki-Taka)', specialty: 'Dominasi Penguasaan Bola', weeklyWageEurK: 210, contractUntilYear: 2027, currentClubName: 'Manchester City', buyoutEurM: 12.0, morale: 86, loyalty: 90, trophiesWon: 39, age: 55 },
  { id: 'st-klopp', name: 'Jürgen Klopp', nationality: 'Jerman', role: 'HEAD_COACH', tier: 4, ability: 94, adaptability: 91, motivation: 98, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Gegenpressing Intensif', specialty: 'Transisi Cepat & Atmosfer', weeklyWageEurK: 165, contractUntilYear: 2027, morale: 90, loyalty: 86, trophiesWon: 12, age: 59 },
  { id: 'st-zidane', name: 'Zinédine Zidane', nationality: 'Prancis', role: 'HEAD_COACH', tier: 4, ability: 93, adaptability: 90, motivation: 94, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Keseimbangan Elit & Rotasi', specialty: 'Laga Knockout & Ruang Ganti', weeklyWageEurK: 160, contractUntilYear: 2027, morale: 88, loyalty: 85, trophiesWon: 11, age: 54 },
  { id: 'st-alonso', name: 'Xabi Alonso', nationality: 'Spanyol', role: 'HEAD_COACH', tier: 4, ability: 90, adaptability: 89, motivation: 91, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: '3-4-2-1 Dinamis', specialty: 'Progresi Bola Vertikal', weeklyWageEurK: 130, contractUntilYear: 2028, currentClubName: 'Bayer Leverkusen', buyoutEurM: 8.0, morale: 88, loyalty: 82, trophiesWon: 3, age: 44 },
  { id: 'st-inzaghi', name: 'Simone Inzaghi', nationality: 'Italia', role: 'HEAD_COACH', tier: 4, ability: 89, adaptability: 85, motivation: 89, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: '3-5-2 Rotasi Sayap', specialty: 'Organisasi Bertahan & Transisi', weeklyWageEurK: 125, contractUntilYear: 2028, currentClubName: 'Inter Milan', buyoutEurM: 7.5, morale: 85, loyalty: 84, trophiesWon: 9, age: 50 },
  { id: 'st-mourinho', name: 'José Mourinho', nationality: 'Portugal', role: 'HEAD_COACH', tier: 4, ability: 88, adaptability: 92, motivation: 95, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Pragmatis Blok Rendah', specialty: 'Mind Games & Laga Final', weeklyWageEurK: 115, contractUntilYear: 2027, morale: 84, loyalty: 76, trophiesWon: 26, age: 63 },
  { id: 'st-scaloni', name: 'Lionel Scaloni', nationality: 'Argentina', role: 'HEAD_COACH', tier: 4, ability: 90, adaptability: 91, motivation: 94, licenseConfed: 'CONMEBOL', licenseSubTier: 'CONMEBOL PRO', baseLicense: 'PRO', tacticalStyle: 'Fleksibel 4-3-3 / 4-4-2', specialty: 'Turnamen & Kohesi Tim', weeklyWageEurK: 110, contractUntilYear: 2027, morale: 90, loyalty: 88, trophiesWon: 4, age: 48 },

  // Tier 3 Strong Head Coaches (many free agents or accessible buyouts)
  { id: 'st-sty', name: 'Shin Tae-yong', nationality: 'Korea Selatan', role: 'HEAD_COACH', tier: 3, ability: 80, adaptability: 86, motivation: 88, licenseConfed: 'AFC', licenseSubTier: 'AFC Pro', baseLicense: 'PRO', tacticalStyle: '3-4-3 High Pressing & Fisik', specialty: 'Disiplin Fisik & Pengembangan Muda', weeklyWageEurK: 42, contractUntilYear: 2027, morale: 88, loyalty: 84, age: 55 },
  { id: 'st-kluivert', name: 'Patrick Kluivert', nationality: 'Belanda', role: 'HEAD_COACH', tier: 3, ability: 78, adaptability: 83, motivation: 82, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: '4-3-3 Menyerang Belanda', specialty: 'Pengembangan Striker & Winger', weeklyWageEurK: 45, contractUntilYear: 2027, morale: 85, loyalty: 80, age: 50 },
  { id: 'st-hodak', name: 'Bojan Hodak', nationality: 'Kroasia', role: 'HEAD_COACH', tier: 3, ability: 77, adaptability: 88, motivation: 86, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: '4-2-3-1 Terstruktur & Transisi', specialty: 'Liga Asia Tenggara & Laga Tandang', weeklyWageEurK: 28, contractUntilYear: 2028, currentClubName: 'Persib Bandung', buyoutEurM: 1.4, morale: 87, loyalty: 85, age: 55 },
  { id: 'st-amorim', name: 'Rúben Amorim', nationality: 'Portugal', role: 'HEAD_COACH', tier: 3, ability: 84, adaptability: 82, motivation: 86, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: '3-4-3 Agresif', specialty: 'Integrasi Pemain Muda', weeklyWageEurK: 88, contractUntilYear: 2028, currentClubName: 'Manchester United', buyoutEurM: 5.5, morale: 82, loyalty: 78, age: 41 },
  { id: 'st-gallardo', name: 'Marcelo Gallardo', nationality: 'Argentina', role: 'HEAD_COACH', tier: 3, ability: 85, adaptability: 84, motivation: 88, licenseConfed: 'CONMEBOL', licenseSubTier: 'CONMEBOL PRO', baseLicense: 'PRO', tacticalStyle: 'Pressing Tinggi & Vertikal', specialty: 'Stamina & Mentalitas Juara', weeklyWageEurK: 76, contractUntilYear: 2027, morale: 84, loyalty: 82, age: 50 },
  { id: 'st-moriyasu', name: 'Hajime Moriyasu', nationality: 'Jepang', role: 'HEAD_COACH', tier: 3, ability: 82, adaptability: 85, motivation: 84, licenseConfed: 'AFC', licenseSubTier: 'AFC Pro', baseLicense: 'PRO', tacticalStyle: '3-4-2-1 Disiplin Taktis', specialty: 'Transisi Sayap & Efisiensi', weeklyWageEurK: 52, contractUntilYear: 2027, morale: 85, loyalty: 88, age: 57 },
  { id: 'st-cherundolo', name: 'Steve Cherundolo', nationality: 'Amerika Serikat', role: 'HEAD_COACH', tier: 3, ability: 79, adaptability: 80, motivation: 82, licenseConfed: 'CONCACAF', licenseSubTier: 'CONCACAF Pro', baseLicense: 'PRO', tacticalStyle: '4-3-3 Cepat MLS', specialty: 'Serangan Balik & Rotasi', weeklyWageEurK: 48, contractUntilYear: 2027, currentClubName: 'LAFC', buyoutEurM: 2.2, morale: 84, loyalty: 82, age: 47 },
  { id: 'st-deschamps', name: 'Roberto De Zerbi', nationality: 'Italia', role: 'HEAD_COACH', tier: 3, ability: 84, adaptability: 81, motivation: 85, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Build-up Berisiko dari Belakang', specialty: 'Membongkar Blok Rendah', weeklyWageEurK: 82, contractUntilYear: 2028, currentClubName: 'Marseille', buyoutEurM: 4.8, morale: 83, loyalty: 77, age: 47 },

  // Tier 2 & Tier 1 Head Coaches (Great for Div 2 / Div 3 / Liga Indonesia)
  { id: 'st-indra', name: 'Indra Sjafri', nationality: 'Indonesia', role: 'HEAD_COACH', tier: 2, ability: 72, adaptability: 78, motivation: 84, licenseConfed: 'AFC', licenseSubTier: 'AFC Pro', baseLicense: 'PRO', tacticalStyle: '4-3-3 Penguasaan Bola Lokal', specialty: 'Orbit Pemain Akademi Nusantara', weeklyWageEurK: 16, contractUntilYear: 2027, morale: 86, loyalty: 90, age: 63 },
  { id: 'st-kurniawan', name: 'Kurniawan Dwi Yulianto', nationality: 'Indonesia', role: 'HEAD_COACH', tier: 2, ability: 68, adaptability: 75, motivation: 77, licenseConfed: 'AFC', licenseSubTier: 'AFC A', baseLicense: 'A', tacticalStyle: '4-2-3-1 Seimbang', specialty: 'Finishing Penyerang', weeklyWageEurK: 12, contractUntilYear: 2027, morale: 84, loyalty: 85, age: 50 },
  { id: 'st-bima', name: 'Bima Sakti', nationality: 'Indonesia', role: 'HEAD_COACH', tier: 2, ability: 65, adaptability: 72, motivation: 80, licenseConfed: 'AFC', licenseSubTier: 'AFC A', baseLicense: 'A', tacticalStyle: '4-4-2 Disiplin', specialty: 'Mentalitas Muda', weeklyWageEurK: 10, contractUntilYear: 2027, morale: 85, loyalty: 89, age: 50 },
  { id: 'st-carlo-b', name: 'Marco Rossi Jr.', nationality: 'Italia', role: 'HEAD_COACH', tier: 2, ability: 70, adaptability: 74, motivation: 73, licenseConfed: 'UEFA', licenseSubTier: 'UEFA B', baseLicense: 'B', tacticalStyle: '3-5-2 Taktis', specialty: 'Pertahanan Kompak', weeklyWageEurK: 18, contractUntilYear: 2027, morale: 80, loyalty: 79, age: 43 },
  { id: 'st-scott-c', name: 'Callum Reid', nationality: 'Skotlandia', role: 'HEAD_COACH', tier: 1, ability: 56, adaptability: 64, motivation: 66, licenseConfed: 'UEFA', licenseSubTier: 'UEFA C', baseLicense: 'C', tacticalStyle: '4-4-2 Klasik Direct', specialty: 'Kerja Keras Divisi Bawah', weeklyWageEurK: 6, contractUntilYear: 2027, morale: 82, loyalty: 84, age: 38 },

  // Specialist Staff: FITNESS
  { id: 'st-pintus', name: 'Antonio Pintus', nationality: 'Italia', role: 'FITNESS', tier: 4, ability: 96, adaptability: 90, motivation: 91, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Periodisasi Fisik Elit', specialty: 'Stamina Puncak Akhir Musim (-25% Cedera)', weeklyWageEurK: 65, contractUntilYear: 2027, currentClubName: 'Real Madrid', buyoutEurM: 3.2, morale: 88, loyalty: 90, age: 63 },
  { id: 'st-kornmayer', name: 'Andreas Kornmayer', nationality: 'Jerman', role: 'FITNESS', tier: 3, ability: 84, adaptability: 83, motivation: 85, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'VO2 Max & Sprint Recovery', specialty: 'Pemulihan Kebugaran Antar Laga', weeklyWageEurK: 34, contractUntilYear: 2027, morale: 84, loyalty: 82, age: 51 },
  { id: 'st-yaya-fit', name: 'Yaya Priyatna', nationality: 'Indonesia', role: 'FITNESS', tier: 2, ability: 70, adaptability: 76, motivation: 78, licenseConfed: 'AFC', licenseSubTier: 'AFC B', baseLicense: 'B', tacticalStyle: 'Ketahanan Iklim Tropis', specialty: 'Stamina & Kelincahan', weeklyWageEurK: 11, contractUntilYear: 2027, morale: 86, loyalty: 88, age: 44 },

  // Specialist Staff: ATTACKING
  { id: 'st-henry', name: 'Thierry Henry', nationality: 'Prancis', role: 'ATTACKING', tier: 4, ability: 90, adaptability: 86, motivation: 90, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Pergerakan Half-Space & 1v1', specialty: 'Ketajaman Striker & Finishing (+SHO/+DRI)', weeklyWageEurK: 58, contractUntilYear: 2027, morale: 87, loyalty: 82, age: 49 },
  { id: 'st-bergkamp', name: 'Dennis Bergkamp', nationality: 'Belanda', role: 'ATTACKING', tier: 3, ability: 85, adaptability: 80, motivation: 83, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'Sentuhan Pertama & Visi Kotak Penalti', specialty: 'Kreativitas & Kontrol Bola', weeklyWageEurK: 36, contractUntilYear: 2027, morale: 83, loyalty: 86, age: 57 },
  { id: 'st-bambang', name: 'Bambang Pamungkas', nationality: 'Indonesia', role: 'ATTACKING', tier: 2, ability: 73, adaptability: 78, motivation: 86, licenseConfed: 'AFC', licenseSubTier: 'AFC A', baseLicense: 'A', tacticalStyle: 'Penempatan Posisi & Sundulan', specialty: 'Ketajaman Penyerang Lokal', weeklyWageEurK: 13, contractUntilYear: 2027, morale: 88, loyalty: 92, age: 46 },

  // Specialist Staff: DEFENDING
  { id: 'st-samuel', name: 'Walter Samuel', nationality: 'Argentina', role: 'DEFENDING', tier: 4, ability: 89, adaptability: 86, motivation: 88, licenseConfed: 'CONMEBOL', licenseSubTier: 'CONMEBOL PRO', baseLicense: 'PRO', tacticalStyle: 'Marking Ketat & Garis Pertahanan', specialty: 'Organisasi CB & Intercept (+DEF)', weeklyWageEurK: 50, contractUntilYear: 2027, morale: 86, loyalty: 87, age: 48 },
  { id: 'st-terry', name: 'John Terry', nationality: 'Inggris', role: 'DEFENDING', tier: 3, ability: 82, adaptability: 79, motivation: 87, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Blok Rendah & Duel Udara', specialty: 'Kepemimpinan Lini Belakang', weeklyWageEurK: 32, contractUntilYear: 2027, morale: 84, loyalty: 85, age: 45 },
  { id: 'st-maman', name: 'Maman Abdurahman', nationality: 'Indonesia', role: 'DEFENDING', tier: 2, ability: 67, adaptability: 74, motivation: 79, licenseConfed: 'AFC', licenseSubTier: 'AFC B', baseLicense: 'B', tacticalStyle: 'Ketenangan Tekel Bersih', specialty: 'Posisi Bek Tengah', weeklyWageEurK: 9, contractUntilYear: 2027, morale: 85, loyalty: 88, age: 44 },

  // Specialist Staff: MIDFIELD
  { id: 'st-iniesta', name: 'Andrés Iniesta', nationality: 'Spanyol', role: 'MIDFIELD', tier: 4, ability: 91, adaptability: 88, motivation: 87, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'La Pausa & Umpan Progresif', specialty: 'Kontrol Tempo & Visi Gelandang (+PAS)', weeklyWageEurK: 54, contractUntilYear: 2027, morale: 88, loyalty: 90, age: 42 },
  { id: 'st-carrick', name: 'Michael Carrick', nationality: 'Inggris', role: 'MIDFIELD', tier: 3, ability: 81, adaptability: 82, motivation: 83, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Deep-Lying Playmaker', specialty: 'Distribusi Progresif & Screening', weeklyWageEurK: 31, contractUntilYear: 2027, morale: 84, loyalty: 84, age: 45 },

  // Specialist Staff: GOALKEEPING
  { id: 'st-taffarel', name: 'Cláudio Taffarel', nationality: 'Brasil', role: 'GOALKEEPING', tier: 4, ability: 92, adaptability: 89, motivation: 90, licenseConfed: 'CONMEBOL', licenseSubTier: 'CONMEBOL A', baseLicense: 'A', tacticalStyle: 'Refleks Jarak Dekat & Sweeper Keeper', specialty: 'Refleks & Positioning Kiper (+REF/+DIV)', weeklyWageEurK: 48, contractUntilYear: 2027, currentClubName: 'Liverpool', buyoutEurM: 2.1, morale: 87, loyalty: 85, age: 60 },
  { id: 'st-achterberg', name: 'John Achterberg', nationality: 'Belanda', role: 'GOALKEEPING', tier: 3, ability: 83, adaptability: 84, motivation: 82, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'Penyelamatan Penalti & 1v1', specialty: 'Kiper Modern & Distribusi Cepat', weeklyWageEurK: 29, contractUntilYear: 2027, morale: 84, loyalty: 84, age: 55 },
  { id: 'st-passos', name: 'Luizinho Passos', nationality: 'Brasil', role: 'GOALKEEPING', tier: 2, ability: 74, adaptability: 85, motivation: 83, licenseConfed: 'CONMEBOL', licenseSubTier: 'CONMEBOL B', baseLicense: 'B', tacticalStyle: 'Kelincahan & Diving Kiper', specialty: 'Perkembangan Kiper Muda', weeklyWageEurK: 14, contractUntilYear: 2027, morale: 87, loyalty: 86, age: 51 },

  // Specialist Staff: SET_PIECE
  { id: 'st-jover', name: 'Nicolas Jover', nationality: 'Prancis', role: 'SET_PIECE', tier: 4, ability: 93, adaptability: 88, motivation: 86, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'In-Swinger Corner & Blocking Zone', specialty: 'Gol Bola Mati & Antisipasi Sepak Pojok', weeklyWageEurK: 46, contractUntilYear: 2028, currentClubName: 'Arsenal', buyoutEurM: 2.5, morale: 88, loyalty: 84, age: 45 },
  { id: 'st-vio', name: 'Gianni Vio', nationality: 'Italia', role: 'SET_PIECE', tier: 3, ability: 86, adaptability: 84, motivation: 84, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: '4.000+ Variasi Bola Mati', specialty: 'Tendangan Bebas & Lemparan Jauh', weeklyWageEurK: 30, contractUntilYear: 2027, morale: 85, loyalty: 83, age: 73 },

  // Specialist Staff: MENTAL
  { id: 'st-nemeth', name: 'Dr. Balázs Németh', nationality: 'Hungaria', role: 'MENTAL', tier: 3, ability: 82, adaptability: 85, motivation: 92, licenseConfed: 'UEFA', licenseSubTier: 'UEFA B', baseLicense: 'B', tacticalStyle: 'Resiliensi Tekanan Derby & Final', specialty: 'Stabilitas Moral & Mengurangi Kartu', weeklyWageEurK: 24, contractUntilYear: 2027, morale: 89, loyalty: 86, age: 44 },
  { id: 'st-sari-psy', name: 'Rendra Pratama', nationality: 'Indonesia', role: 'MENTAL', tier: 2, ability: 69, adaptability: 78, motivation: 85, licenseConfed: 'AFC', licenseSubTier: 'AFC C', baseLicense: 'C', tacticalStyle: 'Fokus Pertandingan & Kohesi Tim', specialty: 'Harmoni Ruang Ganti', weeklyWageEurK: 9, contractUntilYear: 2027, morale: 87, loyalty: 90, age: 39 },

  // Specialist Staff: YOUTH
  { id: 'st-calafat', name: 'Juni Calafat (Youth)', nationality: 'Spanyol', role: 'YOUTH', tier: 4, ability: 93, adaptability: 92, motivation: 88, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Global Wonderkid Pathway', specialty: 'Kualitas Prospect Akademi & Potensi', weeklyWageEurK: 56, contractUntilYear: 2028, currentClubName: 'Real Madrid', buyoutEurM: 3.4, morale: 89, loyalty: 90, trophiesWon: 6, age: 53 },
  { id: 'st-rangnick-y', name: 'Lars Kornetka', nationality: 'Jerman', role: 'YOUTH', tier: 3, ability: 83, adaptability: 82, motivation: 84, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'Red Bull Academy Blueprint', specialty: 'Percepatan Kenaikan OVR Remaja', weeklyWageEurK: 28, contractUntilYear: 2027, morale: 85, loyalty: 82, trophiesWon: 2, age: 48 },
  { id: 'st-yusuf-y', name: 'Fachri Husaini', nationality: 'Indonesia', role: 'YOUTH', tier: 2, ability: 73, adaptability: 79, motivation: 86, licenseConfed: 'AFC', licenseSubTier: 'AFC A', baseLicense: 'A', tacticalStyle: 'Pembinaan Karakter & Teknik Dasar', specialty: 'Kualitas Akademi Lokal', weeklyWageEurK: 12, contractUntilYear: 2027, morale: 88, loyalty: 91, trophiesWon: 1, age: 61 },

  // Specialist Staff: PHYSIO (Fisioterapis)
  { id: 'st-mihic', name: 'Niko Mihić', nationality: 'Kroasia', role: 'PHYSIO', tier: 4, ability: 93, adaptability: 90, motivation: 88, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'Sport Medicine & Recovery Elit', specialty: 'Cegah Cedera Kambuhan & Pulih Cepat (-30% Hari)', weeklyWageEurK: 44, contractUntilYear: 2028, currentClubName: 'Real Madrid', buyoutEurM: 2.2, morale: 88, loyalty: 86, trophiesWon: 7, age: 54 },
  { id: 'st-cugat', name: 'Dr. Ramon Cugat', nationality: 'Spanyol', role: 'PHYSIO', tier: 4, ability: 91, adaptability: 87, motivation: 84, licenseConfed: 'UEFA', licenseSubTier: 'UEFA B', baseLicense: 'B', tacticalStyle: 'Rehabilitasi Lutut & Otot Elit', specialty: 'Pemulihan Cedera Berat Lebih Cepat', weeklyWageEurK: 40, contractUntilYear: 2027, morale: 86, loyalty: 84, trophiesWon: 5, age: 75 },
  { id: 'st-carneiro', name: 'Eva Carneiro', nationality: 'Gibraltar', role: 'PHYSIO', tier: 3, ability: 83, adaptability: 86, motivation: 88, licenseConfed: 'UEFA', licenseSubTier: 'UEFA B', baseLicense: 'B', tacticalStyle: 'Respon Medis Lapangan Cepat', specialty: 'Stabilitas Kebugaran Pasca Laga', weeklyWageEurK: 26, contractUntilYear: 2027, morale: 86, loyalty: 82, trophiesWon: 3, age: 52 },
  { id: 'st-beny-phy', name: 'dr. Benyamin Putra', nationality: 'Indonesia', role: 'PHYSIO', tier: 2, ability: 72, adaptability: 80, motivation: 85, licenseConfed: 'AFC', licenseSubTier: 'AFC C', baseLicense: 'C', tacticalStyle: 'Terapi Otot & Pemulihan Tropis', specialty: 'Pemulihan Cedera Ringan Skuad', weeklyWageEurK: 10, contractUntilYear: 2027, morale: 87, loyalty: 89, trophiesWon: 0, age: 40 },

  // Specialist Staff: GYM (Pelatih Gym & Kekuatan)
  { id: 'st-verheijen', name: 'Raymond Verheijen', nationality: 'Belanda', role: 'GYM', tier: 4, ability: 92, adaptability: 88, motivation: 87, licenseConfed: 'UEFA', licenseSubTier: 'UEFA Pro', baseLicense: 'PRO', tacticalStyle: 'Football Strength & Power Cycle', specialty: 'Kekuatan Duel & Ledakan Sprint (+PHY Gym)', weeklyWageEurK: 46, contractUntilYear: 2027, morale: 85, loyalty: 79, trophiesWon: 6, age: 54 },
  { id: 'st-schreuder-g', name: 'Nicklas Dietrich', nationality: 'Jerman', role: 'GYM', tier: 3, ability: 84, adaptability: 83, motivation: 85, licenseConfed: 'UEFA', licenseSubTier: 'UEFA A', baseLicense: 'A', tacticalStyle: 'Hypertrophy & Core Stability', specialty: 'Efisiensi Latihan Gym (+20% EXP Gym)', weeklyWageEurK: 29, contractUntilYear: 2027, currentClubName: 'Borussia Dortmund', buyoutEurM: 1.5, morale: 85, loyalty: 83, trophiesWon: 2, age: 46 },
  { id: 'st-duffy-g', name: 'Dr. Matt Duffy', nationality: 'Inggris', role: 'GYM', tier: 3, ability: 81, adaptability: 82, motivation: 84, licenseConfed: 'UEFA', licenseSubTier: 'UEFA B', baseLicense: 'B', tacticalStyle: 'Explosive Power & Conditioning', specialty: 'Lonjakan Kekuatan & Lompatan (+PHY)', weeklyWageEurK: 24, contractUntilYear: 2027, morale: 84, loyalty: 82, trophiesWon: 1, age: 43 },
  { id: 'st-arya-gym', name: 'Arya Mahendra', nationality: 'Indonesia', role: 'GYM', tier: 2, ability: 71, adaptability: 77, motivation: 84, licenseConfed: 'AFC', licenseSubTier: 'AFC B', baseLicense: 'B', tacticalStyle: 'Latihan Beban & Daya Tahan Inti', specialty: 'Boost Gym Harian Skuad Lokal', weeklyWageEurK: 10, contractUntilYear: 2027, morale: 87, loyalty: 88, trophiesWon: 0, age: 36 },
];

export const WORLD_RIVALRIES: RivalryDefinition[] = [
  // Spain
  { clubA: 'Real Madrid', clubB: 'Barcelona', rivalryName: 'El Clásico', intensityBonus: 18 },
  { clubA: 'Real Madrid', clubB: 'Atlético Madrid', rivalryName: 'El Derbi Madrileño', intensityBonus: 16 },
  { clubA: 'Barcelona', clubB: 'Espanyol', rivalryName: 'Derbi Barceloní', intensityBonus: 14 },
  { clubA: 'Sevilla', clubB: 'Real Betis', rivalryName: 'El Gran Derbi', intensityBonus: 16 },
  { clubA: 'Athletic Bilbao', clubB: 'Real Sociedad', rivalryName: 'Euskal Derbia', intensityBonus: 15 },
  // England
  { clubA: 'Liverpool', clubB: 'Manchester United', rivalryName: 'North-West Derby', intensityBonus: 18 },
  { clubA: 'Liverpool', clubB: 'Everton', rivalryName: 'Merseyside Derby', intensityBonus: 16 },
  { clubA: 'Arsenal', clubB: 'Tottenham Hotspur', rivalryName: 'North London Derby', intensityBonus: 17 },
  { clubA: 'Manchester City', clubB: 'Manchester United', rivalryName: 'Manchester Derby', intensityBonus: 17 },
  { clubA: 'Arsenal', clubB: 'Chelsea', rivalryName: 'London Derby', intensityBonus: 14 },
  { clubA: 'Newcastle United', clubB: 'Sunderland', rivalryName: 'Tyne-Wear Derby', intensityBonus: 16 },
  // Italy
  { clubA: 'Inter Milan', clubB: 'AC Milan', rivalryName: 'Derby della Madonnina', intensityBonus: 18 },
  { clubA: 'Inter Milan', clubB: 'Juventus', rivalryName: "Derby d'Italia", intensityBonus: 17 },
  { clubA: 'AS Roma', clubB: 'Lazio', rivalryName: 'Derby della Capitale', intensityBonus: 17 },
  { clubA: 'Juventus', clubB: 'Torino', rivalryName: 'Derby della Mole', intensityBonus: 15 },
  { clubA: 'Napoli', clubB: 'AS Roma', rivalryName: 'Derby del Sole', intensityBonus: 14 },
  // Germany
  { clubA: 'Bayern Munich', clubB: 'Borussia Dortmund', rivalryName: 'Der Klassiker', intensityBonus: 17 },
  { clubA: 'Borussia Dortmund', clubB: 'Schalke 04', rivalryName: 'Revierderby', intensityBonus: 17 },
  { clubA: 'Bayern Munich', clubB: 'RB Leipzig', rivalryName: 'Topspiel Bundesliga', intensityBonus: 13 },
  { clubA: 'Bayer Leverkusen', clubB: '1. FC Köln', rivalryName: 'Rheinisches Derby', intensityBonus: 15 },
  // France
  { clubA: 'PSG', clubB: 'Marseille', rivalryName: 'Le Classique', intensityBonus: 17 },
  { clubA: 'Lyon', clubB: 'AS Saint-Étienne', rivalryName: 'Derby du Rhône', intensityBonus: 16 },
  { clubA: 'AS Monaco', clubB: 'Nice', rivalryName: "Derby de la Côte d'Azur", intensityBonus: 14 },
  // Portugal & Netherlands
  { clubA: 'Benfica', clubB: 'FC Porto', rivalryName: 'O Clássico', intensityBonus: 17 },
  { clubA: 'Benfica', clubB: 'Sporting CP', rivalryName: 'Derby de Lisboa', intensityBonus: 16 },
  { clubA: 'Ajax', clubB: 'Feyenoord', rivalryName: 'De Klassieker', intensityBonus: 18 },
  { clubA: 'Ajax', clubB: 'PSV Eindhoven', rivalryName: 'De Topper', intensityBonus: 16 },
  // Indonesia
  { clubA: 'Persib Bandung', clubB: 'Persija Jakarta', rivalryName: 'El Clasico Indonesia', intensityBonus: 18 },
  { clubA: 'Persebaya Surabaya', clubB: 'Arema FC', rivalryName: 'Derby Jawa Timur', intensityBonus: 18 },
  { clubA: 'Persija Jakarta', clubB: 'Persebaya Surabaya', rivalryName: 'Dualisme Klasik Nusantara', intensityBonus: 15 },
  { clubA: 'PSS Sleman', clubB: 'PSIM Yogyakarta', rivalryName: 'Derby Mataram', intensityBonus: 16 },
  { clubA: 'PSM Makassar', clubB: 'Persib Bandung', rivalryName: 'Duel Perserikatan Klasik', intensityBonus: 14 },
  // Japan, Saudi, USA, Brazil, Argentina
  { clubA: 'Urawa Red Diamonds', clubB: 'Kashima Antlers', rivalryName: 'J-League National Derby', intensityBonus: 15 },
  { clubA: 'FC Tokyo', clubB: 'Tokyo Verdy', rivalryName: 'Tokyo Derby', intensityBonus: 15 },
  { clubA: 'Yokohama F. Marinos', clubB: 'Kawasaki Frontale', rivalryName: 'Kanagawa Derby', intensityBonus: 14 },
  { clubA: 'Al-Hilal', clubB: 'Al-Nassr', rivalryName: 'Riyadh Capital Derby', intensityBonus: 17 },
  { clubA: 'Al-Ittihad', clubB: 'Al-Ahli', rivalryName: 'Jeddah Sea Derby', intensityBonus: 16 },
  { clubA: 'LAFC', clubB: 'LA Galaxy', rivalryName: 'El Tráfico', intensityBonus: 17 },
  { clubA: 'Inter Miami', clubB: 'Orlando City', rivalryName: 'Florida Derby', intensityBonus: 15 },
  { clubA: 'New York City FC', clubB: 'New York Red Bulls', rivalryName: 'Hudson River Derby', intensityBonus: 15 },
  { clubA: 'Flamengo', clubB: 'Fluminense', rivalryName: 'Fla-Flu', intensityBonus: 18 },
  { clubA: 'Flamengo', clubB: 'Palmeiras', rivalryName: 'Duelo de Gigantes Brasileirão', intensityBonus: 16 },
  { clubA: 'Corinthians', clubB: 'Palmeiras', rivalryName: 'Derby Paulista', intensityBonus: 18 },
  { clubA: 'Boca Juniors', clubB: 'River Plate', rivalryName: 'Superclásico', intensityBonus: 20 },
  { clubA: 'Independiente', clubB: 'Racing Club', rivalryName: 'Clásico de Avellaneda', intensityBonus: 17 },
];

export function getDerbyInfo(clubAName: string, clubBName: string): { isDerby: boolean; rivalryName?: string; intensityBonus: number } {
  const a = clubAName.trim().toLowerCase();
  const b = clubBName.trim().toLowerCase();
  for (const r of WORLD_RIVALRIES) {
    const ra = r.clubA.toLowerCase();
    const rb = r.clubB.toLowerCase();
    if ((a === ra && b === rb) || (a === rb && b === ra)) {
      return { isDerby: true, rivalryName: r.rivalryName, intensityBonus: r.intensityBonus };
    }
  }
  return { isDerby: false, intensityBonus: 0 };
}

export function getDefaultRuleConfigForLeague(leagueKey: string, continent: ContinentCode): LeagueRuleConfig {
  const confed = continentToConfederation(continent, leagueKey);
  const lk = leagueKey.toLowerCase();
  const baseSubs = 5;
  const baseWindows = 3;

  if (lk === 'england' || lk === 'eng') {
    return {
      confederation: 'UEFA',
      foreignPlayerLimit: 17,
      homegrownMin: 8,
      maxSubsPerMatch: baseSubs,
      maxSubWindows: baseWindows,
      extraTimeBonusSub: true,
      salaryCapMode: 'SCR_PCT',
      salaryCapValue: 85,
      pauseForFifaBreak: true,
      notes: 'Premier League SCR 85% biaya skuad terhadap pendapatan, maks 5 pergantian dalam 3 jendela (+1 ET).',
    };
  }
  if (lk === 'indonesia' || lk === 'idn') {
    return {
      confederation: 'AFC',
      foreignPlayerLimit: 8,
      homegrownMin: 10,
      maxSubsPerMatch: baseSubs,
      maxSubWindows: baseWindows,
      extraTimeBonusSub: true,
      salaryCapMode: 'NONE',
      salaryCapValue: 0,
      pauseForFifaBreak: true,
      notes: 'Kuota maksimal 8 pemain asing, wajib pembinaan lokal, kalender berhenti saat jeda FIFA Matchday.',
    };
  }
  if (lk === 'japan' || lk === 'jpn' || lk === 'saudi' || lk === 'ksa' || lk === 'thailand') {
    return {
      confederation: 'AFC',
      foreignPlayerLimit: lk === 'saudi' || lk === 'ksa' ? 10 : lk === 'thailand' ? 7 : 6,
      homegrownMin: 8,
      maxSubsPerMatch: baseSubs,
      maxSubWindows: baseWindows,
      extraTimeBonusSub: true,
      salaryCapMode: 'SCR_PCT',
      salaryCapValue: 80,
      pauseForFifaBreak: true,
      notes: 'Standar regulasi kompetisi AFC Champions League & jeda internasional resmi FIFA.',
    };
  }
  if (lk === 'mls' || lk === 'usa') {
    return {
      confederation: 'CONCACAF',
      foreignPlayerLimit: 8,
      homegrownMin: 9,
      maxSubsPerMatch: baseSubs,
      maxSubWindows: baseWindows,
      extraTimeBonusSub: true,
      salaryCapMode: 'HARD_CAP_EUR_M',
      salaryCapValue: 35,
      pauseForFifaBreak: false,
      notes: 'Aturan Salary Cap MLS (€35M batas gaji + Designated Players) dan regulasi pergantian IFAB.',
    };
  }
  if (confed === 'CONMEBOL') {
    return {
      confederation: 'CONMEBOL',
      foreignPlayerLimit: 9,
      homegrownMin: 9,
      maxSubsPerMatch: baseSubs,
      maxSubWindows: baseWindows,
      extraTimeBonusSub: true,
      salaryCapMode: 'SCR_PCT',
      salaryCapValue: 75,
      pauseForFifaBreak: true,
      notes: 'Maksimal 9 pemain asing per skuad pertandingan dengan standar finansial CONMEBOL.',
    };
  }
  return {
    confederation: confed,
    foreignPlayerLimit: 15,
    homegrownMin: 8,
    maxSubsPerMatch: baseSubs,
    maxSubWindows: baseWindows,
    extraTimeBonusSub: true,
    salaryCapMode: 'SCR_PCT',
    salaryCapValue: 70,
    pauseForFifaBreak: true,
    notes: 'Standar UEFA FSR 70% Squad Cost Ratio, 8 Homegrown minimal, dan 5 pergantian pemain dalam 3 jendela.',
  };
}
