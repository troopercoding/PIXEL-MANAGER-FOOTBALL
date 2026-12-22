import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Crosshair,
  Dumbbell,
  Eye,
  Flame,
  Scale,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { EXP_CONSTANTS } from '../engine/expAndMarket';
import { GYM_PROGRAMS } from '../engine/playerProgression';
import { resolveUserClubContext } from '../engine/staffAndRules';
import { CareerState, GameTab, GymProgramKey, GymSessionSummary } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID } from '../utils/format';
import { GymPixelSceneModal } from './GymPixelSceneModal';

export interface GymRunResult {
  ok: boolean;
  message: string;
  summary?: GymSessionSummary;
}

interface GymTrainingViewProps {
  career: CareerState;
  onRunGymTraining: (program: GymProgramKey) => GymRunResult;
  onNavigateTab: (tab: GameTab) => void;
  onBack: () => void;
}

const PROGRAM_ICONS: Record<GymProgramKey, React.ComponentType<{ className?: string }>> = {
  KEKUATAN_STAMINA: Dumbbell,
  KECEPATAN_KELINCAHAN: Zap,
  FINISHING_TEMBAKAN: Crosshair,
  VISI_UMPAN: Eye,
  PERTAHANAN_DUEL: Shield,
  REFLEK_KIPER: Activity,
  SEIMBANG: Scale,
};

export const GymTrainingView: React.FC<GymTrainingViewProps> = ({
  career,
  onRunGymTraining,
  onNavigateTab,
  onBack,
}) => {
  const [selectedGymProgram, setSelectedGymProgram] = useState<GymProgramKey>(
    career.lastGymProgram || 'KEKUATAN_STAMINA'
  );
  const [activeScene, setActiveScene] = useState<{
    program: GymProgramKey;
    summary: GymSessionSummary | null;
  } | null>(null);

  const { club, squad } = useMemo(() => resolveUserClubContext(career), [career]);

  if (!club) {
    return (
      <div className="rounded-xl pxf-card border p-6 text-center text-sm text-[var(--pxf-text-muted)]">
        Data klub tidak ditemukan.
      </div>
    );
  }

  const gymLv = club.facilities.gymLevel ?? 2;
  const trainingLv = club.facilities.trainingLevel ?? 2;
  const facilityBonusMult = 1 + Math.max(0, gymLv + trainingLv - 4) * 0.12;
  const facilityBonusPct = Math.round(Math.max(0, gymLv + trainingLv - 4) * 12);
  const estimatedBaseExp = Number((EXP_CONSTANTS.GYM_SESSION * facilityBonusMult).toFixed(2));
  const estimatedFocusExp = Number((EXP_CONSTANTS.GYM_SESSION * facilityBonusMult * 2.2).toFixed(2));

  const healthySquad = squad.filter((p) => p.injuryMatchesLeft <= 0);
  const healthyGks = healthySquad.filter((p) => p.pos === 'GK');
  const healthyOutfielders = healthySquad.filter((p) => p.pos !== 'GK');
  const gkCoach = (career.coachingStaff || []).find((s) => s.role === 'GOALKEEPING');
  const isGkProgram = selectedGymProgram === 'REFLEK_KIPER';
  const activeParticipants = isGkProgram ? healthyGks : healthyOutfielders;
  const avgFitness =
    squad.length > 0
      ? Math.round(squad.reduce((acc, p) => acc + p.fitness, 0) / squad.length)
      : 0;

  let cooldownDays = 0;
  if (career.lastGymSessionDateISO) {
    const prev = new Date(career.lastGymSessionDateISO).getTime();
    const curr = new Date(career.currentDateISO).getTime();
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
    if (diffDays < 5) {
      cooldownDays = Math.max(1, 5 - diffDays);
    }
  }
  const isReady = cooldownDays === 0;

  const selectedProgramMeta =
    GYM_PROGRAMS.find((gp) => gp.key === selectedGymProgram) || GYM_PROGRAMS[0];
  const lastProgramMeta = career.lastGymProgram
    ? GYM_PROGRAMS.find((gp) => gp.key === career.lastGymProgram)
    : undefined;

  const handleStartGymSession = () => {
    soundEngine.playClick();
    if (activeParticipants.length === 0) return;
    const res = onRunGymTraining(selectedGymProgram);
    if (res.ok && res.summary) {
      setActiveScene({ program: selectedGymProgram, summary: res.summary });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl pxf-card-alt border hover:border-emerald-500/50 text-xs font-semibold text-[var(--pxf-text)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--pxf-text)] flex items-center gap-2 truncate">
              <Dumbbell className="w-5 h-5 text-emerald-500 shrink-0" />
              Program Gym
            </h2>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Latihan fisik &amp; pengembangan atribut skuad
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigateTab('stadium');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl pxf-card-alt border hover:border-violet-500/50 text-xs font-semibold text-violet-600 dark:text-violet-300 cursor-pointer shrink-0"
        >
          <ArrowUpCircle className="w-3.5 h-3.5" />
          Upgrade Gym
        </button>
      </div>

      {/* Ringkasan Fasilitas & Status Pemulihan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl pxf-card border p-3.5">
          <p className="text-[11px] text-[var(--pxf-text-muted)]">Fasilitas Gym</p>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-violet-600 dark:text-violet-400 mt-0.5">
            Lv {gymLv} / 5
          </p>
          <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5">
            Latihan Lv {trainingLv}
          </p>
        </div>

        <div className="rounded-xl pxf-card border p-3.5">
          <p className="text-[11px] text-[var(--pxf-text-muted)]">Estimasi EXP / Sesi</p>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5">
            +{estimatedBaseExp.toFixed(2)} EXP
          </p>
          <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5">
            Bonus fasilitas +{facilityBonusPct}%
          </p>
        </div>

        <div className="rounded-xl pxf-card border p-3.5">
          <p className="text-[11px] text-[var(--pxf-text-muted)]">Kebugaran Skuad</p>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-sky-600 dark:text-sky-400 mt-0.5">
            {avgFitness}%
          </p>
          <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5">
            {activeParticipants.length} {isGkProgram ? 'kiper' : 'pemain lapangan'} siap latihan
          </p>
        </div>

        <div className="rounded-xl pxf-card border p-3.5">
          <p className="text-[11px] text-[var(--pxf-text-muted)]">Status Sesi</p>
          <div className="mt-1 flex items-center gap-1.5">
            {isReady ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  Siap Latihan
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {cooldownDays} Hari Lagi
                </span>
              </>
            )}
          </div>
          <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5 truncate">
            {career.lastGymSessionDateISO
              ? `Terakhir: ${formatDateID(career.lastGymSessionDateISO, false)}`
              : 'Belum pernah dijalankan'}
          </p>
        </div>
      </div>

      {/* Pilihan Program Gym */}
      <div className="rounded-xl pxf-card border p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--pxf-text)]">Pilih Program</h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Jeda pemulihan otot 5 hari antar sesi
            </p>
          </div>
          {lastProgramMeta && (
            <span className="text-[11px] text-[var(--pxf-text-muted)]">
              Sesi terakhir:{' '}
              <strong className="text-[var(--pxf-text)]">{lastProgramMeta.label}</strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {GYM_PROGRAMS.map((gp) => {
            const active = selectedGymProgram === gp.key;
            const Icon = PROGRAM_ICONS[gp.key];
            return (
              <div
                key={gp.key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedGymProgram(gp.key);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundEngine.playClick();
                    setSelectedGymProgram(gp.key);
                  }
                }}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500 text-[var(--pxf-text)] shadow-sm'
                    : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-500/15 text-[var(--pxf-text-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <p className="font-bold text-xs leading-snug">{gp.label}</p>
                </div>
                <p className="text-[11px] text-[var(--pxf-text-muted)] leading-snug">
                  {gp.desc}
                </p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-auto pt-1 truncate">
                  {gp.targetStats}
                </p>
              </div>
            );
          })}
        </div>

        {/* Bar Eksekusi Program Terpilih */}
        <div className="pt-3 border-t border-[var(--pxf-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              {isReady ? <Flame className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            </span>
            <div className="min-w-0 text-xs">
              <p className="font-bold text-[var(--pxf-text)] truncate">
                {selectedProgramMeta.label}
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate">
                {selectedProgramMeta.targetStats} | +{estimatedBaseExp.toFixed(2)} EXP (Fokus +
                {estimatedFocusExp.toFixed(2)}) | {isGkProgram ? 'Khusus Kiper & Pelatih Kiper' : 'Khusus Pemain Lapangan (non-GK)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isReady || activeParticipants.length === 0}
            onClick={handleStartGymSession}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer shadow-sm transition-colors shrink-0"
          >
            {activeParticipants.length === 0
              ? isGkProgram
                ? 'Tidak Ada Kiper Sehat'
                : 'Tidak Ada Pemain Sehat'
              : isReady
              ? 'Jalankan Sesi Gym'
              : `Pemulihan (${cooldownDays} hari lagi)`}
          </button>
        </div>
      </div>

      {activeScene && (
        <GymPixelSceneModal
          program={activeScene.program}
          clubName={club.name}
          primaryColor={club.primaryColor}
          secondaryColor={club.secondaryColor}
          gymLevel={gymLv}
          trainingLevel={trainingLv}
          featuredPlayers={
            activeScene.program === 'REFLEK_KIPER'
              ? healthyGks
              : healthyOutfielders.length > 0
              ? healthyOutfielders
              : squad.filter((p) => p.pos !== 'GK')
          }
          gkCoachName={gkCoach?.name}
          summary={activeScene.summary}
          estimatedBaseExp={estimatedBaseExp}
          estimatedFocusExp={estimatedFocusExp}
          onClose={() => setActiveScene(null)}
        />
      )}
    </div>
  );
};
