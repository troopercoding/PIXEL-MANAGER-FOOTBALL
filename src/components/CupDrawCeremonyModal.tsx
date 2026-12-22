import { FastForward, Sparkles, Trophy, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { cleanCompParticipant, isClubNameMatch } from '../engine/scheduleTools';
import { CompetitionBracket } from '../types/game';
import { formatDateID } from '../utils/format';
import { extractCountryName, FlagIcon } from './FlagIcon';
import { ClubCrest } from './PixelArtwork';

interface CupDrawCeremonyModalProps {
  competition: CompetitionBracket;
  userClubName?: string;
  userNationality?: string;
  onClose: () => void;
}

interface DrawSlotReveal {
  label: string; // e.g., "Grup A" or "Matchday 1"
  sublabel?: string;
  homeOrTeam: string;
  away?: string;
  potIndex: number;
  isUserInvolved: boolean;
}

const COMP_THEME: Record<string, { bg: string; accent: string; ring: string; glow: string }> = {
  UCL: {
    bg: 'from-[#07112b] via-[#0e2257] to-[#081028]',
    accent: 'text-sky-300',
    ring: 'border-sky-400/50',
    glow: 'from-sky-400/30',
  },
  UEL: {
    bg: 'from-[#1f0f05] via-[#4a1e08] to-[#1a0b04]',
    accent: 'text-orange-300',
    ring: 'border-orange-400/55',
    glow: 'from-orange-400/30',
  },
  UECL: {
    bg: 'from-[#062010] via-[#0f3f21] to-[#06180d]',
    accent: 'text-lime-300',
    ring: 'border-lime-400/55',
    glow: 'from-lime-400/30',
  },
  WC: {
    bg: 'from-[#1c1304] via-[#422b07] to-[#120d05]',
    accent: 'text-amber-300',
    ring: 'border-amber-400/60',
    glow: 'from-amber-400/35',
  },
  CWC: {
    bg: 'from-[#041822] via-[#0a364a] to-[#05141c]',
    accent: 'text-cyan-300',
    ring: 'border-cyan-400/55',
    glow: 'from-cyan-400/30',
  },
  LIBERTADORES: {
    bg: 'from-[#220a0d] via-[#4a151d] to-[#1a0709]',
    accent: 'text-amber-300',
    ring: 'border-rose-400/55',
    glow: 'from-rose-400/30',
  },
  ACL: {
    bg: 'from-[#1c0824] via-[#3c124d] to-[#16071c]',
    accent: 'text-fuchsia-300',
    ring: 'border-fuchsia-400/55',
    glow: 'from-fuchsia-400/30',
  },
  CONCACAF: {
    bg: 'from-[#061b1b] via-[#0d3838] to-[#051414]',
    accent: 'text-teal-300',
    ring: 'border-teal-400/55',
    glow: 'from-teal-400/30',
  },
};

export const CupDrawCeremonyModal: React.FC<CupDrawCeremonyModalProps> = ({
  competition,
  userClubName = '',
  userNationality = '',
  onClose,
}) => {
  const isWC = competition.key === 'WC';
  const theme = COMP_THEME[competition.key] || COMP_THEME.UCL;

  const isUserTeam = (raw: string) => {
    if (!raw) return false;
    if (isWC) {
      return Boolean(
        userNationality && extractCountryName(raw).toLowerCase() === userNationality.toLowerCase()
      );
    }
    return Boolean(userClubName && isClubNameMatch(raw, userClubName));
  };

  const pots = useMemo(() => {
    if (competition.pots && competition.pots.length > 0) return competition.pots;
    const allTeams = competition.table?.map((r) => r.teamName) || competition.activePairs.flat();
    const chunk = Math.max(1, Math.ceil(allTeams.length / 4));
    return [0, 1, 2, 3]
      .map((idx) => ({
        label: `Pot ${idx + 1}`,
        teams: allTeams.slice(idx * chunk, (idx + 1) * chunk),
      }))
      .filter((p) => p.teams.length > 0);
  }, [competition]);

  // Build ordered reveal cards: group stage shows groups; league/knockout shows featured matchups
  const revealItems = useMemo<DrawSlotReveal[]>(() => {
    if (competition.phase === 'GROUP_STAGE' && competition.table && competition.table.length > 0) {
      const grouped = new Map<string, string[]>();
      competition.table.forEach((row) => {
        const g = row.groupName || 'Grup A';
        if (!grouped.has(g)) grouped.set(g, []);
        grouped.get(g)!.push(row.teamName);
      });
      const out: DrawSlotReveal[] = [];
      let round = 0;
      const maxLen = Math.max(...Array.from(grouped.values()).map((a) => a.length), 0);
      for (let slot = 0; slot < maxLen; slot++) {
        for (const [gName, members] of grouped.entries()) {
          if (members[slot]) {
            out.push({
              label: gName,
              sublabel: `Pot ${(slot % pots.length) + 1}`,
              homeOrTeam: members[slot],
              potIndex: slot % pots.length,
              isUserInvolved: isUserTeam(members[slot]),
            });
          }
        }
        round++;
      }
      void round;
      return out;
    }

    // League phase / Knockout: reveal up to 12 featured pairs (always putting user's match first/early)
    const pairs = [...(competition.activePairs || [])];
    const sortedPairs = pairs.sort((a, b) => {
      const aMe = isUserTeam(a[0]) || isUserTeam(a[1]) ? 0 : 1;
      const bMe = isUserTeam(b[0]) || isUserTeam(b[1]) ? 0 : 1;
      return aMe - bMe;
    });
    return sortedPairs.slice(0, 12).map(([home, away], idx) => ({
      label: competition.phase === 'R16' ? `Laga ${idx + 1}` : `Matchday 1 #${idx + 1}`,
      sublabel: pots[idx % pots.length]?.label || 'Pot 1',
      homeOrTeam: home,
      away,
      potIndex: idx % pots.length,
      isUserInvolved: isUserTeam(home) || isUserTeam(away),
    }));
  }, [competition, pots, userClubName, userNationality]);

  const [revealedCount, setRevealedCount] = useState(0);
  const [shaking, setShaking] = useState(true);
  const [finished, setFinished] = useState(false);

  const total = revealItems.length;
  const activeReveal = revealedCount > 0 ? revealItems[revealedCount - 1] : null;
  const activePotIdx = shaking
    ? revealedCount < total
      ? revealItems[revealedCount].potIndex
      : 0
    : activeReveal?.potIndex ?? 0;

  useEffect(() => {
    if (finished || total === 0) return;
    // Calm, unhurried broadcast pacing so each pot shake and reveal is comfortable to watch
    const shakeMs = total > 20 ? 920 : 1400;
    const holdMs = total > 20 ? 1100 : 1650;

    if (shaking) {
      const t = window.setTimeout(() => {
        setRevealedCount((c) => {
          const next = Math.min(total, c + 1);
          if (next >= total) setFinished(true);
          return next;
        });
        setShaking(false);
      }, shakeMs);
      return () => window.clearTimeout(t);
    }

    const t = window.setTimeout(() => {
      if (revealedCount < total) {
        setShaking(true);
      } else {
        setFinished(true);
      }
    }, holdMs);
    return () => window.clearTimeout(t);
  }, [shaking, revealedCount, total, finished]);

  const handleSkipAll = () => {
    setRevealedCount(total);
    setShaking(false);
    setFinished(true);
  };

  // Group display map for live filled groups
  const groupedResults = useMemo(() => {
    if (competition.phase !== 'GROUP_STAGE') return null;
    const map = new Map<string, DrawSlotReveal[]>();
    const revealed = revealItems.slice(0, revealedCount);
    // Pre-register all groups so slots stay anchored cleanly
    (competition.table || []).forEach((r) => {
      const g = r.groupName || 'Grup A';
      if (!map.has(g)) map.set(g, []);
    });
    revealed.forEach((item) => {
      if (!map.has(item.label)) map.set(item.label, []);
      map.get(item.label)!.push(item);
    });
    return Array.from(map.entries());
  }, [competition, revealItems, revealedCount]);

  const renderBadge = (raw: string, size = 18) => {
    if (isWC) {
      return <FlagIcon country={extractCountryName(raw)} size={size} />;
    }
    return <ClubCrest name={cleanCompParticipant(raw)} primaryColor="#0ea5e9" secondaryColor="#f8fafc" size={size} />;
  };

  const renderLabel = (raw: string) =>
    isWC ? extractCountryName(raw) : cleanCompParticipant(raw);

  return (
    <div
      data-testid="cup-draw-ceremony-modal"
      className="fixed inset-0 z-[95] bg-slate-950/92 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        className={`relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border ${theme.ring} bg-gradient-to-b ${theme.bg} text-white shadow-2xl`}
      >
        {/* Dramatic sweeping stage spotlights */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div
            className={`absolute -top-12 left-[14%] w-48 h-80 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.28)_0%,transparent_72%)] animate-pxf-spotlight`}
          />
          <div
            className={`absolute -top-12 right-[14%] w-48 h-80 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.24)_0%,transparent_72%)] animate-pxf-spotlight-alt`}
          />
          <div className="pxf-stage-floor-25d absolute bottom-0 inset-x-0 h-32 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.12)_0%,transparent_70%)] opacity-60" />
        </div>

        {/* Header */}
        <div className="relative z-10 px-4 sm:px-6 pt-3.5 pb-3 border-b border-white/15 flex items-center justify-between gap-2 flex-nowrap">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${theme.accent} truncate`}>
                  Pengundian Resmi
                </p>
                {competition.scheduledDates?.[0] && (
                  <span className="hidden sm:inline-block shrink-0 px-2 py-0.5 rounded bg-white/10 border border-white/20 text-[9.5px] font-semibold text-white/90">
                    Kick-off {formatDateID(competition.scheduledDates[0], false)}
                  </span>
                )}
              </div>
              <h2 className="font-display text-base sm:text-xl font-extrabold leading-tight truncate">
                {competition.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="cup-draw-header-close-btn"
            onClick={onClose}
            aria-label="Tutup undian"
            className="shrink-0 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2.5D Pot Bowls Arena */}
        <div className="relative z-10 px-4 sm:px-6 pt-4 pb-3 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {pots.slice(0, 4).map((pot, idx) => {
              const isActivePot = !finished && idx === activePotIdx;
              return (
                <div
                  key={pot.label}
                  className={`relative rounded-xl border p-2.5 text-center transition-all duration-300 ${
                    isActivePot
                      ? 'bg-amber-400/18 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)] scale-[1.03]'
                      : 'bg-white/5 border-white/15 opacity-80'
                  }`}
                >
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 mb-1.5">
                    {pot.label}
                  </p>
                  {/* 2.5D Glass Bowl with bouncing golden draw capsules */}
                  <div
                    className={`mx-auto w-20 h-12 rounded-b-[2rem] rounded-t-md border-2 border-white/40 bg-gradient-to-b from-white/20 to-slate-900/60 shadow-inner flex items-end justify-center gap-0.5 pb-1.5 overflow-hidden ${
                      isActivePot && shaking ? 'animate-pxf-pot-shake' : ''
                    }`}
                  >
                    {[0, 1, 2, 3, 4].map((b) => (
                      <span
                        key={b}
                        className={`w-3.5 h-3.5 rounded-full border border-amber-100/80 shadow-sm ${
                          b % 2 === 0
                            ? 'bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600'
                            : 'bg-gradient-to-br from-sky-100 via-sky-300 to-indigo-500'
                        } ${isActivePot && shaking ? 'animate-pxf-ball-spin' : ''}`}
                      />
                    ))}
                  </div>
                  <p className="text-[9.5px] text-white/70 mt-1 font-mono-num">
                    {pot.teams.length} Tim
                  </p>
                </div>
              );
            })}
          </div>

          {/* Center Popping Golden Capsule Reveal */}
          <div className="overflow-hidden rounded-xl border border-white/20 bg-slate-950/55 px-4 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 min-h-[78px]">
            {finished ? (
              <div className="w-full text-center space-y-0.5 animate-pxf-pop-in">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Undian Selesai
                </p>
                <p className="text-xs text-white/80">
                  Grup dan jadwal musim ini sudah diacak otomatis.
                </p>
              </div>
            ) : shaking || !activeReveal ? (
              <div className="w-full flex items-center justify-center gap-3">
                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border-2 border-white shadow-[0_0_20px_rgba(251,191,36,0.75)] animate-pxf-ball-spin shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Mengocok {pots[activePotIdx]?.label || 'Pot'}...
                  </p>
                  <p className="text-[11px] text-white/75">
                    Bola emas segera dibuka ({revealedCount}/{total})
                  </p>
                </div>
              </div>
            ) : (
              <div
                key={`${revealedCount}-${activeReveal.homeOrTeam}`}
                className="w-full flex flex-wrap items-center justify-center gap-3 animate-pxf-ball-pop"
              >
                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                  {activeReveal.label}
                </span>
                <div className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-extrabold">
                  {renderBadge(activeReveal.homeOrTeam, 22)}
                  <span className={activeReveal.isUserInvolved ? 'text-emerald-300' : 'text-white'}>
                    {renderLabel(activeReveal.homeOrTeam)}
                  </span>
                  {activeReveal.away && (
                    <>
                      <span className="text-amber-300 text-xs font-mono-num px-1">VS</span>
                      {renderBadge(activeReveal.away, 22)}
                      <span>{renderLabel(activeReveal.away)}</span>
                    </>
                  )}
                  {activeReveal.isUserInvolved && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-extrabold">
                      ANDA
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Board: Groups Grid or Matchup List */}
          {groupedResults ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-h-[38vh] overflow-y-auto pr-0.5">
              {groupedResults.map(([gName, members]) => {
                const hasMe = members.some((m) => m.isUserInvolved);
                return (
                  <div
                    key={gName}
                    className={`rounded-xl border p-2.5 space-y-1.5 transition ${
                      hasMe
                        ? 'bg-emerald-500/18 border-emerald-400/70'
                        : 'bg-white/6 border-white/15'
                    }`}
                  >
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300 border-b border-white/10 pb-1">
                      {gName}
                    </p>
                    <div className="space-y-1">
                      {members.map((m, idx) => (
                        <div
                          key={`${gName}-${m.homeOrTeam}-${idx}`}
                          className={`flex items-center gap-1.5 text-[11px] font-semibold animate-pxf-pop-in ${
                            m.isUserInvolved ? 'text-emerald-300 font-extrabold' : 'text-white/95'
                          }`}
                        >
                          {renderBadge(m.homeOrTeam, 15)}
                          <span className="truncate">{renderLabel(m.homeOrTeam)}</span>
                        </div>
                      ))}
                      {members.length === 0 && (
                        <p className="text-[10px] text-white/40 italic">Menunggu undian...</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[38vh] overflow-y-auto pr-0.5">
              {revealItems.slice(0, revealedCount).map((m, idx) => (
                <div
                  key={`${m.label}-${idx}`}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs animate-pxf-pop-in ${
                    m.isUserInvolved
                      ? 'bg-emerald-500/22 border-emerald-400/80 ring-1 ring-emerald-400/50'
                      : 'bg-white/7 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {renderBadge(m.homeOrTeam, 18)}
                    <span className="font-bold truncate">{renderLabel(m.homeOrTeam)}</span>
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-300 px-1.5 shrink-0">
                    VS
                  </span>
                  <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                    <span className="font-bold truncate">{renderLabel(m.away || '')}</span>
                    {m.away && renderBadge(m.away, 18)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="relative z-10 px-4 sm:px-6 py-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-[11px] text-white/75 font-mono-num">
            <span>Progres {revealedCount}/{total}</span>
            {competition.drawDateISO && (
              <span>{formatDateID(competition.drawDateISO, false)}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!finished && (
              <button
                type="button"
                data-testid="cup-draw-skip-btn"
                onClick={handleSkipAll}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/22 text-white text-xs font-semibold cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Lewati Cepat
              </button>
            )}
            <button
              type="button"
              data-testid="cup-draw-close-btn"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              {finished ? 'Selesai & Tutup' : 'Tutup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
