import React, { useState } from 'react';
import {
  CONFEDERATION_LABELS,
  getDefaultRuleConfigForLeague,
} from '../data/coachingAndRivalries';
import { CareerState, ConfederationCode, LeagueRuleConfig } from '../types/game';
import { soundEngine } from '../utils/audio';

interface LawViewProps {
  career: CareerState;
  onUpdateLeagueRule: (leagueKey: string, patch: Partial<LeagueRuleConfig>) => void;
  onBack: () => void;
}

const CONFED_OPTIONS: ConfederationCode[] = ['UEFA', 'AFC', 'CONCACAF', 'CONMEBOL'];

export const LawView: React.FC<LawViewProps> = ({
  career,
  onUpdateLeagueRule,
  onBack,
}) => {
  const [selectedRuleLeagueKey, setSelectedRuleLeagueKey] = useState<string>(career.userLeagueKey);
  const [sectionTab, setSectionTab] = useState<'league' | 'competition'>('league');
  const selectedLeague =
    career.leagues[selectedRuleLeagueKey] || career.leagues[career.userLeagueKey];
  const ruleCfg: LeagueRuleConfig =
    selectedLeague?.ruleConfig ||
    getDefaultRuleConfigForLeague(selectedRuleLeagueKey, selectedLeague?.continent || 'EROPA');

  return (
    <div data-testid="law-dashboard" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pxf-card-alt px-3 py-2 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer shrink-0 whitespace-nowrap"
          >
            Kembali
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
              Law &amp; Regulasi
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Pusat aturan liga, kuota pemain, finansial, dan ketentuan kompetisi.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg pxf-card-alt border text-xs">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSectionTab('league');
            }}
            className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
              sectionTab === 'league'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
            }`}
          >
            Regulasi Liga
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSectionTab('competition');
            }}
            className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
              sectionTab === 'competition'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
            }`}
          >
            Ketentuan Kompetisi
          </button>
        </div>
      </div>

      {sectionTab === 'league' ? (
        <div
          data-testid="confederation-rules-panel"
          className="pxf-card rounded-xl border p-3.5 sm:p-4 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pxf-border)] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
                Regulasi Liga
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Kuota pemain | Batas gaji | Pergantian laga | Jeda FIFA
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih Liga Regulasi"
                value={selectedRuleLeagueKey}
                onChange={(e) => setSelectedRuleLeagueKey(e.target.value)}
                className="pxf-input px-3 py-1.5 rounded-lg border font-semibold"
              >
                {Object.values(career.leagues).map((lg) => (
                  <option key={lg.key} value={lg.key}>
                    {lg.name} ({lg.country})
                  </option>
                ))}
              </select>
              {selectedLeague && (
                <button
                  type="button"
                  onClick={() => {
                    const def = getDefaultRuleConfigForLeague(
                      selectedLeague.key,
                      selectedLeague.continent
                    );
                    onUpdateLeagueRule(selectedLeague.key, def);
                    soundEngine.playClick();
                  }}
                  className="pxf-card-alt px-3 py-1.5 rounded-lg border hover:border-emerald-500/50 text-[var(--pxf-text)] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="pxf-card-alt p-4 rounded-xl border space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Konfederasi Induk
              </span>
              <select
                aria-label="Konfederasi Liga"
                value={ruleCfg.confederation}
                onChange={(e) =>
                  onUpdateLeagueRule(selectedRuleLeagueKey, {
                    confederation: e.target.value as ConfederationCode,
                  })
                }
                className="pxf-input w-full px-3 py-2 rounded-lg border font-semibold"
              >
                {CONFED_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONFEDERATION_LABELS[c] || c}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Menentukan slot turnamen benua.
              </p>
            </div>

            <div className="pxf-card-alt p-4 rounded-xl border space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Kuota Pemain Asing &amp; Lokal
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-[var(--pxf-text)] font-medium">
                  Maks Asing
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={ruleCfg.foreignPlayerLimit}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onUpdateLeagueRule(selectedRuleLeagueKey, { foreignPlayerLimit: val });
                      }
                    }}
                    className="pxf-input mt-1 w-full px-2.5 py-1.5 rounded border font-mono-num"
                  />
                </label>
                <label className="block text-[11px] text-[var(--pxf-text)] font-medium">
                  Min Homegrown
                  <input
                    type="number"
                    min={0}
                    max={18}
                    value={ruleCfg.homegrownMin}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onUpdateLeagueRule(selectedRuleLeagueKey, { homegrownMin: val });
                      }
                    }}
                    className="pxf-input mt-1 w-full px-2.5 py-1.5 rounded border font-mono-num"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Batas registrasi 25 pemain.
              </p>
            </div>

            <div className="pxf-card-alt p-4 rounded-xl border space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Aturan Pergantian Laga (IFAB)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-[var(--pxf-text)] font-medium">
                  Maks Pergantian
                  <input
                    type="number"
                    min={3}
                    max={7}
                    value={ruleCfg.maxSubsPerMatch}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onUpdateLeagueRule(selectedRuleLeagueKey, { maxSubsPerMatch: val });
                      }
                    }}
                    className="pxf-input mt-1 w-full px-2.5 py-1.5 rounded border font-mono-num"
                  />
                </label>
                <label className="block text-[11px] text-[var(--pxf-text)] font-medium">
                  Maks Jendela Sub
                  <input
                    type="number"
                    min={2}
                    max={5}
                    value={ruleCfg.maxSubWindows}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onUpdateLeagueRule(selectedRuleLeagueKey, { maxSubWindows: val });
                      }
                    }}
                    className="pxf-input mt-1 w-full px-2.5 py-1.5 rounded border font-mono-num"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-[var(--pxf-text)] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={ruleCfg.extraTimeBonusSub}
                  onChange={(e) =>
                    onUpdateLeagueRule(selectedRuleLeagueKey, {
                      extraTimeBonusSub: e.target.checked,
                    })
                  }
                  className="accent-emerald-500"
                />
                <span>+1 Tambahan Pergantian di Babak Extra Time</span>
              </label>
            </div>

            <div className="pxf-card-alt p-4 rounded-xl border space-y-2 md:col-span-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Regulasi Finansial &amp; Batas Gaji
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Mode Batas Gaji"
                  value={ruleCfg.salaryCapMode}
                  onChange={(e) =>
                    onUpdateLeagueRule(selectedRuleLeagueKey, {
                      salaryCapMode: e.target.value as LeagueRuleConfig['salaryCapMode'],
                    })
                  }
                  className="pxf-input px-3 py-1.5 rounded-lg border font-medium"
                >
                  <option value="SCR_PCT">Squad Cost Ratio (% Pendapatan)</option>
                  <option value="HARD_CAP_EUR_M">Hard Salary Cap (€ Juta)</option>
                  <option value="NONE">Bebas (Tanpa Batas Gaji Ketat)</option>
                </select>
                {ruleCfg.salaryCapMode !== 'NONE' && (
                  <label className="flex items-center gap-2 text-[11px] text-[var(--pxf-text)]">
                    <span>Nilai Batas:</span>
                    <input
                      type="number"
                      min={15}
                      max={150}
                      value={ruleCfg.salaryCapValue}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          onUpdateLeagueRule(selectedRuleLeagueKey, { salaryCapValue: val });
                        }
                      }}
                      className="pxf-input w-20 px-2.5 py-1.5 rounded border font-mono-num"
                    />
                    <span>{ruleCfg.salaryCapMode === 'SCR_PCT' ? '%' : '€M'}</span>
                  </label>
                )}
              </div>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">{ruleCfg.notes}</p>
            </div>

            <div className="pxf-card-alt p-4 rounded-xl border space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Kalender FIFA Matchday
              </span>
              <label className="flex items-center gap-2 text-[11px] text-[var(--pxf-text)] cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={ruleCfg.pauseForFifaBreak}
                  onChange={(e) =>
                    onUpdateLeagueRule(selectedRuleLeagueKey, {
                      pauseForFifaBreak: e.target.checked,
                    })
                  }
                  className="accent-sky-500"
                />
                <span>Jeda Kompetisi saat FIFA Matchday</span>
              </label>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Hindari bentrok jadwal timnas.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="pxf-card rounded-xl border p-4 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Format Liga &amp; Zona Lolos
            </span>
            <h3 className="font-display text-base font-bold text-[var(--pxf-text)]">
              Promosi | Degradasi | Eropa
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
              Divisi teratas memperebutkan tiket UCL, UEL, dan UECL sesuai koefisien liga. Posisi terbawah masuk zona degradasi.
            </p>
          </div>

          <div className="pxf-card rounded-xl border p-4 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Turnamen Antarklub &amp; FIFA
            </span>
            <h3 className="font-display text-base font-bold text-[var(--pxf-text)]">
              Fase Liga | Gugur | Final
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
              UCL, UEL, dan UECL memakai sistem Swiss League Phase (1–8 lolos otomatis, 9–24 play-off). Piala Dunia digelar setiap 4 tahun.
            </p>
          </div>

          <div className="pxf-card rounded-xl border p-4 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Penghargaan &amp; Koefisien
            </span>
            <h3 className="font-display text-base font-bold text-[var(--pxf-text)]">
              Ballon d&apos;Or | FIFA Best
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
              Gol, assist, penyelamatan kiper, dan rating di liga maupun turnamen benua turut mempengaruhi bobot voting tahunan.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
