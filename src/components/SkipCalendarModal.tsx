import React from 'react';
import { Calendar, FastForward, PauseCircle, Trophy } from 'lucide-react';
import { MatchEvent } from '../types/game';
import { formatDateID } from '../utils/format';

export interface SkippedMatchSnapshot {
  dateISO: string;
  competitionName: string;
  roundLabel: string;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number;
  awayGoals: number;
  isUserWin: boolean;
  isUserDraw: boolean;
  events: MatchEvent[];
  rotatedSummary?: string;
}

interface SkipCalendarModalProps {
  mode?: 'skip' | 'goto_matchday';
  currentDateISO: string;
  daysAdvanced: number;
  matchesSkipped: number;
  lastMatch: SkippedMatchSnapshot | null;
  stopReason?: string | null;
  onStopSkip: () => void;
}

export const SkipCalendarModal: React.FC<SkipCalendarModalProps> = ({
  mode = 'skip',
  currentDateISO,
  daysAdvanced,
  matchesSkipped,
  lastMatch,
  stopReason,
  onStopSkip,
}) => {
  const isGoto = mode === 'goto_matchday';
  const [yr, mo, dy] = currentDateISO.slice(0, 10).split('-');
  const monthNames = [
    'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN',
    'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES',
  ];
  const monthLabel = monthNames[(Number(mo) || 1) - 1] || 'JUL';

  const goals = lastMatch
    ? lastMatch.events
        .filter((e) => e.type === 'GOAL')
        .slice()
        .sort((a, b) => a.minute - b.minute)
    : [];
  const yellowCount = lastMatch ? lastMatch.events.filter((e) => e.type === 'YELLOW').length : 0;
  const redCount = lastMatch ? lastMatch.events.filter((e) => e.type === 'RED').length : 0;
  const injuryCount = lastMatch ? lastMatch.events.filter((e) => e.type === 'INJURY').length : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-testid="skip-calendar-modal"
      aria-label={isGoto ? 'Menuju Hari Pertandingan' : 'Simulasi Lewati Pertandingan'}
    >
      <div className={`w-full max-w-lg rounded-2xl bg-[var(--pxf-surface-solid)] border shadow-2xl overflow-hidden text-[var(--pxf-text)] ${isGoto ? 'border-sky-500/45' : 'border-emerald-500/40'}`}>
        {/* Top bar */}
        <div className="px-4 py-3 bg-gradient-to-r from-emerald-600/20 via-sky-600/15 to-amber-500/15 border-b border-[var(--pxf-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FastForward className={`w-4 h-4 animate-pulse ${isGoto ? 'text-sky-500' : 'text-emerald-500'}`} />
            <span className="font-display text-sm font-extrabold tracking-wide">
              {isGoto ? 'Langsung Pertandingan' : 'Lewati Pertandingan'}
            </span>
          </div>
          <span className="font-mono-num text-[11px] font-bold px-2.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 text-[var(--pxf-text)] flex items-center gap-1.5">
            <span>+{daysAdvanced} hari</span>
            {!isGoto && <span>| {matchesSkipped} laga</span>}
          </span>
        </div>

        {/* 2.5D Flip Calendar Stage */}
        <div className="p-5 sm:p-6 flex flex-col items-center gap-5">
          <div className="flex items-center justify-center gap-5 w-full">
            <div
              className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 select-none"
              style={{ perspective: '600px' }}
            >
              {/* Stacked shadow page behind */}
              <div
                className="absolute inset-0 rounded-2xl bg-emerald-950/40 border border-emerald-500/25"
                style={{ transform: 'translate(6px, 8px) rotateY(-14deg) rotateX(8deg)' }}
              />
              {/* Main 2.5D tilted date sheet */}
              <div
                key={currentDateISO}
                className="relative w-full h-full rounded-2xl border-2 border-emerald-400/70 bg-gradient-to-b from-emerald-600 to-teal-700 text-white shadow-xl flex flex-col overflow-hidden transition-transform duration-300"
                style={{
                  transform: 'rotateY(-12deg) rotateX(7deg)',
                  boxShadow: '0 14px 30px rgba(16,185,129,0.28)',
                }}
              >
                <div className="px-2 py-1.5 bg-slate-950/35 text-center text-[11px] font-black tracking-[0.18em] flex items-center justify-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {monthLabel} {yr}
                </div>
                <div className="flex-1 flex items-center justify-center bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  <span className="font-mono-num text-5xl font-black leading-none tracking-tight">
                    {Number(dy) || 1}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider font-bold text-emerald-600 dark:text-emerald-400">
                Tanggal Berjalan
              </p>
              <h3 className="font-display text-lg sm:text-xl font-extrabold leading-tight">
                {formatDateID(currentDateISO, true)}
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
                {stopReason
                  ? stopReason
                  : 'EXP, stamina, kartu, cedera, dan klasemen tetap dihitung normal.'}
              </p>
            </div>
          </div>

          {/* Last Skipped Match Result Card */}
          {lastMatch ? (
            <div
              data-testid="skip-last-match-card"
              className={`w-full rounded-xl border p-3.5 sm:p-4 space-y-2.5 transition-all ${
                lastMatch.isUserWin
                  ? 'bg-emerald-500/12 border-emerald-500/45'
                  : lastMatch.isUserDraw
                  ? 'bg-amber-500/12 border-amber-500/45'
                  : 'bg-rose-500/12 border-rose-500/45'
              }`}
            >
              <div className="flex items-center justify-between text-[10.5px] font-bold gap-2">
                <span className="inline-flex items-center gap-1.5 text-[var(--pxf-text-muted)] truncate">
                  <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                  <span>{lastMatch.competitionName}</span>
                  <span className="opacity-75">{lastMatch.roundLabel}</span>
                </span>
                <span className="font-mono-num text-[var(--pxf-text-muted)] shrink-0">
                  {formatDateID(lastMatch.dateISO, false)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-center">
                <span className="flex-1 text-right text-xs sm:text-sm font-bold truncate">
                  {lastMatch.homeClubName}
                </span>
                <span className="px-3 py-1 rounded-lg bg-slate-950 text-amber-300 font-mono-num text-base sm:text-lg font-black shrink-0 shadow">
                  {lastMatch.homeGoals} - {lastMatch.awayGoals}
                </span>
                <span className="flex-1 text-left text-xs sm:text-sm font-bold truncate">
                  {lastMatch.awayClubName}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
                {goals.slice(0, 8).map((g, i) => (
                  <span
                    key={`${g.minute}-${i}`}
                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-semibold"
                  >
                    ⚽ {g.minute}&apos; {g.playerName}
                  </span>
                ))}
                {yellowCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-900 dark:text-amber-200 font-semibold">
                    🟨 {yellowCount} Kuning
                  </span>
                )}
                {redCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-800 dark:text-rose-200 font-semibold">
                    🟥 {redCount} Merah
                  </span>
                )}
                {injuryCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/25 text-orange-800 dark:text-orange-200 font-semibold">
                    🩹 {injuryCount} Cedera
                  </span>
                )}
              </div>

              {lastMatch.rotatedSummary && (
                <p
                  data-testid="skip-rotation-summary"
                  className="text-[10px] text-center font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/25 rounded-lg px-2 py-1"
                >
                  Rotasi Pelatih: {lastMatch.rotatedSummary}
                </p>
              )}
            </div>
          ) : (
            <div className="w-full rounded-xl border border-dashed border-[var(--pxf-border)] p-3.5 text-center text-xs text-[var(--pxf-text-muted)]">
              Menuju jadwal pertandingan berikutnya...
            </div>
          )}

          {/* Mandatory Skip / Stop Button */}
          <button
            type="button"
            data-testid="skip-stop-button"
            onClick={onStopSkip}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-rose-500/25 cursor-pointer transition-colors"
          >
            <PauseCircle className="w-4 h-4" />
            Berhenti di Tanggal Ini
          </button>
        </div>
      </div>
    </div>
  );
};
