export type ScreenPhase = 'title' | 'manager_setup' | 'club_select' | 'playing';

export type ThemeMode = 'default' | 'light' | 'dark';

export type ConfederationCode = 'UEFA' | 'AFC' | 'CONCACAF' | 'CONMEBOL' | 'CAF' | 'OFC';

export type StaffRole =
  | 'HEAD_COACH'
  | 'ATTACKING'
  | 'DEFENDING'
  | 'MIDFIELD'
  | 'FITNESS'
  | 'PHYSIO'
  | 'GYM'
  | 'GOALKEEPING'
  | 'SET_PIECE'
  | 'MENTAL'
  | 'YOUTH';

export type StaffTier = 1 | 2 | 3 | 4;

export type ClubPolicy =
  | 'BALANCED'
  | 'YOUTH_PATHWAY'
  | 'CONTENDER'
  | 'TRANSFER_PROFIT';

export type LicenseSubTier = string;

export type StaffTargetDifficulty = 'MUDAH' | 'SEDANG' | 'TINGGI';

export interface CoachingStaffMember {
  id: string;
  name: string;
  nationality: string;
  age: number;
  role: StaffRole;
  tier: StaffTier;
  ability: number; // 45 - 99
  adaptability: number; // 45 - 99
  motivation: number; // 45 - 99
  licenseConfed: ConfederationCode;
  licenseSubTier: LicenseSubTier;
  baseLicense: CoachingLicenseTier;
  tacticalStyle: string;
  specialty: string;
  weeklyWageEurK: number;
  contractUntilYear: number;
  currentClubName?: string;
  buyoutEurM?: number;
  morale: number;
  loyalty: number;
  trophiesWon?: number;
  pros?: string[];
  cons?: string[];
  performanceTarget?: string;
  targetDifficulty?: StaffTargetDifficulty;
  freeFireIfTargetMissed?: boolean;
  targetMissed?: boolean;
  customSeveranceEurM?: number;
  hiredDateISO?: string;
  negotiationCooldownUntilISO?: string;
  upgradingToLicense?: LicenseSubTier;
  licenseUpgradeFinishISO?: string;
}

export interface StaffNegotiationOffer {
  id: string;
  staffId: string;
  staffName: string;
  nationality?: string;
  ability?: number;
  fromClubName?: string;
  role: StaffRole;
  offeredWeeklyWageEurK: number;
  contractYears: number;
  buyoutEurM: number;
  performanceTarget?: string;
  targetDifficulty?: StaffTargetDifficulty;
  freeFireIfTargetMissed?: boolean;
  customSeveranceEurM?: number;
  pitchScore?: number;
  signingBonusEurM?: number;
  trophiesWon?: number;
  submittedDateISO: string;
  expiresDateISO: string;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REJECTED';
  rejectionReason?: string;
}

export interface LeagueRuleConfig {
  confederation: ConfederationCode;
  foreignPlayerLimit: number;
  homegrownMin: number;
  maxSubsPerMatch: number;
  maxSubWindows: number;
  extraTimeBonusSub: boolean;
  salaryCapMode: 'NONE' | 'SCR_PCT' | 'HARD_CAP_EUR_M';
  salaryCapValue: number;
  pauseForFifaBreak: boolean;
  notes: string;
}

export interface RivalryDefinition {
  clubA: string;
  clubB: string;
  rivalryName: string;
  intensityBonus: number;
}

export type GameTab =
  | 'dashboard'
  | 'squad'
  | 'gym'
  | 'academy'
  | 'stadium'
  | 'calendar'
  | 'rankings'
  | 'competitions'
  | 'staff'
  | 'law'
  | 'kebijakan'
  | 'match'
  | 'transfers'
  | 'finance'
  | 'settings';

export type CurrencyCode = 'EUR' | 'IDR';

export type ContinentCode = 'EROPA' | 'AMERIKA' | 'ASIA';

export type PositionGroup = 'GK' | 'DF' | 'MF' | 'FW';

export type FormationId =
  | '4-3-3'
  | '4-2-3-1'
  | '4-4-2'
  | '4-1-4-1'
  | '4-3-2-1'
  | '3-5-2'
  | '3-4-3'
  | '5-3-2'
  | '5-2-3'
  | '4-2-4'
  | 'CUSTOM';

export interface FormationSlot {
  x: number; // 10 - 90 (%)
  y: number; // 8 - 92 (%) where 90 = GK, 15 = ST
  roleLabel: string;
}

export type TacticalMentality = 'Bertahan' | 'Seimbang' | 'Menyerang' | 'All-Out Attack';

export type PassingStyle = 'Pendek' | 'Campuran' | 'Langsung';

export type TrainingFocus = 'Seimbang' | 'Fisik' | 'Taktik' | 'Finishing' | 'Pertahanan';

export type GymProgramKey =
  | 'KEKUATAN_STAMINA'
  | 'KECEPATAN_KELINCAHAN'
  | 'FINISHING_TEMBAKAN'
  | 'VISI_UMPAN'
  | 'PERTAHANAN_DUEL'
  | 'REFLEK_KIPER'
  | 'SEIMBANG';

export interface GymPlayerExpGain {
  playerId: string;
  name: string;
  role: string;
  pos: PositionGroup;
  baseExp: number;
  focusExp: number;
  focusLabel: string;
  ovrBefore: number;
  ovrAfter: number;
  fitnessBefore: number;
  fitnessAfter: number;
  attrsChanged: number;
  leveledUp: boolean;
}

export interface GymSessionSummary {
  program: GymProgramKey;
  programLabel: string;
  baseExpPerPlayer: number;
  focusExpPerPlayer: number;
  totalExpPool: number;
  facilityBonusPct: number;
  trainedCount: number;
  ovrBoostCount: number;
  gymLevel: number;
  trainingLevel: number;
  playerGains: GymPlayerExpGain[];
}

export type CoachingLicenseTier = 'C' | 'B' | 'A' | 'PRO';

export type TacticalPhilosophy = 'Gegenpressing' | 'Tiki-Taka' | 'Serangan Balik' | 'Pertahanan Total';

export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'halves' | 'chevron';

export interface TacticalInstructions {
  inPossession: 'Umpan Pendek & Sabar' | 'Lebarkan Serangan' | 'Tempo Tinggi Langsung';
  inTransition: 'Counter-Press Cepat' | 'Serangan Balik Kilat' | 'Regroup Rapat';
  outOfPossession: 'Garis Pertahanan Tinggi' | 'Blok Menengah Seimbang' | 'Blok Rendah Disiplin';
  familiarity: number; // 55 - 100 (%)
}

export interface ManagerAppearance {
  skinTone: string;
  bgColor?: string;
  hairStyle:
    | 'short'
    | 'fade'
    | 'curly'
    | 'bald'
    | 'pompadour'
    | 'long'
    | 'buzz'
    | 'undercut'
    | 'afro'
    | 'sidepart';
  hairColor: string;
  suitColor: string;
  outfitStyle: 'suit' | 'tracksuit' | 'turtleneck';
  accessory: 'none' | 'whistle' | 'cap' | 'headset';
  glasses: boolean;
  glassesStyle?: 'none' | 'round' | 'square';
  glassesColor?: string;
  beard: boolean;
  facialHair?: 'none' | 'mustache' | 'beard_mustache' | 'goatee' | 'stubble';
  eyeStyle?: 'normal' | 'sharp' | 'relaxed' | 'determined';
  mouthStyle?: 'neutral' | 'smile' | 'smirk' | 'serious';
}

export interface ManagerProfile {
  name: string;
  nationality: string;
  age: number;
  philosophy: TacticalPhilosophy;
  preferredFormation: FormationId;
  coachingLicense?: CoachingLicenseTier;
  confederation?: ConfederationCode;
  licenseSubTier?: LicenseSubTier;
  appearance: ManagerAppearance;
  wins: number;
  draws: number;
  losses: number;
  trophies: number;
  reputation: number; // 1 - 100
}

export interface PlayerAttributes {
  pac: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
  // 6 dedicated GK attributes
  div?: number;
  han?: number;
  kic?: number;
  ref?: number;
  spd?: number;
  pos?: number;
  attack: number;
  dribbling: number;
  speed: number;
  gkReflex: number;
  defending: number;
  strength: number;
  teamwork: number;
}

export interface InjuryRecord {
  dateISO: string;
  type: string;
  daysOut: number;
}

export interface MarketValuePoint {
  label: string;
  valueEurM: number;
  ovr: number;
}

export interface PlayerAward {
  id: string;
  title:
    | "Ballon d'Or"
    | 'FIFA Best Player'
    | 'Best Player Liga'
    | 'Best XI Dunia'
    | 'Best XI Liga'
    | 'Top Skor Liga';
  season: string;
  year: number;
  valueBoostPct: number;
}

export interface PlayerClubTrophy {
  title: string;
  season: string;
  clubName: string;
}

export interface PlayerRetirementProposal {
  reason: string;
  kind: 'END_OF_SEASON' | 'EARLY';
  triggerDateISO: string;
  status: 'PENDING' | 'ACCEPTED' | 'CONSIDERING' | 'PERSUADED' | 'REJECTED';
}

export interface PlayerExtraStats {
  cleanSheets?: number;
  saves?: number;
  tackles?: number;
  yellowCards?: number;
  redCards?: number;
}

export type FreeAgentReason =
  | 'CONTRACT_EXPIRED'
  | 'HIGH_DEMANDS'
  | 'NEW_CHALLENGE'
  | 'RELEASED_TERMINATED'
  | 'AGE_TRANSITION'
  | 'EX_ACADEMY_UNCONTRACTED';

export interface BosmanPreContract {
  clubId: string;
  clubName: string;
  leagueKey: string;
  joinDateISO: string; // YYYY-07-01
  signedDateISO: string;
}

export interface Player {
  id: string;
  name: string;
  pos: PositionGroup;
  role: string; // e.g., ST, LW, CM, CB, GK
  shirtNumber?: number; // Club squad number 1-99
  nationalShirtNumber?: number; // National team number 1-99
  age: number;
  birthDateISO: string; // YYYY-MM-DD
  nationality: string;
  secondaryNationality?: string;
  nationalityLocked?: boolean;
  heightCm: number;
  weightKg: number;
  foot: 'Kanan' | 'Kiri' | 'Keduanya';
  leftFoot: number; // 1 - 5
  rightFoot: number; // 1 - 5
  skillMoves?: number; // 1 - 5
  playStyles?: string[];
  strengths?: string[];
  weaknesses?: string[];
  preferredRoles?: { role: string; familiarity: string }[];
  releaseClauseEurM?: number;
  commercialValueEurM?: number;
  awards?: PlayerAward[];
  clubTrophies?: PlayerClubTrophy[];
  ovr: number;
  ovrExp?: number; // 0 - 100 gradual EXP bar toward next/prev OVR
  attributeExp?: Record<string, number>; // per-attribute 0 - 100 EXP bars
  isAnomaly?: boolean; // rare wonderkid anomaly (17-21 fast growth)
  potential: number;
  marketValueEurM: number;
  marketValueHistory: MarketValuePoint[];
  lastMarketValueUpdateISO?: string;
  wageEurK: number; // weekly wage in thousands EUR
  contractUntil: number;
  fitness: number; // 0 - 100
  morale: number; // 0 - 100
  chemistry: number; // 1 - 100
  goals: number;
  assists: number;
  appearances: number;
  minutesPlayed: number;
  chancesCreated: number;
  avgRating: number;
  statsExtra?: PlayerExtraStats;
  injuryMatchesLeft: number;
  injuryHistory: InjuryRecord[];
  attributes: PlayerAttributes;
  clubId: string;
  isLoan?: boolean;
  loanEndDateISO?: string;
  loanOutToClub?: string;
  isAcademy?: boolean;
  academyTier?: 'U-14' | 'U-16' | 'U-18' | 'U-21';
  wonderkid?: boolean;
  wasAcademyGrad?: boolean;
  freeAgentReason?: FreeAgentReason;
  freeAgentReasonLabel?: string;
  contractWarningSent?: boolean;
  bosmanPreContract?: BosmanPreContract;
  leagueYellows?: number;
  cupYellows?: number;
  suspendedMatchesLeft?: number;
  cupSuspendedMatchesLeft?: number;
  retirementProposal?: PlayerRetirementProposal;
}

export interface TeamDuties {
  captainId: string;
  penaltyId: string;
  freeKickId: string;
  cornerId: string;
}

export interface TransferClauses {
  buyBackEurM?: number;
  sellOnPct?: number;
  releaseClauseEurM?: number;
  goalBonusEurK?: number;
  appearanceBonusEurK?: number;
}

export interface PendingTransfer {
  id: string;
  player: Player;
  type: 'PERMANENT' | 'LOAN';
  feeEurM: number;
  agreedWageEurK: number;
  contractYears: number;
  effectiveDateISO: string;
  windowLabel: string;
  fromClubName: string;
  clauses?: TransferClauses;
  isBosman?: boolean;
  submittedDateISO?: string;
  decisionDueDateISO?: string;
}

export interface PendingUserTransferBid {
  id: string;
  playerId: string;
  playerName: string;
  fromClubName: string;
  type: 'PERMANENT' | 'LOAN';
  feeEurM: number;
  agreedWageEurK: number;
  contractYears: number;
  joinImmediately: boolean;
  effectiveDateISO: string;
  windowLabel: string;
  submittedDateISO: string;
  decisionDueDateISO: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  rejectionReason?: string;
  clauses?: TransferClauses;
  playerSnapshot: Player;
}

export interface TransferHistoryEntry {
  id: string;
  dateISO: string;
  direction: 'IN' | 'OUT';
  playerName: string;
  counterpartyClub: string;
  feeEurM: number;
  isLoan?: boolean;
  reason?: string;
}

export interface TicketPriceConfig {
  regularEur: number;
  vipEur: number;
  vvipEur: number;
}

export type FacilityKind =
  | 'stadium'
  | 'training'
  | 'youth'
  | 'gym'
  | 'physio'
  | 'pitch'
  | 'merchandise';

export interface FacilityConstructionProject {
  kind: FacilityKind;
  targetLevel: number;
  startDateISO: string;
  endDateISO: string;
  totalDays: number;
  costEurM: number;
}

export interface ClubFacilities {
  stadiumName: string;
  stadiumCapacity: number;
  stadiumLevel: number; // 1 - 5
  trainingLevel: number; // 1 - 5
  youthLevel: number; // 1 - 5
  gymLevel?: number; // 1 - 5
  physioLevel?: number; // 1 - 5
  pitchLevel?: number; // 1 - 5
  merchandiseLevel?: number; // 1 - 5
  ticketPrices?: TicketPriceConfig;
}

export interface ClubTrophyRecord {
  title: string;
  season: string;
}

export interface ClubProfile {
  id: string;
  name: string;
  leagueKey: string;
  divIndex: number; // 0 = Div 1, 1 = Div 2, 2 = Div 3
  primaryColor: string;
  secondaryColor: string;
  thirdColor?: string;
  kitPattern?: KitPattern;
  nickname?: string;
  foundedYear?: number;
  baseOvr: number;
  transferBudgetEurM: number;
  cashReserveEurM?: number;
  wageBudgetEurK: number;
  reputation: number;
  facilities: ClubFacilities;
  trophiesHistory?: ClubTrophyRecord[];
  promotedFrom?: string;
  relegatedFrom?: string;
  seasonCoeffHistory?: number[]; // up to 10 past seasons sporting coeff
  seasonCoeffCurrent?: number; // current season sporting coeff
  coeff5Y?: number;
  coeff10Y?: number;
}

export interface StandingRow {
  clubId: string;
  clubName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  form: ('W' | 'D' | 'L')[];
}

export interface MatchEvent {
  minute: number;
  addedMinute?: number;
  type: 'GOAL' | 'ASSIST' | 'YELLOW' | 'RED' | 'SAVE' | 'SUB' | 'FOUL' | 'CORNER' | 'OFFSIDE' | 'PENALTY' | 'VAR' | 'INJURY';
  teamSide: 'home' | 'away';
  playerName: string;
  assistPlayerName?: string;
  offenderName?: string;
  victimName?: string;
  foulReason?: string;
  detail: string;
}

export interface MatchBroadcastStats {
  homePoss: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homeOffTarget: number;
  awayOffTarget: number;
  homeXG: number;
  awayXG: number;
  homeXA: number;
  awayXA: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeOffsides: number;
  awayOffsides: number;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
  homeSaves: number;
  awaySaves: number;
}

export interface MatchRevenueReport {
  fixtureId: string;
  dateISO: string;
  competitionName: string;
  opponentName: string;
  isHome: boolean;
  scoreLabel: string;
  attendance: number;
  stadiumCapacity: number;
  fillRatePct: number;
  regularSold: number;
  vipSold: number;
  vvipSold: number;
  ticketPrices: TicketPriceConfig;
  ticketRevenueEurM: number;
  merchandiseRevenueEurM: number;
  broadcastRevenueEurM: number;
}

export interface MatchFixture {
  id: string;
  leagueKey: string;
  divIndex: number;
  round: number;
  dateISO: string; // YYYY-MM-DD
  competitionKey?: string; // 'LEAGUE' | 'DOMESTIC_CUP' | CompetitionKey
  competitionName?: string; // e.g., 'La Liga', 'Piala Liga Spanyol', 'UCL'
  homeClubId: string;
  homeClubName: string;
  awayClubId: string;
  awayClubName: string;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  events?: MatchEvent[];
  attendance?: number;
  broadcastStats?: MatchBroadcastStats;
  matchRevenueDetails?: MatchRevenueReport;
  isDerby?: boolean;
  rivalryName?: string;
}

export interface BoardTarget {
  id: string;
  title: string;
  description: string;
  category: 'LIGA' | 'KEUANGAN' | 'SKUAD' | 'KOMPETISI';
  targetValue: number;
  currentValue: number;
  unit: string;
  status: 'TERCAPAI' | 'ON_TRACK' | 'WASPADA';
}

export type FinancialCategory =
  | 'TIKET'
  | 'MERCHANDISE'
  | 'TRANSFER'
  | 'GAJI'
  | 'SPONSOR'
  | 'FASILITAS'
  | 'HADIAH'
  | 'BROADCAST'
  | 'STAF'
  | 'DENDA';

export interface FinancialEntry {
  id: string;
  dateISO: string;
  label: string;
  amountEurM: number; // positive = income, negative = expense
  category: FinancialCategory;
}

export type SponsorSlot = 'UTAMA' | 'PENDUKUNG' | 'TAMBAHAN';
export type SponsorContributionType = 'CASH' | 'PRODUCT' | 'SERVICE';
export type SponsorEntityScope = 'KLUB' | 'KOMPETISI' | 'ATLET';

export interface SponsorOffer {
  id: string;
  name: string;
  sector: string;
  tier: 'REGIONAL' | 'NASIONAL' | 'GLOBAL' | 'ELITE';
  sponsorSlot?: SponsorSlot;
  assetCategory?: string;
  contributionType?: SponsorContributionType;
  entityScope?: SponsorEntityScope;
  perkDescription?: string;
  annualPaymentEurM: number;
  targetDescription: string;
  targetType: 'LEAGUE_TOP_HALF' | 'LEAGUE_TOP_4' | 'LEAGUE_CHAMPION' | 'CONTINENTAL_KO' | 'GOALS_45';
  targetBonusEurM: number;
  minReputation: number;
  durationSeasons: number;
  dealTag?: 'MENGGIURKAN' | 'STANDAR' | 'BERISIKO';
  missTargetPenaltyEurM?: number;
  offerSeason?: string;
}

export interface ActiveSponsor {
  offer: SponsorOffer;
  signedSeason: string;
  targetPaid: boolean;
  startYear?: number;
  endYear?: number;
  signedDateISO?: string;
}

export interface FfpStatus {
  squadCostRatioPct: number;
  squadCostEurM: number;
  totalRevenueEurM: number;
  netTransferSpendEurM: number;
  status: 'AMAN' | 'WASPADA' | 'PELANGGARAN';
  fineEurM: number;
  notes: string;
  ruleStandard?: 'UEFA_FSR' | 'PL_SCR_2026';
  scrLimitPct?: number;
  uefaScrLimitPct?: number;
  plScrLimitPct?: number;
  solvencyOk?: boolean;
  threeYearBalanceEurM?: number;
  stabilityLimitEurM?: number;
  exemptedInfraYouthEurM?: number;
}

export type NewspaperCategory =
  | 'KLUB'
  | 'TRANSFER'
  | 'RUMOR'
  | 'GOSIP'
  | 'PODCAST'
  | 'KONFLIK'
  | 'KETERTARIKAN'
  | 'LIGA'
  | 'PENGHARGAAN'
  | 'PENSIUN'
  | 'DISIPLIN'
  | 'KEUANGAN'
  | 'BREAKING'
  | 'PELATIH';

export interface SocialReactionComment {
  author: string;
  text: string;
}

export interface NewsItem {
  id: string;
  dateISO: string;
  title: string;
  body: string;
  category: NewspaperCategory;
  sourceLabel?: string;
  clubTag?: string;
  playerTag?: string;
  involvesUserClub?: boolean;
  likesCount?: string;
  comments?: SocialReactionComment[];
}

export interface AwardWinnerSummary {
  playerId: string;
  playerName: string;
  nationality: string;
  clubName: string;
  pos: PositionGroup;
  role: string;
  ovr: number;
  goals: number;
  assists: number;
  cleanSheets?: number;
  saves?: number;
  avgRating?: number;
  fairScore?: number;
  voteCount?: number;
  voteSharePct?: number;
  marketValueEurM: number;
  commercialValueEurM: number;
}

export interface AwardCeremonyRecord {
  seasonLabel: string;
  year: number;
  announcedDateISO?: string;
  ballonDor: AwardWinnerSummary;
  ballonDorTop3?: AwardWinnerSummary[];
  fifaBest: AwardWinnerSummary;
  fifaBestTop3?: AwardWinnerSummary[];
  leagueBestPlayer?: AwardWinnerSummary;
  leagueBestTop3?: AwardWinnerSummary[];
  ballonDorNominees?: AwardWinnerSummary[];
  fifaBestNominees?: AwardWinnerSummary[];
  worldBestXI: AwardWinnerSummary[];
  leagueBestXI: AwardWinnerSummary[];
}

export interface FifaCountry {
  rank: number;
  prevRank: number;
  name: string;
  code: string;
  flag: string;
  confederation: 'UEFA' | 'CONMEBOL' | 'AFC' | 'CAF' | 'CONCACAF' | 'OFC';
  points: number;
  ovr: number;
  worldCupYears?: number[];
  trophiesHistory?: { title: string; year: number }[];
}

export type CompetitionKey =
  | 'UCL'
  | 'UEL'
  | 'UECL'
  | 'ACL'
  | 'LIBERTADORES'
  | 'CONCACAF'
  | 'CWC'
  | 'WC';

export type CompetitionPhase =
  | 'LEAGUE_PHASE'
  | 'GROUP_STAGE'
  | 'PLAYOFF'
  | 'R32'
  | 'R16'
  | 'QF'
  | 'SF'
  | 'FINAL'
  | 'FINISHED';

export interface CompetitionTableRow {
  teamName: string;
  leagueFlag?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  groupName?: string;
  isHost?: boolean;
  clubOvr?: number;
}

export interface CompetitionMatch {
  home: string;
  away: string;
  score?: string;
  winner?: string;
}

export interface CompetitionPlayerStatEntry {
  playerId: string;
  playerName: string;
  nationality: string;
  clubName: string;
  pos: PositionGroup;
  ovr: number;
  goals: number;
  assists: number;
  saves: number;
  cleanSheets: number;
  apps: number;
  ratingSum: number;
}

export interface CompetitionRoundMatch {
  home: string;
  away: string;
  score: string;
  winner: string;
  homeGoals?: number;
  awayGoals?: number;
  events?: MatchEvent[];
}

export interface CompetitionRoundLog {
  roundName: string;
  matches: CompetitionRoundMatch[];
}

export interface CompetitionBracket {
  key: CompetitionKey;
  title: string;
  subtitle: string;
  phase?: CompetitionPhase;
  currentRoundIndex: number;
  cycleYear: number;
  activePairs: [string, string][];
  table?: CompetitionTableRow[];
  leaguePhaseMatchday?: number;
  totalLeaguePhaseMatchdays?: number;
  hosts?: string[];
  centenaryHosts?: string[];
  scheduledDates?: string[];
  drawDateISO?: string;
  pots?: { label: string; teams: string[] }[];
  history: CompetitionRoundLog[];
  playerStats?: Record<string, CompetitionPlayerStatEntry>;
  champion?: string;
}

export interface LeagueDivisionData {
  name: string;
  clubs: ClubProfile[];
  standings: StandingRow[];
  fixtures: MatchFixture[];
}

export interface LeagueData {
  key: string;
  name: string;
  country: string;
  continent: ContinentCode;
  flag: string;
  color: string;
  promoCount?: number;
  relegCount?: number;
  broadcastCoeff?: number;
  assocCoeffHistory?: number[]; // 5-season association coefficients
  assocCoeff5Y?: number;
  ruleConfig?: LeagueRuleConfig;
  divisions: LeagueDivisionData[];
}

export interface OutgoingTransferBid {
  id: string;
  clubName: string;
  feeEurM: number;
  isLoan: boolean;
  expiresDateISO: string;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  managerStatement?: string;
  playerStatement?: string;
}

export type ManagerCareerStatus = 'ACTIVE' | 'RESIGNED_FINISH_SEASON' | 'UNEMPLOYED';

export interface ManagerJobOffer {
  id: string;
  clubId: string;
  clubName: string;
  leagueKey: string;
  leagueName: string;
  divIndex: number;
  divName: string;
  clubOvr: number;
  reputation: number;
  transferBudgetEurM: number;
  weeklySalaryEurK: number;
  minTargetDesc: string;
  createdDateISO: string;
  status: 'OFFERED' | 'ACCEPTED' | 'DECLINED';
}

export interface PendingClubSwitch {
  clubId: string;
  clubName: string;
  leagueKey: string;
  divIndex: number;
  effectiveDateISO: string;
  weeklySalaryEurK: number;
  reason: string;
}

export interface RetiredPlayerEntry {
  name: string;
  age: number;
  pos: string;
  season: string;
  reason: string;
}

export interface CareerState {
  version: number;
  seasonLabel: string; // "2026/2027"
  seasonStartYear: number; // 2026
  currentDateISO: string; // "2026-08-01"
  currency: CurrencyCode;
  manager: ManagerProfile;
  userClubId: string;
  userLeagueKey: string;
  userDivIndex: number;
  formation: FormationId;
  customFormationSlots: FormationSlot[];
  duties: TeamDuties;
  mentality: TacticalMentality;
  passingStyle: PassingStyle;
  tacticalInstructions: TacticalInstructions;
  trainingFocus: TrainingFocus;
  starterIds: string[]; // 11 player IDs
  benchIds: string[]; // up to 7 player IDs
  pendingTransfers: PendingTransfer[];
  transferHistory: TransferHistoryEntry[];
  boardConfidence: number; // 0 - 100
  boardTargets: BoardTarget[];
  leagues: Record<string, LeagueData>;
  squads: Record<string, Player[]>; // clubId -> Player[]
  academyPlayers?: Player[];
  transferPool: Player[]; // free/external market targets
  fifaRankings: FifaCountry[];
  competitions: Record<CompetitionKey, CompetitionBracket>;
  awardsHistory: AwardCeremonyRecord[];
  announcedAwards?: {
    ballonDorYears?: number[];
    fifaBestYears?: number[];
    leagueBestYears?: number[];
  };
  announcedDraws?: string[];
  finances: FinancialEntry[];
  activeSponsor?: ActiveSponsor | null;
  activeSponsors?: ActiveSponsor[];
  availableSponsors?: SponsorOffer[];
  ffpStatus?: FfpStatus;
  staffWeeklyWageEurK?: number;
  seasonRedCardFinesEurM?: number;
  seasonMisconductFinesEurM?: number;
  seasonTicketRevenueEurM?: number;
  seasonMerchRevenueEurM?: number;
  seasonBroadcastRevenueEurM?: number;
  seasonCompPrizeEurM?: number;
  matchFinanceReports?: MatchRevenueReport[];
  facilityConstructions?: FacilityConstructionProject[];
  lastGymSessionDateISO?: string;
  lastGymProgram?: GymProgramKey;
  cumulative3YBalanceEurM?: number;
  retiredHistory?: RetiredPlayerEntry[];
  mediaHypeMap?: Record<string, { multiplier: number; headline: string }>;
  outgoingBids?: Record<string, OutgoingTransferBid[]>;
  pendingUserBids?: PendingUserTransferBid[];
  directCoachingMode?: boolean;
  clubPolicy?: ClubPolicy;
  staffWageCapEurK?: number;
  coachingStaff?: CoachingStaffMember[];
  staffMarket?: CoachingStaffMember[];
  staffNegotiations?: StaffNegotiationOffer[];
  aiClubCoaches?: Record<string, string>;
  pendingDualNationalityIds?: string[];
  careerStatus?: ManagerCareerStatus;
  resignation?: { reason: string; dateISO: string };
  pendingClubSwitch?: PendingClubSwitch;
  managerJobOffers?: ManagerJobOffer[];
  sackedHistory?: { clubName: string; dateISO: string; reason: string }[];
  news: NewsItem[];
  activeMatchId: string | null;
}
