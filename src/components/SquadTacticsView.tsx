import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Move, Save, X } from 'lucide-react';
import { getClubAverageOvr, hasOfficialCompetitionStarted } from '../engine/calendarAndFixtures';
import {
  computePairChemistry,
  computePlayerChemistryBreakdown,
  getTeamAverageChemistry,
} from '../engine/chemistry';
import { getEffectiveOvrForSlot, getSlotsForFormation, PRESET_FORMATIONS } from '../engine/formations';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import { getShortDisplayName } from '../utils/playerDisplayName';
import { resolveUserClubContext } from '../engine/staffAndRules';
import {
  compareSortValues,
  nextSortState,
  positionSortRank,
  SortState,
} from '../engine/tableSort';
import {
  CareerState,
  FormationId,
  FormationSlot,
  PassingStyle,
  Player,
  TacticalInstructions,
  TacticalMentality,
  TeamDuties,
  TrainingFocus,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';
import { FootDisplay } from './FootDisplay';
import { PlayerPixelAvatar } from './PixelArtwork';
import { PlayerDetailModal } from './PlayerDetailModal';
import {
  CornerSearchButton,
  PaginationBar,
  SortableHeaderButton,
  SortableTh,
} from './TableControls';

interface SquadTacticsViewProps {
  career: CareerState;
  onChangeFormation: (formation: FormationId) => void;
  onUpdateCustomSlots: (slots: FormationSlot[]) => void;
  onUpdateDuties: (duties: TeamDuties) => void;
  onChangeTactics: (mentality: TacticalMentality, passing: PassingStyle) => void;
  onUpdateTacticalInstructions: (instructions: TacticalInstructions) => void;
  onChangeTraining: (focus: TrainingFocus) => void;
  onSwapPlayers: (playerIdA: string, playerIdB: string) => void;
  onMovePitchPlayerToBench?: (playerId: string) => void;
  onAutoPickLineup: () => void;
  onRenewContract: (playerId: string, newWageEurK: number, extraYears: number) => void;
  onUpdateShirtNumber: (playerId: string, newNumber: number, scope: 'CLUB' | 'NATIONAL') => void;
  onDemoteToAcademy?: (playerId: string) => void;
  onBack: () => void;
}

type SquadSortKey = 'pos' | 'name' | 'foot' | 'fitness' | 'ovr' | 'wage' | 'value' | 'status';

export const SquadTacticsView: React.FC<SquadTacticsViewProps> = ({
  career,
  onChangeFormation,
  onUpdateCustomSlots,
  onUpdateDuties,
  onChangeTactics,
  onUpdateTacticalInstructions,
  onSwapPlayers,
  onMovePitchPlayerToBench,
  onAutoPickLineup,
  onRenewContract,
  onUpdateShirtNumber,
  onDemoteToAcademy,
  onBack,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(career.starterIds[0] || null);
  const [detailPlayer, setDetailPlayer] = useState<Player | null>(null);
  const [draggingSlotIdx, setDraggingSlotIdx] = useState<number | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    playerId: string;
    label: string;
    role: string;
    x: number;
    y: number;
    overBench: boolean;
    hoverSlotIdx: number | null;
    hoverBenchId: string | null;
  } | null>(null);
  const [showJerseyEditor, setShowJerseyEditor] = useState(false);
  const [isEditingPositions, setIsEditingPositions] = useState(false);
  const [draftSlots, setDraftSlots] = useState<FormationSlot[] | null>(null);

  // Squad search, 3-state header sort & pagination states
  const [searchQuery, setSearchQuery] = useState('');
  const [squadSort, setSquadSort] = useState<SortState<SquadSortKey>>({ key: null, dir: 'none' });
  const [squadPage, setSquadPage] = useState(1);
  const [squadPageSize, setSquadPageSize] = useState<PageSizeOption>(5);

  // Combined swipeable 2-page card states
  const [benchPage, setBenchPage] = useState<0 | 1>(0); // 0: Cadangan, 1: Pelapis
  const [tacticsPage, setTacticsPage] = useState<0 | 1>(0); // 0: Instruksi Taktik, 1: Kapten & Bola Mati
  const benchSwipeStartX = useRef<number | null>(null);
  const tacticsSwipeStartX = useRef<number | null>(null);

  const pitchRef = useRef<HTMLDivElement | null>(null);
  const benchDropRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    slotIdx: number;
    playerId: string;
    label: string;
    role: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const { league, div, club, squad } = resolveUserClubContext(career);
  const starters = useMemo(
    () =>
      career.starterIds
        .map((id) => squad.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [career.starterIds, squad]
  );
  const bench = useMemo(
    () =>
      career.benchIds
        .map((id) => squad.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [career.benchIds, squad]
  );
  const reserves = useMemo(() => {
    const starterSet = new Set(career.starterIds);
    const benchSet = new Set(career.benchIds);
    return squad.filter((p) => !starterSet.has(p.id) && !benchSet.has(p.id));
  }, [squad, career.starterIds, career.benchIds]);

  const avgOvr = useMemo(
    () =>
      getClubAverageOvr(
        squad,
        career.starterIds,
        career.formation,
        career.customFormationSlots
      ),
    [squad, career.starterIds, career.formation, career.customFormationSlots]
  );
  const baseSlots = useMemo(
    () => getSlotsForFormation(career.formation, career.customFormationSlots),
    [career.formation, career.customFormationSlots]
  );
  const slots = isEditingPositions && draftSlots ? draftSlots : baseSlots;
  const teamChemAvg = useMemo(
    () => getTeamAverageChemistry(career, squad, slots),
    [career, squad, slots]
  );
  const currentYear = Number(career.currentDateISO.slice(0, 4));
  const competitionStarted = useMemo(
    () => hasOfficialCompetitionStarted(career),
    [career]
  );
  if (!league || !div || !club) return null;
  const instructions = career.tacticalInstructions || {
    inPossession: 'Lebarkan Serangan',
    inTransition: 'Counter-Press Cepat',
    outOfPossession: 'Blok Menengah Seimbang',
    familiarity: 78,
  };

  const handlePlayerSwapOrSelect = (id: string) => {
    setInspectedId(id);
    if (!selectedId) {
      setSelectedId(id);
      soundEngine.playClick();
      return;
    }
    if (selectedId === id) {
      setSelectedId(null);
      return;
    }
    onSwapPlayers(selectedId, id);
    setSelectedId(null);
    soundEngine.playClick();
  };

  const detectDragTarget = (clientX: number, clientY: number, dragSlotIdx: number) => {
    let overBench = false;
    let hoverBenchId: string | null = null;
    let hoverSlotIdx: number | null = null;

    if (benchDropRef.current) {
      const bRect = benchDropRef.current.getBoundingClientRect();
      if (
        clientX >= bRect.left &&
        clientX <= bRect.right &&
        clientY >= bRect.top &&
        clientY <= bRect.bottom
      ) {
        overBench = true;
        const cards = benchDropRef.current.querySelectorAll<HTMLElement>('[data-bench-player-id]');
        cards.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            hoverBenchId = el.dataset.benchPlayerId || null;
          }
        });
      }
    }

    if (!overBench && pitchRef.current) {
      const pRect = pitchRef.current.getBoundingClientRect();
      const insidePitch =
        clientX >= pRect.left &&
        clientX <= pRect.right &&
        clientY >= pRect.top &&
        clientY <= pRect.bottom;
      if (insidePitch) {
        const pxPct = ((clientX - pRect.left) / pRect.width) * 100;
        const pyPct = ((clientY - pRect.top) / pRect.height) * 100;
        let closestDist = 11.5;
        slots.forEach((s, idx) => {
          if (idx === dragSlotIdx) return;
          const d = Math.hypot(pxPct - s.x, pyPct - s.y);
          if (d < closestDist) {
            closestDist = d;
            hoverSlotIdx = idx;
          }
        });
      }
    }

    return { overBench, hoverBenchId, hoverSlotIdx };
  };

  const handleTokenPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    slotIdx: number,
    player: Player
  ) => {
    e.stopPropagation();
    // Only capture pointer & start dragging when Edit Posisi mode is active
    if (!isEditingPositions) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      slotIdx,
      playerId: player.id,
      label: getShortDisplayName(player.name, player.nationality),
      role: slots[slotIdx]?.roleLabel || player.role,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const handleTokenPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isEditingPositions) return;
    const drag = dragStateRef.current;
    if (!drag || !pitchRef.current) return;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist < 6 && !drag.moved) return;

    drag.moved = true;
    if (draggingSlotIdx !== drag.slotIdx) {
      setDraggingSlotIdx(drag.slotIdx);
    }

    const { overBench, hoverBenchId, hoverSlotIdx } = detectDragTarget(
      e.clientX,
      e.clientY,
      drag.slotIdx
    );

    setDragGhost({
      playerId: drag.playerId,
      label: drag.label,
      role: drag.role,
      x: e.clientX,
      y: e.clientY,
      overBench,
      hoverSlotIdx,
      hoverBenchId,
    });

    // Reposition non-GK slot smoothly inside draftSlots while editing positions
    const rect = pitchRef.current.getBoundingClientRect();
    const insidePitch =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (insidePitch && !overBench && hoverSlotIdx === null && drag.slotIdx !== 0) {
      const x = Math.round(Math.max(9, Math.min(91, ((e.clientX - rect.left) / rect.width) * 100)));
      const y = Math.round(Math.max(9, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100)));
      setDraftSlots((prev) => {
        const current = prev || baseSlots;
        const target = current[drag.slotIdx];
        if (target && target.x === x && target.y === y) return current;
        return current.map((s, idx) => (idx === drag.slotIdx ? { ...s, x, y } : s));
      });
    }
  };

  const handleTokenPointerUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    playerId: string
  ) => {
    if (!isEditingPositions) {
      // Normal click-to-swap / select mode — does not block page scrolling
      handlePlayerSwapOrSelect(playerId);
      return;
    }
    const drag = dragStateRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setDraggingSlotIdx(null);
    setDragGhost(null);

    if (drag && drag.moved) {
      const { overBench, hoverBenchId, hoverSlotIdx } = detectDragTarget(
        e.clientX,
        e.clientY,
        drag.slotIdx
      );
      if (hoverBenchId) {
        onSwapPlayers(playerId, hoverBenchId);
      } else if (overBench) {
        if (onMovePitchPlayerToBench) {
          onMovePitchPlayerToBench(playerId);
        } else if (bench[0]) {
          onSwapPlayers(playerId, bench[0].id);
        }
      } else if (hoverSlotIdx !== null && starters[hoverSlotIdx]) {
        onSwapPlayers(playerId, starters[hoverSlotIdx].id);
      }
      soundEngine.playClick();
      setSelectedId(null);
      return;
    }
    handlePlayerSwapOrSelect(playerId);
  };

  const handleEnterEditPositions = () => {
    soundEngine.playClick();
    setDraftSlots(baseSlots.map((s) => ({ ...s })));
    setIsEditingPositions(true);
    setSelectedId(null);
  };

  const handleSaveEditPositions = () => {
    soundEngine.playClick();
    if (draftSlots) {
      const changed = draftSlots.some((s, idx) => {
        const b = baseSlots[idx];
        return !b || Math.abs(s.x - b.x) > 0.25 || Math.abs(s.y - b.y) > 0.25 || s.roleLabel !== b.roleLabel;
      });
      if (changed) {
        onUpdateCustomSlots(draftSlots);
      }
    }
    setIsEditingPositions(false);
    setDraftSlots(null);
    setDraggingSlotIdx(null);
    setDragGhost(null);
  };

  const handleCancelEditPositions = () => {
    soundEngine.playClick();
    setIsEditingPositions(false);
    setDraftSlots(null);
    setDraggingSlotIdx(null);
    setDragGhost(null);
  };

  const getDutyBadges = (playerId: string) => {
    const badges: { label: string; cls: string }[] = [];
    if (career.duties.captainId === playerId) badges.push({ label: 'C', cls: 'bg-amber-500 text-slate-950' });
    if (career.duties.penaltyId === playerId) badges.push({ label: 'P', cls: 'bg-rose-500 text-white' });
    if (career.duties.freeKickId === playerId) badges.push({ label: 'FK', cls: 'bg-sky-500 text-white' });
    if (career.duties.cornerId === playerId) badges.push({ label: 'CK', cls: 'bg-violet-500 text-white' });
    return badges;
  };

  const chemistryLinks = useMemo(() => {
    const pairs: { i: number; j: number; strength: 'KUAT' | 'SEDANG' | 'ADAPTASI'; score: number }[] = [];
    for (let i = 1; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const dx = slots[i].x - slots[j].x;
        const dy = slots[i].y - slots[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 34 && pairs.length < 14 && starters[i] && starters[j]) {
          const link = computePairChemistry(starters[i], starters[j]);
          pairs.push({ i, j, strength: link.strength, score: link.score });
        }
      }
    }
    return pairs;
  }, [slots, starters]);

  const filteredAndSortedSquad = useMemo(() => {
    const list = squad.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.pos.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const getOrderRank = (p: Player) => {
      const stIdx = career.starterIds.indexOf(p.id);
      if (stIdx !== -1) return stIdx;
      const bIdx = career.benchIds.indexOf(p.id);
      if (bIdx !== -1) return 20 + bIdx;
      return 50;
    };

    const getStatusScore = (p: Player) => {
      if (career.starterIds.includes(p.id)) return 3;
      if (career.benchIds.includes(p.id)) return 2;
      return 1;
    };

    return [...list].sort((a, b) => {
      if (!squadSort.key || squadSort.dir === 'none') {
        return getOrderRank(a) - getOrderRank(b) || b.ovr - a.ovr;
      }
      let cmp = 0;
      switch (squadSort.key) {
        case 'pos':
          cmp = compareSortValues(positionSortRank(a.pos), positionSortRank(b.pos), squadSort.dir);
          break;
        case 'name':
          cmp = compareSortValues(a.name, b.name, squadSort.dir);
          break;
        case 'foot':
          cmp = compareSortValues(
            (a.leftFoot ?? 3) + (a.rightFoot ?? 3),
            (b.leftFoot ?? 3) + (b.rightFoot ?? 3),
            squadSort.dir
          );
          break;
        case 'fitness':
          cmp = compareSortValues(a.fitness, b.fitness, squadSort.dir);
          break;
        case 'ovr':
          cmp = compareSortValues(a.ovr, b.ovr, squadSort.dir);
          break;
        case 'wage':
          cmp = compareSortValues(a.wageEurK, b.wageEurK, squadSort.dir);
          break;
        case 'value':
          cmp = compareSortValues(a.marketValueEurM, b.marketValueEurM, squadSort.dir);
          break;
        case 'status':
          cmp = compareSortValues(getStatusScore(a), getStatusScore(b), squadSort.dir);
          break;
      }
      return cmp !== 0 ? cmp : getOrderRank(a) - getOrderRank(b) || b.ovr - a.ovr;
    });
  }, [squad, career.starterIds, career.benchIds, searchQuery, squadSort]);

  const squadMeta = getPaginationMeta(filteredAndSortedSquad.length, squadPage, squadPageSize);
  const pagedSquad = filteredAndSortedSquad.slice(squadMeta.startIdx, squadMeta.endIdx);

  const activeSwapPlayer = selectedId ? squad.find((p) => p.id === selectedId) : null;
  const inspectedPlayer =
    squad.find((p) => p.id === (selectedId || inspectedId)) || starters[0] || squad[0];
  const liveDetailPlayer = detailPlayer
    ? squad.find((p) => p.id === detailPlayer.id) || detailPlayer
    : null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl pxf-card border px-2.5 py-2 sm:px-3.5 sm:py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 py-1 rounded-lg pxf-card-alt border hover:border-emerald-500/60 text-[11px] font-semibold text-[var(--pxf-text)] cursor-pointer shrink-0 whitespace-nowrap"
            >
              Kembali
            </button>
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)] leading-tight truncate">
              Skuad &amp; Taktik
            </h2>
          </div>
          <span className="text-[11px] font-mono-num font-semibold text-[var(--pxf-text-muted)]">
            {squad.length} Pemain | OVR {avgOvr}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              data-testid="auto-pick-xi-btn"
              onClick={() => {
                soundEngine.playClick();
                onAutoPickLineup();
                setSelectedId(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold whitespace-nowrap cursor-pointer shadow-xs"
            >
              ⚡ Best XI
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowJerseyEditor((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-lg font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                showJerseyEditor
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                  : 'pxf-card-alt border text-amber-700 dark:text-amber-300 hover:border-amber-500/60'
              }`}
            >
              # Nomor {competitionStarted ? '🔒' : 'Edit'}
            </button>

            <select
              aria-label="Formasi Tim"
              value={career.formation}
              onChange={(e) => onChangeFormation(e.target.value as FormationId)}
              className="px-2 py-1.5 rounded-lg pxf-input border text-[11px] font-medium min-w-0"
            >
              {PRESET_FORMATIONS.map((f) => (
                <option key={f} value={f}>
                  Formasi {f}
                </option>
              ))}
              <option value="CUSTOM">Custom</option>
            </select>

            <select
              aria-label="Mentalitas Tim"
              value={career.mentality}
              onChange={(e) =>
                onChangeTactics(e.target.value as TacticalMentality, career.passingStyle)
              }
              className="px-2 py-1.5 rounded-lg pxf-input border text-[11px] font-medium min-w-0"
            >
              <option value="Bertahan">Bertahan</option>
              <option value="Seimbang">Seimbang</option>
              <option value="Menyerang">Menyerang</option>
              <option value="All-Out Attack">All-Out</option>
            </select>
        </div>
      </div>

      {/* Active Swap Banner */}
      {activeSwapPlayer && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold uppercase text-[10px]">
              Mode Tukar
            </span>
            <span className="text-[var(--pxf-text)]">
              Dipilih: <strong>#{activeSwapPlayer.shirtNumber ?? '-'} {activeSwapPlayer.name}</strong> ({activeSwapPlayer.role} | {activeSwapPlayer.ovr}). Klik pemain lain untuk menukar.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="px-3 py-1.5 rounded-lg pxf-card border text-[var(--pxf-text)] hover:border-amber-500 font-semibold cursor-pointer"
          >
            Batal Pilih
          </button>
        </div>
      )}

      {/* Pre-Season Club Squad Number Manager (National numbers isolated to National Coach view) */}
      {showJerseyEditor && (
        <div className="rounded-xl pxf-card border border-amber-500/45 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[var(--pxf-text)] text-sm">
                Nomor Punggung
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                {competitionStarted
                  ? 'Terkunci selama kompetisi berjalan.'
                  : 'Bebas ubah (1–99) selama pra-musim.'}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded font-mono-num font-bold ${
                competitionStarted
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {competitionStarted ? 'KOMPETISI BERJALAN (NO. KLUB TERKUNCI)' : 'PRA-MUSIM (BEBAS EDIT)'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {squad.map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded-lg pxf-card-alt border flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--pxf-text)] truncate">{p.name}</p>
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">
                    {p.role} | {p.nationality}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                  <label className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                    No. Klub
                    <input
                      type="number"
                      min={1}
                      max={99}
                      disabled={competitionStarted}
                      value={p.shirtNumber ?? 19}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateShirtNumber(p.id, Number.isFinite(val) && val >= 1 ? val : 19, 'CLUB');
                      }}
                      className="ml-1 w-12 px-1 py-0.5 rounded pxf-input border text-center disabled:opacity-45"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pitch + Tactical Instructions + Selected Inspector + Squad Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Drag-and-Drop Tactical Pitch + Instructions + Duties */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl pxf-card border p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[var(--pxf-text)] leading-tight">
                  Starting XI ({career.formation})
                </span>
                <span className="block text-[10px] sm:text-[11px] text-[var(--pxf-text-muted)] mt-0.5 leading-snug">
                  {isEditingPositions
                    ? 'Mode edit aktif | Seret pemain lalu Simpan'
                    : 'Klik pemain untuk tukar'}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <div className="flex items-center gap-2 text-[11px] font-mono-num">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    OVR {avgOvr}
                  </span>
                  <span
                    title="Rata-rata Chemistry Starting XI"
                    className={`font-bold px-1.5 py-0.5 rounded border text-[10px] ${
                      teamChemAvg >= 78
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                        : teamChemAvg >= 58
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40'
                    }`}
                  >
                    Chem {teamChemAvg}%
                  </span>
                </div>
                {career.formation === 'CUSTOM' && !isEditingPositions && (
                  <button
                    type="button"
                    onClick={() => onChangeFormation('4-3-3')}
                    className="text-[10px] text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Reset 4-3-3
                  </button>
                )}
              </div>
            </div>

            <div
              ref={pitchRef}
              data-testid="tactical-pitch"
              className={`relative w-full aspect-[3/4] rounded-xl border-2 overflow-hidden select-none transition-colors ${
                isEditingPositions
                  ? 'touch-none border-amber-400 ring-2 ring-amber-400/35'
                  : 'touch-auto border-emerald-400/35'
              }`}
              style={{
                background:
                  'repeating-linear-gradient(0deg, #14532d 0px, #14532d 32px, #166534 32px, #166534 64px)',
              }}
            >
              {/* Top-right compact Edit Posisi / Simpan button */}
              <div className="absolute top-2 right-2 z-30 flex items-center gap-1">
                {isEditingPositions ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEditPositions}
                      aria-label="Batal edit posisi"
                      className="p-1 rounded-md bg-slate-950/85 hover:bg-slate-900 border border-slate-500/60 text-slate-200 cursor-pointer shadow-sm"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="save-positions-btn"
                      onClick={handleSaveEditPositions}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold shadow-md cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                      <span>Simpan</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="edit-positions-btn"
                    onClick={handleEnterEditPositions}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-950/80 hover:bg-slate-900 border border-white/25 text-white text-[10px] font-semibold backdrop-blur-xs shadow-sm cursor-pointer"
                  >
                    <Move className="w-3 h-3" />
                    <span>Edit Posisi</span>
                  </button>
                )}
              </div>

              {/* Pitch markings */}
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-white/25 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/25 pointer-events-none" />
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-1/2 h-14 border-b border-x border-white/25 pointer-events-none" />
              <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-1/2 h-14 border-t border-x border-white/25 pointer-events-none" />

              {/* Real Chemistry Connection Lines */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
              >
                {chemistryLinks.map(({ i, j, strength }) => {
                  const s1 = slots[i];
                  const s2 = slots[j];
                  if (!s1 || !s2) return null;
                  const strokeColor =
                    strength === 'KUAT'
                      ? '#4ade80'
                      : strength === 'SEDANG'
                      ? '#fbbf24'
                      : '#f87171';
                  const opacity = strength === 'KUAT' ? '0.6' : strength === 'SEDANG' ? '0.45' : '0.35';
                  return (
                    <line
                      key={`${i}-${j}`}
                      x1={s1.x}
                      y1={s1.y}
                      x2={s2.x}
                      y2={s2.y}
                      stroke={strokeColor}
                      strokeOpacity={opacity}
                      strokeWidth={strength === 'KUAT' ? '1.15' : '0.8'}
                      strokeDasharray={strength === 'ADAPTASI' ? '2,2' : undefined}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {starters.map((p, idx) => {
                const slot = slots[idx] || { x: 50, y: 50, roleLabel: p.role };
                const ovrEval = getEffectiveOvrForSlot(p, slot.roleLabel);
                const isSel = selectedId === p.id || draggingSlotIdx === idx;
                const isSwapTarget = dragGhost?.hoverSlotIdx === idx;
                const isSuspended =
                  (p.suspendedMatchesLeft ?? 0) > 0 || (p.cupSuspendedMatchesLeft ?? 0) > 0;
                const badges = getDutyBadges(p.id);
                const staminaColor =
                  p.fitness >= 80 ? 'bg-emerald-400' : p.fitness >= 60 ? 'bg-amber-400' : 'bg-rose-500';
                const ovrTextClass =
                  ovrEval.penalty === 0
                    ? 'text-emerald-300'
                    : ovrEval.penalty <= 6
                    ? 'text-amber-300'
                    : 'text-rose-400';
                const shortName = getShortDisplayName(p.name, p.nationality);
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`pitch-token-${idx}`}
                    onPointerDown={(e) => handleTokenPointerDown(e, idx, p)}
                    onPointerMove={handleTokenPointerMove}
                    onPointerUp={(e) => handleTokenPointerUp(e, p.id)}
                    style={{
                      left: `${slot.x}%`,
                      top: `${slot.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    title={`${p.name} (${slot.roleLabel} | OVR ${ovrEval.effectiveOvr})`}
                    className={`absolute z-10 flex flex-col items-center p-1 rounded-lg ${
                      draggingSlotIdx === idx
                        ? 'transition-none will-change-transform'
                        : 'transition-transform duration-150 ease-out'
                    } ${
                      isEditingPositions
                        ? 'cursor-grab active:cursor-grabbing ring-1 ring-amber-300/40 bg-black/15'
                        : 'cursor-pointer'
                    } ${
                      isSwapTarget
                        ? 'ring-2 ring-emerald-400 bg-emerald-950/85 scale-115 z-30'
                        : isSel
                        ? 'ring-2 ring-amber-400 bg-black/75 scale-110 z-20'
                        : 'hover:scale-105'
                    }`}
                  >
                    <div className="relative">
                      <PlayerPixelAvatar
                        name={p.name}
                        kitColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        kitPattern={club.kitPattern}
                        size={34}
                        nationality={p.nationality}
                      />
                      <span className="absolute -bottom-1 -left-1.5 px-1 rounded bg-slate-950/90 border border-slate-700 text-[8px] font-mono-num font-bold text-amber-300">
                        #{p.shirtNumber ?? '-'}
                      </span>
                      {isSuspended && (
                        <span
                          title="Pemain sedang terkena skorsing kartu"
                          className="absolute -top-1 -left-2 px-1 rounded bg-rose-600 text-white text-[8px] font-bold"
                        >
                          SUS
                        </span>
                      )}
                      {badges.length > 0 && (
                        <div className="absolute -top-1 -right-2 flex gap-0.5">
                          {badges.map((b) => (
                            <span
                              key={b.label}
                              className={`px-1 rounded text-[9px] font-mono-num font-extrabold leading-tight ${b.cls}`}
                            >
                              {b.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/92 text-[9.5px] sm:text-[10px] text-white font-semibold truncate max-w-[84px] leading-tight shadow-sm">
                      {shortName}
                    </span>
                    <div className="w-12 h-1 rounded-full bg-slate-950 overflow-hidden mt-0.5">
                      <div className={`h-full ${staminaColor}`} style={{ width: `${p.fitness}%` }} />
                    </div>
                    <span
                      title={
                        ovrEval.penalty > 0
                          ? `Posisi Asli: ${p.role} (${p.ovr}) → Di slot ${slot.roleLabel} turun -${ovrEval.penalty}`
                          : `Posisi Ideal (${p.role})`
                      }
                      className={`text-[9px] font-mono-num font-bold bg-slate-950/85 px-1 rounded mt-0.5 ${ovrTextClass}`}
                    >
                      {slot.roleLabel} | {ovrEval.effectiveOvr}
                      {ovrEval.penalty > 0 ? ` ↓-${ovrEval.penalty}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Compact Chemistry Link Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--pxf-text-muted)] pt-0.5">
              <span>Garis Chemistry:</span>
              <div className="flex items-center gap-3 font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                  <span className="w-3 h-0.5 bg-emerald-400 rounded-full" /> Kuat
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <span className="w-3 h-0.5 bg-amber-400 rounded-full" /> Sedang
                </span>
                <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                  <span className="w-3 h-0.5 bg-rose-400 rounded-full" /> Adaptasi
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Selected Inspector + Bench + Reserves + Full Squad Data Table */}
        <div className="lg:col-span-7 space-y-4">
          {/* Selected Player Live Inspector Card */}
          {inspectedPlayer && (() => {
            const stSlotIdx = career.starterIds.indexOf(inspectedPlayer.id);
            const slotRole = stSlotIdx >= 0 ? slots[stSlotIdx]?.roleLabel : undefined;
            const slotEval = slotRole ? getEffectiveOvrForSlot(inspectedPlayer, slotRole) : null;
            const chemBreakdown = computePlayerChemistryBreakdown(inspectedPlayer, squad, {
              slotRoleLabel: slotRole,
              tacticalFamiliarity: instructions.familiarity,
              starterIds: career.starterIds,
            });
            return (
              <div className="rounded-xl pxf-card border p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerPixelAvatar
                    name={inspectedPlayer.name}
                    kitColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    kitPattern={club.kitPattern}
                    size={44}
                    nationality={inspectedPlayer.nationality}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-num font-bold">
                        #{inspectedPlayer.shirtNumber ?? '-'}
                      </span>
                      <span className="font-bold text-sm text-[var(--pxf-text)] truncate">
                        {inspectedPlayer.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-mono-num font-bold">
                        {inspectedPlayer.role} | OVR {inspectedPlayer.ovr}
                      </span>
                      <span
                        title={chemBreakdown.summary}
                        className={`px-1.5 py-0.5 rounded font-mono-num font-bold border ${
                          chemBreakdown.totalPct >= 78
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                            : chemBreakdown.totalPct >= 58
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40'
                        }`}
                      >
                        Chem {chemBreakdown.totalPct}%
                      </span>
                      {slotEval && slotEval.penalty > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-mono-num font-bold">
                          Slot {slotRole}: {slotEval.effectiveOvr} (↓-{slotEval.penalty})
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--pxf-text-muted)] mt-1">
                      <CountryBadge nationality={inspectedPlayer.nationality} size={13} />
                      <FootDisplay left={inspectedPlayer.leftFoot} right={inspectedPlayer.rightFoot} compact />
                      <span className="font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold">
                        Stamina {inspectedPlayer.fitness}% | Moral {inspectedPlayer.morale}%
                      </span>
                      <span className="text-[10px] italic">
                        ({chemBreakdown.tierLabel})
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onDemoteToAcademy && !inspectedPlayer.isLoan && inspectedPlayer.age < 21 && (
                    <button
                      type="button"
                      data-testid="inspector-demote-academy-btn"
                      onClick={() => onDemoteToAcademy(inspectedPlayer.id)}
                      className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-600 border border-sky-500/45 text-sky-700 dark:text-sky-300 hover:text-white font-semibold cursor-pointer transition-colors"
                    >
                      Ke Akademi ({inspectedPlayer.age}th)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePlayerSwapOrSelect(inspectedPlayer.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer"
                  >
                    {selectedId === inspectedPlayer.id ? 'Batal Tukar' : 'Tukar Posisi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailPlayer(inspectedPlayer)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer shadow-sm"
                  >
                    Rincian Lengkap →
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 3. Cadangan (Hal 1) & Pelapis (Hal 2) — Swipeable 2-page card */}
          <div
            ref={benchDropRef}
            data-testid="bench-drop-zone"
            onTouchStart={(e) => {
              benchSwipeStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = benchSwipeStartX.current;
              const endX = e.changedTouches[0]?.clientX ?? null;
              benchSwipeStartX.current = null;
              if (startX === null || endX === null) return;
              const dx = endX - startX;
              if (dx < -40) setBenchPage(1);
              else if (dx > 40) setBenchPage(0);
            }}
            className={`rounded-xl border overflow-hidden transition-all duration-150 ${
              dragGhost?.overBench
                ? 'bg-emerald-500/15 border-emerald-500 ring-2 ring-emerald-400/70'
                : 'pxf-card'
            }`}
          >
            <div className="px-3 py-2 border-b border-[var(--pxf-border)] pxf-card-alt flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--pxf-card)] border border-[var(--pxf-border)]">
                <button
                  type="button"
                  onClick={() => setBenchPage(0)}
                  aria-pressed={benchPage === 0}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    benchPage === 0
                      ? 'bg-gradient-to-r from-emerald-600 to-sky-600 text-white shadow-xs'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  1. Cadangan ({bench.length}/7)
                </button>
                <button
                  type="button"
                  onClick={() => setBenchPage(1)}
                  aria-pressed={benchPage === 1}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    benchPage === 1
                      ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  2. Pelapis ({reserves.length})
                </button>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="hidden sm:inline text-[10px] text-[var(--pxf-text-muted)] mr-1">
                  {dragGhost?.overBench ? 'Lepas ganti' : 'Geser / klik'}
                </span>
                <button
                  type="button"
                  aria-label="Halaman sebelumnya Cadangan Pelapis"
                  disabled={benchPage === 0}
                  onClick={() => setBenchPage(0)}
                  className="w-6 h-6 rounded-md pxf-card border border-[var(--pxf-border)] flex items-center justify-center text-[var(--pxf-text)] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num text-[10px] font-bold text-[var(--pxf-text-muted)] w-6 text-center">
                  {benchPage + 1}/2
                </span>
                <button
                  type="button"
                  aria-label="Halaman berikutnya Cadangan Pelapis"
                  disabled={benchPage === 1}
                  onClick={() => setBenchPage(1)}
                  className="w-6 h-6 rounded-md pxf-card border border-[var(--pxf-border)] flex items-center justify-center text-[var(--pxf-text)] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-300 ease-out"
                style={{ transform: `translateX(-${benchPage * 100}%)` }}
              >
                {/* Page 1: Cadangan */}
                <div className="w-full shrink-0 p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {bench.map((p) => {
                      const isSel = selectedId === p.id;
                      const isHoveredDrop = dragGhost?.hoverBenchId === p.id;
                      return (
                        <div
                          key={p.id}
                          data-bench-player-id={p.id}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-1.5 transition-all duration-150 ${
                            isHoveredDrop
                              ? 'bg-emerald-500/20 border-emerald-500 text-[var(--pxf-text)] ring-2 ring-emerald-400'
                              : isSel
                              ? 'bg-amber-500/20 border-amber-500 text-[var(--pxf-text)] ring-1 ring-amber-400'
                              : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handlePlayerSwapOrSelect(p.id)}
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span className="font-mono-num text-[11px] text-amber-600 dark:text-amber-300 font-bold shrink-0">
                              #{p.shirtNumber ?? '-'}
                            </span>
                            <span className="font-mono-num text-[11px] text-sky-600 dark:text-sky-400 font-bold shrink-0">
                              {p.role}
                            </span>
                            <span className="font-semibold truncate text-[11px]">{p.name}</span>
                            <span className="font-mono-num text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                              {p.fitness}%
                            </span>
                            <span className="font-mono-num text-[11px] text-amber-600 dark:text-amber-400 font-bold shrink-0">
                              {p.ovr}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailPlayer(p)}
                            className="px-1.5 py-0.5 rounded pxf-card border hover:bg-emerald-600 hover:text-white hover:border-emerald-500 text-[10px] font-semibold text-[var(--pxf-text)] shrink-0 cursor-pointer transition-colors"
                          >
                            Detail
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Page 2: Pelapis */}
                <div className="w-full shrink-0 p-3">
                  {reserves.length === 0 ? (
                    <p className="text-xs text-[var(--pxf-text-muted)] text-center py-4">
                      Semua pemain berada di Starting XI atau Bangku Cadangan.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {reserves.map((p) => {
                        const isSel = selectedId === p.id;
                        return (
                          <div
                            key={p.id}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-1.5 transition-colors ${
                              isSel
                                ? 'bg-amber-500/20 border-amber-500 text-[var(--pxf-text)] ring-1 ring-amber-400'
                                : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handlePlayerSwapOrSelect(p.id)}
                              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <span className="font-mono-num text-[11px] text-amber-600 dark:text-amber-300 font-bold shrink-0">
                                #{p.shirtNumber ?? '-'}
                              </span>
                              <span className="font-mono-num text-[11px] text-sky-600 dark:text-sky-400 font-bold shrink-0">
                                {p.role}
                              </span>
                              <span className="font-semibold truncate text-[11px]">{p.name}</span>
                              <span className="font-mono-num text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                                {p.fitness}%
                              </span>
                              <span className="font-mono-num text-[11px] text-amber-600 dark:text-amber-400 font-bold shrink-0">
                                {p.ovr}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDetailPlayer(p)}
                              className="px-1.5 py-0.5 rounded pxf-card border hover:bg-emerald-600 hover:text-white hover:border-emerald-500 text-[10px] font-semibold text-[var(--pxf-text)] shrink-0 cursor-pointer transition-colors"
                            >
                              Detail
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Daftar Skuad (di bawah Cadangan, berhalaman 5/10/20 seperti Transfer) */}
          <div className="rounded-xl pxf-card border overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[var(--pxf-border)] pxf-card-alt flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-[var(--pxf-text)] truncate">
                Daftar Skuad ({filteredAndSortedSquad.length}/{squad.length})
              </h3>
              <CornerSearchButton
                value={searchQuery}
                onChange={(next) => {
                  setSearchQuery(next);
                  setSquadPage(1);
                }}
                placeholder="Nama / peran..."
                ariaLabel="Cari pemain skuad"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="pxf-card-alt text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                  <tr>
                    <SortableTh
                      label="Pos"
                      sortKey="pos"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      className="px-2 sm:px-3 py-1.5"
                    />
                    <SortableTh
                      label="Pemain"
                      sortKey="name"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      className="px-2 sm:px-3 py-1.5"
                    />
                    <SortableTh
                      label="Kaki"
                      sortKey="foot"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="center"
                      className="hidden 2xl:table-cell px-2 py-1.5"
                    />
                    <SortableTh
                      label="Sta"
                      sortKey="fitness"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="center"
                      className="px-1.5 sm:px-2 py-1.5"
                    />
                    <SortableTh
                      label="OVR"
                      sortKey="ovr"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="center"
                      className="px-1.5 sm:px-2 py-1.5"
                    />
                    <SortableTh
                      label="Gaji"
                      sortKey="wage"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="right"
                      className="hidden 2xl:table-cell px-2 py-1.5"
                    />
                    <SortableTh
                      label="Nilai"
                      sortKey="value"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="right"
                      className="hidden sm:table-cell px-2 py-1.5"
                    />
                    <SortableTh
                      label="Aksi"
                      sortKey="status"
                      sortState={squadSort}
                      onSort={(k) => {
                        setSquadSort((prev) => nextSortState(prev, k));
                        setSquadPage(1);
                      }}
                      align="right"
                      className="px-2 py-1.5"
                    />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                  {pagedSquad.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-6 text-center text-xs font-sans text-[var(--pxf-text-muted)]"
                      >
                        Pemain tidak ditemukan.
                      </td>
                    </tr>
                  ) : (
                    pagedSquad.map((p) => {
                      const isStarter = career.starterIds.includes(p.id);
                      const isBench = career.benchIds.includes(p.id);
                      const isSel = selectedId === p.id;
                      const expiring = p.contractUntil <= currentYear + 1 && !p.isLoan;
                      return (
                        <tr
                          key={p.id}
                          className={
                            isSel ? 'bg-amber-500/15' : 'hover:bg-emerald-500/5 transition-colors'
                          }
                        >
                          <td className="px-2 sm:px-3 py-1.5 font-bold text-[11px] sm:text-xs">
                            <span className="hidden sm:inline text-amber-600 dark:text-amber-300 mr-1">
                              #{p.shirtNumber ?? '-'}
                            </span>
                            <span className="text-sky-600 dark:text-sky-400">{p.role}</span>
                          </td>
                          <td className="px-2 sm:px-3 py-1.5 font-sans">
                            <button
                              type="button"
                              onClick={() => setDetailPlayer(p)}
                              className="flex items-center gap-1.5 sm:gap-2 text-left cursor-pointer group min-w-0"
                            >
                              <PlayerPixelAvatar
                                name={p.name}
                                kitColor={club.primaryColor}
                                secondaryColor={club.secondaryColor}
                                kitPattern={club.kitPattern}
                                size={24}
                                nationality={p.nationality}
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1">
                                  <p className="font-semibold text-[11px] sm:text-xs text-[var(--pxf-text)] group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors truncate max-w-[112px] sm:max-w-none">
                                    {p.name}
                                  </p>
                                  {isStarter && (
                                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                      | XI
                                    </span>
                                  )}
                                  {!isStarter && isBench && (
                                    <span className="hidden sm:inline text-[9px] text-sky-600 dark:text-sky-400 font-semibold">
                                      | Cad
                                    </span>
                                  )}
                                  {p.isLoan && (
                                    <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold">
                                      | Pjm
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[var(--pxf-text-muted)] flex items-center gap-1">
                                  <CountryBadge nationality={p.nationality} size={11} />
                                  <span>| {p.age}th</span>
                                </div>
                              </div>
                            </button>
                          </td>
                          <td className="hidden 2xl:table-cell px-2 py-1.5 text-center">
                            <FootDisplay left={p.leftFoot} right={p.rightFoot} compact />
                          </td>
                          <td className="px-1.5 sm:px-2 py-1.5 text-center text-[11px]">
                            <span
                              className={`font-bold ${
                                p.fitness >= 80
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : p.fitness >= 60
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {p.fitness}%
                            </span>
                          </td>
                          <td className="px-1.5 sm:px-2 py-1.5 text-center font-bold text-[11px] text-amber-600 dark:text-amber-400">
                            {p.ovr}
                            <span className="hidden sm:inline text-[10px] opacity-75">
                              /{p.potential}
                            </span>
                          </td>
                          <td className="hidden 2xl:table-cell px-2 py-1.5 text-right">
                            <span
                              className={`block ${
                                expiring
                                  ? 'text-amber-600 dark:text-amber-400 font-bold'
                                  : 'text-[var(--pxf-text)]'
                              }`}
                            >
                              s/d {p.contractUntil} {expiring ? '⚠' : ''}
                            </span>
                            <span className="text-[10px] text-[var(--pxf-text-muted)]">
                              {formatWeeklyWage(p.wageEurK, career.currency)}
                            </span>
                          </td>
                          <td className="hidden sm:table-cell px-2 py-1.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {formatMoney(p.marketValueEurM, career.currency)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-sans">
                            <div className="flex items-center justify-end gap-1">
                              {onDemoteToAcademy && !p.isLoan && p.age < 21 && (
                                <button
                                  type="button"
                                  onClick={() => onDemoteToAcademy(p.id)}
                                  title={`Kembalikan ${p.name} (${p.age} thn) ke Akademi`}
                                  className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 hover:bg-sky-600 hover:text-white text-[10px] font-semibold text-sky-700 dark:text-sky-300 cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  Akad.
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handlePlayerSwapOrSelect(p.id)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer border transition-colors ${
                                  isSel
                                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                                    : 'pxf-card-alt border hover:bg-amber-500 hover:border-amber-400 hover:text-slate-950 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {isSel ? '✓' : 'Tukar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDetailPlayer(p)}
                                className="hidden sm:inline-block px-1.5 py-0.5 rounded pxf-card-alt border hover:bg-emerald-600 hover:border-emerald-500 hover:text-white text-[10px] font-semibold text-[var(--pxf-text)] cursor-pointer transition-colors"
                              >
                                Detail
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <PaginationBar
              compact
              page={squadMeta.safePage}
              totalItems={filteredAndSortedSquad.length}
              pageSize={squadPageSize}
              onPageChange={setSquadPage}
              onPageSizeChange={(size) => {
                setSquadPageSize(size);
                setSquadPage(1);
              }}
              ariaLabel="Navigasi halaman daftar skuad"
            />
          </div>
        </div>
      </div>

      {/* 5. Instruksi Taktik (Hal 1) & Penugasan Kapten & Bola Mati (Hal 2) — Swipeable 2-page card */}
      <div
        onTouchStart={(e) => {
          tacticsSwipeStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const startX = tacticsSwipeStartX.current;
          const endX = e.changedTouches[0]?.clientX ?? null;
          tacticsSwipeStartX.current = null;
          if (startX === null || endX === null) return;
          const dx = endX - startX;
          if (dx < -40) setTacticsPage(1);
          else if (dx > 40) setTacticsPage(0);
        }}
        className="rounded-xl pxf-card border overflow-hidden text-xs"
      >
        <div className="px-3 py-2 border-b border-[var(--pxf-border)] pxf-card-alt flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--pxf-card)] border border-[var(--pxf-border)]">
            <button
              type="button"
              onClick={() => setTacticsPage(0)}
              aria-pressed={tacticsPage === 0}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                tacticsPage === 0
                  ? 'bg-gradient-to-r from-emerald-600 to-sky-600 text-white shadow-xs'
                  : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
              }`}
            >
              1. Instruksi Taktik
            </button>
            <button
              type="button"
              onClick={() => setTacticsPage(1)}
              aria-pressed={tacticsPage === 1}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                tacticsPage === 1
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-xs'
                  : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
              }`}
            >
              2. Kapten &amp; Bola Mati
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline font-mono-num text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mr-1">
              Familiaritas {instructions.familiarity}%
            </span>
            <button
              type="button"
              aria-label="Halaman sebelumnya Instruksi Taktik"
              disabled={tacticsPage === 0}
              onClick={() => setTacticsPage(0)}
              className="w-6 h-6 rounded-md pxf-card border border-[var(--pxf-border)] flex items-center justify-center text-[var(--pxf-text)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-num text-[10px] font-bold text-[var(--pxf-text-muted)] w-6 text-center">
              {tacticsPage + 1}/2
            </span>
            <button
              type="button"
              aria-label="Halaman berikutnya Instruksi Taktik"
              disabled={tacticsPage === 1}
              onClick={() => setTacticsPage(1)}
              className="w-6 h-6 rounded-md pxf-card border border-[var(--pxf-border)] flex items-center justify-center text-[var(--pxf-text)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${tacticsPage * 100}%)` }}
          >
            {/* Page 1: Instruksi Taktik */}
            <div className="w-full shrink-0 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--pxf-text-muted)] mb-1">
                  Menguasai Bola
                </label>
                <select
                  aria-label="Instruksi Menguasai Bola"
                  value={instructions.inPossession}
                  onChange={(e) =>
                    onUpdateTacticalInstructions({
                      ...instructions,
                      inPossession: e.target.value as TacticalInstructions['inPossession'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg pxf-input border text-xs"
                >
                  <option value="Umpan Pendek & Sabar">Umpan Pendek &amp; Sabar</option>
                  <option value="Lebarkan Serangan">Lebarkan Serangan</option>
                  <option value="Tempo Tinggi Langsung">Tempo Tinggi Langsung</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--pxf-text-muted)] mb-1">
                  Transisi
                </label>
                <select
                  aria-label="Instruksi Transisi"
                  value={instructions.inTransition}
                  onChange={(e) =>
                    onUpdateTacticalInstructions({
                      ...instructions,
                      inTransition: e.target.value as TacticalInstructions['inTransition'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg pxf-input border text-xs"
                >
                  <option value="Counter-Press Cepat">Counter-Press Cepat</option>
                  <option value="Serangan Balik Kilat">Serangan Balik Kilat</option>
                  <option value="Regroup Rapat">Regroup Rapat</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--pxf-text-muted)] mb-1">
                  Tanpa Bola
                </label>
                <select
                  aria-label="Instruksi Tanpa Bola"
                  value={instructions.outOfPossession}
                  onChange={(e) =>
                    onUpdateTacticalInstructions({
                      ...instructions,
                      outOfPossession: e.target.value as TacticalInstructions['outOfPossession'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg pxf-input border text-xs"
                >
                  <option value="Garis Pertahanan Tinggi">Garis Pertahanan Tinggi</option>
                  <option value="Blok Menengah Seimbang">Blok Menengah Seimbang</option>
                  <option value="Blok Rendah Disiplin">Blok Rendah Disiplin</option>
                </select>
              </div>
            </div>

            {/* Page 2: Penugasan Kapten & Bola Mati */}
            <div className="w-full shrink-0 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  { key: 'captainId', label: 'Kapten Tim (C)' },
                  { key: 'penaltyId', label: 'Penendang Penalti (P)' },
                  { key: 'freeKickId', label: 'Tendangan Bebas (FK)' },
                  { key: 'cornerId', label: 'Sepak Pojok (CK)' },
                ] as const
              ).map((duty) => (
                <div key={duty.key}>
                  <label className="block text-[11px] text-[var(--pxf-text-muted)] mb-1">
                    {duty.label}
                  </label>
                  <select
                    aria-label={duty.label}
                    value={career.duties[duty.key]}
                    onChange={(e) => {
                      soundEngine.playClick();
                      onUpdateDuties({ ...career.duties, [duty.key]: e.target.value });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg pxf-input border text-xs"
                  >
                    {starters.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.shirtNumber ?? '-'} {p.name} ({p.role} | {p.ovr})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {liveDetailPlayer && (() => {
        const detailSlotIdx = career.starterIds.indexOf(liveDetailPlayer.id);
        const detailSlotRole = detailSlotIdx >= 0 ? slots[detailSlotIdx]?.roleLabel : undefined;
        return (
          <PlayerDetailModal
            player={liveDetailPlayer}
            clubName={club.name}
            clubColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            kitPattern={club.kitPattern}
            clubReputation={club.reputation}
            currency={career.currency}
            trainingFocus={career.trainingFocus}
            currentYear={currentYear}
            context="CLUB"
            isOwnedByUser
            competitionStarted={competitionStarted}
            squad={squad}
            slotRoleLabel={detailSlotRole}
            tacticalFamiliarity={instructions.familiarity}
            starterIds={career.starterIds}
            onUpdateShirtNumber={onUpdateShirtNumber}
            onRenewContract={onRenewContract}
            onDemoteToAcademy={onDemoteToAcademy}
            onClose={() => setDetailPlayer(null)}
          />
        );
      })()}

      {dragGhost && (
        <div
          className="fixed z-50 pointer-events-none px-3 py-1.5 rounded-lg pxf-card border-2 border-amber-400 text-xs font-semibold text-[var(--pxf-text)] shadow-2xl flex items-center gap-2"
          style={{ left: dragGhost.x + 12, top: dragGhost.y + 12 }}
        >
          <span className="font-mono-num text-sky-600 dark:text-sky-400 font-bold">
            {dragGhost.role}
          </span>
          <span>{dragGhost.label}</span>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-300">
            {dragGhost.hoverBenchId
              ? '↔ Tukar Cadangan'
              : dragGhost.overBench
              ? '→ Tarik ke Cadangan'
              : dragGhost.hoverSlotIdx !== null
              ? '↔ Tukar Posisi'
              : ''}
          </span>
        </div>
      )}
    </div>
  );
};
