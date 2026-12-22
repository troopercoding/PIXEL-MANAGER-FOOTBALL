import { User } from 'firebase/auth';
import React, { useEffect, useState } from 'react';
import { CareerState, CurrencyCode } from '../types/game';
import { AudioSettings, PXF_BGM_TRACKS, soundEngine } from '../utils/audio';
import { formatDateID } from '../utils/format';
import { OfflineSaveEnvelope, SaveSlotIndex } from '../utils/offlineSaves';
import { ClubCrest } from './PixelArtwork';

export type ScreenThemeMode = 'default' | 'light' | 'dark';

interface SettingsViewProps {
  career: CareerState;
  firebaseUser: User | null;
  cloudStatus: string | null;
  cloudBusy: boolean;
  themeMode: ScreenThemeMode;
  offlineSlots: [OfflineSaveEnvelope | null, OfflineSaveEnvelope | null];
  onSaveOfflineSlot: (slotIndex: SaveSlotIndex) => void;
  onLoadOfflineSlot: (slotIndex: SaveSlotIndex) => void;
  onDeleteOfflineSlot: (slotIndex: SaveSlotIndex) => void;
  onChangeThemeMode: (mode: ScreenThemeMode) => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onManualCloudSave: () => void;
  onManualCloudLoad: () => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onExportSave: () => void;
  onResetCareer: () => void;
  onBack: () => void;
}

const THEME_MODES: { id: ScreenThemeMode; label: string; desc: string; swatch: string }[] = [
  {
    id: 'default',
    label: 'Cerah Warna-Warni',
    desc: 'Standar ceria biru, hijau & emas',
    swatch: 'from-sky-400 via-emerald-400 to-amber-300',
  },
  {
    id: 'light',
    label: 'Cerah Pastel',
    desc: 'Terang bersih & lembut di mata',
    swatch: 'from-cyan-300 via-white to-emerald-300',
  },
  {
    id: 'dark',
    label: 'Gelap (Opsi)',
    desc: 'Mode malam stadion redup',
    swatch: 'from-slate-900 via-teal-900 to-sky-900',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  career,
  firebaseUser,
  cloudStatus,
  cloudBusy,
  themeMode,
  offlineSlots,
  onSaveOfflineSlot,
  onLoadOfflineSlot,
  onDeleteOfflineSlot,
  onChangeThemeMode,
  onGoogleSignIn,
  onGoogleSignOut,
  onManualCloudSave,
  onManualCloudLoad,
  onChangeCurrency,
  onExportSave,
  onResetCareer,
  onBack,
}) => {
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(soundEngine.settings);
  const [bgmPlaying, setBgmPlaying] = useState<boolean>(soundEngine.isBgmPlaying);
  const [crowdPlaying, setCrowdPlaying] = useState<boolean>(soundEngine.isCrowdPlaying);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotIndex | null>(null);

  useEffect(() => {
    const unsub = soundEngine.subscribe((next, isBgm, isCrowd) => {
      setAudioSettings(next);
      setBgmPlaying(isBgm);
      setCrowdPlaying(isCrowd);
    });
    return () => {
      unsub();
      if (soundEngine.isCrowdPlaying) {
        soundEngine.stopCrowd();
      }
    };
  }, []);

  const channels: {
    key: 'master' | 'bgm' | 'sfx' | 'crowd';
    label: string;
    volume: number;
    muted: boolean;
  }[] = [
    {
      key: 'master',
      label: 'Volume Master',
      volume: audioSettings.masterVolume,
      muted: audioSettings.masterMuted,
    },
    {
      key: 'bgm',
      label: 'Musik Latar (BGM)',
      volume: audioSettings.bgmVolume,
      muted: audioSettings.bgmMuted,
    },
    {
      key: 'sfx',
      label: 'Efek Suara (SFX)',
      volume: audioSettings.sfxVolume,
      muted: audioSettings.sfxMuted,
    },
    {
      key: 'crowd',
      label: 'Atmosfer Stadion',
      volume: audioSettings.crowdVolume,
      muted: audioSettings.crowdMuted,
    },
  ];

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-lg pxf-card-alt border hover:border-emerald-500/60 text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          Kembali
        </button>
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
            Pengaturan
          </h2>
          <p className="text-xs text-[var(--pxf-text-muted)]">
            Simpan, tampilan, audio, &amp; akun.
          </p>
        </div>
      </div>

      <div
        data-testid="offline-save-panel"
        className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
              Slot Simpan
            </h3>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Simpan progres di perangkat.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold whitespace-nowrap">
            2 Slot Lokal
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {([0, 1] as SaveSlotIndex[]).map((slotIdx) => {
            const slot = offlineSlots[slotIdx];
            const isConfirmingDelete = confirmDeleteSlot === slotIdx;
            const savedAtLabel = slot?.meta.savedAtISO
              ? new Date(slot.meta.savedAtISO).toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : null;

            return (
              <div
                key={slotIdx}
                data-testid={`settings-save-slot-${slotIdx + 1}`}
                className="p-4 rounded-xl pxf-card-alt border space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[var(--pxf-text)]">
                      Slot {slotIdx + 1}
                    </span>
                    {slot ? (
                      <span className="text-[10px] font-mono-num text-[var(--pxf-text-muted)]">
                        Tersimpan {savedAtLabel}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-500/15 text-[var(--pxf-text-muted)] text-[10px] font-semibold">
                        Kosong
                      </span>
                    )}
                  </div>

                  {slot ? (
                    <div className="flex items-center gap-3 p-2.5 rounded-lg pxf-card border">
                      <ClubCrest
                        name={slot.meta.clubName}
                        primaryColor={slot.meta.clubPrimaryColor}
                        secondaryColor={slot.meta.clubSecondaryColor}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[var(--pxf-text)] truncate">
                          {slot.meta.clubName}
                        </p>
                        <p className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                          {slot.meta.leagueName} ({slot.meta.divName}) | {slot.meta.managerName}
                        </p>
                        <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                          Musim {slot.meta.seasonLabel} | {formatDateID(slot.meta.currentDateISO, false)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg pxf-card border text-[11px] text-[var(--pxf-text-muted)]">
                      Kosong. Tekan <strong>Save</strong> untuk menyimpan.
                    </div>
                  )}
                </div>

                {isConfirmingDelete && slot ? (
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      Hapus riwayat Slot {slotIdx + 1}?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteOfflineSlot(slotIdx);
                          setConfirmDeleteSlot(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSlot(null)}
                        className="px-3 py-1.5 rounded-lg pxf-card border font-semibold text-[11px] whitespace-nowrap cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveOfflineSlot(slotIdx);
                        setConfirmDeleteSlot(null);
                      }}
                      className="flex-1 min-w-[82px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs whitespace-nowrap cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={!slot}
                      onClick={() => onLoadOfflineSlot(slotIdx)}
                      className="flex-1 min-w-[92px] px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs whitespace-nowrap cursor-pointer"
                    >
                      Lanjutkan
                    </button>
                    <button
                      type="button"
                      disabled={!slot}
                      onClick={() => setConfirmDeleteSlot(slotIdx)}
                      className="px-3 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs whitespace-nowrap cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 Screen Theme Selector */}
      <div className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
              Tema Layar
            </h3>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Sesuaikan tampilan layar.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold whitespace-nowrap">
            {THEME_MODES.find((m) => m.id === themeMode)?.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {THEME_MODES.map((m) => {
            const active = themeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onChangeThemeMode(m.id);
                  soundEngine.play('confirm');
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/40'
                    : 'pxf-card-alt hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold whitespace-nowrap text-[var(--pxf-text)]">
                    {m.label}
                  </span>
                  {active && (
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold whitespace-nowrap">
                      Dipilih
                    </span>
                  )}
                </div>
                <div className={`h-2.5 w-full rounded-full bg-gradient-to-r ${m.swatch} mt-2 border border-black/10`} />
                <p className="text-[11px] text-[var(--pxf-text-muted)] mt-1.5">{m.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Channel 16-bit Offline Audio Mixer */}
      <div className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
              Audio &amp; Musik
            </h3>
            <p className="text-[var(--pxf-text-muted)]">
              Musik aktif di menu, mati saat laga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (bgmPlaying) soundEngine.stopBGM();
                else soundEngine.playBGM();
              }}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap cursor-pointer ${
                bgmPlaying
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'pxf-card-alt border hover:border-emerald-500/50'
              }`}
            >
              {bgmPlaying ? 'Hentikan Musik' : 'Putar Musik'}
            </button>
            <button
              type="button"
              onClick={() => soundEngine.toggleCrowd()}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap cursor-pointer ${
                crowdPlaying
                  ? 'bg-sky-600 hover:bg-sky-500 text-white'
                  : 'pxf-card-alt border hover:border-sky-500/50'
              }`}
            >
              {crowdPlaying ? 'Crowd ON' : 'Crowd OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.resetDefaults();
                soundEngine.play('cling');
              }}
              className="px-3 py-2 rounded-xl pxf-card-alt border hover:border-emerald-500/50 font-semibold whitespace-nowrap cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-sky-500/12 border border-sky-500/35 text-[11px] text-sky-800 dark:text-sky-200">
          <strong>{PXF_BGM_TRACKS[0].name}</strong> — {PXF_BGM_TRACKS[0].desc}
        </div>

        {/* 4 Independent Channel Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {channels.map((ch) => {
            const pct = Math.round(ch.volume * 100);
            return (
              <div
                key={ch.key}
                className="p-3.5 rounded-xl pxf-card-alt border space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`slider-${ch.key}`}
                    className="font-bold text-xs whitespace-nowrap text-[var(--pxf-text)]"
                  >
                    {ch.label}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] font-bold text-emerald-600 dark:text-emerald-400 w-9 text-right">
                      {ch.muted ? 'MUTE' : `${pct}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => soundEngine.toggleMute(ch.key)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                        ch.muted
                          ? 'bg-rose-600 text-white'
                          : 'pxf-card border hover:border-emerald-500/50 text-[var(--pxf-text)]'
                      }`}
                    >
                      {ch.muted ? 'Buka Mute' : 'Bisukan'}
                    </button>
                  </div>
                </div>
                <input
                  id={`slider-${ch.key}`}
                  type="range"
                  min={0}
                  max={100}
                  value={pct}
                  onChange={(e) => soundEngine.setVolume(ch.key, Number(e.target.value) / 100)}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            );
          })}
        </div>

        {/* Soundboard Preview Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] text-[var(--pxf-text-muted)] font-semibold mr-1">
            Tes SFX:
          </span>
          <button
            type="button"
            onClick={() => soundEngine.play('cling')}
            className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-emerald-500/50 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
          >
            Klik Menu
          </button>
          <button
            type="button"
            onClick={() => soundEngine.play('whistleFoul')}
            className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-amber-500/50 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
          >
            Peluit Wasit
          </button>
          <button
            type="button"
            onClick={() => soundEngine.playGoalFanfare()}
            className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-sky-500/50 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
          >
            Fanfare Gol
          </button>
          <button
            type="button"
            onClick={() => soundEngine.play('levelUp')}
            className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-emerald-500/50 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
          >
            Naik Level
          </button>
        </div>
      </div>

      {/* Firebase Google Auth & Cloud Save */}
      <div className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
              Cloud Save
            </h3>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Sinkron karier lewat akun Google.
            </p>
          </div>
          {firebaseUser ? (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold truncate max-w-[220px]">
              {firebaseUser.email || firebaseUser.displayName}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg pxf-card-alt border text-[11px] whitespace-nowrap">
              Belum Login
            </span>
          )}
        </div>

        {cloudStatus && (
          <div className="p-2.5 rounded-lg pxf-card-alt border text-xs text-sky-700 dark:text-sky-400 font-medium">
            {cloudStatus}
          </div>
        )}

        <div className="flex flex-wrap gap-2 text-xs">
          {!firebaseUser ? (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={onGoogleSignIn}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              Masuk Google
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onManualCloudSave}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold whitespace-nowrap cursor-pointer"
              >
                {cloudBusy ? 'Menyimpan...' : 'Simpan Cloud'}
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onManualCloudLoad}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-semibold whitespace-nowrap cursor-pointer"
              >
                Muat Cloud
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onGoogleSignOut}
                className="px-3.5 py-2 rounded-lg pxf-card-alt border hover:border-rose-500/50 font-semibold whitespace-nowrap cursor-pointer"
              >
                Keluar
              </button>
            </>
          )}
        </div>
      </div>

      {/* Currency & Save Export / Reset */}
      <div className="rounded-xl pxf-card border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3.5 text-xs">
        <div className="flex items-center gap-3">
          <label
            htmlFor="settings-currency"
            className="font-semibold whitespace-nowrap text-[var(--pxf-text)]"
          >
            Mata Uang:
          </label>
          <select
            id="settings-currency"
            value={career.currency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            className="px-3 py-2 rounded-lg pxf-input border font-semibold"
          >
            <option value="EUR">EUR (€ Euro)</option>
            <option value="IDR">IDR (Rp Rupiah)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onExportSave}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap cursor-pointer"
          >
            Ekspor Save (.json)
          </button>
          <button
            type="button"
            onClick={onResetCareer}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold whitespace-nowrap cursor-pointer"
          >
            Mulai Karier Baru
          </button>
        </div>
      </div>
    </div>
  );
};
