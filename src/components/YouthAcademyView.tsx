import React, { useState } from 'react';
import { resolveUserClubContext } from '../engine/staffAndRules';
import { CareerState, Player } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatMoney } from '../utils/format';
import { CountryBadge } from './FlagIcon';
import { PlayerPixelAvatar } from './PixelArtwork';

interface YouthAcademyViewProps {
  career: CareerState;
  onPromoteAcademy: (academyPlayerId: string) => void;
  onBack: () => void;
}

type TierFilter = 'ALL' | 'U-14' | 'U-16' | 'U-18' | 'U-21';

export const YouthAcademyView: React.FC<YouthAcademyViewProps> = ({
  career,
  onPromoteAcademy,
  onBack,
}) => {
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');
  const [promotedCard, setPromotedCard] = useState<Player | null>(null);
  const { club } = resolveUserClubContext(career);
  if (!club) return null;
  const academy = career.academyPlayers || [];

  const filtered = academy.filter((p) =>
    tierFilter === 'ALL' ? true : p.academyTier === tierFilter
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl pxf-card border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 rounded-lg pxf-card-alt border hover:border-emerald-500/60 text-xs font-semibold text-[var(--pxf-text)] cursor-pointer shrink-0"
            >
              Kembali
            </button>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
                Akademi Muda
              </h2>
              <p className="text-xs text-[var(--pxf-text-muted)]">
                Fasilitas Level{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {club.facilities.youthLevel}/5
                </strong>{' '}
                | Kelompok usia U-14 hingga U-21
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(['ALL', 'U-14', 'U-16', 'U-18', 'U-21'] as TierFilter[]).map((t) => {
              const count = t === 'ALL' ? academy.length : academy.filter((p) => p.academyTier === t).length;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTierFilter(t);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer border transition-colors whitespace-nowrap ${
                    tierFilter === t
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                      : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                  }`}
                >
                  {t === 'ALL' ? `Semua (${count})` : `${t} (${count})`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--pxf-text)]">
            Jadwal rekrutmen baru: <strong className="text-sky-700 dark:text-sky-300">1 Januari</strong> &amp;{' '}
            <strong className="text-sky-700 dark:text-sky-300">1 Agustus</strong>
          </span>
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            Pemain usia 22 tahun otomatis promosi ke tim utama
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl pxf-card border p-8 text-center text-xs text-[var(--pxf-text-muted)] space-y-1">
          <p className="font-semibold text-[var(--pxf-text)]">Tidak ada pemain di kategori {tierFilter}.</p>
          <p>Lulusan akademi baru bergabung setiap 1 Januari dan 1 Agustus.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const nearAutoPromotion = p.age >= 21;
            return (
              <div
                key={p.id}
                className={`rounded-xl pxf-card border p-4 flex flex-col justify-between gap-3.5 text-xs ${
                  nearAutoPromotion ? 'border-amber-500/50' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerPixelAvatar
                      name={p.name}
                      kitColor={club.primaryColor}
                      size={48}
                      nationality={p.nationality}
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-[var(--pxf-text)] text-sm">{p.name}</h3>
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                          {p.academyTier || 'U-18'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-mono-num font-bold text-[10px]">
                          {p.role}
                        </span>
                        {p.wonderkid && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                            Bakat Langka
                          </span>
                        )}
                        {nearAutoPromotion && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/45 text-amber-800 dark:text-amber-200 font-bold text-[10px]">
                            Promosi 22 Thn
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--pxf-text-muted)] mt-1">
                        <CountryBadge
                          nationality={p.nationality}
                          secondaryNationality={p.age < 18 ? p.secondaryNationality : undefined}
                          size={13}
                        />
                        {p.age < 18 && p.secondaryNationality ? (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/35 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold">
                            Dwi-Paspor
                          </span>
                        ) : null}
                        <span>| Usia {p.age} thn</span>
                        <span>| {formatMoney(p.marketValueEurM, career.currency)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono-num shrink-0 bg-[var(--pxf-surface)] border border-[var(--pxf-border)] rounded-lg px-2.5 py-1.5">
                    <span className="block text-[9.5px] text-[var(--pxf-text-muted)]">OVR / POT</span>
                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {p.ovr}{' '}
                      <span className="text-amber-600 dark:text-amber-400">/ {p.potential}</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pxf-card-alt p-2.5 rounded-lg border font-mono-num text-[11px] text-center">
                  {p.pos === 'GK' ? (
                    <>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">DIV</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.div ?? p.attributes.gkReflex}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">HAN</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.han ?? Math.max(40, p.attributes.gkReflex - 2)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">KIC</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.kic ?? p.attributes.pas}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">REF</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.ref ?? p.attributes.gkReflex}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">SPD</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.spd ?? p.attributes.pac}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">POS</span>{' '}
                        <strong className="text-[var(--pxf-text)]">
                          {p.attributes.pos ?? p.attributes.def}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">PAC</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.pac}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">SHO</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.sho}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">PAS</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.pas}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">DRI</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.dri}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">DEF</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.def}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pxf-text-muted)]">PHY</span>{' '}
                        <strong className="text-[var(--pxf-text)]">{p.attributes.phy}</strong>
                      </div>
                    </>
                  )}
                </div>

                {/* Multi-Age OVR Projection Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg pxf-card-alt border text-[11px]">
                  <span className="text-[var(--pxf-text-muted)] font-semibold">Proyeksi OVR:</span>
                  <div className="flex items-center gap-3 font-mono-num">
                    {[16, 18, 21]
                      .filter((targetAge) => targetAge >= p.age)
                      .map((targetAge) => {
                        const yearsAhead = targetAge - p.age;
                        const projected = Math.min(
                          p.potential,
                          Math.round(
                            p.ovr +
                              (p.potential - p.ovr) *
                                Math.min(1, yearsAhead / Math.max(1, 22 - p.age))
                          )
                        );
                        return (
                          <span key={targetAge} className="text-[var(--pxf-text)]">
                            {targetAge} thn:{' '}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {projected}
                            </strong>
                          </span>
                        );
                      })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[var(--pxf-border)]">
                  <span className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                    Kelebihan: <strong className="text-[var(--pxf-text)] font-medium">{(p.strengths || ['Potensi Tinggi']).join(' | ')}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={p.age < 16}
                    onClick={() => {
                      soundEngine.playGoalFanfare();
                      setPromotedCard(p);
                      onPromoteAcademy(p.id);
                    }}
                    title={
                      p.age < 16
                        ? 'Pemain akademi baru dapat dipromosikan ke tim utama minimal usia 16 tahun.'
                        : 'Promosikan ke Tim Utama'
                    }
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-400 text-white font-semibold shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    {p.age < 16 ? 'Min. 16 Thn' : 'Promosikan'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Animated Card-Reveal Modal on Youth Promotion */}
      {promotedCard && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="academy-promotion-modal"
          onClick={() => setPromotedCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#0b2633] via-[#0e2230] to-[#081520] p-5 text-center shadow-2xl overflow-hidden animate-pxf-pop-in"
          >
            {/* Lightweight shimmer sweep */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent animate-pxf-loader-shine" />

            {/* Floating pixel sparkles */}
            {[
              { left: '14%', top: '18%', delay: '0s', bg: 'bg-amber-300' },
              { left: '84%', top: '16%', delay: '0.25s', bg: 'bg-emerald-400' },
              { left: '22%', top: '68%', delay: '0.5s', bg: 'bg-sky-300' },
              { left: '78%', top: '62%', delay: '0.75s', bg: 'bg-amber-400' },
            ].map((sp, i) => (
              <span
                key={i}
                style={{ left: sp.left, top: sp.top, animationDelay: sp.delay }}
                className={`pointer-events-none absolute w-2 h-2 rounded-[2px] ${sp.bg} animate-pxf-sparkle`}
              />
            ))}

            <div className="relative z-10 space-y-3">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider animate-pxf-stamp">
                Promosi Tim Utama!
              </div>

              <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-amber-500/25 border-2 border-emerald-400/70 flex items-center justify-center shadow-lg">
                <PlayerPixelAvatar
                  name={promotedCard.name}
                  kitColor={club.primaryColor}
                  size={64}
                  nationality={promotedCard.nationality}
                />
              </div>

              <div>
                <h3 className="font-display text-xl font-extrabold text-white leading-tight">
                  {promotedCard.name}
                </h3>
                <div className="flex items-center justify-center gap-1.5 mt-1 text-xs text-slate-300">
                  <CountryBadge nationality={promotedCard.nationality} size={14} />
                  <span>{promotedCard.role}</span>
                  <span>|</span>
                  <span>{promotedCard.age} thn</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-900/80 border border-slate-700/80 p-2.5 font-mono-num">
                <div>
                  <p className="text-[10px] text-slate-400">OVR</p>
                  <p className="text-lg font-extrabold text-emerald-400">{promotedCard.ovr}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">POT</p>
                  <p className="text-lg font-extrabold text-amber-300">{promotedCard.potential}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Nilai</p>
                  <p className="text-xs font-bold text-sky-300 pt-1.5">
                    {formatMoney(promotedCard.marketValueEurM, career.currency)}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-300">
                Resmi bergabung ke skuad senior <strong className="text-white">{club.name}</strong>.
              </p>

              <button
                type="button"
                onClick={() => setPromotedCard(null)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-md"
              >
                Mantap!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
