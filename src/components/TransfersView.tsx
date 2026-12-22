import React, { useMemo, useState } from 'react';
import { Clock, FileCheck2, FileX2, XCircle } from 'lucide-react';
import { FREE_AGENT_REASONS } from '../data/realPlayers';
import {
  getNextTransferWindowInfo,
  MANAGER_SELL_REASONS,
} from '../engine/calendarAndFixtures';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import { resolveUserClubContext } from '../engine/staffAndRules';
import {
  compareSortValues,
  nextSortState,
  positionSortRank,
  SortState,
} from '../engine/tableSort';
import {
  CareerState,
  OutgoingTransferBid,
  Player,
  TransferClauses,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID, formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';
import { FootDisplay } from './FootDisplay';
import { CompletedNegotiationDeal, NegotiationRoom25D } from './NegotiationRoom25D';
import { ClubCrest, PlayerPixelAvatar } from './PixelArtwork';
import { PlayerDetailModal } from './PlayerDetailModal';
import { CornerSearchButton, PaginationBar, SortableHeaderButton } from './TableControls';
import { TransferDecisionEvent } from './TransferDecisionModal';

interface TransfersViewProps {
  career: CareerState;
  onCompleteNegotiation: (deal: CompletedNegotiationDeal) => void;
  onSubmitTransferBid?: (deal: CompletedNegotiationDeal) => void;
  onCancelOffer: (player: Player) => void;
  onPrepareOutgoingBids: (
    playerId: string,
    action: 'SELL' | 'LOAN',
    managerReason: string
  ) => { bids: OutgoingTransferBid[]; playerStatement: string };
  onCompleteOutgoingSale: (
    playerId: string,
    buyerClubName: string,
    feeEurM: number,
    isLoan: boolean,
    managerReason: string
  ) => void;
  onDismissPlayer: (playerId: string, managerReason: string) => void;
  onRenewContract: (playerId: string, newWageEurK: number, extraYears: number) => void;
  onShowDecision?: (event: TransferDecisionEvent) => void;
  onBack: () => void;
}

type MarketSortKey = 'pos' | 'name' | 'ovr' | 'pot' | 'fitness' | 'age' | 'value' | 'club';

type OwnedActionTab = 'MENU' | 'RENEW' | 'SELL' | 'LOAN' | 'DISMISS';

interface AnnouncementBanner {
  direction: 'IN' | 'OUT';
  player: Player;
  clubName: string;
  counterpartyClub: string;
  feeEurM: number;
  isLoan: boolean;
  clauses?: TransferClauses;
  windowLabel?: string;
  isPendingBid?: boolean;
  decisionDueDateISO?: string;
}

export const TransfersView: React.FC<TransfersViewProps> = ({
  career,
  onCompleteNegotiation,
  onSubmitTransferBid,
  onCancelOffer,
  onPrepareOutgoingBids,
  onCompleteOutgoingSale,
  onDismissPlayer,
  onRenewContract,
  onShowDecision,
  onBack,
}) => {
  const [search, setSearch] = useState('');
  const [marketSort, setMarketSort] = useState<SortState<MarketSortKey>>({ key: null, dir: 'none' });
  const [marketPage, setMarketPage] = useState(1);
  const [marketPageSize, setMarketPageSize] = useState<PageSizeOption>(10);
  const [ownedSearch, setOwnedSearch] = useState('');
  const [ownedPage, setOwnedPage] = useState(1);
  const [ownedPageSize, setOwnedPageSize] = useState<PageSizeOption>(5);
  const [negotiatingTarget, setNegotiatingTarget] = useState<{
    player: Player;
    clubLabel: string;
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    player: Player;
    clubLabel: string;
  } | null>(null);

  // Owned player multi-step modal state
  const [ownedTarget, setOwnedTarget] = useState<Player | null>(null);
  const [ownedAction, setOwnedAction] = useState<OwnedActionTab>('MENU');
  const [selectedReason, setSelectedReason] = useState<string>(MANAGER_SELL_REASONS[0]);
  const [generatedBids, setGeneratedBids] = useState<OutgoingTransferBid[]>([]);
  const [playerStatement, setPlayerStatement] = useState<string>('');
  const [activeBid, setActiveBid] = useState<OutgoingTransferBid | null>(null);

  // Renew contract inline state
  const [renewWage, setRenewWage] = useState<number>(40);
  const [renewYears, setRenewYears] = useState<number>(3);

  // Transfer announcement modal
  const [announcedDeal, setAnnouncedDeal] = useState<AnnouncementBanner | null>(null);

  const { club: userClub, squad: userSquad } = resolveUserClubContext(career);
  if (!userClub) return null;
  const windowInfo = getNextTransferWindowInfo(career.currentDateISO);
  const parsedYear = Number(career.currentDateISO.slice(0, 4));
  const currentYear = Number.isFinite(parsedYear) && parsedYear >= 2000 ? parsedYear : 2026;
  const pendingUserBids = career.pendingUserBids || [];

  const marketList = useMemo(() => {
    const blockedIds = new Set(userSquad.map((p) => p.id));
    const blockedNames = new Set(userSquad.map((p) => p.name.toLowerCase()));
    career.pendingTransfers.forEach((pt) => {
      blockedIds.add(pt.player.id);
      blockedNames.add(pt.player.name.toLowerCase());
    });
    const seenIds = new Set<string>();

    const externalPlayers: (Player & {
      clubLabel: string;
      leagueLabel: string;
      sourceLeagueKey: string;
      kitPrimary: string;
      kitSecondary: string;
      kitPattern: NonNullable<typeof userClub.kitPattern>;
    })[] = [];

    for (const p of career.transferPool) {
      if (blockedIds.has(p.id) || blockedNames.has(p.name.toLowerCase()) || seenIds.has(p.id)) {
        continue;
      }
      seenIds.add(p.id);
      externalPlayers.push({
        ...p,
        clubLabel: 'Agen Bebas / Pasar Bebas',
        leagueLabel: 'Pasar Bebas',
        sourceLeagueKey: 'POOL',
        kitPrimary: '#0ea5e9',
        kitSecondary: '#f8fafc',
        kitPattern: 'solid',
      });
    }

    for (const league of Object.values(career.leagues)) {
      for (const div of league.divisions) {
        const leagueLabel = `${league.name} | ${div.name}`;
        for (const c of div.clubs) {
          if (c.id === career.userClubId) continue;
          const sq = career.squads[c.id] || [];
          for (const p of sq) {
            if (blockedIds.has(p.id) || blockedNames.has(p.name.toLowerCase()) || seenIds.has(p.id)) {
              continue;
            }
            seenIds.add(p.id);
            externalPlayers.push({
              ...p,
              clubLabel: c.name,
              leagueLabel,
              sourceLeagueKey: league.key,
              kitPrimary: c.primaryColor,
              kitSecondary: c.secondaryColor,
              kitPattern: c.kitPattern || 'solid',
            });
          }
        }
      }
    }

    const q = search.trim().toLowerCase();
    return externalPlayers
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.clubLabel.toLowerCase().includes(q) ||
          p.leagueLabel.toLowerCase().includes(q) ||
          p.pos.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q) ||
          (p.freeAgentReasonLabel || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (!marketSort.key || marketSort.dir === 'none') {
          return b.ovr - a.ovr || b.marketValueEurM - a.marketValueEurM;
        }
        let cmp = 0;
        switch (marketSort.key) {
          case 'pos':
            cmp = compareSortValues(positionSortRank(a.pos), positionSortRank(b.pos), marketSort.dir);
            break;
          case 'name':
            cmp = compareSortValues(a.name, b.name, marketSort.dir);
            break;
          case 'ovr':
            cmp = compareSortValues(a.ovr, b.ovr, marketSort.dir);
            break;
          case 'pot':
            cmp = compareSortValues(a.potential, b.potential, marketSort.dir);
            break;
          case 'fitness':
            cmp = compareSortValues(a.fitness, b.fitness, marketSort.dir);
            break;
          case 'age':
            cmp = compareSortValues(a.age, b.age, marketSort.dir);
            break;
          case 'value':
            cmp = compareSortValues(a.marketValueEurM, b.marketValueEurM, marketSort.dir);
            break;
          case 'club':
            cmp = compareSortValues(a.clubLabel, b.clubLabel, marketSort.dir);
            break;
        }
        return cmp !== 0 ? cmp : b.ovr - a.ovr || b.marketValueEurM - a.marketValueEurM;
      });
  }, [
    career.transferPool,
    career.leagues,
    career.squads,
    career.userClubId,
    career.pendingTransfers,
    userSquad,
    search,
    marketSort,
  ]);

  const marketMeta = getPaginationMeta(marketList.length, marketPage, marketPageSize);
  const pagedMarketList = marketList.slice(marketMeta.startIdx, marketMeta.endIdx);

  const filteredOwnedSquad = useMemo(() => {
    const q = ownedSearch.trim().toLowerCase();
    if (!q) return userSquad;
    return userSquad.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.pos.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        String(p.shirtNumber || '').includes(q)
    );
  }, [userSquad, ownedSearch]);

  const ownedMeta = getPaginationMeta(filteredOwnedSquad.length, ownedPage, ownedPageSize);
  const pagedOwnedSquad = filteredOwnedSquad.slice(ownedMeta.startIdx, ownedMeta.endIdx);

  const openOwnedModal = (p: Player) => {
    soundEngine.playClick();
    setOwnedTarget(p);
    setOwnedAction('MENU');
    setSelectedReason(MANAGER_SELL_REASONS[0]);
    setGeneratedBids(career.outgoingBids?.[p.id] || []);
    setPlayerStatement('');
    setActiveBid(null);
    setRenewWage(Math.max(5, Math.round(p.wageEurK * 1.1)));
    setRenewYears(3);
  };

  const closeOwnedModal = () => {
    setOwnedTarget(null);
    setActiveBid(null);
    setGeneratedBids([]);
    setPlayerStatement('');
  };

  const handleGenerateBids = (action: 'SELL' | 'LOAN') => {
    if (!ownedTarget) return;
    soundEngine.playClick();
    const res = onPrepareOutgoingBids(ownedTarget.id, action, selectedReason);
    setGeneratedBids(res.bids);
    setPlayerStatement(res.playerStatement);
  };

  const handleEnterOutgoingNego = (bid: OutgoingTransferBid) => {
    soundEngine.playClick();
    setActiveBid(bid);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg pxf-card-alt border hover:border-emerald-500/60 text-xs font-semibold text-[var(--pxf-text)] cursor-pointer shrink-0"
            >
              Kembali
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight truncate">
                Bursa Transfer
              </h2>
              <p className="text-[11px] sm:text-xs text-[var(--pxf-text-muted)] truncate">
                <span
                  className={
                    windowInfo.isCurrentlyOpen
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-amber-600 dark:text-amber-400 font-semibold'
                  }
                >
                  {windowInfo.currentWindowLabel}
                </span>{' '}
                | Budget{' '}
                <span className="text-emerald-600 dark:text-emerald-400 font-mono-num font-bold">
                  {formatMoney(userClub.transferBudgetEurM, career.currency)}
                </span>
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <CornerSearchButton
              value={search}
              onChange={(next) => {
                setSearch(next);
                setMarketPage(1);
              }}
              placeholder="Pemain / klub / liga..."
              ariaLabel="Cari pemain transfer"
            />
          </div>
        </div>
      </div>

      {/* Antrean Keputusan Tawaran Masuk (Maks. 2 Hari Kalender) */}
      {pendingUserBids.length > 0 && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-500/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider">
              Tawaran Berjalan ({pendingUserBids.length})
            </h3>
            <span className="text-[11px] text-[var(--pxf-text-muted)]">
              Keputusan otomatis maks. 2 hari.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {pendingUserBids.map((bid) => {
              const isAccepted = bid.status === 'ACCEPTED';
              const isRejected = bid.status === 'REJECTED';
              const isExpired = bid.status === 'EXPIRED';
              const isResolved = isAccepted || isRejected || isExpired;

              const handleOpenDecision = () => {
                if (!isResolved || !onShowDecision) return;
                soundEngine.playClick();
                onShowDecision({
                  id: `bid-replay-${bid.id}`,
                  outcome: isAccepted ? 'ACCEPTED' : isExpired ? 'EXPIRED' : 'REJECTED',
                  playerName: bid.playerName,
                  nationality: bid.playerSnapshot?.nationality,
                  role: bid.playerSnapshot?.role,
                  ovr: bid.playerSnapshot?.ovr,
                  clubName: userClub.name,
                  fromClubName: bid.fromClubName,
                  dealType: bid.type,
                  feeEurM: bid.feeEurM,
                  wageEurK: bid.agreedWageEurK,
                  contractYears: bid.contractYears,
                  reason:
                    bid.rejectionReason ||
                    (isAccepted
                      ? `Tawaran ${bid.type === 'LOAN' ? 'pinjaman' : 'permanen'} disetujui oleh ${bid.fromClubName}.`
                      : isExpired
                      ? 'Bursa transfer tutup sebelum tenggat selesai.'
                      : 'Tawaran ditolak.'),
                  currency: career.currency,
                });
              };

              return (
                <div
                  key={bid.id}
                  onClick={isResolved ? handleOpenDecision : undefined}
                  role={isResolved ? 'button' : undefined}
                  tabIndex={isResolved ? 0 : undefined}
                  onKeyDown={
                    isResolved
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleOpenDecision();
                          }
                        }
                      : undefined
                  }
                  className={`p-3 rounded-xl pxf-card border flex flex-col justify-between gap-2 transition-all ${
                    isAccepted
                      ? 'border-emerald-500/60 bg-emerald-500/8 shadow-sm shadow-emerald-950/30 cursor-pointer hover:border-emerald-400'
                      : isRejected
                      ? 'border-rose-500/60 bg-rose-500/8 shadow-sm shadow-rose-950/30 cursor-pointer hover:border-rose-400'
                      : isExpired
                      ? 'border-amber-500/60 bg-amber-500/8 cursor-pointer hover:border-amber-400'
                      : 'border-[var(--pxf-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          isAccepted
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-500 dark:text-emerald-300'
                            : isRejected
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-500 dark:text-rose-300'
                            : isExpired
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-500 dark:text-amber-300'
                            : 'bg-amber-500/15 border-amber-500/35 text-amber-600 dark:text-amber-300'
                        }`}
                        aria-hidden="true"
                      >
                        {isAccepted ? (
                          <FileCheck2 className="w-4 h-4" />
                        ) : isRejected ? (
                          <FileX2 className="w-4 h-4" />
                        ) : isExpired ? (
                          <XCircle className="w-4 h-4" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--pxf-text)] truncate">{bid.playerName}</p>
                        <p className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                          {bid.fromClubName} | {bid.type === 'LOAN' ? 'Pinjaman' : 'Permanen'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-black text-[10px] tracking-wide shrink-0 ${
                        isAccepted
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                          : isRejected
                          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                          : isExpired
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {isAccepted
                        ? 'SETUJU'
                        : isRejected
                        ? 'DITOLAK'
                        : isExpired
                        ? 'HANGUS'
                        : 'MENUNGGU'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {formatMoney(bid.feeEurM, career.currency)}
                    </span>
                    <span className="text-[var(--pxf-text-muted)]">
                      {isResolved
                        ? isAccepted
                          ? 'Lihat kontrak'
                          : 'Lihat detail'
                        : `Cek: ${formatDateID(bid.decisionDueDateISO, false)}`}
                    </span>
                  </div>
                  {bid.rejectionReason && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-300 leading-snug">
                      {bid.rejectionReason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pending Pre-Window Transfers Banner */}
      {career.pendingTransfers.length > 0 && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 p-4 space-y-2">
          <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
            Daftar Kedatangan Pra-Kontrak ({career.pendingTransfers.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {career.pendingTransfers.map((pt) => (
              <div
                key={pt.id}
                className="p-2.5 rounded-lg pxf-card border flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--pxf-text)] truncate">
                    {pt.player.name}{' '}
                    <span className="text-[10px] text-amber-600 dark:text-amber-400">
                      ({pt.type === 'LOAN' ? 'Pinjaman' : 'Permanen'})
                    </span>
                  </p>
                  <CountryBadge
                    nationality={pt.player.nationality}
                    size={13}
                    className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5"
                  />
                </div>
                <span className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                  Masuk {formatDateID(pt.effectiveDateISO, false)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Market & Owned Squad Actions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-xl pxf-card border overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--pxf-border)] pxf-card-alt space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-[var(--pxf-text)] truncate">
                  Pasar Pemain
                </span>
                <span className="text-[var(--pxf-text-muted)] font-mono-num whitespace-nowrap">
                  {marketList.length.toLocaleString('id-ID')} Pemain
                </span>
              </div>
              <div
                className="inline-flex items-center rounded-lg border border-[var(--pxf-border)] overflow-hidden bg-[var(--pxf-card)] shrink-0"
                role="group"
                aria-label="Jumlah pemain pasar per halaman"
              >
                {([5, 10, 20] as const).map((opt) => {
                  const active = opt === marketPageSize;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setMarketPageSize(opt);
                        setMarketPage(1);
                      }}
                      aria-pressed={active}
                      className={`px-2 py-0.5 text-[10px] font-mono-num font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] hover:bg-sky-500/10'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'pos', label: 'Pos' },
                  { key: 'name', label: 'Nama' },
                  { key: 'ovr', label: 'OVR' },
                  { key: 'pot', label: 'Pot' },
                  { key: 'fitness', label: 'Sta' },
                  { key: 'age', label: 'Usia' },
                  { key: 'value', label: 'Harga' },
                  { key: 'club', label: 'Asal' },
                ] as const
              ).map((col) => (
                <SortableHeaderButton
                  key={col.key}
                  label={col.label}
                  sortKey={col.key}
                  sortState={marketSort}
                  onSort={(k) => {
                    setMarketSort((prev) => nextSortState(prev, k));
                    setMarketPage(1);
                  }}
                />
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--pxf-border)]">
            {pagedMarketList.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[var(--pxf-text-muted)]">
                Tidak ada pemain yang cocok dengan pencarian &ldquo;{search}&rdquo;.
              </div>
            ) : (
              pagedMarketList.map((p) => {
                const hype = career.mediaHypeMap?.[p.id];
                const displayValue = hype
                  ? Math.max(0.2, Math.round(p.marketValueEurM * hype.multiplier * 10) / 10)
                  : p.marketValueEurM;
                const isFreeAgent = p.clubId === 'free-market';
                const reasonInfo = p.freeAgentReason
                  ? FREE_AGENT_REASONS[p.freeAgentReason]
                  : undefined;
                return (
                  <div
                    key={p.id}
                    className="px-4 py-2.5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 text-xs hover:bg-emerald-500/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerPixelAvatar
                        name={p.name}
                        kitColor={p.kitPrimary}
                        secondaryColor={p.kitSecondary}
                        kitPattern={p.kitPattern}
                        size={34}
                        nationality={p.nationality}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-[var(--pxf-text)] truncate">{p.name}</p>
                          <span className="text-sky-600 dark:text-sky-400 font-mono-num font-bold">
                            {p.role}
                          </span>
                          {isFreeAgent && (
                            <span
                              title={p.freeAgentReasonLabel || reasonInfo?.label}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"
                            >
                              {reasonInfo?.badgeText || 'Agen Bebas'}
                            </span>
                          )}
                          {hype && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                              Gorengan Media
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                          <CountryBadge nationality={p.nationality} size={13} />
                          <span className="truncate max-w-[160px]">| {p.clubLabel}</span>
                          {!isFreeAgent && (
                            <span className="hidden sm:inline truncate max-w-[180px] text-[10px] opacity-80">
                              | {p.leagueLabel}
                            </span>
                          )}
                          <span>| {p.age} th</span>
                          <span>|</span>
                          <FootDisplay left={p.leftFoot} right={p.rightFoot} compact />
                        </div>
                        {isFreeAgent && p.freeAgentReasonLabel && (
                          <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5 truncate">
                            Status Bebas: {p.freeAgentReasonLabel}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 sm:gap-3 shrink-0">
                      <div className="text-left md:text-right font-mono-num min-w-[126px]">
                        <p className="font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          OVR {p.ovr}{' '}
                          <span className="text-[10px] text-[var(--pxf-text-muted)]">
                            / POT {p.potential}
                          </span>
                        </p>
                        {isFreeAgent ? (
                          <>
                            <p className="text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                              Transfer: {formatMoney(0, career.currency)} (Gratis)
                            </p>
                            <p className="text-[10px] text-[var(--pxf-text-muted)] whitespace-nowrap">
                              Valuasi: {formatMoney(displayValue, career.currency)}
                            </p>
                          </>
                        ) : (
                          <p className="text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                            {formatMoney(displayValue, career.currency)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ player: p, clubLabel: p.clubLabel })}
                          className="px-2.5 py-1.5 rounded-lg pxf-card-alt border hover:border-sky-500/60 text-[var(--pxf-text)] font-semibold cursor-pointer"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setNegotiatingTarget({ player: p, clubLabel: p.clubLabel });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer shadow-sm"
                        >
                          Negosiasi
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <PaginationBar
            page={marketMeta.safePage}
            totalItems={marketList.length}
            pageSize={marketPageSize}
            onPageChange={setMarketPage}
            onPageSizeChange={(size) => {
              setMarketPageSize(size);
              setMarketPage(1);
            }}
            ariaLabel="Navigasi halaman pasar pemain"
          />
        </div>

        {/* Owned Squad Management (Click Player -> Perpanjang / Jual / Pinjamkan / Pecat) */}
        <div className="lg:col-span-4 rounded-xl pxf-card border overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--pxf-border)] pxf-card-alt text-xs font-bold text-[var(--pxf-text)] flex items-center justify-between gap-2">
            <span className="truncate">Kelola Skuad ({filteredOwnedSquad.length})</span>
            <CornerSearchButton
              value={ownedSearch}
              onChange={(next) => {
                setOwnedSearch(next);
                setOwnedPage(1);
              }}
              placeholder="Cari skuad..."
              ariaLabel="Cari pemain skuad"
            />
          </div>
          <div className="divide-y divide-[var(--pxf-border)]">
            {pagedOwnedSquad.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--pxf-text-muted)]">
                Pemain skuad tidak ditemukan.
              </div>
            ) : (
              pagedOwnedSquad.map((p) => {
                const yearsLeft = p.contractUntil - currentYear;
                const expiringSoon = yearsLeft <= 1 && !p.isLoan;
                return (
                  <div
                    key={p.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-emerald-500/5 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <p className="font-semibold text-[var(--pxf-text)] truncate text-[12px]">
                          #{p.shirtNumber || '--'} {p.name}
                        </p>
                        {p.isLoan && (
                          <span className="text-[9px] text-sky-600 dark:text-sky-400 font-semibold">
                            (Pinj.)
                          </span>
                        )}
                        {expiringSoon && (
                          <span className="px-1 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                            ≤1 Thn
                          </span>
                        )}
                        {p.bosmanPreContract && (
                          <span className="px-1 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-[9px] font-bold">
                            Bosman → {p.bosmanPreContract.clubName}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--pxf-text-muted)] font-mono-num mt-0.5">
                        <CountryBadge nationality={p.nationality} size={11} className="font-sans" />
                        <span>| {p.role}</span>
                        <span>| OVR {p.ovr}</span>
                        <span>| {p.contractUntil}</span>
                        <span>| {formatMoney(p.marketValueEurM, career.currency)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openOwnedModal(p)}
                      className="px-2 py-1 rounded-lg pxf-card-alt border hover:bg-emerald-600 hover:text-white hover:border-emerald-500 text-[var(--pxf-text)] text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Opsi
                    </button>
                  </div>
                );
              })
            )}
          </div>
          <PaginationBar
            compact
            page={ownedMeta.safePage}
            totalItems={filteredOwnedSquad.length}
            pageSize={ownedPageSize}
            onPageChange={setOwnedPage}
            onPageSizeChange={(size) => {
              setOwnedPageSize(size);
              setOwnedPage(1);
            }}
            ariaLabel="Navigasi halaman kelola skuad"
          />
        </div>
      </div>

      {/* Owned Player Multi-Stage Action & Outgoing Negotiation Modal */}
      {ownedTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Opsi Pemain ${ownedTarget.name}`}
        >
          <div className="w-full max-w-2xl rounded-2xl pxf-card border overflow-hidden max-h-[90vh] flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-[var(--pxf-border)] pxf-card-alt flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[var(--pxf-text)]">
                  {ownedTarget.name} | {ownedTarget.role} (OVR {ownedTarget.ovr})
                </h3>
                <p className="text-xs text-[var(--pxf-text-muted)]">
                  Valuasi {formatMoney(ownedTarget.marketValueEurM, career.currency)} | Kontrak s/d{' '}
                  {ownedTarget.contractUntil} | Gaji{' '}
                  {formatWeeklyWage(ownedTarget.wageEurK, career.currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeOwnedModal}
                className="px-3 py-1.5 rounded-lg pxf-card border hover:border-emerald-500/60 text-xs font-semibold text-[var(--pxf-text)] cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Step 1: Choose Action */}
              {ownedAction === 'MENU' && (
                <div className="space-y-3">
                  <p className="text-[var(--pxf-text-muted)]">
                    Pilih keputusan manajemen untuk <strong className="text-[var(--pxf-text)]">{ownedTarget.name}</strong>:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setOwnedAction('RENEW')}
                      className="p-4 rounded-xl pxf-card-alt border hover:border-emerald-500 text-left cursor-pointer transition-colors"
                    >
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                        Perpanjang Kontrak
                      </p>
                      <p className="text-[var(--pxf-text-muted)] mt-1">
                        Negosiasikan kenaikan gaji &amp; durasi kontrak baru.
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={userSquad.length <= 14 || Boolean(ownedTarget.isLoan)}
                      onClick={() => {
                        setOwnedAction('SELL');
                        setGeneratedBids(career.outgoingBids?.[ownedTarget.id] || []);
                        setActiveBid(null);
                      }}
                      className="p-4 rounded-xl pxf-card-alt border hover:border-sky-500 disabled:opacity-40 text-left cursor-pointer transition-colors"
                    >
                      <p className="font-bold text-sky-600 dark:text-sky-400 text-sm">
                        Jual ke Klub Peminat
                      </p>
                      <p className="text-[var(--pxf-text-muted)] mt-1">
                        Pilih alasan, dengarkan pemain &amp; masuk meja negosiasi (Batas 2 Hari).
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={userSquad.length <= 14 || Boolean(ownedTarget.isLoan)}
                      onClick={() => {
                        setOwnedAction('LOAN');
                        setGeneratedBids(career.outgoingBids?.[ownedTarget.id] || []);
                        setActiveBid(null);
                      }}
                      className="p-4 rounded-xl pxf-card-alt border hover:border-amber-500 disabled:opacity-40 text-left cursor-pointer transition-colors"
                    >
                      <p className="font-bold text-amber-600 dark:text-amber-400 text-sm">
                        Pinjamkan Pemain
                      </p>
                      <p className="text-[var(--pxf-text-muted)] mt-1">
                        Cari klub peminjam untuk menambah jam terbang pemain.
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={userSquad.length <= 14}
                      onClick={() => setOwnedAction('DISMISS')}
                      className="p-4 rounded-xl pxf-card-alt border hover:border-rose-500 disabled:opacity-40 text-left cursor-pointer transition-colors"
                    >
                      <p className="font-bold text-rose-600 dark:text-rose-400 text-sm">
                        Pecat / Putus Kontrak
                      </p>
                      <p className="text-[var(--pxf-text-muted)] mt-1">
                        Akhiri kontrak langsung dengan kompensasi pesangon.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2A: Renew Contract */}
              {ownedAction === 'RENEW' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setOwnedAction('MENU')}
                    className="text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] font-semibold cursor-pointer"
                  >
                    Kembali
                  </button>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[var(--pxf-text)] font-semibold mb-1">
                        Gaji Baru (€ Ribu / Minggu)
                      </label>
                      <input
                        type="number"
                        min={2}
                        value={renewWage}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setRenewWage(Number.isFinite(val) ? Math.max(2, val) : 2);
                        }}
                        className="w-full px-3 py-2 rounded-lg pxf-input border font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--pxf-text)] font-semibold mb-1">
                        Tambahan Durasi (Tahun)
                      </label>
                      <select
                        value={renewYears}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setRenewYears(Number.isFinite(val) ? val : 2);
                        }}
                        className="w-full px-3 py-2 rounded-lg pxf-input border"
                      >
                        <option value={1}>+1 Tahun</option>
                        <option value={2}>+2 Tahun</option>
                        <option value={3}>+3 Tahun</option>
                        <option value={4}>+4 Tahun</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playGoalFanfare();
                      onRenewContract(ownedTarget.id, renewWage, renewYears);
                      closeOwnedModal();
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-sm"
                  >
                    Tanda Tangani Perpanjangan Kontrak
                  </button>
                </div>
              )}

              {/* Step 2B: Dismiss Player */}
              {ownedAction === 'DISMISS' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setOwnedAction('MENU')}
                    className="text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] font-semibold cursor-pointer"
                  >
                    Kembali
                  </button>
                  <div>
                    <p className="font-semibold text-[var(--pxf-text)] mb-2">
                      Pilih Alasan Pemutusan Kontrak (1 dari 5 Statement Manager):
                    </p>
                    <div className="space-y-2">
                      {MANAGER_SELL_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSelectedReason(r)}
                          className={`w-full text-left px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                            selectedReason === r
                              ? 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-200 font-semibold'
                              : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-rose-500/50'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onDismissPlayer(ownedTarget.id, selectedReason);
                      closeOwnedModal();
                    }}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer shadow-sm"
                  >
                    Konfirmasi Pecat &amp; Bayar Pesangon (
                    {formatMoney(Math.max(0.1, (ownedTarget.wageEurK * 14) / 1000), career.currency)})
                  </button>
                </div>
              )}

              {/* Step 2C: Sell or Loan Out with Statement + Interested Club Bids + Negotiation */}
              {(ownedAction === 'SELL' || ownedAction === 'LOAN') && !activeBid && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setOwnedAction('MENU')}
                    className="text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] font-semibold cursor-pointer"
                  >
                    Kembali
                  </button>

                  <div>
                    <p className="font-semibold text-[var(--pxf-text)] mb-2">
                      1. Pilih Statement Alasan Manager ({ownedAction === 'LOAN' ? 'Pinjamkan' : 'Jual'}):
                    </p>
                    <div className="space-y-1.5">
                      {MANAGER_SELL_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSelectedReason(r)}
                          className={`w-full text-left px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                            selectedReason === r
                              ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-200 font-semibold'
                              : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGenerateBids(ownedAction)}
                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer shadow-sm"
                  >
                    Umumkan ke Bursa &amp; Cari Klub Peminat →
                  </button>

                  {playerStatement && (
                    <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/35 space-y-1">
                      <p className="text-[11px] font-bold text-sky-700 dark:text-sky-400 uppercase">
                        Statement {ownedTarget.name}:
                      </p>
                      <p className="text-[var(--pxf-text)] italic">{playerStatement}</p>
                    </div>
                  )}

                  {generatedBids.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-semibold text-[var(--pxf-text)]">
                        2. Tawaran Klub Peminat (Batas Keputusan 2 Hari Kalender):
                      </p>
                      {generatedBids.map((bid) => {
                        const closed = bid.status && bid.status !== 'PENDING';
                        return (
                          <div
                            key={bid.id}
                            className="p-3 rounded-xl pxf-card-alt border flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-[var(--pxf-text)]">{bid.clubName}</p>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    !bid.status || bid.status === 'PENDING'
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                      : bid.status === 'ACCEPTED'
                                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                  }`}
                                >
                                  {bid.status || 'PENDING'}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                                Tawaran Awal ({bid.isLoan ? 'Pinjaman' : 'Permanen'}):{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400 font-mono-num">
                                  {formatMoney(bid.feeEurM, career.currency)}
                                </strong>{' '}
                                | Berlaku s/d {formatDateID(bid.expiresDateISO, false)}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={Boolean(closed)}
                              onClick={() => handleEnterOutgoingNego(bid)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold shrink-0 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {closed ? 'Tawaran Berakhir' : 'Masuk Negosiasi'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3 opens animated 2.5D Boardroom NegotiationRoom25D below */}
              {(ownedAction === 'SELL' || ownedAction === 'LOAN') && activeBid && (
                <div className="text-center py-6 text-[var(--pxf-text-muted)]">
                  Ruang negosiasi 2.5D sedang dibuka bersama {activeBid.clubName}...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2.5D Animated Negotiation Room for Outgoing Sell / Loan-Out */}
      {ownedTarget && (ownedAction === 'SELL' || ownedAction === 'LOAN') && activeBid && (
        <NegotiationRoom25D
          career={career}
          player={ownedTarget}
          fromClubName={userClub.name}
          counterpartyClubName={activeBid.clubName}
          initialFeeEurM={activeBid.feeEurM}
          mode={activeBid.isLoan ? 'LOAN_OUT' : 'SELL'}
          clubBudgetEurM={userClub.transferBudgetEurM}
          clubName={userClub.name}
          clubReputation={userClub.reputation}
          clubPrimaryColor={userClub.primaryColor}
          onCompleteDeal={() => {}}
          onCompleteOutgoingDeal={(finalFeeEurM, clauses) => {
            onCompleteOutgoingSale(
              ownedTarget.id,
              activeBid.clubName,
              finalFeeEurM,
              activeBid.isLoan,
              selectedReason
            );
            setAnnouncedDeal({
              direction: 'OUT',
              player: ownedTarget,
              clubName: activeBid.clubName,
              counterpartyClub: userClub.name,
              feeEurM: finalFeeEurM,
              isLoan: activeBid.isLoan,
              clauses,
            });
            closeOwnedModal();
          }}
          onCancelOffer={(p) => {
            onCancelOffer(p);
            closeOwnedModal();
          }}
          onClose={() => setActiveBid(null)}
        />
      )}

      {/* Animated Negotiation Room (Incoming Transfers) */}
      {negotiatingTarget && (
        <NegotiationRoom25D
          career={career}
          player={negotiatingTarget.player}
          fromClubName={negotiatingTarget.clubLabel}
          clubBudgetEurM={userClub.transferBudgetEurM}
          clubName={userClub.name}
          clubReputation={userClub.reputation}
          clubPrimaryColor={userClub.primaryColor}
          onCompleteDeal={(deal) => {
            const isClubPlayer = deal.player.clubId !== 'free-market';
            if (isClubPlayer && onSubmitTransferBid) {
              onSubmitTransferBid(deal);
              setNegotiatingTarget(null);
              setAnnouncedDeal({
                direction: 'IN',
                player: deal.player,
                clubName: userClub.name,
                counterpartyClub: deal.fromClubName,
                feeEurM: deal.feeEurM,
                isLoan: deal.type === 'LOAN',
                clauses: deal.clauses,
                windowLabel: deal.windowLabel,
                isPendingBid: true,
              });
            } else {
              onCompleteNegotiation(deal);
              setNegotiatingTarget(null);
              setAnnouncedDeal({
                direction: 'IN',
                player: deal.player,
                clubName: userClub.name,
                counterpartyClub: deal.fromClubName,
                feeEurM: deal.feeEurM,
                isLoan: deal.type === 'LOAN',
                clauses: deal.clauses,
                windowLabel: deal.joinImmediately ? 'Segera Bergabung' : deal.windowLabel,
              });
            }
          }}
          onCancelOffer={(player) => {
            onCancelOffer(player);
            setNegotiatingTarget(null);
          }}
          onClose={() => setNegotiatingTarget(null)}
        />
      )}

      {/* Official Transfer Announcement */}
      {announcedDeal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pengumuman Resmi Transfer"
        >
          <div className="relative w-full max-w-2xl rounded-3xl pxf-card border-2 border-amber-400 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="inline-block px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs tracking-widest uppercase">
              {announcedDeal.isPendingBid
                ? 'PENGAJUAN TAWARAN RESMI | BATAS KEPUTUSAN 2 HARI'
                : 'BREAKING | PENGUMUMAN RESMI BURSA TRANSFER'}
            </div>

            <div className="flex items-center justify-center gap-6 py-2">
              <ClubCrest
                name={userClub.name}
                primaryColor={userClub.primaryColor}
                secondaryColor={userClub.secondaryColor}
                size={68}
              />
              <div className="scale-125">
                <PlayerPixelAvatar
                  name={announcedDeal.player.name}
                  kitColor={userClub.primaryColor}
                  secondaryColor={userClub.secondaryColor}
                  kitPattern={userClub.kitPattern}
                  size={68}
                  nationality={announcedDeal.player.nationality}
                />
              </div>
            </div>

            <div>
              <h2 className="font-display text-3xl sm:text-5xl font-black text-[var(--pxf-text)] tracking-tight uppercase">
                {announcedDeal.isPendingBid
                  ? `TAWARAN DIKIRIM: ${announcedDeal.player.name}`
                  : announcedDeal.direction === 'IN'
                  ? `SELAMAT DATANG, ${announcedDeal.player.name}!`
                  : `RESMI HIJRAH: ${announcedDeal.player.name}!`}
              </h2>
              <p className="text-sm sm:text-base text-emerald-600 dark:text-emerald-300 font-bold mt-2">
                {announcedDeal.isPendingBid
                  ? `Tawaran untuk ${announcedDeal.player.name} telah dikirim ke ${announcedDeal.counterpartyClub}. Jawaban resmi klub akan diputuskan dalam 2 hari kalender.`
                  : announcedDeal.direction === 'IN'
                  ? `${announcedDeal.player.name} resmi memperkuat ${announcedDeal.clubName} dari ${announcedDeal.counterpartyClub}`
                  : `${announcedDeal.player.name} resmi pindah ke ${announcedDeal.clubName} meninggalkan ${announcedDeal.counterpartyClub}`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs pxf-card-alt p-4 rounded-2xl border border-amber-400/40 font-mono-num">
              <div>
                <span className="text-[var(--pxf-text-muted)] block">Status</span>
                <strong className="text-amber-600 dark:text-amber-300 text-sm">
                  {announcedDeal.isPendingBid
                    ? 'MENUNGGU 2 HARI'
                    : announcedDeal.isLoan
                    ? 'PINJAMAN'
                    : 'PERMANEN'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--pxf-text-muted)] block">Nilai Kesepakatan</span>
                <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                  {formatMoney(announcedDeal.feeEurM, career.currency)}
                </strong>
              </div>
              <div>
                <span className="text-[var(--pxf-text-muted)] block">OVR / POT</span>
                <strong className="text-[var(--pxf-text)] text-sm">
                  {announcedDeal.player.ovr} / {announcedDeal.player.potential}
                </strong>
              </div>
            </div>

            {announcedDeal.clauses && (
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Klausul Aktif:{' '}
                {[
                  announcedDeal.clauses.buyBackEurM
                    ? `Buy-Back €${announcedDeal.clauses.buyBackEurM}M`
                    : null,
                  announcedDeal.clauses.sellOnPct
                    ? `Sell-On ${announcedDeal.clauses.sellOnPct}%`
                    : null,
                  announcedDeal.clauses.releaseClauseEurM
                    ? `Klausul Lepas €${announcedDeal.clauses.releaseClauseEurM}M`
                    : null,
                  announcedDeal.clauses.goalBonusEurK
                    ? `Bonus Gol €${announcedDeal.clauses.goalBonusEurK}K`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' | ') || 'Standar Resmi'}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setAnnouncedDeal(null);
              }}
              className="px-7 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer shadow-lg"
            >
              Lanjutkan
            </button>
          </div>
        </div>
      )}

      {/* Player Market Value Detail Modal */}
      {detailTarget && (
        <PlayerDetailModal
          player={detailTarget.player}
          clubName={detailTarget.clubLabel}
          clubColor="#0ea5e9"
          clubReputation={userClub.reputation}
          currency={career.currency}
          trainingFocus={career.trainingFocus}
          currentYear={currentYear}
          onClose={() => setDetailTarget(null)}
        />
      )}
    </div>
  );
};
