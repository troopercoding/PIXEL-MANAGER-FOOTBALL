import { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  CalendarDays,
  Dumbbell,
  Globe,
  GraduationCap,
  Home,
  Menu,
  Music,
  Play,
  Scale,
  Settings,
  UserCog,
  X,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
const LOGO_GAME_URL = '/assets/pmf-logo.png';
import { CalendarFixturesView } from './components/CalendarFixturesView';
import { ClubSelectionScreen } from './components/ClubSelectionScreen';
import { CompetitionsView } from './components/CompetitionsView';
import { DashboardView } from './components/DashboardView';
import { FinanceClubView } from './components/FinanceClubView';
import { FlagIcon, CountryBadge } from './components/FlagIcon';
import { GymTrainingView } from './components/GymTrainingView';
import { LawView } from './components/LawView';
import { ManagerSetupScreen } from './components/ManagerSetupScreen';
import { StaffView } from './components/StaffView';
import { MatchEngine25D } from './components/MatchEngine25D';
import { CompletedNegotiationDeal } from './components/NegotiationRoom25D';
import { OpeningLoader } from './components/OpeningLoader';
import { ClubCrest, PlayerPixelAvatar } from './components/PixelArtwork';
import { RankingsView } from './components/RankingsView';
import { ScreenThemeMode, SettingsView } from './components/SettingsView';
import { SquadTacticsView } from './components/SquadTacticsView';
import { StadiumFacilitiesView } from './components/StadiumFacilitiesView';
import { TitleScreen } from './components/TitleScreen';
import { TransfersView } from './components/TransfersView';
import { AdvanceMenuButton } from './components/AdvanceMenuButton';
import { AwardGalaEventKey, AwardsCeremonyModal } from './components/AwardsCeremonyModal';
import { CupDrawCeremonyModal } from './components/CupDrawCeremonyModal';
import { SkipCalendarModal, SkippedMatchSnapshot } from './components/SkipCalendarModal';
import { TransferDecisionEvent, TransferDecisionModal } from './components/TransferDecisionModal';
import { YouthAcademyView } from './components/YouthAcademyView';
import {
  advanceCalendarDay,
  advanceToNextSeason,
  allocateClubBudget,
  applyDirectTransferToCareer,
  cancelTransferOffer,
  completeOutgoingTransfer,
  createNewCareerState,
  demotePlayerToAcademy,
  dismissPlayerFromClub,
  dismissSponsorOffer,
  generateInterestedBidsForPlayer,
  getClubAverageOvr,
  getNextUserFixture,
  isUserMatchDayReady,
  negotiateAndAcceptManagerJobOffer,
  promoteAcademyPlayer,
  recordUserMatchResult,
  renewPlayerContract,
  respondToRetirement,
  runGymTrainingSession,
  schedulePreWindowTransfer,
  selectAvailableLineupForMatch,
  signClubSponsor,
  simulateMatchOutcome,
  submitManagerResignation,
  submitUserTransferBid,
  terminateClubSponsor,
  updateClubTicketPrices,
  updateNationalTeamPlayerNumber,
  updatePlayerShirtNumber,
  upgradeClubFacility,
} from './engine/calendarAndFixtures';
import { isUserInCompetition } from './engine/scheduleTools';
import { STAFF_ROLE_LABELS } from './data/coachingAndRivalries';
import {
  acceptOrFinalizeStaffNegotiation,
  adjustStaffWageCap,
  fireStaffMember,
  hydrateCareerState,
  resolveUserClubContext,
  resolveUserDualNationality,
  setClubPolicy,
  sponsorStaffLicenseUpgrade,
  StaffOfferOptions,
  submitStaffNegotiation,
  toggleDirectCoachingMode,
  updateLeagueRuleConfig,
} from './engine/staffAndRules';
import { evaluateAnnualAwards, pickBestLineupForFormation } from './engine/awardsAndNewspaper';
import { getSlotsForFormation } from './engine/formations';
import {
  loadCareerFromCloud,
  saveCareerToCloud,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './firebase';
import {
  AwardCeremonyRecord,
  CareerState,
  ClubPolicy,
  CompetitionKey,
  CurrencyCode,
  FormationId,
  FormationSlot,
  GameTab,
  GymProgramKey,
  LeagueRuleConfig,
  ManagerProfile,
  MatchBroadcastStats,
  MatchEvent,
  OutgoingTransferBid,
  PassingStyle,
  Player,
  ScreenPhase,
  TacticalInstructions,
  TacticalMentality,
  TeamDuties,
  TicketPriceConfig,
  TrainingFocus,
} from './types/game';
import { soundEngine } from './utils/audio';
import { formatDateID } from './utils/format';
import {
  deleteOfflineSaveSlotAsync,
  listOfflineSaveSlots,
  listOfflineSaveSlotsAsync,
  loadCareerFromSlotAsync,
  loadQuickCareerAsync,
  OfflineSaveEnvelope,
  saveCareerToSlotAsync,
  saveQuickCareerAsync,
  SaveSlotIndex,
} from './utils/offlineSaves';

const STORAGE_KEY = 'pixel_manajer_career_v4';
const THEME_STORAGE_KEY = 'pxf_theme_mode';

const DEFAULT_TEST_MANAGER: ManagerProfile = {
  name: 'Coach Nusantara',
  nationality: 'Indonesia',
  age: 35,
  philosophy: 'Gegenpressing',
  preferredFormation: '4-3-3',
  appearance: {
    skinTone: '#e2a67d',
    hairStyle: 'short',
    hairColor: '#0f172a',
    suitColor: '#10b981',
    outfitStyle: 'suit',
    accessory: 'none',
    glasses: false,
    beard: true,
  },
  wins: 0,
  draws: 0,
  losses: 0,
  trophies: 0,
  reputation: 70,
};

const NAV_ITEMS: {
  id: GameTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  activeBg: string;
  tileBg: string;
}[] = [
  { id: 'dashboard', label: 'Beranda', icon: Home, iconColor: 'text-emerald-600 dark:text-emerald-400', activeBg: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25', tileBg: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800 dark:text-emerald-200' },
  { id: 'squad', label: 'Skuad', icon: Users, iconColor: 'text-sky-600 dark:text-sky-400', activeBg: 'bg-gradient-to-r from-sky-500 to-blue-500 text-white shadow-md shadow-sky-500/25', tileBg: 'bg-sky-500/12 border-sky-500/30 text-sky-800 dark:text-sky-200' },
  { id: 'gym', label: 'Gym', icon: Dumbbell, iconColor: 'text-orange-600 dark:text-orange-400', activeBg: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25', tileBg: 'bg-orange-500/12 border-orange-500/30 text-orange-800 dark:text-orange-200' },
  { id: 'academy', label: 'Akademi', icon: GraduationCap, iconColor: 'text-violet-600 dark:text-violet-400', activeBg: 'bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-md shadow-violet-500/25', tileBg: 'bg-violet-500/12 border-violet-500/30 text-violet-800 dark:text-violet-200' },
  { id: 'stadium', label: 'Stadion', icon: Building2, iconColor: 'text-teal-600 dark:text-teal-400', activeBg: 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-md shadow-teal-500/25', tileBg: 'bg-teal-500/12 border-teal-500/30 text-teal-800 dark:text-teal-200' },
  { id: 'calendar', label: 'Kalender', icon: CalendarDays, iconColor: 'text-amber-600 dark:text-amber-400', activeBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-md shadow-amber-500/25', tileBg: 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-200' },
  { id: 'rankings', label: 'Peringkat', icon: Trophy, iconColor: 'text-yellow-600 dark:text-yellow-400', activeBg: 'bg-gradient-to-r from-yellow-500 to-amber-500 text-white shadow-md shadow-yellow-500/25', tileBg: 'bg-yellow-500/14 border-yellow-500/35 text-yellow-800 dark:text-yellow-200' },
  { id: 'competitions', label: 'Kompetisi', icon: Globe, iconColor: 'text-indigo-600 dark:text-indigo-400', activeBg: 'bg-gradient-to-r from-indigo-500 to-blue-500 text-white shadow-md shadow-indigo-500/25', tileBg: 'bg-indigo-500/12 border-indigo-500/30 text-indigo-800 dark:text-indigo-200' },
  { id: 'staff', label: 'Staff', icon: UserCog, iconColor: 'text-cyan-600 dark:text-cyan-400', activeBg: 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white shadow-md shadow-cyan-500/25', tileBg: 'bg-cyan-500/12 border-cyan-500/30 text-cyan-800 dark:text-cyan-200' },
  { id: 'law', label: 'Law', icon: Scale, iconColor: 'text-slate-600 dark:text-slate-300', activeBg: 'bg-gradient-to-r from-slate-600 to-zinc-600 text-white shadow-md shadow-slate-500/25', tileBg: 'bg-slate-500/12 border-slate-500/30 text-slate-800 dark:text-slate-200' },
  { id: 'transfers', label: 'Transfer', icon: ArrowLeftRight, iconColor: 'text-rose-600 dark:text-rose-400', activeBg: 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/25', tileBg: 'bg-rose-500/12 border-rose-500/30 text-rose-800 dark:text-rose-200' },
  { id: 'finance', label: 'Keuangan', icon: Wallet, iconColor: 'text-lime-600 dark:text-lime-400', activeBg: 'bg-gradient-to-r from-lime-600 to-emerald-500 text-white shadow-md shadow-lime-500/25', tileBg: 'bg-lime-500/12 border-lime-500/30 text-lime-800 dark:text-lime-200' },
  { id: 'settings', label: 'Pengaturan', icon: Settings, iconColor: 'text-slate-600 dark:text-slate-300', activeBg: 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-md shadow-indigo-500/25', tileBg: 'bg-sky-500/10 border-sky-500/25 text-sky-800 dark:text-sky-200' },
];

export default function App() {
  const [themeMode, setThemeMode] = useState<ScreenThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'default') return saved;
    } catch {
      // ignore storage errors
    }
    return 'default';
  });

  const [savedCareer, setSavedCareer] = useState<CareerState | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CareerState;
      return parsed && parsed.version === 4 ? hydrateCareerState(parsed) : null;
    } catch {
      return null;
    }
  });

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return false;
    }
    return true;
  });

  const [phase, setPhase] = useState<ScreenPhase>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'playing';
    }
    return 'title';
  });

  const [pendingManager, setPendingManager] = useState<{
    manager: ManagerProfile;
    currency: CurrencyCode;
  } | null>(null);

  const [career, setCareer] = useState<CareerState | null>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return hydrateCareerState(
        savedCareer ||
          createNewCareerState(DEFAULT_TEST_MANAGER, 'spain', 0, 'real-madrid', 'EUR')
      );
    }
    return null;
  });

  const [offlineSlots, setOfflineSlots] = useState<
    [OfflineSaveEnvelope | null, OfflineSaveEnvelope | null]
  >(() => listOfflineSaveSlots());
  const [activeTab, setActiveTab] = useState<GameTab>('dashboard');
  const [tabHistory, setTabHistory] = useState<GameTab[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [musicMuted, setMusicMuted] = useState(soundEngine.isMusicMuted());
  const [toast, setToast] = useState<string | null>(null);
  const [decisionQueue, setDecisionQueue] = useState<TransferDecisionEvent[]>([]);
  const [decisionIndex, setDecisionIndex] = useState<number>(0);
  const [drawQueue, setDrawQueue] = useState<CompetitionKey[]>([]);
  const [awardQueue, setAwardQueue] = useState<
    { eventKey: AwardGalaEventKey; record: AwardCeremonyRecord }[]
  >([]);
  const [skipState, setSkipState] = useState<{
    active: boolean;
    mode: 'skip' | 'goto_matchday';
    daysAdvanced: number;
    matchesSkipped: number;
    lastMatch: SkippedMatchSnapshot | null;
    stopReason: string | null;
  }>({
    active: false,
    mode: 'skip',
    daysAdvanced: 0,
    matchesSkipped: 0,
    lastMatch: null,
    stopReason: null,
  });
  const skipStopRef = useRef(false);
  const skipTimerRef = useRef<number | null>(null);
  const matchHeaderActionRef = useRef<(() => void) | null>(null);
  const [matchHeaderLabel, setMatchHeaderLabel] = useState<string>('Kick-Off');

  // Firebase Auth & Cloud Sync state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const careerRef = useRef<CareerState | null>(career);
  careerRef.current = career;
  const phaseRef = useRef<ScreenPhase>(phase);
  phaseRef.current = phase;
  const toastTimerRef = useRef<number | null>(null);

  // Apply 3-mode screen theme classes on <html> (bright colorful default; dark only as explicit option)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-default', 'theme-light', 'theme-dark', 'dark');
    root.classList.add(`theme-${themeMode}`);
    if (themeMode === 'dark') {
      root.classList.add('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode]);

  // Keep header audio indicators synchronized with SettingsView Mixer
  useEffect(() => {
    return soundEngine.subscribe((s) => {
      setMuted(s.masterMuted);
      setMusicMuted(s.bgmMuted);
    });
  }, []);

  // Start Midnight Playbook right after initial launch loader finishes and keep it playing across all menus
  useEffect(() => {
    if (showIntro) return;
    soundEngine.enableAutoPlay();
  }, [showIntro]);

  // Strictly pause/suppress music throughout the entire match screen; resume on menus
  useEffect(() => {
    const isMatchScreen = phase === 'playing' && activeTab === 'match';
    soundEngine.setMusicSuppressed(isMatchScreen);
    if (!isMatchScreen && activeTab !== 'settings') {
      soundEngine.setMatchAudioFocus(false);
    }
  }, [phase, activeTab]);

  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Global subtle button click feedback
  useEffect(() => {
    const onGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) {
        soundEngine.playClick();
      }
    };
    window.addEventListener('click', onGlobalClick, { passive: true });
    return () => window.removeEventListener('click', onGlobalClick);
  }, []);

  // Hydrate quick-resume career & 2 offline save slots from IndexedDB on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [quick, slots] = await Promise.all([
          loadQuickCareerAsync(),
          listOfflineSaveSlotsAsync(),
        ]);
        if (!active) return;
        setOfflineSlots(slots);
        if (quick) {
          setSavedCareer((prev) => prev || quick);
        }
      } catch {
        // ignore storage read errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Offline IndexedDB persistence (14+ MB career state) — skip mid-simulation writes & avoid double renders
  useEffect(() => {
    if (!career || skipState.active) return;
    const timer = window.setTimeout(() => {
      void saveQuickCareerAsync(career);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [career, skipState.active]);

  // Firebase Auth subscription + check cloud career if present
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setFirebaseUser(user);
      if (user) {
        setCloudStatus(`Terhubung ke Cloud Save (${user.email || user.displayName})`);
        try {
          const cloudCareer = await loadCareerFromCloud(user.uid);
          if (cloudCareer) {
            const hydrated = hydrateCareerState(cloudCareer);
            setSavedCareer(hydrated);
            if (!careerRef.current && phaseRef.current === 'playing') {
              setCareer(hydrated);
            }
            setCloudStatus(`Save cloud ditemukan (${hydrated.seasonLabel}).`);
          }
        } catch {
          setCloudStatus('Akun Google terhubung. Siap menyimpan ke cloud.');
        }
      } else {
        setCloudStatus(null);
      }
    });
    return unsub;
  }, []);

  // Debounced auto Cloud Save whenever career changes while signed in
  useEffect(() => {
    if (!career || !firebaseUser) return;
    const timer = window.setTimeout(async () => {
      try {
        await saveCareerToCloud(firebaseUser, career, false);
        setCloudStatus(
          `Tersinkronisasi otomatis ke cloud (${formatDateID(career.currentDateISO, false)})`
        );
      } catch {
        // Silent background retry next mutation
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [career, firebaseUser]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  };

  const handleGoogleSignIn = async () => {
    setCloudBusy(true);
    try {
      const user = await signInWithGoogle();
      setCloudStatus(`Berhasil masuk sebagai ${user.email || user.displayName}`);
      showToast(`Login Google berhasil (${user.email || user.displayName})!`);
      const cloudCareer = await loadCareerFromCloud(user.uid);
      if (cloudCareer) {
        const hydrated = hydrateCareerState(cloudCareer);
        setSavedCareer(hydrated);
        if (phaseRef.current === 'playing' && !careerRef.current) {
          setCareer(hydrated);
        }
        showToast(`Save karier cloud ditemukan (${hydrated.seasonLabel}).`);
      } else if (careerRef.current) {
        await saveCareerToCloud(user, careerRef.current, true);
        showToast('Karier lokal Anda diunggah ke Cloud Save.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal login Google.';
      setCloudStatus(`Gagal login: ${msg}`);
      showToast('Login Google dibatalkan atau gagal.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setCloudBusy(true);
    try {
      await signOutUser();
      setCloudStatus('Keluar dari akun Google. Save lokal tetap aktif.');
      showToast('Berhasil keluar dari akun Google.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleManualCloudSave = async () => {
    if (!firebaseUser || !career) return;
    setCloudBusy(true);
    try {
      await saveCareerToCloud(firebaseUser, career, true);
      setCloudStatus('Save karier berhasil disimpan ke Cloud Firestore.');
      showToast('Karier tersimpan aman di Cloud Save!');
    } catch {
      setCloudStatus('Gagal menyimpan ke Cloud Firestore.');
      showToast('Gagal menyimpan ke cloud. Periksa koneksi.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleManualCloudLoad = async () => {
    if (!firebaseUser) return;
    setCloudBusy(true);
    try {
      const loaded = await loadCareerFromCloud(firebaseUser.uid);
      if (loaded) {
        const hydrated = hydrateCareerState(loaded);
        setCareer(hydrated);
        setSavedCareer(hydrated);
        setPhase('playing');
        setCloudStatus(`Karier cloud dimuat (${hydrated.seasonLabel}).`);
        showToast('Data karier dari Cloud berhasil dimuat!');
      } else {
        setCloudStatus('Belum ada save di akun Google ini.');
        showToast('Belum ada data tersimpan di Cloud.');
      }
    } catch {
      setCloudStatus('Gagal memuat data dari Cloud.');
      showToast('Gagal memuat save dari cloud.');
    } finally {
      setCloudBusy(false);
    }
  };

  const navigateToTab = (next: GameTab) => {
    setMobileMenuOpen(false);
    if (next === activeTab) return;
    setTabHistory((prev) => [...prev.slice(-8), activeTab]);
    setActiveTab(next);
  };

  const handleTabBack = () => {
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(prevTab);
    } else if (activeTab !== 'dashboard') {
      setActiveTab('dashboard');
    } else {
      setPhase('title');
    }
  };

  const handleStartNewCareer = () => {
    setPhase('manager_setup');
  };

  const handleManagerComplete = (manager: ManagerProfile, currency: CurrencyCode) => {
    setPendingManager({ manager, currency });
    setPhase('club_select');
  };

  const handleSelectClub = (leagueKey: string, divIndex: number, clubId: string) => {
    soundEngine.playWhistle();
    const mgr = pendingManager?.manager || DEFAULT_TEST_MANAGER;
    const cur = pendingManager?.currency || 'EUR';
    const fresh = hydrateCareerState(createNewCareerState(mgr, leagueKey, divIndex, clubId, cur));
    setCareer(fresh);
    setActiveTab('dashboard');
    setTabHistory([]);
    setPhase('playing');
    showToast('Kontrak ditandatangani! Selamat bertugas, Coach.');
  };

  const collectResolvedBidDecisions = (
    prevCareer: CareerState,
    nextCareer: CareerState
  ): TransferDecisionEvent[] => {
    const prevPendingIds = new Set(
      (prevCareer.pendingUserBids || [])
        .filter((b) => b.status === 'PENDING')
        .map((b) => b.id)
    );
    if (prevPendingIds.size === 0) return [];
    const { club: nextUserClub } = resolveUserClubContext(nextCareer);
    const clubName = nextUserClub?.name || 'Klub Anda';
    const resolved: TransferDecisionEvent[] = [];
    for (const bid of nextCareer.pendingUserBids || []) {
      if (!prevPendingIds.has(bid.id) || bid.status === 'PENDING') continue;
      resolved.push({
        id: `bid-res-${bid.id}-${nextCareer.currentDateISO}`,
        outcome:
          bid.status === 'ACCEPTED'
            ? 'ACCEPTED'
            : bid.status === 'EXPIRED'
            ? 'EXPIRED'
            : 'REJECTED',
        playerName: bid.playerName,
        nationality: bid.playerSnapshot?.nationality,
        role: bid.playerSnapshot?.role,
        ovr: bid.playerSnapshot?.ovr,
        clubName,
        fromClubName: bid.fromClubName,
        dealType: bid.type,
        feeEurM: bid.feeEurM,
        wageEurK: bid.agreedWageEurK,
        contractYears: bid.contractYears,
        reason:
          bid.rejectionReason ||
          (bid.status === 'ACCEPTED'
            ? `${bid.fromClubName} menyetujui transfer ${bid.type === 'LOAN' ? 'pinjaman' : 'permanen'}!`
            : bid.status === 'EXPIRED'
            ? 'Bursa transfer ditutup sebelum tenggat selesai.'
            : 'Tawaran ditolak.'),
        currency: nextCareer.currency,
      });
    }
    return resolved;
  };

  const collectResolvedStaffDecisions = (
    prevCareer: CareerState,
    nextCareer: CareerState
  ): TransferDecisionEvent[] => {
    const prevPendingIds = new Set(
      (prevCareer.staffNegotiations || [])
        .filter((n) => n.status === 'PENDING')
        .map((n) => n.id)
    );
    const clubName =
      resolveUserClubContext(nextCareer).club?.name || 'Klub Anda';
    const resolved: TransferDecisionEvent[] = [];
    for (const offer of nextCareer.staffNegotiations || []) {
      if (!prevPendingIds.has(offer.id) || offer.status === 'PENDING') continue;
      const isAcc = offer.status === 'ACCEPTED';
      resolved.push({
        id: `staff-dec-${offer.id}`,
        outcome: offer.status,
        playerName: offer.staffName,
        nationality: offer.nationality,
        role: STAFF_ROLE_LABELS[offer.role],
        ovr: offer.ability,
        clubName,
        fromClubName: offer.fromClubName || 'Agen Bebas',
        feeEurM: Math.round(((offer.buyoutEurM || 0) + (offer.signingBonusEurM || 0)) * 100) / 100,
        wageEurK: offer.offeredWeeklyWageEurK,
        contractYears: offer.contractYears,
        feeLabel: 'Tebusan/Bonus',
        headerStripLabel: 'KONTRAK STAF',
        targetLabel: offer.performanceTarget,
        clauseLabel: offer.freeFireIfTargetMissed ? 'Bebas denda jika target gagal' : undefined,
        titleOverride: isAcc
          ? 'PELATIH SETUJU!'
          : offer.status === 'EXPIRED'
          ? 'NEGOSIASI HANGUS!'
          : 'PELATIH MENOLAK!',
        subtitleOverride: isAcc
          ? `${offer.staffName} resmi bergabung sebagai ${STAFF_ROLE_LABELS[offer.role]} di ${clubName}.`
          : `${offer.staffName} menolak tawaran ${clubName}.`,
        reason:
          offer.rejectionReason ||
          (isAcc
            ? 'Semua syarat kontrak, target, dan bujukan proyek diterima.'
            : 'Tawaran tidak memenuhi ekspektasi kandidat.'),
        currency: nextCareer.currency,
      });
    }
    return resolved;
  };

  const enqueueDecisions = (events: TransferDecisionEvent[]) => {
    if (events.length === 0) return;
    setDecisionQueue(events);
    setDecisionIndex(0);
  };

  const detectNewCeremonies = (prev: CareerState, next: CareerState) => {
    const prevBd = new Set(prev.announcedAwards?.ballonDorYears || []);
    const nextBd = next.announcedAwards?.ballonDorYears || [];
    const prevFb = new Set(prev.announcedAwards?.fifaBestYears || []);
    const nextFb = next.announcedAwards?.fifaBestYears || [];
    const prevLb = new Set(prev.announcedAwards?.leagueBestYears || []);
    const nextLb = next.announcedAwards?.leagueBestYears || [];
    const newAwards: { eventKey: AwardGalaEventKey; record: AwardCeremonyRecord }[] = [];

    nextBd.forEach((yr) => {
      if (!prevBd.has(yr)) {
        const rec = next.awardsHistory.find((r) => r.year === yr) || evaluateAnnualAwards(next).record;
        newAwards.push({ eventKey: 'BALLON_DOR', record: rec });
      }
    });
    nextFb.forEach((yr) => {
      if (!prevFb.has(yr)) {
        const rec = next.awardsHistory.find((r) => r.year === yr) || evaluateAnnualAwards(next).record;
        newAwards.push({ eventKey: 'FIFA_BEST', record: rec });
      }
    });
    nextLb.forEach((yr) => {
      if (!prevLb.has(yr)) {
        const rec = next.awardsHistory.find((r) => r.year === yr) || evaluateAnnualAwards(next).record;
        newAwards.push({ eventKey: 'LEAGUE_BEST', record: rec });
      }
    });

    const prevDraws = new Set(prev.announcedDraws || []);
    const newDraws: CompetitionKey[] = [];
    (next.announcedDraws || []).forEach((id) => {
      if (!prevDraws.has(id)) {
        const compKey = id.split('-')[0] as CompetitionKey;
        const comp = next.competitions[compKey];
        if (comp && isUserInCompetition(next, compKey, comp)) {
          newDraws.push(compKey);
        }
      }
    });

    return { newAwards, newDraws };
  };

  const enqueueCeremoniesFromStep = (prev: CareerState, next: CareerState): boolean => {
    const { newAwards, newDraws } = detectNewCeremonies(prev, next);
    let queued = false;
    if (newAwards.length > 0) {
      setAwardQueue((q) => [...q, ...newAwards]);
      queued = true;
    }
    if (newDraws.length > 0) {
      setDrawQueue((q) => [...q, ...newDraws]);
      queued = true;
    }
    return queued;
  };

  const handleAdvanceDay = () => {
    if (!career) return;
    const { career: nextCareer, userMatchToday } = advanceCalendarDay(career);
    setCareer(nextCareer);
    enqueueDecisions([
      ...collectResolvedBidDecisions(career, nextCareer),
      ...collectResolvedStaffDecisions(career, nextCareer),
    ]);
    const hasCeremony = enqueueCeremoniesFromStep(career, nextCareer);
    if (userMatchToday && !hasCeremony) {
      showToast(
        `Hari Pertandingan: ${userMatchToday.homeClubName} vs ${userMatchToday.awayClubName}!`
      );
      navigateToTab('match');
    } else if (userMatchToday) {
      showToast(
        `Acara resmi dimulai! Setelah selesai, laga ${userMatchToday.homeClubName} vs ${userMatchToday.awayClubName} siap dimainkan.`
      );
    } else {
      showToast(`Kalender maju ke ${formatDateID(nextCareer.currentDateISO, false)}`);
    }
  };

  const handleAdvanceToMatchday = () => {
    if (!career) return;
    const nextFxCheck = getNextUserFixture(career);
    if (!nextFxCheck) {
      showToast('Semua pertandingan musim ini telah selesai.');
      return;
    }
    if (nextFxCheck.dateISO === career.currentDateISO) {
      navigateToTab('dashboard');
      showToast(`Hari Pertandingan: Pekan ${nextFxCheck.round} sudah siap di Beranda.`);
      return;
    }

    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
    skipStopRef.current = false;
    let daysAdv = 0;

    setSkipState({
      active: true,
      mode: 'goto_matchday',
      daysAdvanced: 0,
      matchesSkipped: 0,
      lastMatch: null,
      stopReason: null,
    });

    const gotoLoop = () => {
      if (skipStopRef.current) return;
      const cur = careerRef.current;
      if (!cur) {
        stopSkipMatches();
        return;
      }

      const step = advanceCalendarDay(cur);
      const nextCareer = step.career;
      daysAdv += 1;

      careerRef.current = nextCareer;
      setCareer(nextCareer);

      const bids = collectResolvedBidDecisions(cur, nextCareer);
      const staffs = collectResolvedStaffDecisions(cur, nextCareer);
      if (bids.length > 0 || staffs.length > 0) {
        enqueueDecisions([...bids, ...staffs]);
      }

      const cupRes = step.userCupResults?.[step.userCupResults.length - 1];
      const myName = resolveUserClubContext(nextCareer).club?.name || '';
      const cupSnap: SkippedMatchSnapshot | null = cupRes
        ? {
            dateISO: cupRes.dateISO,
            competitionName: cupRes.compName,
            roundLabel: cupRes.roundName,
            homeClubName: cupRes.home,
            awayClubName: cupRes.away,
            homeGoals: cupRes.homeGoals,
            awayGoals: cupRes.awayGoals,
            isUserWin:
              (cupRes.home === myName && cupRes.homeGoals > cupRes.awayGoals) ||
              (cupRes.away === myName && cupRes.awayGoals > cupRes.homeGoals),
            isUserDraw: cupRes.homeGoals === cupRes.awayGoals,
            events: cupRes.events || [],
          }
        : null;

      const { newAwards, newDraws } = detectNewCeremonies(cur, nextCareer);
      if (newAwards.length > 0 || newDraws.length > 0) {
        enqueueCeremoniesFromStep(cur, nextCareer);
        stopSkipMatches('Pengumuman acara resmi sebelum laga!');
        showToast(
          step.userMatchToday
            ? `Berhenti otomatis di ${formatDateID(nextCareer.currentDateISO, false)} — Pengumuman acara resmi sebelum laga!`
            : `Berhenti otomatis di ${formatDateID(nextCareer.currentDateISO, false)} — Pengumuman acara resmi!`
        );
        return;
      }

      if (step.userMatchToday) {
        const fx = step.userMatchToday;
        setSkipState({
          active: true,
          mode: 'goto_matchday',
          daysAdvanced: daysAdv,
          matchesSkipped: 0,
          lastMatch: cupSnap,
          stopReason: `Tiba di Hari Pertandingan: Pekan ${fx.round}`,
        });
        skipTimerRef.current = window.setTimeout(() => {
          stopSkipMatches();
          showToast(`Tiba di Hari Pertandingan: Pekan ${fx.round} — Siap bermain dari Beranda.`);
          navigateToTab('dashboard');
        }, 900);
        return;
      }

      setSkipState({
        active: true,
        mode: 'goto_matchday',
        daysAdvanced: daysAdv,
        matchesSkipped: 0,
        lastMatch: cupSnap,
        stopReason: null,
      });

      const nextFx = getNextUserFixture(nextCareer);
      if (!nextFx || daysAdv >= 120) {
        stopSkipMatches('Semua pertandingan musim ini telah selesai.');
        showToast('Semua pertandingan musim ini telah selesai.');
        return;
      }

      skipTimerRef.current = window.setTimeout(gotoLoop, cupSnap ? 4500 : 720);
    };

    skipTimerRef.current = window.setTimeout(gotoLoop, 550);
  };

  const stopSkipMatches = (reason?: string) => {
    skipStopRef.current = true;
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
    setSkipState((s) => ({ ...s, active: false, stopReason: reason || null }));
  };

  const handleStartSkipMatches = () => {
    if (!career) return;
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
    skipStopRef.current = false;
    const startCareer = career;
    let daysAdv = 0;
    let matchCount = 0;

    setSkipState({
      active: true,
      mode: 'skip',
      daysAdvanced: 0,
      matchesSkipped: 0,
      lastMatch: null,
      stopReason: null,
    });

    const stepLoop = () => {
      if (skipStopRef.current) return;
      const cur = careerRef.current;
      if (!cur) {
        stopSkipMatches();
        return;
      }

      const step = advanceCalendarDay(cur);
      let nextCareer = step.career;
      daysAdv += 1;

      const { newAwards, newDraws } = detectNewCeremonies(cur, nextCareer);
      const hasCeremony = newAwards.length > 0 || newDraws.length > 0;

      let matchJustSimulated = false;
      // Clear previous match result card automatically on every non-match day waiting for the next fixture
      let lastSnap: SkippedMatchSnapshot | null = null;
      if (step.userMatchToday && !hasCeremony) {
        const fx = step.userMatchToday;
        const { div } = resolveUserClubContext(nextCareer);
        const homeSquad = nextCareer.squads[fx.homeClubId] || [];
        const awaySquad = nextCareer.squads[fx.awayClubId] || [];
        const isUserHome = fx.homeClubId === nextCareer.userClubId;
        const isCup = Boolean(fx.competitionKey && fx.competitionKey !== 'LEAGUE');

        // Coach automatically rotates injured, suspended, or low-fitness starters for both teams during skip mode
        const homeRotation = isUserHome
          ? selectAvailableLineupForMatch(homeSquad, nextCareer.starterIds, nextCareer.benchIds, isCup)
          : selectAvailableLineupForMatch(homeSquad, undefined, undefined, isCup);
        const awayRotation = !isUserHome
          ? selectAvailableLineupForMatch(awaySquad, nextCareer.starterIds, nextCareer.benchIds, isCup)
          : selectAvailableLineupForMatch(awaySquad, undefined, undefined, isCup);

        const userRotation = isUserHome ? homeRotation : awayRotation;
        if (userRotation.rotatedOut.length > 0) {
          nextCareer = {
            ...nextCareer,
            starterIds: userRotation.starterIds,
            benchIds: userRotation.benchIds,
          };
        }

        const homeOvr = getClubAverageOvr(
          homeSquad,
          homeRotation.starterIds,
          isUserHome ? nextCareer.formation : undefined,
          isUserHome ? nextCareer.customFormationSlots : undefined
        );
        const awayOvr = getClubAverageOvr(
          awaySquad,
          awayRotation.starterIds,
          !isUserHome ? nextCareer.formation : undefined,
          !isUserHome ? nextCareer.customFormationSlots : undefined
        );
        const outcome = simulateMatchOutcome(
          homeOvr,
          awayOvr,
          homeSquad,
          awaySquad,
          Math.random,
          isCup
        );
        // Estimate realistic post-match fatigue/injury just like live play
        const fitnessById: Record<string, number> = {};
        const injuredIds: string[] = [];
        const userSquad = nextCareer.squads[nextCareer.userClubId] || [];
        const userSide = isUserHome ? 'home' : 'away';
        const injuredNames = new Set(
          outcome.events.filter((e) => e.type === 'INJURY' && e.teamSide === userSide).map((e) => e.playerName)
        );
        const starterSet = new Set(userRotation.starterIds);
        userSquad.forEach((p) => {
          if (starterSet.has(p.id)) {
            fitnessById[p.id] = Math.max(48, Math.round(p.fitness - (14 + Math.random() * 10)));
          }
          if (injuredNames.has(p.name)) injuredIds.push(p.id);
        });

        const afterMatch = recordUserMatchResult(
          nextCareer,
          fx.id,
          outcome.homeGoals,
          outcome.awayGoals,
          outcome.events,
          undefined,
          { fitnessById, injuredIds }
        );
        nextCareer = afterMatch;
        matchCount += 1;
        matchJustSimulated = true;
        const userGoals = isUserHome ? outcome.homeGoals : outcome.awayGoals;
        const oppGoals = isUserHome ? outcome.awayGoals : outcome.homeGoals;
        const rotatedSummary =
          userRotation.rotatedOut.length > 0
            ? userRotation.rotatedOut.length <= 2
              ? userRotation.rotatedOut
                  .map((r) => `${r.outName} → ${r.inName} (${r.reason})`)
                  .join(', ')
              : `${userRotation.rotatedOut.length} pemain diganti otomatis (cedera/skorsing/stamina)`
            : undefined;
        lastSnap = {
          dateISO: fx.dateISO,
          competitionName: fx.competitionName || div?.name || 'Liga',
          roundLabel: fx.competitionKey === 'DOMESTIC_CUP' ? `Babak ${fx.round}` : `Pekan ${fx.round}`,
          homeClubName: fx.homeClubName,
          awayClubName: fx.awayClubName,
          homeGoals: outcome.homeGoals,
          awayGoals: outcome.awayGoals,
          isUserWin: userGoals > oppGoals,
          isUserDraw: userGoals === oppGoals,
          events: outcome.events,
          rotatedSummary,
        };
      }

      if (!lastSnap && step.userCupResults && step.userCupResults.length > 0) {
        const cupRes = step.userCupResults[step.userCupResults.length - 1];
        const myName = resolveUserClubContext(nextCareer).club?.name || '';
        const isHome = cupRes.home === myName;
        const myG = isHome ? cupRes.homeGoals : cupRes.awayGoals;
        const oppG = isHome ? cupRes.awayGoals : cupRes.homeGoals;
        matchCount += step.userCupResults.length;
        matchJustSimulated = true;
        lastSnap = {
          dateISO: cupRes.dateISO,
          competitionName: cupRes.compName,
          roundLabel: cupRes.roundName,
          homeClubName: cupRes.home,
          awayClubName: cupRes.away,
          homeGoals: cupRes.homeGoals,
          awayGoals: cupRes.awayGoals,
          isUserWin: myG > oppG,
          isUserDraw: myG === oppG,
          events: cupRes.events || [],
        };
      }

      careerRef.current = nextCareer;
      setCareer(nextCareer);
      const bids = collectResolvedBidDecisions(cur, nextCareer);
      const staffs = collectResolvedStaffDecisions(cur, nextCareer);
      if (bids.length > 0 || staffs.length > 0) {
        enqueueDecisions([...bids, ...staffs]);
      }

      // Re-check ceremonies AFTER match simulation too (recordUserMatchResult advances to the next day!)
      const postCheck = detectNewCeremonies(cur, nextCareer);
      if (postCheck.newAwards.length > 0 || postCheck.newDraws.length > 0) {
        enqueueCeremoniesFromStep(cur, nextCareer);
        const label =
          postCheck.newDraws.length > 0
            ? `Undian resmi ${nextCareer.competitions[postCheck.newDraws[0]]?.title || postCheck.newDraws[0]}`
            : postCheck.newAwards[0]?.eventKey === 'BALLON_DOR'
            ? "Malam Penghargaan Ballon d'Or"
            : postCheck.newAwards[0]?.eventKey === 'FIFA_BEST'
            ? 'FIFA Best & Best XI Dunia'
            : 'Pemain Terbaik Liga';
        stopSkipMatches(`Berhenti otomatis untuk acara ${label}!`);
        showToast(`Berhenti otomatis: ${label}!`);
        return;
      }

      const nextFx = getNextUserFixture(nextCareer);
      setSkipState({
        active: true,
        mode: 'skip',
        daysAdvanced: daysAdv,
        matchesSkipped: matchCount,
        lastMatch: lastSnap,
        stopReason: null,
      });

      if (!nextFx || daysAdv >= 365) {
        stopSkipMatches('Semua pertandingan musim ini telah selesai.');
        showToast(`Simulasi selesai: ${matchCount} laga dilewati.`);
        return;
      }

      // Keep empty calendar days brisk (720ms) and linger longer on matchdays (4500ms) so scores & scorers are easy to read
      skipTimerRef.current = window.setTimeout(
        stepLoop,
        matchJustSimulated ? 4500 : 720
      );
    };

    void startCareer;
    skipTimerRef.current = window.setTimeout(stepLoop, 550);
  };

  useEffect(() => {
    return () => {
      skipStopRef.current = true;
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
      }
    };
  }, []);

  const handleFinishMatch = (
    fixtureId: string,
    homeGoals: number,
    awayGoals: number,
    events: MatchEvent[],
    broadcastStats?: MatchBroadcastStats,
    postMatchLive?: { fitnessById?: Record<string, number>; injuredIds?: string[] }
  ) => {
    if (!career) return;
    const updated = recordUserMatchResult(
      career,
      fixtureId,
      homeGoals,
      awayGoals,
      events,
      broadcastStats,
      postMatchLive
    );
    setCareer(updated);
    const hasPostMatchCeremony = enqueueCeremoniesFromStep(career, updated);
    setTabHistory([]);
    setActiveTab('dashboard');
    showToast(
      hasPostMatchCeremony
        ? `Hasil disimpan (${homeGoals} - ${awayGoals}). Acara pengumuman resmi dimulai!`
        : `Hasil disimpan (${homeGoals} - ${awayGoals}). Tiket, stamina & perkembangan pemain diperbarui!`
    );
  };

  const handleAdvanceSeason = () => {
    if (!career) return;
    soundEngine.playWhistle();
    const nextSeasonCareer = advanceToNextSeason(career);
    setCareer(nextSeasonCareer);
    setActiveTab('dashboard');
    showToast(`Selamat datang di Musim ${nextSeasonCareer.seasonLabel}!`);
  };

  const handleChangeFormation = (formation: FormationId) => {
    if (!career) return;
    const nextSlots =
      formation === 'CUSTOM'
        ? career.customFormationSlots
        : getSlotsForFormation(formation);
    setCareer({ ...career, formation, customFormationSlots: nextSlots });
    showToast(`Formasi diubah ke ${formation}`);
  };

  const handleUpdateCustomSlots = (slots: FormationSlot[]) => {
    if (!career) return;
    setCareer({
      ...career,
      formation: 'CUSTOM',
      customFormationSlots: slots,
    });
  };

  const handleUpdateDuties = (duties: TeamDuties) => {
    if (!career) return;
    setCareer({ ...career, duties });
    showToast('Penugasan kapten & eksekutor bola mati diperbarui.');
  };

  const handleUpdateTactics = (mentality: TacticalMentality, passingStyle: PassingStyle) => {
    if (!career) return;
    setCareer({ ...career, mentality, passingStyle });
  };

  const handleUpdateTacticalInstructions = (tacticalInstructions: TacticalInstructions) => {
    if (!career) return;
    setCareer({ ...career, tacticalInstructions });
    showToast('Instruksi taktik tim diperbarui.');
  };

  const handleAutoPickLineup = () => {
    if (!career) return;
    const userSquad = career.squads[career.userClubId] || [];
    const slots = getSlotsForFormation(career.formation, career.customFormationSlots);
    const { starterIds, benchIds } = pickBestLineupForFormation(
      userSquad,
      career.formation,
      slots
    );
    setCareer({ ...career, starterIds, benchIds });
    showToast('Starting XI terbaik otomatis disusun sesuai formasi & kebugaran.');
  };

  const handleChangeTraining = (trainingFocus: TrainingFocus) => {
    if (!career) return;
    setCareer({ ...career, trainingFocus });
    showToast(`Fokus latihan diatur ke ${trainingFocus}`);
  };

  const handleRenewContract = (playerId: string, newWageEurK: number, extraYears: number) => {
    if (!career) return;
    const updated = renewPlayerContract(career, playerId, newWageEurK, extraYears);
    setCareer(updated);
    showToast('Perpanjangan kontrak pemain berhasil disimpan!');
  };

  const handleUpdateShirtNumber = (
    playerId: string,
    newNumber: number,
    scope: 'CLUB' | 'NATIONAL'
  ) => {
    if (!career) return;
    const res = updatePlayerShirtNumber(career, playerId, newNumber, scope);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleSwapPlayers = (idA: string, idB: string) => {
    if (!career) return;
    const nextStarters = [...career.starterIds];
    const nextBench = [...career.benchIds];

    const idxStarterA = nextStarters.indexOf(idA);
    const idxStarterB = nextStarters.indexOf(idB);
    const idxBenchA = nextBench.indexOf(idA);
    const idxBenchB = nextBench.indexOf(idB);

    if (idxStarterA !== -1 && idxStarterB !== -1) {
      [nextStarters[idxStarterA], nextStarters[idxStarterB]] = [
        nextStarters[idxStarterB],
        nextStarters[idxStarterA],
      ];
    } else if (idxStarterA !== -1 && idxBenchB !== -1) {
      nextStarters[idxStarterA] = idB;
      nextBench[idxBenchB] = idA;
    } else if (idxBenchA !== -1 && idxStarterB !== -1) {
      nextBench[idxBenchA] = idB;
      nextStarters[idxStarterB] = idA;
    } else if (idxStarterA !== -1) {
      nextStarters[idxStarterA] = idB;
    } else if (idxStarterB !== -1) {
      nextStarters[idxStarterB] = idA;
    } else if (idxBenchA !== -1) {
      nextBench[idxBenchA] = idB;
    } else if (idxBenchB !== -1) {
      nextBench[idxBenchB] = idA;
    }

    setCareer({ ...career, starterIds: nextStarters, benchIds: nextBench });
  };

  const handleMovePitchPlayerToBench = (pitchPlayerId: string) => {
    if (!career) return;
    const idxStarter = career.starterIds.indexOf(pitchPlayerId);
    if (idxStarter === -1) return;
    const userSquad = career.squads[career.userClubId] || [];
    const benchPlayers = career.benchIds
      .map((id) => userSquad.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
    const reservePlayers = userSquad.filter(
      (p) => !career.starterIds.includes(p.id) && !career.benchIds.includes(p.id)
    );
    const candidates = [...benchPlayers, ...reservePlayers];
    if (candidates.length === 0) return;

    const departing = userSquad.find((p) => p.id === pitchPlayerId);
    const isGkSlot = idxStarter === 0 || departing?.pos === 'GK';
    const replacement =
      (isGkSlot
        ? candidates.find((p) => p.pos === 'GK')
        : candidates.find((p) => p.pos === departing?.pos)) ||
      candidates.find((p) => (isGkSlot ? true : p.pos !== 'GK')) ||
      candidates[0];

    if (!replacement) return;
    handleSwapPlayers(pitchPlayerId, replacement.id);
    showToast(
      `${departing?.name || 'Pemain'} ditarik ke cadangan, digantikan ${replacement.name}.`
    );
  };

  const handleCompleteNegotiation = (deal: CompletedNegotiationDeal) => {
    if (!career) return;
    if (deal.joinImmediately) {
      const updated = applyDirectTransferToCareer(
        career,
        deal.player,
        deal.feeEurM,
        deal.type,
        deal.wageEurK,
        deal.contractYears,
        deal.clauses
      );
      setCareer(updated);
      showToast(
        `${deal.player.name} resmi bergabung (${deal.type === 'LOAN' ? 'Pinjaman' : 'Transfer'})!`
      );
    } else {
      const updated = schedulePreWindowTransfer(career, {
        id: `pending-${deal.player.id}-${Date.now()}`,
        player: deal.player,
        type: deal.type,
        feeEurM: deal.feeEurM,
        agreedWageEurK: deal.wageEurK,
        contractYears: deal.contractYears,
        effectiveDateISO: deal.effectiveDateISO,
        windowLabel: deal.windowLabel,
        fromClubName: deal.fromClubName,
        clauses: deal.clauses,
      });
      setCareer(updated);
      showToast(
        `Pra-kontrak sepakat! ${deal.player.name} masuk skuad pada ${formatDateID(
          deal.effectiveDateISO,
          false
        )}.`
      );
    }
  };

  const handleCancelOffer = (player: Player) => {
    if (!career) return;
    const next = cancelTransferOffer(career, player);
    setCareer(next);
    showToast(`Tawaran untuk ${player.name} dibatalkan. Media mulai memberitakannya.`);
  };

  const handlePrepareOutgoingBids = (
    playerId: string,
    action: 'SELL' | 'LOAN',
    managerReason: string
  ): { bids: OutgoingTransferBid[]; playerStatement: string } => {
    if (!career) return { bids: [], playerStatement: '' };
    const res = generateInterestedBidsForPlayer(career, playerId, action, managerReason);
    setCareer(res.careerWithMedia);
    return { bids: res.bids, playerStatement: res.playerStatement };
  };

  const handleCompleteOutgoingSale = (
    playerId: string,
    buyerClubName: string,
    feeEurM: number,
    isLoan: boolean,
    managerReason: string
  ) => {
    if (!career) return;
    const res = completeOutgoingTransfer(
      career,
      playerId,
      buyerClubName,
      feeEurM,
      isLoan,
      managerReason
    );
    setCareer(res.career);
    showToast(res.message);
  };

  const handleDismissPlayer = (playerId: string, managerReason: string) => {
    if (!career) return;
    const res = dismissPlayerFromClub(career, playerId, managerReason);
    setCareer(res.career);
    showToast(res.message);
  };

  const handlePromoteAcademy = (academyPlayerId: string) => {
    if (!career) return;
    const res = promoteAcademyPlayer(career, academyPlayerId);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleDemoteToAcademy = (playerId: string) => {
    if (!career) return;
    const res = demotePlayerToAcademy(career, playerId);
    if (res.ok) {
      soundEngine.play('confirm');
      setCareer(res.career);
    }
    showToast(res.message);
  };

  const handleUpgradeFacility = (
    kind: 'stadium' | 'training' | 'youth' | 'gym' | 'physio' | 'pitch' | 'merchandise'
  ) => {
    if (!career) return;
    const res = upgradeClubFacility(career, kind);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleUpdateTicketPrices = (prices: TicketPriceConfig) => {
    if (!career) return;
    const res = updateClubTicketPrices(career, prices);
    if (res.ok) {
      soundEngine.play('confirm');
      setCareer(res.career);
    }
    showToast(res.message);
  };

  const handleSignSponsor = (offerId: string) => {
    if (!career) return;
    const res = signClubSponsor(career, offerId);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleTerminateSponsor = (slot: 'UTAMA' | 'PENDUKUNG' | 'TAMBAHAN') => {
    if (!career) return;
    const res = terminateClubSponsor(career, slot);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleDismissSponsor = (offerId: string) => {
    if (!career) return;
    const res = dismissSponsorOffer(career, offerId);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleAllocateBudget = (moveToTransferEurM: number) => {
    if (!career) return;
    const res = allocateClubBudget(career, moveToTransferEurM);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleResignManager = (reason: string) => {
    if (!career) return;
    const res = submitManagerResignation(career, reason);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleAcceptJobOffer = (offerId: string, requestedWeeklySalaryEurK: number) => {
    if (!career) return;
    const res = negotiateAndAcceptManagerJobOffer(career, offerId, requestedWeeklySalaryEurK);
    if (res.ok) {
      soundEngine.play('confirm');
      setCareer(res.career);
    }
    showToast(res.message);
  };

  const handleSubmitTransferBid = (deal: CompletedNegotiationDeal) => {
    if (!career) return;
    const res = submitUserTransferBid(career, {
      player: deal.player,
      type: deal.type,
      feeEurM: deal.feeEurM,
      agreedWageEurK: deal.wageEurK,
      contractYears: deal.contractYears,
      clauses: deal.clauses,
    });
    setCareer(res.career);
    showToast(res.message);
  };

  const handleRunGymTraining = (program: GymProgramKey) => {
    if (!career) return { ok: false, message: 'Data karier tidak ditemukan.' };
    const res = runGymTrainingSession(career, program);
    setCareer(res.career);
    showToast(res.message);
    return { ok: res.ok, message: res.message, summary: res.summary };
  };

  const handleUpdateNationalNumber = (
    nationality: string,
    playerId: string,
    newNumber: number
  ) => {
    if (!career) return;
    const res = updateNationalTeamPlayerNumber(career, nationality, playerId, newNumber);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleRespondRetirement = (
    playerId: string,
    decision: 'ACCEPT' | 'CONSIDER' | 'PERSUADE' | 'REJECT'
  ) => {
    if (!career) return;
    const res = respondToRetirement(career, playerId, decision);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleToggleDirectCoaching = () => {
    if (!career) return;
    const res = toggleDirectCoachingMode(career);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleChangeClubPolicy = (policy: ClubPolicy) => {
    if (!career) return;
    const next = setClubPolicy(career, policy);
    setCareer(next);
    showToast(`Kebijakan klub diubah menjadi ${policy}.`);
  };

  const handleAdjustStaffWageCap = (capEurK: number) => {
    if (!career) return;
    const res = adjustStaffWageCap(career, capEurK);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleSubmitStaffNegotiation = (
    staffId: string,
    wageEurK: number,
    years: number,
    options?: StaffOfferOptions
  ) => {
    if (!career) return;
    const res = submitStaffNegotiation(career, staffId, wageEurK, years, options);
    if (res.ok) setCareer(res.career);
    showToast(res.message);
  };

  const handleFinalizeStaffNegotiation = (offerId: string) => {
    if (!career) return;
    const res = acceptOrFinalizeStaffNegotiation(career, offerId);
    setCareer(res.career);
    enqueueDecisions(collectResolvedStaffDecisions(career, res.career));
    showToast(res.message);
  };

  const handleFireStaff = (staffId: string, reason: string, markTargetMissed: boolean) => {
    if (!career) return;
    const res = fireStaffMember(career, staffId, reason, markTargetMissed);
    if (res.ok) {
      setCareer(res.career);
      const clubName = resolveUserClubContext(res.career).club?.name || 'Klub Anda';
      if (res.member) {
        enqueueDecisions([
          {
            id: `staff-fire-${staffId}-${Date.now()}`,
            outcome: 'FIRED',
            playerName: res.member.name,
            nationality: res.member.nationality,
            role: STAFF_ROLE_LABELS[res.member.role],
            ovr: res.member.ability,
            clubName,
            feeEurM: res.severanceEurM ?? 0,
            wageEurK: res.member.weeklyWageEurK,
            contractYears: Math.max(1, res.member.contractUntilYear - res.career.seasonStartYear),
            feeLabel: 'Denda Putus',
            headerStripLabel: 'PEMECATAN',
            targetLabel: res.member.performanceTarget,
            clauseLabel: res.waivedByClause
              ? 'Bebas denda — klausul target gagal'
              : res.member.customSeveranceEurM !== undefined
              ? 'Sesuai klausul pemutusan tetap'
              : undefined,
            titleOverride: 'RESMI DIPECAT!',
            subtitleOverride: `${res.member.name} diberhentikan dari ${STAFF_ROLE_LABELS[res.member.role]} ${clubName}.`,
            reason: res.reason,
            currency: res.career.currency,
          },
        ]);
      }
    }
    showToast(res.message);
  };

  const handleSponsorStaffLicense = (targetId: 'MANAGER' | string) => {
    if (!career) return;
    const res = sponsorStaffLicenseUpgrade(career, targetId);
    if (res.ok) {
      soundEngine.play('levelUp');
      setCareer(res.career);
    }
    showToast(res.message);
  };

  const handleUpdateLeagueRule = (leagueKey: string, patch: Partial<LeagueRuleConfig>) => {
    if (!career) return;
    const res = updateLeagueRuleConfig(career, leagueKey, patch);
    setCareer(res.career);
    showToast(res.message);
  };

  const handleResolveDualNationality = (playerId: string, chosenNationality: string) => {
    if (!career) return;
    const next = resolveUserDualNationality(career, playerId, chosenNationality);
    soundEngine.play('confirm');
    setCareer(next);
    showToast(`Kewarganegaraan timnas permanen dikunci ke ${chosenNationality}!`);
  };

  const handleExportSave = () => {
    if (!career) return;
    const blob = new Blob([JSON.stringify(career, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixel-manager-${career.userClubId}-${career.currentDateISO}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File simpanan karier (.json) berhasil diunduh.');
  };

  const handleSaveOfflineSlot = async (slotIndex: SaveSlotIndex) => {
    if (!career) return;
    const envelope = await saveCareerToSlotAsync(career, slotIndex);
    const slots = await listOfflineSaveSlotsAsync();
    setOfflineSlots(slots);
    setSavedCareer(career);
    if (envelope) {
      soundEngine.play('confirm');
      showToast(`Karier berhasil disimpan ke Slot ${slotIndex + 1} (Offline).`);
    } else {
      showToast('Gagal menyimpan data offline. Periksa kapasitas penyimpanan browser.');
    }
  };

  const handleLoadOfflineSlot = async (slotIndex: SaveSlotIndex) => {
    const loaded = await loadCareerFromSlotAsync(slotIndex);
    if (!loaded) {
      showToast(`Slot ${slotIndex + 1} kosong atau rusak.`);
      return;
    }
    soundEngine.play('confirm');
    setCareer(loaded);
    setSavedCareer(loaded);
    setOfflineSlots(await listOfflineSaveSlotsAsync());
    setActiveTab('dashboard');
    setTabHistory([]);
    setPhase('playing');
    showToast(`Karier dari Slot ${slotIndex + 1} dilanjutkan!`);
  };

  const handleDeleteOfflineSlot = async (slotIndex: SaveSlotIndex) => {
    await deleteOfflineSaveSlotAsync(slotIndex);
    const [nextSlots, quick] = await Promise.all([
      listOfflineSaveSlotsAsync(),
      loadQuickCareerAsync(),
    ]);
    setOfflineSlots(nextSlots);
    if (!quick) {
      setSavedCareer(null);
    }
    showToast(`Riwayat permainan pada Slot ${slotIndex + 1} telah dihapus.`);
  };

  if (showIntro) {
    return <OpeningLoader onComplete={() => setShowIntro(false)} />;
  }

  if (phase === 'title') {
    return (
      <TitleScreen
        offlineSlots={offlineSlots}
        firebaseUser={firebaseUser}
        cloudStatus={cloudStatus}
        onGoogleSignIn={handleGoogleSignIn}
        onStartNewCareer={handleStartNewCareer}
        onLoadOfflineSlot={handleLoadOfflineSlot}
        onDeleteOfflineSlot={handleDeleteOfflineSlot}
      />
    );
  }

  if (phase === 'manager_setup') {
    return (
      <ManagerSetupScreen
        onBack={() => setPhase('title')}
        onComplete={handleManagerComplete}
      />
    );
  }

  if (phase === 'club_select') {
    return (
      <ClubSelectionScreen
        manager={pendingManager?.manager || DEFAULT_TEST_MANAGER}
        currency={pendingManager?.currency || 'EUR'}
        onBack={() => setPhase('manager_setup')}
        onSelectClub={handleSelectClub}
      />
    );
  }

  if (!career) {
    return null;
  }

  const resolvedCtx = resolveUserClubContext(career);
  const activeLeague = resolvedCtx.league;
  const activeDiv = resolvedCtx.div;
  const userClub = resolvedCtx.club;
  if (!activeLeague || !activeDiv || !userClub) {
    return null;
  }
  const userSquad = resolvedCtx.squad;
  const nextFixture = getNextUserFixture(career);
  const matchDayReady = isUserMatchDayReady(career) && Boolean(nextFixture);
  const pendingRetirement = userSquad.find(
    (p) => p.retirementProposal?.status === 'PENDING'
  );
  const pendingDualId = (career.pendingDualNationalityIds || [])[0];
  const pendingDualPlayer = pendingDualId
    ? userSquad.find((p) => p.id === pendingDualId) ||
      (career.academyPlayers || []).find((p) => p.id === pendingDualId)
    : undefined;

  return (
    <div className="min-h-screen pxf-shell-bg flex flex-col overscroll-lock">
      {/* Translucent High-Contrast Top Toast Notice */}
      {toast && (
        <div
          role="status"
          data-testid="top-toast-banner"
          className="fixed top-15 sm:top-17 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] sm:w-auto max-w-lg z-[70] px-4 py-2.5 rounded-xl bg-slate-900/82 backdrop-blur-md border border-sky-300/65 text-xs font-semibold text-white shadow-xl shadow-slate-950/30 flex items-center justify-center gap-2 text-center pointer-events-none"
        >
          <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
          <span className="leading-snug">{toast}</span>
        </div>
      )}

      {/* Clean Compact Single-Row Top Bar */}
      <header className="sticky top-0 z-30 bg-[var(--pxf-surface)] backdrop-blur-md border-b border-[var(--pxf-border)] px-2 sm:px-5 h-13 sm:h-15 flex items-center justify-between gap-1.5 sm:gap-4 shadow-sm">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={handleTabBack}
            aria-label="Kembali"
            className="p-1.5 sm:p-2 rounded-lg bg-sky-500/12 border border-sky-500/30 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <img
            src={LOGO_GAME_URL}
            alt="Pixel Manager Football"
            className="hidden sm:block w-9 h-9 object-contain shrink-0 drop-shadow-sm"
          />
          <ClubCrest
            name={userClub.name}
            primaryColor={userClub.primaryColor}
            secondaryColor={userClub.secondaryColor}
            size={26}
          />
          <div className="min-w-0 flex-1">
            <span className="font-display text-[13px] sm:text-lg font-extrabold text-[var(--pxf-text)] whitespace-nowrap truncate block leading-tight">
              {userClub.name}
            </span>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[var(--pxf-text-muted)] whitespace-nowrap truncate">
              <FlagIcon country={activeLeague.country} size={11} />
              <span className="truncate font-medium">
                {activeDiv.name}
                <span className="hidden sm:inline"> | {career.seasonLabel}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <span className="hidden md:inline-block font-mono-num text-xs font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap mr-1">
            {formatDateID(career.currentDateISO)}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.toggleMusic();
            }}
            aria-label={musicMuted ? 'Putar Musik' : 'Matikan Musik'}
            title={musicMuted ? 'Musik Nonaktif' : 'Musik Aktif'}
            className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer ${
              musicMuted
                ? 'pxf-card-alt text-[var(--pxf-text-muted)]'
                : 'bg-violet-500/15 border-violet-500/40 text-violet-700 dark:text-violet-300'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{musicMuted ? 'Mati' : 'Musik'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.toggleMute('master');
            }}
            aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
            title={muted ? 'Suara Nonaktif' : 'Suara Aktif'}
            className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer ${
              muted
                ? 'pxf-card-alt text-[var(--pxf-text-muted)]'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {matchDayReady ? (
            <button
              type="button"
              data-testid="header-main-action-btn"
              onClick={() => {
                if (activeTab === 'match' && matchHeaderActionRef.current) {
                  matchHeaderActionRef.current();
                } else {
                  navigateToTab('match');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-[11px] sm:text-xs font-bold whitespace-nowrap shadow-sm shadow-emerald-500/30 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="sm:hidden">
                {activeTab === 'match' ? matchHeaderLabel : 'Main'}
              </span>
              <span className="hidden sm:inline">
                {activeTab === 'match' ? matchHeaderLabel : 'Mainkan Laga'}
              </span>
            </button>
          ) : (
            <AdvanceMenuButton
              compact
              label="Lanjut"
              testIdPrefix="header-advance"
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToMatchday={handleAdvanceToMatchday}
              onSkipMatches={handleStartSkipMatches}
            />
          )}
        </div>
      </header>

      {/* Workspace Shell: Desktop Sidebar + Mobile Bottom Navigation */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        <aside className="hidden lg:block lg:w-52 shrink-0 border-r border-[var(--pxf-border)] pxf-card p-3">
          <nav
            aria-label="Menu Utama Manager"
            className="flex flex-col gap-1.5 sticky top-18"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold text-left whitespace-nowrap shrink-0 transition-all cursor-pointer flex items-center gap-2.5 ${
                    isActive
                      ? item.activeBg
                      : 'text-[var(--pxf-text)] hover:bg-sky-500/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.iconColor}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Active Panel */}
        <main className="flex-1 p-2.5 pb-20 sm:p-5 lg:p-6 lg:pb-6 min-w-0">
          {activeTab === 'dashboard' && (
            <DashboardView
              career={career}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToMatchday={handleAdvanceToMatchday}
              onSkipMatches={handleStartSkipMatches}
              onAdvanceSeason={handleAdvanceSeason}
              onNavigateTab={navigateToTab}
              onResignManager={handleResignManager}
              onAcceptJobOffer={handleAcceptJobOffer}
            />
          )}

          {activeTab === 'squad' && (
            <SquadTacticsView
              career={career}
              onChangeFormation={handleChangeFormation}
              onUpdateCustomSlots={handleUpdateCustomSlots}
              onUpdateDuties={handleUpdateDuties}
              onChangeTactics={handleUpdateTactics}
              onUpdateTacticalInstructions={handleUpdateTacticalInstructions}
              onChangeTraining={handleChangeTraining}
              onSwapPlayers={handleSwapPlayers}
              onMovePitchPlayerToBench={handleMovePitchPlayerToBench}
              onAutoPickLineup={handleAutoPickLineup}
              onRenewContract={handleRenewContract}
              onUpdateShirtNumber={handleUpdateShirtNumber}
              onDemoteToAcademy={handleDemoteToAcademy}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'gym' && (
            <GymTrainingView
              career={career}
              onRunGymTraining={handleRunGymTraining}
              onNavigateTab={navigateToTab}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'academy' && (
            <YouthAcademyView
              career={career}
              onPromoteAcademy={handlePromoteAcademy}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'stadium' && (
            <StadiumFacilitiesView
              career={career}
              onUpgradeFacility={handleUpgradeFacility}
              onUpdateTicketPrices={handleUpdateTicketPrices}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarFixturesView
              career={career}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToMatchday={handleAdvanceToMatchday}
              onSkipMatches={handleStartSkipMatches}
              onPlayMatchNow={() => navigateToTab('match')}
              onAdvanceSeason={handleAdvanceSeason}
              onOpenAwardEvent={(eventKey) => {
                const existing =
                  career.awardsHistory[0] || evaluateAnnualAwards(career).record;
                setAwardQueue([{ eventKey, record: existing }]);
              }}
              onOpenDrawCeremony={(compKey) => {
                if (career.competitions[compKey]) {
                  setDrawQueue([compKey]);
                }
              }}
              onGoToSquad={() => navigateToTab('squad')}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'match' && (
            matchDayReady && nextFixture ? (
              <MatchEngine25D
                career={career}
                fixture={nextFixture}
                onFinishMatch={handleFinishMatch}
                onUpdateTactics={handleUpdateTactics}
                onSwapSub={handleSwapPlayers}
                onBackToDashboard={handleTabBack}
                onRegisterHeaderAction={(label, fn) => {
                  matchHeaderActionRef.current = fn;
                  setMatchHeaderLabel((prev) => (prev === label ? prev : label));
                }}
              />
            ) : (
              <div
                data-testid="matchday-lock-card"
                className="rounded-2xl pxf-card border p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-5"
              >
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Belum Hari Pertandingan | {formatDateID(career.currentDateISO)}
                  </p>
                  <h2 className="font-display text-3xl font-bold text-[var(--pxf-text)]">
                    {career.careerStatus === 'UNEMPLOYED'
                      ? 'Menunggu Penunjukan Klub Baru'
                      : nextFixture
                      ? `Menunggu Jadwal Pekan ${nextFixture.round}`
                      : `Musim ${career.seasonLabel} Telah Selesai`}
                  </h2>
                  <p className="text-xs text-[var(--pxf-text-muted)] max-w-lg mx-auto">
                    {career.careerStatus === 'UNEMPLOYED'
                      ? 'Anda sedang tidak menukangi klub. Pilih klub peminat di Dashboard untuk kembali bertanding.'
                      : nextFixture
                      ? `Fitur Match 2.5D otomatis aktif ketika kalender mencapai tanggal pertandingan resmi (${formatDateID(
                          nextFixture.dateISO
                        )}).`
                      : 'Seluruh jadwal pertandingan liga telah dimainkan.'}
                  </p>
                </div>

                {nextFixture && career.careerStatus !== 'UNEMPLOYED' && (
                  <div className="p-4 rounded-xl pxf-card-alt border flex items-center justify-center gap-5 text-sm font-bold text-[var(--pxf-text)]">
                    <span>{nextFixture.homeClubName}</span>
                    <span className="px-3 py-1 rounded pxf-card border text-amber-600 dark:text-amber-400 font-mono-num">
                      VS
                    </span>
                    <span>{nextFixture.awayClubName}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToTab('calendar')}
                    className="px-4 py-2.5 rounded-xl pxf-card-alt border hover:border-emerald-500/50 text-xs font-semibold cursor-pointer"
                  >
                    Kembali
                  </button>
                  {career.careerStatus === 'UNEMPLOYED' ? (
                    <button
                      type="button"
                      onClick={() => navigateToTab('dashboard')}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Pilih Klub di Dashboard →
                    </button>
                  ) : nextFixture ? (
                    <button
                      type="button"
                      onClick={handleAdvanceToMatchday}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Langsung ke Hari Pertandingan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAdvanceSeason}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      Mulai Musim Baru ({career.seasonStartYear + 1}/{career.seasonStartYear + 2}) →
                    </button>
                  )}
                </div>
              </div>
            )
          )}

          {activeTab === 'rankings' && (
            <RankingsView
              career={career}
              onUpdateNationalNumber={handleUpdateNationalNumber}
              onWatchAwardCeremony={(eventKey) => {
                const rec =
                  career.awardsHistory && career.awardsHistory.length > 0
                    ? career.awardsHistory[0]
                    : evaluateAnnualAwards(career).record;
                setAwardQueue([{ eventKey, record: rec }]);
              }}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'competitions' && (
            <CompetitionsView
              career={career}
              onWatchDraw={(key) => setDrawQueue([key])}
              onBack={handleTabBack}
            />
          )}

          {(activeTab === 'staff' || activeTab === 'kebijakan') && (
            <StaffView
              career={career}
              onToggleDirectCoaching={handleToggleDirectCoaching}
              onChangeClubPolicy={handleChangeClubPolicy}
              onAdjustStaffWageCap={handleAdjustStaffWageCap}
              onSubmitStaffNegotiation={handleSubmitStaffNegotiation}
              onFinalizeStaffNegotiation={handleFinalizeStaffNegotiation}
              onFireStaff={handleFireStaff}
              onSponsorStaffLicense={handleSponsorStaffLicense}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'law' && (
            <LawView
              career={career}
              onUpdateLeagueRule={handleUpdateLeagueRule}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersView
              career={career}
              onCompleteNegotiation={handleCompleteNegotiation}
              onSubmitTransferBid={handleSubmitTransferBid}
              onCancelOffer={handleCancelOffer}
              onPrepareOutgoingBids={handlePrepareOutgoingBids}
              onCompleteOutgoingSale={handleCompleteOutgoingSale}
              onDismissPlayer={handleDismissPlayer}
              onRenewContract={handleRenewContract}
              onShowDecision={(ev) => {
                setDecisionQueue([ev]);
                setDecisionIndex(0);
              }}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceClubView
              career={career}
              onSignSponsor={handleSignSponsor}
              onTerminateSponsor={handleTerminateSponsor}
              onDismissSponsorOffer={handleDismissSponsor}
              onAllocateBudget={handleAllocateBudget}
              onBack={handleTabBack}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              career={career}
              firebaseUser={firebaseUser}
              cloudStatus={cloudStatus}
              cloudBusy={cloudBusy}
              themeMode={themeMode}
              offlineSlots={offlineSlots}
              onSaveOfflineSlot={handleSaveOfflineSlot}
              onLoadOfflineSlot={handleLoadOfflineSlot}
              onDeleteOfflineSlot={handleDeleteOfflineSlot}
              onChangeThemeMode={setThemeMode}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleSignOut={handleGoogleSignOut}
              onManualCloudSave={handleManualCloudSave}
              onManualCloudLoad={handleManualCloudLoad}
              onChangeCurrency={(currency) => {
                setCareer({ ...career, currency });
                showToast(`Mata uang diubah ke ${currency}`);
              }}
              onExportSave={handleExportSave}
              onResetCareer={() => setPhase('manager_setup')}
              onBack={handleTabBack}
            />
          )}
        </main>
      </div>

      {/* Mobile Full Menu Sheet (3x4 Grid — Zero Sideways Scrolling!) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/60 flex items-end"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Semua Menu Manager"
          data-testid="mobile-menu-sheet"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[var(--pxf-surface-solid)] border-t-2 border-emerald-500/50 rounded-t-2xl p-3 pb-18 shadow-2xl space-y-2.5"
          >
            <div className="relative flex items-center justify-center px-1 py-0.5">
              <span className="text-xs font-bold text-[var(--pxf-text)] text-center">Semua Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup Menu"
                className="absolute right-1 p-1.5 rounded-lg pxf-card-alt border cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`py-2.5 px-1 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                      isActive
                        ? `${item.activeBg} border-transparent`
                        : item.tileBg
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.iconColor}`} />
                    <span className="truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (4 Primary Tabs with Kalender Centered + Menu) */}
      <nav
        aria-label="Navigasi Bawah"
        data-testid="mobile-bottom-nav"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--pxf-surface)] backdrop-blur-md border-t border-[var(--pxf-border)] grid grid-cols-5 h-15 px-1 shadow-[0_-6px_20px_-10px_rgba(14,116,144,0.22)]"
      >
        {(
          [
            { id: 'dashboard', label: 'Beranda', icon: Home, activeColor: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'squad', label: 'Skuad', icon: Users, activeColor: 'text-sky-600 dark:text-sky-400' },
            { id: 'calendar', label: 'Kalender', icon: CalendarDays, activeColor: 'text-amber-600 dark:text-amber-400' },
            { id: 'rankings', label: 'Peringkat', icon: Trophy, activeColor: 'text-yellow-600 dark:text-yellow-400' },
          ] as const
        ).map((item) => {
          const isActive = activeTab === item.id && !mobileMenuOpen;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                isActive ? item.activeColor : 'text-[var(--pxf-text-muted)]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          data-testid="mobile-menu-toggle"
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
            mobileMenuOpen ||
            !['dashboard', 'squad', 'calendar', 'rankings'].includes(activeTab)
              ? 'text-violet-600 dark:text-violet-400'
              : 'text-[var(--pxf-text-muted)]'
          }`}
        >
          {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
          <span>Menu</span>
        </button>
      </nav>

      {/* Age-18 Dual Nationality Permanent Lock Modal */}
      {pendingDualPlayer && pendingDualPlayer.secondaryNationality && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pilihan Kewarganegaraan ${pendingDualPlayer.name}`}
        >
          <div className="w-full max-w-lg rounded-2xl pxf-card border-2 border-sky-500/60 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-4">
              <PlayerPixelAvatar
                name={pendingDualPlayer.name}
                kitColor={userClub.primaryColor}
                secondaryColor={userClub.secondaryColor}
                kitPattern={userClub.kitPattern}
                size={56}
                nationality={pendingDualPlayer.nationality}
              />
              <div>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-400 text-[10px] font-bold uppercase whitespace-nowrap">
                  Usia 18 Tahun | Regulasi Paspor FIFA
                </span>
                <h3 className="font-display text-2xl font-bold mt-1">
                  {pendingDualPlayer.name} ({pendingDualPlayer.age} th | OVR {pendingDualPlayer.ovr})
                </h3>
                <p className="text-xs text-[var(--pxf-text-muted)]">
                  Pemain ini menginjak usia dewasa dan wajib mengunci satu kewarganegaraan tim nasional permanen.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  handleResolveDualNationality(pendingDualPlayer.id, pendingDualPlayer.nationality)
                }
                className="p-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CountryBadge nationality={pendingDualPlayer.nationality} size={18} />
                <span>Pilih {pendingDualPlayer.nationality}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleResolveDualNationality(
                    pendingDualPlayer.id,
                    pendingDualPlayer.secondaryNationality!
                  )
                }
                className="p-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CountryBadge nationality={pendingDualPlayer.secondaryNationality} size={18} />
                <span>Pilih {pendingDualPlayer.secondaryNationality}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Retirement Proposal Modal */}
      {pendingRetirement && pendingRetirement.retirementProposal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pengajuan Pensiun ${pendingRetirement.name}`}
        >
          <div className="w-full max-w-lg rounded-2xl pxf-card border-2 border-amber-500/60 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-4">
              <PlayerPixelAvatar
                name={pendingRetirement.name}
                kitColor={userClub.primaryColor}
                secondaryColor={userClub.secondaryColor}
                kitPattern={userClub.kitPattern}
                size={56}
                nationality={pendingRetirement.nationality}
              />
              <div>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase">
                  {pendingRetirement.retirementProposal.kind === 'EARLY'
                    ? 'Wacana Pensiun Dini'
                    : 'Pensiun Akhir Musim'}
                </span>
                <h3 className="font-display text-2xl font-bold text-[var(--pxf-text)] mt-1">
                  {pendingRetirement.name} ({pendingRetirement.age} th | OVR {pendingRetirement.ovr})
                </h3>
              </div>
            </div>

            <div className="p-4 rounded-xl pxf-card-alt border text-xs text-[var(--pxf-text)] italic leading-relaxed">
              &ldquo;{pendingRetirement.retirementProposal.reason}&rdquo;
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => handleRespondRetirement(pendingRetirement.id, 'ACCEPT')}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Terima &amp; Hormati Pensiun
              </button>
              <button
                type="button"
                onClick={() => handleRespondRetirement(pendingRetirement.id, 'PERSUADE')}
                className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
              >
                Bujuk Bertahan 1 Musim Lagi
              </button>
              <button
                type="button"
                onClick={() => handleRespondRetirement(pendingRetirement.id, 'CONSIDER')}
                className="py-2.5 px-3 rounded-xl pxf-card-alt border hover:border-amber-500/50 font-semibold cursor-pointer"
              >
                Pertimbangkan Sambil Cek Akademi
              </button>
              <button
                type="button"
                onClick={() => handleRespondRetirement(pendingRetirement.id, 'REJECT')}
                className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
              >
                Tolak Pensiun (Hormati Kontrak)
              </button>
            </div>
          </div>
        </div>
      )}

      {decisionQueue[decisionIndex] && (
        <TransferDecisionModal
          event={decisionQueue[decisionIndex]}
          queueIndex={decisionIndex}
          queueTotal={decisionQueue.length}
          onClose={() => {
            if (decisionIndex + 1 < decisionQueue.length) {
              setDecisionIndex((idx) => idx + 1);
            } else {
              setDecisionQueue([]);
              setDecisionIndex(0);
            }
          }}
        />
      )}

      {drawQueue.length > 0 && career.competitions[drawQueue[0]] && (
        <CupDrawCeremonyModal
          competition={career.competitions[drawQueue[0]]}
          userClubName={userClub.name}
          userNationality={career.manager.nationality}
          onClose={() => setDrawQueue((q) => q.slice(1))}
        />
      )}

      {drawQueue.length === 0 && awardQueue.length > 0 && (
        <AwardsCeremonyModal
          eventKey={awardQueue[0].eventKey}
          record={awardQueue[0].record}
          leagueName={career.leagues[career.userLeagueKey]?.name || 'Liga'}
          onClose={() => setAwardQueue((q) => q.slice(1))}
        />
      )}

      {skipState.active && (
        <SkipCalendarModal
          mode={skipState.mode}
          currentDateISO={career.currentDateISO}
          daysAdvanced={skipState.daysAdvanced}
          matchesSkipped={skipState.matchesSkipped}
          lastMatch={skipState.lastMatch}
          stopReason={skipState.stopReason}
          onStopSkip={() => {
            stopSkipMatches();
            showToast(`Simulasi dihentikan di ${formatDateID(career.currentDateISO, false)}.`);
          }}
        />
      )}
    </div>
  );
}
