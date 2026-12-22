import { User } from 'firebase/auth';
import { Cloud, Play, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateID } from '../utils/format';
import { OfflineSaveEnvelope, SaveSlotIndex } from '../utils/offlineSaves';
import { ClubCrest } from './PixelArtwork';

const LOGO_GAME_URL = '/assets/pmf-logo.png';

interface TitleScreenProps {
  offlineSlots: [OfflineSaveEnvelope | null, OfflineSaveEnvelope | null];
  firebaseUser: User | null;
  cloudStatus: string | null;
  onGoogleSignIn: () => void;
  onStartNewCareer: () => void;
  onLoadOfflineSlot: (slotIndex: SaveSlotIndex) => void;
  onDeleteOfflineSlot: (slotIndex: SaveSlotIndex) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  offlineSlots,
  firebaseUser,
  cloudStatus,
  onGoogleSignIn,
  onStartNewCareer,
  onLoadOfflineSlot,
  onDeleteOfflineSlot,
}) => {
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotIndex | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (confirmDeleteSlot !== null) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartNewCareer();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmDeleteSlot, onStartNewCareer]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden overscroll-lock pxf-shell-bg flex flex-col items-center justify-center px-4 py-6 sm:px-8 sm:py-8">
      {/* Subtle Stadium Floodlight Glow Backdrop */}
      <div className="absolute inset-0 pointer-events-none opacity-45">
        <svg
          viewBox="0 0 1440 900"
          className="w-full h-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="titleGlowCenter" cx="50%" cy="32%" r="45%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
              <stop offset="60%" stopColor="#0ea5e9" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#071923" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1440" height="900" fill="url(#titleGlowCenter)" />
          <ellipse
            cx="720"
            cy="780"
            rx="540"
            ry="130"
            fill="none"
            stroke="#10b981"
            strokeOpacity="0.16"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Minimal Top-Right Cloud Button */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-6 z-20">
        {firebaseUser ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <Cloud className="w-3.5 h-3.5" />
            <span>{firebaseUser.displayName || firebaseUser.email}</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg pxf-card border hover:border-sky-500/60 text-xs font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-sky-500" />
            <span>Login Cloud</span>
          </button>
        )}
      </div>

      {/* Centered Clean Front Page: Large Frameless Logo + Title + Start + 2 Save Slots */}
      <div className="relative z-10 w-full max-w-3xl mx-auto flex flex-col items-center text-center gap-4 sm:gap-5 [@media(max-height:480px)]:gap-2.5">
        <img
          src={LOGO_GAME_URL}
          alt="Logo Pixel Manager Football"
          className="w-36 h-36 sm:w-48 sm:h-48 md:w-52 md:h-52 [@media(max-height:480px)]:w-24 [@media(max-height:480px)]:h-24 object-contain drop-shadow-[0_14px_30px_rgba(14,165,233,0.32)] select-none"
        />

        <div className="flex flex-col items-center gap-1.5 [@media(max-height:480px)]:gap-0.5">
          <h1 className="font-logo-main flex flex-col items-center leading-none">
            <span className="pxf-title-top text-[1.95rem] sm:text-[2.65rem] [@media(max-height:480px)]:text-xl tracking-[0.06em]">
              PIXEL MANAGER
            </span>
            <span className="pxf-title-bottom text-[2.45rem] sm:text-[3.35rem] [@media(max-height:480px)]:text-2xl tracking-[0.12em] -mt-0.5">
              FOOTBALL
            </span>
          </h1>
          {cloudStatus && (
            <p className="text-xs text-sky-600 dark:text-sky-400 font-medium pt-1">{cloudStatus}</p>
          )}
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onStartNewCareer}
          className="inline-flex items-center justify-center gap-2 px-8 py-3 [@media(max-height:480px)]:py-2 [@media(max-height:480px)]:px-6 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white font-bold text-sm sm:text-base [@media(max-height:480px)]:text-xs shadow-lg shadow-sky-500/25 transition-transform active:scale-[0.98] cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Mulai Karier Baru</span>
        </button>

        {/* Compact 2-Slot Offline Saves */}
        <div
          data-testid="title-offline-slots"
          className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 [@media(max-height:480px)]:gap-2 pt-1 text-left"
        >
          {([0, 1] as SaveSlotIndex[]).map((slotIdx) => {
            const slot = offlineSlots[slotIdx];
            const isConfirming = confirmDeleteSlot === slotIdx;

            return (
              <div
                key={slotIdx}
                data-testid={`title-save-slot-${slotIdx + 1}`}
                className="p-3.5 rounded-xl pxf-card border flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--pxf-text)]">
                    Slot Penyimpanan {slotIdx + 1}
                  </span>
                  {slot ? (
                    <span className="text-[11px] font-mono-num text-emerald-500 font-semibold">
                      {formatDateID(slot.meta.currentDateISO, false)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--pxf-text-muted)]">
                      Kosong
                    </span>
                  )}
                </div>

                {slot ? (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubCrest
                        name={slot.meta.clubName}
                        primaryColor={slot.meta.clubPrimaryColor}
                        secondaryColor={slot.meta.clubSecondaryColor}
                        size={30}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[var(--pxf-text)] truncate">
                          {slot.meta.clubName}
                        </p>
                        <p className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                          {slot.meta.managerName} | {slot.meta.seasonLabel}
                        </p>
                      </div>
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-semibold text-rose-400">
                          Hapus slot ini?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteOfflineSlot(slotIdx);
                              setConfirmDeleteSlot(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlot(null)}
                            className="px-2.5 py-1.5 rounded-lg pxf-card-alt border font-semibold text-[11px] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onLoadOfflineSlot(slotIdx)}
                          className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                        >
                          Lanjutkan
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus Slot ${slotIdx + 1}`}
                          onClick={() => setConfirmDeleteSlot(slotIdx)}
                          className="px-2.5 py-2 rounded-lg bg-rose-600/85 hover:bg-rose-600 text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--pxf-text-muted)] py-1">
                    Belum ada data tersimpan.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
