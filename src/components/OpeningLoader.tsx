import React, { useEffect, useState } from 'react';

const LOGO_GAME_URL = '/assets/pmf-logo.png';

interface OpeningLoaderProps {
  onComplete: () => void;
}

export const OpeningLoader: React.FC<OpeningLoaderProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState<number>(0);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  useEffect(() => {
    let rafId = 0;
    let finishTimer: number | null = null;
    let exitTimer: number | null = null;
    const DURATION_MS = 1050;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setProgress(100);
        finishTimer = window.setTimeout(() => {
          setIsLeaving(true);
          exitTimer = window.setTimeout(() => {
            onComplete();
          }, 180);
        }, 120);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (finishTimer !== null) window.clearTimeout(finishTimer);
      if (exitTimer !== null) window.clearTimeout(exitTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onComplete}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') onComplete();
      }}
      data-testid="intro-splash"
      aria-label={`Memuat Pixel Manager Football ${progress}%`}
      className={`fixed inset-0 z-50 pxf-shell-bg flex flex-col items-center justify-center p-6 cursor-pointer select-none overscroll-lock transition-opacity duration-200 ${
        isLeaving ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_52%_42%_at_50%_44%,rgba(45,212,191,0.20),transparent_72%)]" />

      <div className="relative z-10 w-full max-w-xs flex flex-col items-center text-center gap-4">
        <img
          src={LOGO_GAME_URL}
          alt="Logo Pixel Manager Football"
          className="w-36 h-36 sm:w-44 sm:h-44 object-contain drop-shadow-[0_18px_36px_rgba(34,184,207,0.34)] animate-pxf-logo-float"
        />

        <div className="flex flex-col items-center">
          <h1 className="font-logo-main flex flex-col items-center leading-none">
            <span className="pxf-title-top text-[1.65rem] sm:text-3xl tracking-[0.06em]">
              PIXEL MANAGER
            </span>
            <span className="pxf-title-bottom text-[2rem] sm:text-[2.35rem] tracking-[0.12em] -mt-0.5">
              FOOTBALL
            </span>
          </h1>
        </div>

        {/* Compact snappy 0% -> 100% progress bar */}
        <div className="w-full max-w-[230px] space-y-1.5 pt-2">
          <div className="relative h-2.5 w-full rounded-full bg-[#061520] border border-[#256978]/80 p-[2px] overflow-hidden">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 overflow-hidden"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-pxf-loader-shine" />
            </div>
          </div>
          <p
            data-testid="opening-load-percent"
            className="font-logo-emblem text-sm font-bold text-teal-300 tracking-wider"
          >
            {progress}%
          </p>
        </div>
      </div>
    </div>
  );
};
