import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { hydrateCareerState } from './engine/staffAndRules';
import {
  CareerState,
  CompetitionBracket,
  CompetitionKey,
  LeagueData,
  LeagueDivisionData,
  Player,
} from './types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeForFirestore<T>(val: T): T {
  if (val === undefined) {
    return null as unknown as T;
  }
  if (typeof val === 'number') {
    return (Number.isFinite(val) ? val : 0) as unknown as T;
  }
  if (val === null || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = sanitizeForFirestore(v);
    }
  }
  return out as T;
}

function fastStringHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${str.length}_${h >>> 0}`;
}

const createdAtCache: Record<string, { user?: unknown; career?: unknown }> = {};
const partitionHashCache: Record<string, Record<string, string>> = {};
const knownPartitionDocsCache: Record<string, Set<string>> = {};

function sanitizePartitionId(leagueKey: string, divIndex: number): string {
  const cleanKey = leagueKey.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 48);
  return `${cleanKey}_d${divIndex}`;
}

function compactDivisionForCloud(
  div: LeagueDivisionData,
  isUserDivision: boolean
): LeagueDivisionData {
  return {
    name: div.name,
    clubs: div.clubs,
    standings: div.standings,
    fixtures: div.fixtures.map((f) => {
      if (!isUserDivision && f.played) {
        return {
          id: f.id,
          leagueKey: f.leagueKey,
          divIndex: f.divIndex,
          round: f.round,
          dateISO: f.dateISO,
          homeClubId: f.homeClubId,
          homeClubName: f.homeClubName,
          awayClubId: f.awayClubId,
          awayClubName: f.awayClubName,
          played: true,
          homeGoals: f.homeGoals,
          awayGoals: f.awayGoals,
        };
      }
      return f;
    }),
  };
}

export async function saveCareerToCloud(
  user: User,
  career: CareerState,
  forceAllPartitions = false
): Promise<void> {
  if (!user || !user.uid) return;
  const uid = user.uid;
  const careerId = 'active';
  const userPath = `users/${uid}`;
  const careerPath = `users/${uid}/careers/${careerId}`;

  if (!createdAtCache[uid]) createdAtCache[uid] = {};
  if (!partitionHashCache[uid]) partitionHashCache[uid] = {};
  if (!knownPartitionDocsCache[uid]) knownPartitionDocsCache[uid] = new Set();

  // 1. Upsert UserAccount
  try {
    const userRef = doc(db, 'users', uid);
    if (!createdAtCache[uid].user) {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        createdAtCache[uid].user = snap.data().createdAt;
      }
    }
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Manager')
      .trim()
      .slice(0, 100);
    const email = (user.email || `${uid}@pixelmanajer.local`).trim().slice(0, 160);
    const isNewUser = !createdAtCache[uid].user;
    await setDoc(userRef, {
      uid,
      displayName: displayName || 'Manager',
      email,
      activeCareerId: careerId,
      createdAt: isNewUser ? serverTimestamp() : createdAtCache[uid].user,
      updatedAt: serverTimestamp(),
    });
    if (isNewUser) {
      const freshSnap = await getDoc(userRef);
      if (freshSnap.exists()) {
        createdAtCache[uid].user = freshSnap.data().createdAt;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Build partition metadata list
  const partitionEntries: {
    partitionId: string;
    leagueKey: string;
    divIndex: number;
    leagueMeta: Record<string, unknown>;
    divisionData: LeagueDivisionData;
    clubSquads: Record<string, Player[]>;
  }[] = [];

  for (const [leagueKey, league] of Object.entries(career.leagues)) {
    league.divisions.forEach((div, divIndex) => {
      const partitionId = sanitizePartitionId(leagueKey, divIndex);
      const isUserDiv = leagueKey === career.userLeagueKey && divIndex === career.userDivIndex;
      const clubSquads: Record<string, Player[]> = {};
      for (const c of div.clubs) {
        clubSquads[c.id] = career.squads[c.id] || [];
      }
      partitionEntries.push({
        partitionId,
        leagueKey,
        divIndex,
        leagueMeta: sanitizeForFirestore({
          key: league.key,
          name: league.name,
          country: league.country,
          continent: league.continent,
          flag: league.flag,
          color: league.color,
          promoCount: league.promoCount ?? 2,
          relegCount: league.relegCount ?? 2,
          broadcastCoeff: league.broadcastCoeff ?? 1.0,
          ruleConfig: league.ruleConfig ?? null,
        }),
        divisionData: sanitizeForFirestore(compactDivisionForCloud(div, isUserDiv)),
        clubSquads: sanitizeForFirestore(clubSquads),
      });
    });
  }

  const partitionKeys = partitionEntries.slice(0, 60).map((p) => p.partitionId);
  const userDiv = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  const userClub = userDiv?.clubs.find((c) => c.id === career.userClubId);

  // 2. Upsert CareerSummary
  try {
    const careerRef = doc(db, 'users', uid, 'careers', careerId);
    if (!createdAtCache[uid].career) {
      const snap = await getDoc(careerRef);
      if (snap.exists()) {
        createdAtCache[uid].career = snap.data().createdAt;
      }
    }
    const isNewCareer = !createdAtCache[uid].career;
    const summaryPayload = sanitizeForFirestore({
      ownerId: uid,
      careerId,
      version: Math.min(99, Math.max(4, Math.floor(career.version || 4))),
      seasonLabel: (career.seasonLabel || '2026/2027').slice(0, 24),
      seasonStartYear: Math.min(2200, Math.max(2024, Math.floor(career.seasonStartYear || 2026))),
      currentDateISO: /^\d{4}-\d{2}-\d{2}$/.test(career.currentDateISO)
        ? career.currentDateISO
        : '2026-08-01',
      currency: career.currency === 'IDR' ? 'IDR' : 'EUR',
      userClubId: career.userClubId.slice(0, 128),
      userLeagueKey: career.userLeagueKey.slice(0, 64),
      userDivIndex: Math.min(4, Math.max(0, Math.floor(career.userDivIndex || 0))),
      clubName: (userClub?.name || 'Klub Manager').slice(0, 100),
      manager: career.manager,
      tacticsState: {
        formation: career.formation,
        customFormationSlots: career.customFormationSlots,
        duties: career.duties,
        mentality: career.mentality,
        passingStyle: career.passingStyle,
        tacticalInstructions: career.tacticalInstructions,
        trainingFocus: career.trainingFocus,
        starterIds: career.starterIds,
        benchIds: career.benchIds,
        activeMatchId: career.activeMatchId,
        directCoachingMode: career.directCoachingMode ?? true,
        clubPolicy: career.clubPolicy || 'BALANCED',
      },
      boardAndFinance: {
        boardConfidence: career.boardConfidence,
        boardTargets: career.boardTargets,
        finances: (career.finances || []).slice(0, 40),
        activeSponsor: career.activeSponsor ?? null,
        activeSponsors: career.activeSponsors || [],
        availableSponsors: (career.availableSponsors || []).slice(0, 20),
        ffpStatus: career.ffpStatus ?? null,
        staffWeeklyWageEurK: career.staffWeeklyWageEurK ?? 0,
        staffWageCapEurK: career.staffWageCapEurK ?? 120,
        coachingStaff: (career.coachingStaff || []).slice(0, 16),
        aiClubCoaches: career.aiClubCoaches || {},
        seasonRedCardFinesEurM: career.seasonRedCardFinesEurM ?? 0,
        seasonMisconductFinesEurM: career.seasonMisconductFinesEurM ?? 0,
        seasonTicketRevenueEurM: career.seasonTicketRevenueEurM ?? 0,
        seasonBroadcastRevenueEurM: career.seasonBroadcastRevenueEurM ?? 0,
        seasonCompPrizeEurM: career.seasonCompPrizeEurM ?? 0,
        seasonMerchRevenueEurM: career.seasonMerchRevenueEurM ?? 0,
        cumulative3YBalanceEurM: career.cumulative3YBalanceEurM ?? 0,
        matchFinanceReports: (career.matchFinanceReports || []).slice(0, 40),
        careerStatus: career.careerStatus || 'ACTIVE',
        resignation: career.resignation ?? null,
        pendingClubSwitch: career.pendingClubSwitch ?? null,
        managerJobOffers: (career.managerJobOffers || []).slice(0, 8),
        sackedHistory: (career.sackedHistory || []).slice(0, 15),
      },
      academyAndMarket: {
        academyPlayers: (career.academyPlayers || []).slice(0, 32),
        transferPool: (career.transferPool || []).slice(0, 120),
        pendingTransfers: career.pendingTransfers || [],
        pendingUserBids: (career.pendingUserBids || []).slice(0, 20),
        transferHistory: (career.transferHistory || []).slice(0, 40),
        retiredHistory: (career.retiredHistory || []).slice(0, 40),
        mediaHypeMap: career.mediaHypeMap || {},
        outgoingBids: career.outgoingBids || {},
        staffMarket: (career.staffMarket || []).slice(0, 60),
        staffNegotiations: (career.staffNegotiations || []).slice(0, 20),
        pendingDualNationalityIds: career.pendingDualNationalityIds || [],
      },
      competitionsAndAwards: {
        fifaRankings: career.fifaRankings,
        competitions: career.competitions,
        awardsHistory: (career.awardsHistory || []).slice(0, 20),
      },
      newsFeed: (career.news || []).slice(0, 60),
      partitionKeys,
      createdAt: isNewCareer ? serverTimestamp() : createdAtCache[uid].career,
      updatedAt: serverTimestamp(),
    });

    await setDoc(careerRef, summaryPayload);
    if (isNewCareer) {
      const freshSnap = await getDoc(careerRef);
      if (freshSnap.exists()) {
        createdAtCache[uid].career = freshSnap.data().createdAt;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, careerPath);
  }

  // 3. Upsert changed LeaguePartitions in batches (saves read/write quota)
  const dirtyPartitions = partitionEntries.filter((entry) => {
    const sig = fastStringHash(
      JSON.stringify({
        l: entry.leagueMeta,
        d: entry.divisionData,
        s: entry.clubSquads,
      })
    );
    if (
      !forceAllPartitions &&
      knownPartitionDocsCache[uid].has(entry.partitionId) &&
      partitionHashCache[uid][entry.partitionId] === sig
    ) {
      return false;
    }
    partitionHashCache[uid][entry.partitionId] = sig;
    return true;
  });

  const CHUNK_SIZE = 8;
  for (let i = 0; i < dirtyPartitions.length; i += CHUNK_SIZE) {
    const chunk = dirtyPartitions.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      const pRef = doc(
        db,
        'users',
        uid,
        'careers',
        careerId,
        'leaguePartitions',
        entry.partitionId
      );
      batch.set(pRef, {
        ownerId: uid,
        careerId,
        partitionId: entry.partitionId,
        leagueKey: entry.leagueKey,
        divIndex: entry.divIndex,
        leagueMeta: entry.leagueMeta,
        divisionData: entry.divisionData,
        clubSquads: entry.clubSquads,
        updatedAt: serverTimestamp(),
      });
      knownPartitionDocsCache[uid].add(entry.partitionId);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${uid}/careers/${careerId}/leaguePartitions`
      );
    }
  }
}

export async function loadCareerFromCloud(uid: string): Promise<CareerState | null> {
  if (!uid) return null;
  const careerId = 'active';
  const careerPath = `users/${uid}/careers/${careerId}`;
  const partitionsPath = `users/${uid}/careers/${careerId}/leaguePartitions`;

  let summaryData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'careers', careerId));
    if (!snap.exists()) return null;
    summaryData = snap.data();
    if (!createdAtCache[uid]) createdAtCache[uid] = {};
    createdAtCache[uid].career = summaryData.createdAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, careerPath);
  }

  if (!summaryData) return null;

  let partitionDocs: Record<string, unknown>[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'careers', careerId, 'leaguePartitions'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    partitionDocs = snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, partitionsPath);
  }

  if (!partitionHashCache[uid]) partitionHashCache[uid] = {};
  if (!knownPartitionDocsCache[uid]) knownPartitionDocsCache[uid] = new Set();

  const leagues: Record<string, LeagueData> = {};
  const squads: Record<string, Player[]> = {};
  const byLeagueDiv: Record<string, { meta: Record<string, unknown>; divs: Record<number, LeagueDivisionData> }> = {};

  for (const p of partitionDocs) {
    const pId = String(p.partitionId || '');
    const leagueKey = String(p.leagueKey || '');
    const divIndex = Number(p.divIndex ?? 0);
    const leagueMeta = (p.leagueMeta || {}) as Record<string, unknown>;
    const divisionData = p.divisionData as LeagueDivisionData;
    const clubSquads = (p.clubSquads || {}) as Record<string, Player[]>;

    if (!byLeagueDiv[leagueKey]) {
      byLeagueDiv[leagueKey] = { meta: leagueMeta, divs: {} };
    }
    byLeagueDiv[leagueKey].divs[divIndex] = divisionData;

    for (const [cid, list] of Object.entries(clubSquads)) {
      squads[cid] = list;
    }

    if (pId) {
      knownPartitionDocsCache[uid].add(pId);
      partitionHashCache[uid][pId] = fastStringHash(
        JSON.stringify({ l: leagueMeta, d: divisionData, s: clubSquads })
      );
    }
  }

  for (const [leagueKey, entry] of Object.entries(byLeagueDiv)) {
    const m = entry.meta;
    const divIndices = Object.keys(entry.divs)
      .map(Number)
      .sort((a, b) => a - b);
    leagues[leagueKey] = {
      key: String(m.key || leagueKey),
      name: String(m.name || leagueKey),
      country: String(m.country || ''),
      continent: (m.continent as LeagueData['continent']) || 'EROPA',
      flag: String(m.flag || 'un'),
      color: String(m.color || '#10b981'),
      promoCount: Number(m.promoCount ?? 2),
      relegCount: Number(m.relegCount ?? 2),
      broadcastCoeff: Number(m.broadcastCoeff ?? 1.0),
      ruleConfig: (m.ruleConfig as LeagueData['ruleConfig']) ?? undefined,
      divisions: divIndices.map((idx) => entry.divs[idx]),
    };
  }

  const tactics = (summaryData.tacticsState || {}) as Record<string, unknown>;
  const boardFinance = (summaryData.boardAndFinance || {}) as Record<string, unknown>;
  const academyMarket = (summaryData.academyAndMarket || {}) as Record<string, unknown>;
  const compAwards = (summaryData.competitionsAndAwards || {}) as Record<string, unknown>;

  const reconstructed: CareerState = {
    version: Number(summaryData.version ?? 4),
    seasonLabel: String(summaryData.seasonLabel || '2026/2027'),
    seasonStartYear: Number(summaryData.seasonStartYear ?? 2026),
    currentDateISO: String(summaryData.currentDateISO || '2026-08-01'),
    currency: summaryData.currency === 'IDR' ? 'IDR' : 'EUR',
    manager: summaryData.manager as CareerState['manager'],
    userClubId: String(summaryData.userClubId || ''),
    userLeagueKey: String(summaryData.userLeagueKey || ''),
    userDivIndex: Number(summaryData.userDivIndex ?? 0),
    formation: (tactics.formation as CareerState['formation']) || '4-3-3',
    customFormationSlots: (tactics.customFormationSlots as CareerState['customFormationSlots']) || [],
    duties: tactics.duties as CareerState['duties'],
    mentality: (tactics.mentality as CareerState['mentality']) || 'Seimbang',
    passingStyle: (tactics.passingStyle as CareerState['passingStyle']) || 'Campuran',
    tacticalInstructions: tactics.tacticalInstructions as CareerState['tacticalInstructions'],
    trainingFocus: (tactics.trainingFocus as CareerState['trainingFocus']) || 'Seimbang',
    starterIds: (tactics.starterIds as string[]) || [],
    benchIds: (tactics.benchIds as string[]) || [],
    activeMatchId: (tactics.activeMatchId as string | null) ?? null,
    directCoachingMode: (tactics.directCoachingMode as boolean | undefined) ?? true,
    clubPolicy: (tactics.clubPolicy as CareerState['clubPolicy']) || 'BALANCED',
    boardConfidence: Number(boardFinance.boardConfidence ?? 75),
    boardTargets: (boardFinance.boardTargets as CareerState['boardTargets']) || [],
    finances: (boardFinance.finances as CareerState['finances']) || [],
    activeSponsor: (boardFinance.activeSponsor as CareerState['activeSponsor']) ?? null,
    activeSponsors: (boardFinance.activeSponsors as CareerState['activeSponsors']) ?? undefined,
    availableSponsors: (boardFinance.availableSponsors as CareerState['availableSponsors']) || [],
    ffpStatus: (boardFinance.ffpStatus as CareerState['ffpStatus']) ?? undefined,
    staffWeeklyWageEurK: Number(boardFinance.staffWeeklyWageEurK ?? 0),
    staffWageCapEurK: (boardFinance.staffWageCapEurK as number | undefined) ?? undefined,
    coachingStaff: (boardFinance.coachingStaff as CareerState['coachingStaff']) ?? undefined,
    aiClubCoaches: (boardFinance.aiClubCoaches as CareerState['aiClubCoaches']) ?? undefined,
    seasonRedCardFinesEurM: Number(boardFinance.seasonRedCardFinesEurM ?? 0),
    seasonMisconductFinesEurM: Number(boardFinance.seasonMisconductFinesEurM ?? 0),
    seasonTicketRevenueEurM: Number(boardFinance.seasonTicketRevenueEurM ?? 0),
    seasonBroadcastRevenueEurM: Number(boardFinance.seasonBroadcastRevenueEurM ?? 0),
    seasonCompPrizeEurM: Number(boardFinance.seasonCompPrizeEurM ?? 0),
    seasonMerchRevenueEurM: Number(boardFinance.seasonMerchRevenueEurM ?? 0),
    cumulative3YBalanceEurM: Number(boardFinance.cumulative3YBalanceEurM ?? 0),
    matchFinanceReports: (boardFinance.matchFinanceReports as CareerState['matchFinanceReports']) || [],
    careerStatus: (boardFinance.careerStatus as CareerState['careerStatus']) || 'ACTIVE',
    resignation: (boardFinance.resignation as CareerState['resignation']) ?? undefined,
    pendingClubSwitch: (boardFinance.pendingClubSwitch as CareerState['pendingClubSwitch']) ?? undefined,
    managerJobOffers: (boardFinance.managerJobOffers as CareerState['managerJobOffers']) || [],
    sackedHistory: (boardFinance.sackedHistory as CareerState['sackedHistory']) || [],
    academyPlayers: (academyMarket.academyPlayers as Player[]) || [],
    transferPool: (academyMarket.transferPool as Player[]) || [],
    pendingTransfers: (academyMarket.pendingTransfers as CareerState['pendingTransfers']) || [],
    pendingUserBids: (academyMarket.pendingUserBids as CareerState['pendingUserBids']) || [],
    transferHistory: (academyMarket.transferHistory as CareerState['transferHistory']) || [],
    retiredHistory: (academyMarket.retiredHistory as CareerState['retiredHistory']) || [],
    mediaHypeMap: (academyMarket.mediaHypeMap as CareerState['mediaHypeMap']) || {},
    outgoingBids: (academyMarket.outgoingBids as CareerState['outgoingBids']) || {},
    staffMarket: (academyMarket.staffMarket as CareerState['staffMarket']) ?? undefined,
    staffNegotiations: (academyMarket.staffNegotiations as CareerState['staffNegotiations']) ?? undefined,
    pendingDualNationalityIds: (academyMarket.pendingDualNationalityIds as string[]) || [],
    fifaRankings: (compAwards.fifaRankings as CareerState['fifaRankings']) || [],
    competitions: compAwards.competitions as Record<CompetitionKey, CompetitionBracket>,
    awardsHistory: (compAwards.awardsHistory as CareerState['awardsHistory']) || [],
    news: (summaryData.newsFeed as CareerState['news']) || [],
    leagues,
    squads,
  };

  if (Object.keys(reconstructed.leagues).length === 0) {
    return null;
  }

  return hydrateCareerState(reconstructed);
}
