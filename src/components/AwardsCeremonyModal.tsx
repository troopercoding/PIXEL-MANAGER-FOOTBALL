import { Award, ChevronLeft, ChevronRight, FastForward, Sparkles, Trophy, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { AwardCeremonyRecord, AwardWinnerSummary } from '../types/game';
import { CountryBadge } from './FlagIcon';
import { PlayerPixelAvatar } from './PixelArtwork';
import { getShortDisplayName } from '../utils/playerDisplayName';

export type AwardGalaEventKey = 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST';

interface AwardsCeremonyModalProps {
  eventKey: AwardGalaEventKey;
  record: AwardCeremonyRecord;
  leagueName?: string;
  onClose: () => void;
}

function buildAcceptanceSpeech(winner: AwardWinnerSummary, eventKey: AwardGalaEventKey): string {
  const isGK = winner.pos === 'GK';
  const hasGKStats = (winner.cleanSheets ?? 0) > 0;
  const hasOutfieldStats = winner.goals > 0 || winner.assists > 0;
  const statLine = isGK
    ? hasGKStats
      ? `${winner.cleanSheets} laga nirbobol musim ini adalah bukti kerja keras seluruh lini pertahanan.`
      : 'Konsistensi di bawah mistar membuat kami terus percaya diri.'
    : hasOutfieldStats
    ? `${winner.goals} gol dan ${winner.assists} assist ini tidak mungkin tercapai tanpa bantuan rekan setim.`
    : 'Penghargaan ini lahir dari kerja keras tim di setiap pertandingan.';

  if (eventKey === 'BALLON_DOR') {
    const lines = [
      `“Terima kasih kepada pelatih, rekan setim di ${winner.clubName}, dan keluarga saya. ${statLine} Trofi ini milik kita bersama.”`,
      `“Penghargaan ini untuk seluruh pendukung ${winner.clubName}. Kami akan terus bekerja keras demi trofi berikutnya.”`,
    ];
    return lines[winner.playerName.length % lines.length];
  }
  if (eventKey === 'FIFA_BEST') {
    return `“Meraih FIFA Best adalah kehormatan besar. Terima kasih kepada ${winner.clubName} dan semua yang memberi suara. ${statLine}”`;
  }
  return `“Terima kasih untuk staf, rekan setim, dan suporter ${winner.clubName}. Gelar ini memotivasi saya tampil lebih baik musim depan.”`;
}

function buildFormationSlots(xi: AwardWinnerSummary[]) {
  const gks = xi.filter((p) => p.pos === 'GK');
  const defs = xi.filter((p) => p.pos === 'DF');
  const mids = xi.filter((p) => p.pos === 'MF');
  const fwds = xi.filter((p) => p.pos === 'FW');

  const used = new Set([...gks, ...defs, ...mids, ...fwds].map((p) => p.playerId));
  const rest = xi.filter((p) => !used.has(p.playerId));
  const filled = [...gks, ...defs, ...mids, ...fwds, ...rest];

  const rowGK = gks.length > 0 ? gks.slice(0, 1) : filled.slice(0, 1);
  const rowDEF = defs.length >= 3 ? defs.slice(0, 4) : filled.slice(1, 5);
  const rowMID = mids.length >= 2 ? mids.slice(0, 3) : filled.slice(5, 8);
  const rowFWD = fwds.length >= 2 ? fwds.slice(0, 3) : filled.slice(8, 11);

  return [
    { label: 'Penyerang', players: rowFWD },
    { label: 'Gelandang', players: rowMID },
    { label: 'Bek', players: rowDEF },
    { label: 'Kiper', players: rowGK },
  ];
}

function formatVotes(n?: number): string {
  if (!n || n <= 0) return '—';
  return n.toLocaleString('id-ID');
}

export const AwardsCeremonyModal: React.FC<AwardsCeremonyModalProps> = ({
  eventKey,
  record,
  leagueName = 'Liga',
  onClose,
}) => {
  const isBallon = eventKey === 'BALLON_DOR';
  const isFifa = eventKey === 'FIFA_BEST';

  // Always match the actual ceremony calendar year (e.g., Oct 27 2026 -> 2026)
  const displayYear = useMemo(() => {
    if (record.announcedDateISO && /^\d{4}/.test(record.announcedDateISO)) {
      return Number(record.announcedDateISO.slice(0, 4));
    }
    return record.year;
  }, [record.announcedDateISO, record.year]);

  const meta = isBallon
    ? {
        title: `Ballon d'Or ${displayYear}`,
        dateText: '27 Oktober',
        venueText: 'Théâtre du Châtelet, Paris',
        badge: "BALLON D'OR",
        podiumLabel: `PEMENANG BALLON D'OR ${displayYear}`,
        bg: 'from-[#090705] via-[#1c1408] to-[#080706]',
        accent: 'text-amber-300',
        border: 'border-amber-400/55',
        glow: 'from-amber-400/35',
        bowtie: '#eab308',
        podiumBg: 'from-amber-500/35 via-amber-800/25 to-slate-950/95',
        trophyColor: 'text-amber-300',
        totalPool: 1500,
      }
    : isFifa
    ? {
        title: `FIFA Best ${displayYear}`,
        dateText: '15 Desember',
        venueText: 'Gala Dunia & World Best XI',
        badge: 'FIFA BEST',
        podiumLabel: `PEMENANG FIFA BEST ${displayYear}`,
        bg: 'from-[#040c1f] via-[#0d224f] to-[#040917]',
        accent: 'text-sky-300',
        border: 'border-sky-400/55',
        glow: 'from-sky-400/35',
        bowtie: '#38bdf8',
        podiumBg: 'from-sky-500/30 via-blue-800/25 to-slate-950/95',
        trophyColor: 'text-sky-300',
        totalPool: 1000,
      }
    : {
        title: `Terbaik ${leagueName} ${displayYear}`,
        dateText: '30 Juni',
        venueText: `Musim ${record.seasonLabel}`,
        badge: 'PEMAIN TERBAIK',
        podiumLabel: `PEMENANG ${leagueName.toUpperCase()} ${displayYear}`,
        bg: 'from-[#051a12] via-[#0c3525] to-[#04120c]',
        accent: 'text-emerald-300',
        border: 'border-emerald-400/55',
        glow: 'from-emerald-400/30',
        bowtie: '#34d399',
        podiumBg: 'from-emerald-500/30 via-emerald-800/25 to-slate-950/95',
        trophyColor: 'text-emerald-300',
        totalPool: 600,
      };

  const winner = useMemo<AwardWinnerSummary>(() => {
    if (isBallon) return record.ballonDor;
    if (isFifa) return record.fifaBest;
    return record.leagueBestPlayer || record.ballonDor;
  }, [isBallon, isFifa, record]);

  const nomineesOrdered = useMemo<AwardWinnerSummary[]>(() => {
    const rawList = isBallon
      ? record.ballonDorNominees && record.ballonDorNominees.length >= 3
        ? record.ballonDorNominees.slice(0, 5)
        : record.ballonDorTop3 || [winner]
      : isFifa
      ? record.fifaBestTop3 || [winner]
      : record.leagueBestTop3 || [winner];
    return rawList.slice(0, 5);
  }, [isBallon, isFifa, record, winner]);

  const runnerUps = useMemo(() => nomineesOrdered.slice(1).reverse(), [nomineesOrdered]); // #5 -> #4 -> #3 -> #2

  const totalSteps = isFifa && record.worldBestXI.length > 0 ? 4 : 3;
  // step 0: intro, step 1: nominees countdown (#5..#2), step 2: winner on podium + speech, step 3: World Best XI
  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [visibleNominees, setVisibleNominees] = useState(1);

  // Relaxed sequential reveal for nominees inside Step 1 so the countdown feels dramatic
  useEffect(() => {
    if (step !== 1) return;
    if (!autoPlay) {
      setVisibleNominees(runnerUps.length);
      return;
    }
    setVisibleNominees(1);
    if (runnerUps.length <= 1) return;
    const timers = runnerUps.slice(1).map((_, idx) =>
      window.setTimeout(() => {
        setVisibleNominees((prev) => Math.max(prev, idx + 2));
      }, (idx + 1) * 1150)
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [step, autoPlay, runnerUps.length]);

  useEffect(() => {
    if (!autoPlay) return;
    if (step >= totalSteps - 1) {
      setAutoPlay(false);
      return;
    }
    // Calm, broadcast-paced transitions (no rushing)
    const nomineeDuration = Math.max(5200, runnerUps.length * 1250 + 2200);
    const durations = [4200, nomineeDuration, 8500, 7200];
    const t = window.setTimeout(() => {
      setStep((s) => Math.min(totalSteps - 1, s + 1));
    }, durations[step] || 4500);
    return () => window.clearTimeout(t);
  }, [step, autoPlay, totalSteps, runnerUps.length]);

  const speech = useMemo(() => buildAcceptanceSpeech(winner, eventKey), [winner, eventKey]);
  const xiRows = useMemo(() => buildFormationSlots(record.worldBestXI || []), [record.worldBestXI]);

  const winnerStats = useMemo(() => {
    const ratingStr = (winner.avgRating ?? (winner.pos === 'GK' ? 7.8 : 8.0)).toFixed(2);
    const cols: { label: string; value: string; accent?: string }[] = [
      { label: 'Posisi', value: winner.pos, accent: 'text-white' },
      { label: 'Rating', value: ratingStr, accent: 'text-amber-300' },
    ];
    if (winner.pos === 'GK' && (winner.cleanSheets ?? 0) > 0) {
      cols.push({ label: 'Nirbobol', value: String(winner.cleanSheets), accent: 'text-sky-300' });
    } else if (winner.goals > 0 || winner.assists > 0) {
      cols.push({ label: 'Gol / Assist', value: `${winner.goals} / ${winner.assists}`, accent: 'text-emerald-300' });
    }
    if (winner.voteCount) {
      const pct = winner.voteSharePct != null ? ` (${winner.voteSharePct.toFixed(1)}%)` : '';
      cols.push({
        label: 'Suara',
        value: `${formatVotes(winner.voteCount)}${pct}`,
        accent: meta.accent,
      });
    }
    return cols;
  }, [winner, meta.accent]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 5.7 + 3) % 96}%`,
        delay: `${(i * 0.21).toFixed(2)}s`,
        duration: `${(2.4 + (i % 4) * 0.45).toFixed(2)}s`,
        color:
          i % 3 === 0
            ? 'bg-amber-300'
            : i % 3 === 1
            ? isFifa
              ? 'bg-sky-300'
              : 'bg-yellow-100'
            : 'bg-white',
      })),
    [isFifa]
  );

  return (
    <div
      data-testid="awards-ceremony-modal"
      className="fixed inset-0 z-[98] bg-slate-950/92 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        className={`relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border ${meta.border} bg-gradient-to-b ${meta.bg} text-white shadow-2xl`}
      >
        {/* Dramatic sweeping spotlights & confetti (compositor-friendly gradients) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div
            className="absolute -top-12 left-[10%] w-52 h-96 opacity-45 animate-pxf-spotlight"
            style={{
              background: isFifa
                ? 'radial-gradient(ellipse at top, rgba(56,189,248,0.55) 0%, transparent 72%)'
                : isBallon
                ? 'radial-gradient(ellipse at top, rgba(251,191,36,0.5) 0%, transparent 72%)'
                : 'radial-gradient(ellipse at top, rgba(52,211,153,0.45) 0%, transparent 72%)',
            }}
          />
          <div
            className="absolute -top-12 right-[10%] w-52 h-96 opacity-45 animate-pxf-spotlight-alt"
            style={{
              background: isFifa
                ? 'radial-gradient(ellipse at top, rgba(56,189,248,0.55) 0%, transparent 72%)'
                : isBallon
                ? 'radial-gradient(ellipse at top, rgba(251,191,36,0.5) 0%, transparent 72%)'
                : 'radial-gradient(ellipse at top, rgba(52,211,153,0.45) 0%, transparent 72%)',
            }}
          />
          <div className="pxf-stage-floor-25d absolute bottom-0 inset-x-0 h-36 bg-[radial-gradient(ellipse_at_center,rgba(250,204,21,0.18)_0%,transparent_72%)]" />
          {(step === 2 || step === 3) &&
            confettiPieces.map((c, idx) => (
              <span
                key={idx}
                style={{ left: c.left, animationDelay: c.delay, animationDuration: c.duration }}
                className={`absolute top-0 w-1.5 h-3 rounded-xs opacity-0 animate-pxf-confetti ${c.color}`}
              />
            ))}
        </div>

        {/* Top Bar */}
        <div className="relative z-10 px-4 sm:px-6 pt-4 pb-3 border-b border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
              <Award className={`w-5 h-5 ${meta.trophyColor}`} />
            </div>
            <div className="min-w-0">
              <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${meta.accent}`}>
                {meta.badge}
              </p>
              <h2 className="font-display text-base sm:text-xl font-extrabold truncate leading-tight">
                {meta.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup acara penghargaan"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stage Content */}
        <div className="relative z-10 px-4 sm:px-6 py-5 sm:py-6 min-h-[370px] flex flex-col items-center justify-center">
          {/* STEP 0: Cinematic Gala Intro */}
          {step === 0 && (
            <div key="intro" className="text-center space-y-4 animate-pxf-pop-in">
              <div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-amber-200/30 via-amber-400/20 to-transparent border-2 border-amber-300/70 shadow-[0_0_40px_rgba(251,191,36,0.45)] flex items-center justify-center animate-pxf-logo-float">
                <Trophy className={`w-12 h-12 ${meta.trophyColor}`} />
              </div>
              <div className="space-y-1.5">
                <p className={`text-[11px] font-bold uppercase tracking-[0.24em] ${meta.accent}`}>
                  {meta.dateText}
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {meta.title}
                </h3>
                <p className="text-xs sm:text-sm text-white/75">
                  {meta.venueText}
                </p>
              </div>
            </div>
          )}

          {/* STEP 1: Nominees Ranking Countdown (Sequential Reveal + Votes) */}
          {step === 1 && (
            <div key="nominees" className="w-full space-y-4">
              <div className="text-center space-y-0.5">
                <p className={`text-[10.5px] font-bold uppercase tracking-[0.2em] ${meta.accent}`}>
                  Hasil Voting Finalis
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold">
                  Kandidat {displayYear}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                {runnerUps.map((nom, idx) => {
                  const rankNum = nomineesOrdered.length - idx;
                  const isShown = idx < visibleNominees;
                  const votePct = nom.voteSharePct ?? 0;
                  return (
                    <div
                      key={`${nom.playerId}-${rankNum}`}
                      className={`rounded-xl border border-white/20 bg-white/8 px-3.5 py-3 flex items-center gap-3 transition-all duration-500 ${
                        isShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
                      }`}
                    >
                      <span className="font-display text-lg font-extrabold text-amber-300 w-7 shrink-0 tabular-nums">
                        #{rankNum}
                      </span>
                      <PlayerPixelAvatar
                        name={nom.playerName}
                        kitColor="#0f172a"
                        size={44}
                        nationality={nom.nationality}
                        outfit="tuxedo"
                        bowtieColor={meta.bowtie}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-bold text-sm truncate">{nom.playerName}</p>
                          <span className="text-[11px] font-mono-num font-bold text-amber-200 shrink-0">
                            {formatVotes(nom.voteCount)} suara
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-white/75">
                          <span className="truncate">{nom.clubName}</span>
                          <span className="font-mono-num font-semibold text-white/90 shrink-0">
                            {votePct > 0 ? `${votePct.toFixed(1)}%` : `OVR ${nom.ovr}`}
                          </span>
                        </div>
                        {votePct > 0 && (
                          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-300 transition-all duration-700"
                              style={{ width: `${Math.min(100, Math.max(8, votePct * 1.9))}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-center text-xs text-white/70">
                Pemenang utama segera naik ke podium
              </p>
            </div>
          )}

          {/* STEP 2: Winner on 2.5D Podium Stand in Tuxedo + Bold Stats + Centered Speech */}
          {step === 2 && (
            <div key="winner" className="w-full space-y-4 text-center">
              <div className="space-y-1.5 animate-pxf-pop-in">
                <p className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.22em] ${meta.accent}`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Pemenang Utama
                </p>
                <h3 className="font-display text-2xl sm:text-4xl font-extrabold text-amber-200 drop-shadow">
                  {winner.playerName}
                </h3>
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-white/85">
                  <CountryBadge nationality={winner.nationality} size={14} />
                  <span className="font-semibold">{winner.clubName}</span>
                  <span className="font-mono-num font-extrabold text-amber-300">
                    OVR {winner.ovr}
                  </span>
                </div>
              </div>

              {/* 2.5D Podium Stand with Tuxedo Player + Golden Trophy */}
              <div className="relative mx-auto max-w-md flex flex-col items-center animate-pxf-podium-rise">
                <div className="flex items-end justify-center gap-5 -mb-1 relative z-10">
                  <div className="relative">
                    <PlayerPixelAvatar
                      name={winner.playerName}
                      kitColor="#0f172a"
                      size={88}
                      nationality={winner.nationality}
                      outfit="tuxedo"
                      bowtieColor={meta.bowtie}
                    />
                  </div>
                  <div className="w-14 h-16 rounded-xl bg-amber-400/20 border border-amber-300/70 shadow-[0_0_24px_rgba(251,191,36,0.55)] flex flex-col items-center justify-center animate-pxf-logo-float">
                    <Trophy className={`w-8 h-8 ${meta.trophyColor}`} />
                    <span className="text-[9px] font-extrabold text-amber-200 mt-0.5">#1</span>
                  </div>
                </div>
                <div
                  className={`pxf-stage-card-25d w-full rounded-xl border-t-2 border-x border-b ${meta.border} bg-gradient-to-b ${meta.podiumBg} py-3 px-5 shadow-xl space-y-2.5`}
                >
                  <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.22em] text-amber-200">
                    {meta.podiumLabel}
                  </p>
                  <div
                    className={`grid gap-2 pt-2 border-t border-white/15 ${
                      winnerStats.length >= 4
                        ? 'grid-cols-2 sm:grid-cols-4'
                        : winnerStats.length === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-2'
                    }`}
                  >
                    {winnerStats.map((st) => (
                      <div key={st.label} className="flex flex-col items-center justify-center">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                          {st.label}
                        </span>
                        <span
                          className={`text-sm sm:text-base font-extrabold font-mono-num leading-tight mt-0.5 ${
                            st.accent || 'text-white'
                          }`}
                        >
                          {st.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Acceptance Speech Card */}
              <div className="mx-auto max-w-xl rounded-xl border border-amber-300/35 bg-slate-950/65 px-5 py-3.5 text-center animate-pxf-pop-in">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300 mb-1.5 text-center">
                  Pidato Pemenang
                </p>
                <p className="text-xs sm:text-sm italic text-white/95 leading-relaxed max-w-lg mx-auto text-center">
                  {speech}
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: FIFA World Best XI Pitch Stage */}
          {step === 3 && (
            <div key="bestxi" className="w-full space-y-3 animate-pxf-pop-in">
              <div className="text-center space-y-0.5">
                <p className={`text-[10.5px] font-bold uppercase tracking-[0.2em] ${meta.accent}`}>
                  Formasi 4-3-3
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold">
                  Best XI Dunia {displayYear}
                </h3>
              </div>

              <div className="rounded-xl border border-amber-300/45 bg-gradient-to-b from-emerald-950/90 via-emerald-900/75 to-slate-950/95 p-3 sm:p-4 space-y-3 shadow-inner">
                {xiRows.map((row, rIdx) => (
                  <div
                    key={row.label}
                    style={{ animationDelay: `${rIdx * 180}ms` }}
                    className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 animate-pxf-pop-in"
                  >
                    {row.players.map((p) => (
                      <div
                        key={p.playerId}
                        className="rounded-lg bg-slate-950/75 border border-amber-300/50 px-2.5 py-2 flex flex-col items-center gap-1 min-w-[82px] sm:min-w-[104px]"
                      >
                        <PlayerPixelAvatar
                          name={p.playerName}
                          kitColor="#0f172a"
                          size={34}
                          nationality={p.nationality}
                          outfit="tuxedo"
                          bowtieColor={meta.bowtie}
                        />
                        <span className="text-[10.5px] font-bold text-white truncate max-w-[96px]">
                          {getShortDisplayName(p.playerName, p.nationality)}
                        </span>
                        <div className="flex items-center gap-1.5 text-[9.5px] font-mono-num">
                          <span className="font-bold text-white/80">{p.pos}</span>
                          <span className="font-extrabold text-amber-300">{p.ovr}</span>
                        </div>
                        {p.voteCount ? (
                          <span className="text-[9px] font-mono-num text-sky-200/90 font-semibold">
                            {formatVotes(p.voteCount)} suara
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="relative z-10 px-4 sm:px-6 py-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Babak ${idx + 1}`}
                onClick={() => {
                  setAutoPlay(false);
                  setStep(idx);
                }}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step ? 'w-6 bg-amber-300' : 'w-2 bg-white/30 hover:bg-white/50'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStep((s) => Math.max(0, s - 1));
              }}
              disabled={step === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelum
            </button>
            {step < totalSteps - 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setStep((s) => Math.min(totalSteps - 1, s + 1));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Lanjut
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setStep(totalSteps - 1);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Lewati
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="awards-ceremony-close-btn"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
