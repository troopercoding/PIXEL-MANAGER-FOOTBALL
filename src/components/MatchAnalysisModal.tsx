import React, { useMemo } from 'react';
import { Calendar, Shield, Trophy, Users, X } from 'lucide-react';
import {
  findClubAnalysisByName,
  getCompetitionStyle,
  getOpponentRecentForm,
  UnifiedCalendarFixture,
} from '../engine/scheduleTools';
import { CareerState } from '../types/game';
import { formatDateID } from '../utils/format';
import { CountryBadge, extractCountryName } from './FlagIcon';
import { ClubCrest } from './PixelArtwork';

interface MatchAnalysisModalProps {
  career: CareerState;
  fixture: UnifiedCalendarFixture;
  onClose: () => void;
  onGoToSquad?: () => void;
}

export const MatchAnalysisModal: React.FC<MatchAnalysisModalProps> = ({
  career,
  fixture,
  onClose,
  onGoToSquad,
}) => {
  const isNational = Boolean(fixture.isNational);
  const compStyle = getCompetitionStyle(fixture.competitionKey, fixture.isUserHome);

  const isDrawPending = Boolean(fixture.drawPending);

  const oppAnalysis = useMemo(() => {
    if (isNational || isDrawPending) return null;
    const oppId = fixture.isUserHome ? fixture.awayClubId : fixture.homeClubId;
    return findClubAnalysisByName(career, fixture.opponentName, oppId);
  }, [career, fixture, isNational, isDrawPending]);

  const oppRecentForm = useMemo(() => {
    if (isDrawPending) return [];
    return getOpponentRecentForm(career, fixture.opponentName, isNational);
  }, [career, fixture.opponentName, isNational, isDrawPending]);

  const fifaInfo = useMemo(() => {
    if (!isNational) return null;
    const target = extractCountryName(fixture.opponentName).toLowerCase();
    return career.fifaRankings.find((r) => r.name.toLowerCase() === target) || null;
  }, [career.fifaRankings, fixture.opponentName, isNational]);

  const formSummary = useMemo(() => {
    const wins = oppRecentForm.filter((m) => m.result === 'W').length;
    const draws = oppRecentForm.filter((m) => m.result === 'D').length;
    const losses = oppRecentForm.filter((m) => m.result === 'L').length;
    return { wins, draws, losses };
  }, [oppRecentForm]);

  const displayOvr = isNational ? fifaInfo?.ovr ?? 78 : oppAnalysis?.avgOvr ?? 75;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      data-testid="match-analysis-modal"
      aria-label={`Detail Laga vs ${fixture.opponentName}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] text-[var(--pxf-text)] overflow-hidden max-h-[90vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="pxf-card-alt px-4 py-3.5 sm:px-5 border-b border-[var(--pxf-border)] flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${compStyle.badgeCls}`}>
                {compStyle.shortLabel} | {fixture.roundLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--pxf-text-muted)] font-mono-num">
                <Calendar className="w-3 h-3" />
                {formatDateID(fixture.dateISO)}
              </span>
              {fixture.isDerby && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                  DERBY: {fixture.rivalryName || 'Rivalitas Panas'}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--pxf-text)] leading-tight truncate">
              {fixture.homeClubName} <span className="text-amber-600 dark:text-amber-400 font-mono-num px-1">{fixture.played && fixture.scoreLabel ? fixture.scoreLabel : 'VS'}</span> {fixture.awayClubName}
            </h2>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              {fixture.competitionName} |{' '}
              {!fixture.isUserMatch
                ? 'Laga Kompetisi / Klub Lain'
                : fixture.isUserHome
                ? 'Laga Kandang (Home)'
                : 'Laga Tandang (Away)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pertandingan"
            className="p-2 rounded-lg pxf-card border hover:border-emerald-500/50 text-[var(--pxf-text)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {isDrawPending ? (
            <div className="pxf-card-alt rounded-xl border border-amber-500/45 bg-amber-500/10 p-5 sm:p-6 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto">
                <Trophy className="w-6 h-6 text-amber-600 dark:text-amber-300" />
              </div>
              <h3 className="font-display text-lg font-extrabold text-[var(--pxf-text)]">
                Lawan Belum Diundi (Rahasia H-15)
              </h3>
              <p className="text-xs text-[var(--pxf-text-muted)] max-w-md mx-auto leading-relaxed">
                Sesuai regulasi resmi <strong className="text-[var(--pxf-text)]">{fixture.competitionName}</strong>, pembagian pot, grup, dan nama lawan baru akan diumumkan secara resmi pada tanggal{' '}
                <strong className="text-amber-700 dark:text-amber-300">
                  {fixture.drawDateISO ? formatDateID(fixture.drawDateISO, false) : '15 hari sebelum kick-off'}
                </strong>.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Mengerti
                </button>
              </div>
            </div>
          ) : (
            <>
          {/* Opponent Overview */}
          <div className="pxf-card-alt rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {isNational ? (
                <div className="w-12 h-12 rounded-xl bg-slate-500/15 border border-[var(--pxf-border)] flex items-center justify-center">
                  <CountryBadge nationality={fixture.opponentName} size={24} />
                </div>
              ) : (
                <ClubCrest
                  name={fixture.opponentName}
                  primaryColor={oppAnalysis?.club?.primaryColor || '#334155'}
                  secondaryColor={oppAnalysis?.club?.secondaryColor || '#f8fafc'}
                  size={48}
                />
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Analisis Lawan
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--pxf-text)] truncate">
                  {fixture.opponentName}
                </h3>
                <p className="text-[11px] text-[var(--pxf-text-muted)]">
                  {isNational
                    ? fifaInfo
                      ? `Peringkat FIFA #${fifaInfo.rank} | ${fifaInfo.confederation} (${fifaInfo.points.toFixed(0)} poin)`
                      : 'Tim Nasional'
                    : oppAnalysis
                    ? `${oppAnalysis.leagueName} | ${oppAnalysis.divName}${
                        oppAnalysis.standingRank ? ` | Posisi #${oppAnalysis.standingRank}` : ''
                      }`
                    : 'Klub Peserta Turnamen Dunia'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 font-mono-num shrink-0">
              <div className="pxf-card px-3 py-1.5 rounded-lg border text-center">
                <span className="block text-[9px] text-[var(--pxf-text-muted)] uppercase">OVR Tim</span>
                <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                  {displayOvr}
                </span>
              </div>
              {oppRecentForm.length > 0 && (
                <div className="pxf-card px-3 py-1.5 rounded-lg border text-center">
                  <span className="block text-[9px] text-[var(--pxf-text-muted)] uppercase">5 Terakhir</span>
                  <span className="text-xs font-bold text-[var(--pxf-text)]">
                    <span className="text-emerald-600 dark:text-emerald-400">{formSummary.wins}M</span>{' '}
                    <span className="text-amber-600 dark:text-amber-400">{formSummary.draws}S</span>{' '}
                    <span className="text-rose-600 dark:text-rose-400">{formSummary.losses}K</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Last 5 Matches History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-[var(--pxf-text)] text-sm flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-500" />
                Riwayat 5 Pertandingan Terakhir ({fixture.opponentName})
              </h4>
              <div className="flex items-center gap-1">
                {oppRecentForm.map((m) => (
                  <span
                    key={m.id}
                    className={`w-5 h-5 rounded text-[10px] font-bold font-mono-num flex items-center justify-center ${
                      m.result === 'W'
                        ? 'bg-emerald-500 text-white'
                        : m.result === 'D'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {m.result === 'W' ? 'M' : m.result === 'D' ? 'S' : 'K'}
                  </span>
                ))}
              </div>
            </div>

            {oppRecentForm.length === 0 ? (
              <div className="pxf-card-alt rounded-xl border p-4 text-center text-[var(--pxf-text-muted)]">
                Belum ada pertandingan resmi yang dimainkan {fixture.opponentName} musim ini.
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--pxf-border)] divide-y divide-[var(--pxf-border)] overflow-hidden">
                {oppRecentForm.map((m) => (
                  <div
                    key={m.id}
                    className="pxf-card-alt px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded text-[10px] font-bold font-mono-num flex items-center justify-center shrink-0 ${
                          m.result === 'W'
                            ? 'bg-emerald-500 text-white'
                            : m.result === 'D'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {m.result === 'W' ? 'M' : m.result === 'D' ? 'S' : 'K'}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--pxf-text)] truncate">
                          {m.isHome ? 'vs' : '@'} {m.opponentName}
                        </p>
                        <p className="text-[10px] text-[var(--pxf-text-muted)] truncate">
                          {m.competitionLabel} | {formatDateID(m.dateISO, false)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded pxf-card border shrink-0">
                      {m.goalsFor} - {m.goalsAgainst}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Opponent Squad Breakdown */}
          {!isNational && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-[var(--pxf-text)] text-sm flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-500" />
                  Skuad Lawan ({oppAnalysis?.squad.length || 0} Pemain)
                </h4>
                {oppAnalysis?.club?.facilities?.stadiumName && (
                  <span className="text-[10px] text-[var(--pxf-text-muted)] inline-flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    {oppAnalysis.club.facilities.stadiumName}
                  </span>
                )}
              </div>

              {!oppAnalysis || oppAnalysis.squad.length === 0 ? (
                <div className="pxf-card-alt rounded-xl border p-4 text-center text-[var(--pxf-text-muted)]">
                  Data skuad rinci klub ini belum tersedia di database liga aktif.
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--pxf-border)] overflow-hidden">
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="pxf-card-alt text-[var(--pxf-text-muted)] sticky top-0 border-b border-[var(--pxf-border)]">
                        <tr>
                          <th className="px-3 py-1.5">Pos</th>
                          <th className="px-3 py-1.5">Pemain</th>
                          <th className="hidden sm:table-cell px-2 py-1.5 text-center">Usia</th>
                          <th className="px-2 py-1.5 text-center">Stamina</th>
                          <th className="px-3 py-1.5 text-right">OVR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                        {oppAnalysis.squad.slice(0, 18).map((p) => (
                          <tr key={p.id} className="hover:bg-emerald-500/5">
                            <td className="px-3 py-1.5 font-bold text-sky-600 dark:text-sky-400">
                              {p.role}
                            </td>
                            <td className="px-3 py-1.5 font-sans">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-[var(--pxf-text)] truncate">
                                  {p.name}
                                </span>
                                <CountryBadge nationality={p.nationality} size={11} />
                              </div>
                            </td>
                            <td className="hidden sm:table-cell px-2 py-1.5 text-center text-[var(--pxf-text-muted)]">
                              {p.age}
                            </td>
                            <td className="px-2 py-1.5 text-center">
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
                            <td className="px-3 py-1.5 text-right font-extrabold text-amber-600 dark:text-amber-400">
                              {p.ovr}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pxf-card-alt px-4 py-3 border-t border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[var(--pxf-text-muted)]">
            Gunakan info skuad &amp; tren 5 laga lawan untuk mengatur komposisi tim.
          </p>
          <div className="flex items-center gap-2">
            {onGoToSquad && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToSquad();
                }}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                Atur Skuad &amp; Taktik →
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg pxf-card border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
