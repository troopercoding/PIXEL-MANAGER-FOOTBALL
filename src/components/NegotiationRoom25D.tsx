import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getNextTransferWindowInfo } from '../engine/calendarAndFixtures';
import { CareerState, Player, TransferClauses } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID, formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';

export interface CompletedNegotiationDeal {
  player: Player;
  type: 'PERMANENT' | 'LOAN';
  feeEurM: number;
  wageEurK: number;
  contractYears: number;
  joinImmediately: boolean;
  effectiveDateISO: string;
  windowLabel: string;
  fromClubName: string;
  clauses?: TransferClauses;
}

interface NegotiationRoom25DProps {
  career: CareerState;
  player: Player;
  fromClubName: string;
  clubBudgetEurM: number;
  clubName: string;
  clubReputation: number;
  clubPrimaryColor: string;
  mode?: 'BUY' | 'SELL' | 'LOAN_OUT';
  initialFeeEurM?: number;
  counterpartyClubName?: string;
  onCompleteDeal: (deal: CompletedNegotiationDeal) => void;
  onCompleteOutgoingDeal?: (finalFeeEurM: number, clauses?: TransferClauses) => void;
  onCancelOffer?: (player: Player) => void;
  onClose: () => void;
}

interface DialogueEntry {
  id: string;
  speaker: 'Manager' | 'Agen Pemain' | 'Pemain' | 'Sistem';
  text: string;
}

type SquadRoleOffer = 'Pemain Kunci' | 'Starter' | 'Rotasi';

export const NegotiationRoom25D: React.FC<NegotiationRoom25DProps> = ({
  career,
  player,
  fromClubName,
  clubBudgetEurM,
  clubName,
  clubReputation,
  clubPrimaryColor,
  mode = 'BUY',
  initialFeeEurM,
  counterpartyClubName,
  onCompleteDeal,
  onCompleteOutgoingDeal,
  onCancelOffer,
  onClose,
}) => {
  const isOutgoing = mode === 'SELL' || mode === 'LOAN_OUT';
  const isFreeAgent = !isOutgoing && player.clubId === 'free-market';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const windowInfo = useMemo(
    () => getNextTransferWindowInfo(career.currentDateISO),
    [career.currentDateISO]
  );

  const mediaHype = career.mediaHypeMap?.[player.id];
  const hypeMultiplier = mediaHype?.multiplier ?? 1;
  const hypedValuationEurM = Math.max(
    0.2,
    Math.round(player.marketValueEurM * hypeMultiplier * 10) / 10
  );

  const [dealType, setDealType] = useState<'PERMANENT' | 'LOAN'>(
    mode === 'LOAN_OUT' ? 'LOAN' : 'PERMANENT'
  );
  const [joinImmediately, setJoinImmediately] = useState<boolean>(
    windowInfo.isCurrentlyOpen
  );
  const [feeEurM, setFeeEurM] = useState<number>(
    isFreeAgent ? 0 : (initialFeeEurM ?? hypedValuationEurM)
  );
  const [wageEurK, setWageEurK] = useState<number>(
    Math.max(5, Math.round(player.wageEurK * 1.1))
  );
  const [contractYears, setContractYears] = useState<number>(4);
  const [squadRole, setSquadRole] = useState<SquadRoleOffer>('Starter');
  const [buyBackEurM, setBuyBackEurM] = useState<number>(0);
  const [sellOnPct, setSellOnPct] = useState<number>(isFreeAgent ? 0 : 10);
  const [releaseClauseEurM, setReleaseClauseEurM] = useState<number>(
    Math.round(hypedValuationEurM * 1.8 * 10) / 10
  );
  const [goalBonusEurK, setGoalBonusEurK] = useState<number>(10);
  const [appearanceBonusEurK, setAppearanceBonusEurK] = useState<number>(5);
  const [pitchBonus, setPitchBonus] = useState<number>(0);
  const [usedPitches, setUsedPitches] = useState<string[]>([]);
  const [offerSubmitted, setOfferSubmitted] = useState<boolean>(false);
  const [activeSpeaker, setActiveSpeaker] = useState<'Manager' | 'Agen' | 'Pemain'>('Manager');
  const [animPulseKey, setAnimPulseKey] = useState<number>(1);
  const [mobileTab, setMobileTab] = useState<'offer' | 'clauses' | 'chat'>('offer');
  const [dialogue, setDialogue] = useState<DialogueEntry[]>(() =>
    isOutgoing
      ? [
          {
            id: 'init-out-1',
            speaker: 'Agen Pemain',
            text: `Direktur ${counterpartyClubName || fromClubName} siap membahas transfer ${
              mode === 'LOAN_OUT' ? 'pinjaman' : 'permanen'
            } ${player.name} dengan tawaran pembuka ${formatMoney(initialFeeEurM ?? hypedValuationEurM, career.currency)}.`,
          },
          {
            id: 'init-out-2',
            speaker: 'Pemain',
            text: `Saya menghargai proyek ${clubName} selama ini dan siap mendengarkan hasil diskusi antara kedua klub.`,
          },
        ]
      : isFreeAgent
      ? [
          {
            id: 'init-fa-1',
            speaker: 'Agen Pemain',
            text: `${player.name} berstatus Agen Bebas (kontrak habis), sehingga biaya transfernya Rp 0 / Gratis. Fokus negosiasi hanya pada gaji mingguan, peran skuad, dan durasi kontrak.`,
          },
          {
            id: 'init-fa-2',
            speaker: 'Pemain',
            text: `Saya siap bergabung ke ${clubName} secara gratis dan nilai pasar saya akan menyesuaikan reputasi tim setelah resmi dikontrak.`,
          },
        ]
      : [
          {
            id: 'init-1',
            speaker: 'Agen Pemain',
            text: mediaHype
              ? `Rumor di The Newspaper ("${mediaHype.headline}") membuat valuasi ${player.name} ikut bergeser ke sekitar ${formatMoney(hypedValuationEurM, career.currency)}.`
              : `Selamat datang di ruang negosiasi, ${career.manager.name}. Klien saya (${player.name}) siap mendengarkan proyek ${clubName}.`,
          },
          {
            id: 'init-2',
            speaker: 'Pemain',
            text: windowInfo.isCurrentlyOpen
              ? `Bursa transfer sedang terbuka. Saya ingin tahu peran, klausul kontrak, dan tawaran gaji saya di ${clubName}.`
              : `Saat ini bursa tutup, namun kami terbuka membahas pra-kontrak untuk ${windowInfo.nextWindowLabel}.`,
          },
        ]
  );

  const effectiveLoanFee = Math.max(0.2, Math.round(hypedValuationEurM * 0.16 * 10) / 10);

  const handleToggleType = (nextType: 'PERMANENT' | 'LOAN') => {
    if (isFreeAgent && nextType === 'LOAN') return;
    setDealType(nextType);
    setOfferSubmitted(false);
    if (isFreeAgent) {
      setFeeEurM(0);
      setContractYears(4);
    } else if (nextType === 'LOAN') {
      setFeeEurM(effectiveLoanFee);
      setContractYears(1);
    } else {
      setFeeEurM(hypedValuationEurM);
      setContractYears(4);
    }
    setAnimPulseKey((k) => k + 1);
  };

  // Compute real-time Player Interest / Outgoing Deal Chance % (0 - 100)
  const outgoingMaxAcceptedEurM = useMemo(() => {
    const base = initialFeeEurM ?? hypedValuationEurM;
    return Math.max(0.2, Math.round(base * (1.16 + pitchBonus * 0.01) * 10) / 10);
  }, [initialFeeEurM, hypedValuationEurM, pitchBonus]);

  const interestPct = useMemo(() => {
    if (isOutgoing) {
      const ratio = feeEurM / Math.max(0.2, outgoingMaxAcceptedEurM);
      const rawOut = ratio <= 0.9 ? 94 : ratio <= 1.0 ? 82 : ratio <= 1.08 ? 60 : 28;
      return Math.max(12, Math.min(98, Math.round(rawOut + pitchBonus * 0.6)));
    }
    const baseMarket = Math.max(0.3, hypedValuationEurM);
    const targetFee = dealType === 'LOAN' ? baseMarket * 0.15 : baseMarket;
    const feeRatio = feeEurM / targetFee;
    const feeScore = isFreeAgent
      ? 16
      : feeRatio >= 1.1
      ? 18
      : feeRatio >= 0.95
      ? 12
      : feeRatio >= 0.85
      ? 4
      : -16;

    const wageRatio = wageEurK / Math.max(5, player.wageEurK);
    const wageScore =
      wageRatio >= 1.25
        ? 22
        : wageRatio >= 1.05
        ? 14
        : wageRatio >= 0.9
        ? 5
        : -18;

    const roleScore =
      squadRole === 'Pemain Kunci' ? 14 : squadRole === 'Starter' ? 6 : -10;
    const clauseBonus =
      (goalBonusEurK >= 15 ? 4 : goalBonusEurK >= 5 ? 2 : 0) +
      (appearanceBonusEurK >= 8 ? 3 : 0) +
      (sellOnPct >= 15 ? 3 : 0) +
      (buyBackEurM > 0 ? 2 : 0);
    const repDiff = (clubReputation - (player.ovr - 5)) * 0.65;
    const timingBonus = joinImmediately ? 4 : 2;
    const raw =
      42 + feeScore + wageScore + roleScore + clauseBonus + repDiff + pitchBonus + timingBonus;
    return Math.max(8, Math.min(99, Math.round(raw)));
  }, [
    isOutgoing,
    isFreeAgent,
    outgoingMaxAcceptedEurM,
    hypedValuationEurM,
    player.wageEurK,
    player.ovr,
    dealType,
    feeEurM,
    wageEurK,
    squadRole,
    goalBonusEurK,
    appearanceBonusEurK,
    sellOnPct,
    buyBackEurM,
    clubReputation,
    pitchBonus,
    joinImmediately,
  ]);

  const interestMood =
    interestPct >= 75
      ? { label: 'Sangat Berminat', color: 'text-emerald-400', bar: 'bg-emerald-500' }
      : interestPct >= 55
      ? { label: 'Berminat', color: 'text-sky-400', bar: 'bg-sky-500' }
      : interestPct >= 38
      ? { label: 'Ragu-Ragu', color: 'text-amber-400', bar: 'bg-amber-500' }
      : { label: 'Kurang Berminat', color: 'text-rose-400', bar: 'bg-rose-500' };

  const pushLines = (
    entries: Omit<DialogueEntry, 'id'>[],
    speaker: 'Manager' | 'Agen' | 'Pemain'
  ) => {
    setActiveSpeaker(speaker);
    setAnimPulseKey((k) => k + 1);
    setDialogue((prev) => [
      ...entries.map((e, i) => ({ ...e, id: `${Date.now()}-${i}` })),
      ...prev.slice(0, 8),
    ]);
  };

  const handlePitch = (pitchId: string, label: string, delta: number, quote: string) => {
    if (usedPitches.includes(pitchId)) return;
    soundEngine.playClick();
    setUsedPitches((prev) => [...prev, pitchId]);
    setPitchBonus((b) => b + delta);
    pushLines(
      [
        {
          speaker: 'Pemain',
          text: quote,
        },
        {
          speaker: 'Manager',
          text: `[Argumen: ${label}] Kami membangun ${clubName} dengan Anda sebagai bagian penting proyek kami.`,
        },
      ],
      'Pemain'
    );
  };

  const handleSubmitOffer = () => {
    if (isOutgoing) {
      if (feeEurM > outgoingMaxAcceptedEurM) {
        soundEngine.playClick();
        setOfferSubmitted(false);
        pushLines(
          [
            {
              speaker: 'Agen Pemain',
              text: `${counterpartyClubName || fromClubName} merasa permintaan ${formatMoney(feeEurM, career.currency)} terlalu tinggi. Limit maksimal mereka sekitar ${formatMoney(outgoingMaxAcceptedEurM, career.currency)}.`,
            },
          ],
          'Agen'
        );
        return;
      }
      soundEngine.playGoalFanfare();
      setOfferSubmitted(true);
      pushLines(
        [
          {
            speaker: 'Agen Pemain',
            text: `Kabar baik! ${counterpartyClubName || fromClubName} menyetujui nominal ${formatMoney(feeEurM, career.currency)} beserta klausul yang diajukan.`,
          },
          {
            speaker: 'Pemain',
            text: `Saya siap menuntaskan kepindahan ini. Silakan tekan Sepakati & Lepas Pemain!`,
          },
        ],
        'Pemain'
      );
      return;
    }

    if (!isFreeAgent && feeEurM > clubBudgetEurM) {
      soundEngine.playClick();
      pushLines(
        [
          {
            speaker: 'Sistem',
            text: `Anggaran klub (${formatMoney(clubBudgetEurM, career.currency)}) tidak mencukupi untuk nilai transfer ${formatMoney(feeEurM, career.currency)}.`,
          },
        ],
        'Agen'
      );
      return;
    }

    const minAcceptedFee = isFreeAgent
      ? 0
      : dealType === 'LOAN'
      ? Math.max(0.15, hypedValuationEurM * 0.12)
      : Math.max(0.2, hypedValuationEurM * 0.9);

    if (!isFreeAgent && feeEurM < minAcceptedFee) {
      soundEngine.playClick();
      setOfferSubmitted(false);
      pushLines(
        [
          {
            speaker: 'Agen Pemain',
            text: `${fromClubName} menolak biaya ${formatMoney(feeEurM, career.currency)}. Mereka meminta minimal sekitar ${formatMoney(minAcceptedFee, career.currency)}.`,
          },
        ],
        'Agen'
      );
      return;
    }

    if (interestPct < 55) {
      soundEngine.playClick();
      setOfferSubmitted(false);
      pushLines(
        [
          {
            speaker: 'Pemain',
            text: `Minat saya masih ${interestPct}%. Coba naikkan tawaran gaji (${formatWeeklyWage(Math.round(player.wageEurK * 1.15), career.currency)}) atau beri peran lebih baik.`,
          },
        ],
        'Pemain'
      );
      return;
    }

    soundEngine.playGoalFanfare();
    setOfferSubmitted(true);
    pushLines(
      [
        {
          speaker: 'Pemain',
          text: isFreeAgent
            ? `Saya tertarik dengan tawaran kontrak bebas biaya di ${clubName} (minat ${interestPct}%). Nilai pasar saya siap disesuaikan setelah tanda tangan!`
            : `Saya puas dengan tawaran ini! Minat saya ${interestPct}% dan saya siap menandatangani kontrak bersama ${clubName}.`,
        },
        {
          speaker: 'Agen Pemain',
          text: isFreeAgent
            ? `Tidak ada biaya transfer untuk klub asal (${formatMoney(0, career.currency)}). Silakan tekan Sepakati & Tanda Tangani!`
            : `Klub ${fromClubName} dan kami sudah sepakat secara prinsip. Silakan tekan tombol Sepakati & Tanda Tangani!`,
        },
      ],
      'Pemain'
    );
  };

  const handleConfirmDeal = () => {
    const clausesPayload: TransferClauses = {
      buyBackEurM: buyBackEurM > 0 ? buyBackEurM : undefined,
      sellOnPct: sellOnPct > 0 ? sellOnPct : undefined,
      releaseClauseEurM: releaseClauseEurM > 0 ? releaseClauseEurM : undefined,
      goalBonusEurK: goalBonusEurK > 0 ? goalBonusEurK : undefined,
      appearanceBonusEurK: appearanceBonusEurK > 0 ? appearanceBonusEurK : undefined,
    };

    if (isOutgoing && onCompleteOutgoingDeal) {
      soundEngine.playWhistle();
      onCompleteOutgoingDeal(Math.round(feeEurM * 100) / 100, clausesPayload);
      return;
    }

    const canJoinNow = windowInfo.isCurrentlyOpen && joinImmediately;
    const mmdd = career.currentDateISO.slice(5);
    const yr = career.currentDateISO.slice(0, 4);
    const effectiveDateISO = canJoinNow
      ? career.currentDateISO
      : windowInfo.isCurrentlyOpen
      ? getNextTransferWindowInfo(
          mmdd <= '02-28' ? `${yr}-03-01` : `${yr}-09-01`
        ).nextEffectiveDateISO
      : windowInfo.nextEffectiveDateISO;

    const targetLabel = canJoinNow
      ? windowInfo.currentWindowLabel
      : windowInfo.isCurrentlyOpen
      ? getNextTransferWindowInfo(
          mmdd <= '02-28' ? `${yr}-03-01` : `${yr}-09-01`
        ).nextWindowLabel
      : windowInfo.nextWindowLabel;

    soundEngine.playWhistle();
    onCompleteDeal({
      player,
      type: isFreeAgent ? 'PERMANENT' : dealType,
      feeEurM: isFreeAgent ? 0 : Math.round(feeEurM * 100) / 100,
      wageEurK,
      contractYears: !isFreeAgent && dealType === 'LOAN' ? 1 : contractYears,
      joinImmediately: canJoinNow,
      effectiveDateISO,
      windowLabel: targetLabel,
      fromClubName,
      clauses: clausesPayload,
    });
  };

  // 2.5D Animated Boardroom Canvas (runs brief pulse animation on interaction, then pauses rAF)
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;
    const startTime = performance.now();
    const ANIM_DURATION_MS = 1450;

    const drawPixelSeatedPerson = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      opts: {
        skin: string;
        hair: string;
        outfit: string;
        accent: string;
        bob: number;
        gesture: number;
        facing: 'right' | 'left';
        glasses?: boolean;
        beard?: boolean;
        isHappy?: boolean;
        isTense?: boolean;
        label: string;
      }
    ) => {
      // Chair backrest behind seated figure
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 18, cy - 34, 36, 36);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 18, cy - 34, 36, 36);

      const yOff = Math.round(opts.bob);

      // Torso / Suit / Jersey
      ctx.fillStyle = opts.outfit;
      ctx.fillRect(cx - 14, cy - 16 + yOff, 28, 22);
      // Collar / Lapel
      ctx.fillStyle = opts.accent;
      ctx.fillRect(cx - 4, cy - 16 + yOff, 8, 12);

      // Animated Arm gesturing toward table
      const armDir = opts.facing === 'right' ? 1 : -1;
      const armReach = Math.round(12 + opts.gesture * 5);
      ctx.fillStyle = opts.outfit;
      ctx.fillRect(
        opts.facing === 'right' ? cx + 10 : cx - 10 - armReach,
        cy - 8 + yOff - Math.round(opts.gesture * 4),
        armReach,
        6
      );
      ctx.fillStyle = opts.skin;
      ctx.fillRect(
        cx + armDir * (10 + armReach - 4),
        cy - 8 + yOff - Math.round(opts.gesture * 4),
        5,
        5
      );

      // Head
      ctx.fillStyle = opts.skin;
      ctx.fillRect(cx - 10, cy - 36 + yOff, 20, 18);

      // Hair
      ctx.fillStyle = opts.hair;
      ctx.fillRect(cx - 11, cy - 40 + yOff, 22, 7);

      // Glasses
      if (opts.glasses) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 7, cy - 30 + yOff, 5, 3);
        ctx.fillRect(cx + 2, cy - 30 + yOff, 5, 3);
        ctx.fillRect(cx - 2, cy - 29 + yOff, 4, 1);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 5, cy - 29 + yOff, 2, 3);
        ctx.fillRect(cx + 3, cy - 29 + yOff, 2, 3);
      }

      // Beard
      if (opts.beard) {
        ctx.fillStyle = opts.hair;
        ctx.fillRect(cx - 9, cy - 22 + yOff, 18, 5);
      } else {
        // Mouth mood
        ctx.fillStyle = opts.isHappy ? '#10b981' : opts.isTense ? '#f43f5e' : '#7c2d12';
        ctx.fillRect(cx - 3, cy - 22 + yOff, 6, 2);
      }

      // Nameplate tag below figure
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(cx - 42, cy + 12, 84, 16);
      ctx.strokeStyle = opts.accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 42, cy + 12, 84, 16);
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(opts.label, cx, cy + 23);
    };

    const renderFrame = (now: number) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(120, Math.round(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = Math.min(1, h / 195);
      const elapsed = now - startTime;
      const activeAnim = elapsed < ANIM_DURATION_MS;
      const t = activeAnim ? elapsed * 0.008 : 0;

      // 1. 2.5D Room Walls & Panoramic Stadium Window
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0b1322');
      bgGrad.addColorStop(0.55, '#111c32');
      bgGrad.addColorStop(1, '#090f1b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Panoramic Glass Window
      const winX = w * 0.14;
      const winW = w * 0.72;
      const winTop = Math.round(8 * s);
      const winH = Math.round(64 * s);
      ctx.fillStyle = '#071426';
      ctx.fillRect(winX, winTop, winW, winH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(winX, winTop, winW, winH);
      for (let bx = winX + 10; bx < winX + winW - 14; bx += 22) {
        const bh = Math.round((14 + ((bx * 13) % 24)) * s);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, winTop + winH - bh, 14, bh);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx + 4, winTop + winH - bh + 4, 3, 3);
      }

      // 2.5D Floor Perspective
      const horizonY = Math.round(h * 0.56);
      ctx.fillStyle = '#141e30';
      ctx.beginPath();
      ctx.moveTo(w * 0.08, horizonY);
      ctx.lineTo(w * 0.92, horizonY);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Interest mood lamp glow in room center
      ctx.fillStyle =
        interestPct >= 65
          ? 'rgba(16, 185, 129, 0.16)'
          : interestPct >= 42
          ? 'rgba(250, 204, 21, 0.12)'
          : 'rgba(244, 63, 94, 0.16)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, horizonY + 8 * s, w * 0.28, 30 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      const mgrSpeak = activeSpeaker === 'Manager' && activeAnim ? Math.abs(Math.sin(t)) : 0;
      const agentSpeak = activeSpeaker === 'Agen' && activeAnim ? Math.abs(Math.sin(t)) : 0;
      const playerSpeak = activeSpeaker === 'Pemain' && activeAnim ? Math.abs(Math.sin(t)) : 0;

      // 2.5D Wooden Negotiation Desk
      const deskY = Math.round(h * 0.62);
      const deskTopH = Math.round(28 * s);
      const deskFrontH = Math.round(18 * s);
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(w * 0.2, deskY);
      ctx.lineTo(w * 0.8, deskY);
      ctx.lineTo(w * 0.86, deskY + deskTopH);
      ctx.lineTo(w * 0.14, deskY + deskTopH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#271003';
      ctx.fillRect(w * 0.14, deskY + deskTopH, w * 0.72, deskFrontH);

      // Contract papers + laptop on desk
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(w * 0.44, deskY + Math.round(6 * s), Math.round(22 * s), Math.round(14 * s));
      ctx.fillStyle = '#10b981';
      ctx.fillRect(w * 0.46, deskY + Math.round(10 * s), Math.round(14 * s), 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.29, deskY + Math.round(8 * s), Math.round(24 * s), Math.round(12 * s));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(w * 0.3, deskY + Math.round(10 * s), Math.round(22 * s), Math.round(8 * s));

      // Seated Characters (scaled proportionally inside compact mobile canvas)
      const figScale = Math.max(0.68, Math.min(1, h / 195));
      const drawScaledPerson = (cx: number, cy: number, opts: Parameters<typeof drawPixelSeatedPerson>[3]) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(figScale, figScale);
        drawPixelSeatedPerson(ctx, 0, 0, opts);
        ctx.restore();
      };

      const seatedY = deskY - Math.round(4 * s);
      drawScaledPerson(Math.round(w * 0.21), seatedY, {
        skin: career.manager.appearance.skinTone,
        hair: career.manager.appearance.hairColor,
        outfit: career.manager.appearance.suitColor,
        accent: clubPrimaryColor,
        bob: Math.sin(t * 0.7) * (mgrSpeak ? 2 : 0.4),
        gesture: mgrSpeak,
        facing: 'right',
        glasses: career.manager.appearance.glasses,
        beard: career.manager.appearance.beard,
        isHappy: true,
        label: 'Manager',
      });

      drawScaledPerson(Math.round(w * 0.55), seatedY - Math.round(5 * s), {
        skin: '#eab696',
        hair: '#334155',
        outfit: '#1e293b',
        accent: '#f59e0b',
        bob: Math.sin(t * 0.8 + 1) * (agentSpeak ? 2 : 0.3),
        gesture: agentSpeak,
        facing: 'left',
        glasses: true,
        label: isOutgoing ? (counterpartyClubName || 'Pembeli').slice(0, 10) : 'Agen',
      });

      drawScaledPerson(Math.round(w * 0.79), seatedY, {
        skin: '#d99973',
        hair: '#0f172a',
        outfit: '#0284c7',
        accent: '#facc15',
        bob: Math.sin(t * 0.9 + 2) * (playerSpeak ? 2.2 : 0.5),
        gesture: playerSpeak,
        facing: 'left',
        isHappy: interestPct >= 62,
        isTense: interestPct < 40,
        label: (player.name.split(' ').pop() || 'Pemain').slice(0, 10),
      });

      // Compact interest badge top-right of canvas
      const isCompact = w < 420;
      const badgeW = isCompact ? 82 : 156;
      const badgeH = isCompact ? 26 : 34;
      const badgeX = w - badgeW - 8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(badgeX, 8, badgeW, badgeH);
      ctx.strokeStyle = interestPct >= 65 ? '#10b981' : interestPct >= 45 ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(badgeX, 8, badgeW, badgeH);
      ctx.font = isCompact ? '700 8px "Plus Jakarta Sans", sans-serif' : '700 9px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(isOutgoing ? 'PELUANG' : 'MINAT', badgeX + 7, isCompact ? 17 : 20);
      ctx.font = isCompact ? '800 11px monospace' : '800 11px monospace';
      ctx.fillStyle = interestPct >= 65 ? '#34d399' : interestPct >= 45 ? '#38bdf8' : '#fb7185';
      ctx.fillText(
        isCompact ? `${interestPct}%` : `${interestPct}% (${interestMood.label})`,
        badgeX + 7,
        isCompact ? 29 : 34
      );

      if (activeAnim && !cancelled) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    const canvas = canvasRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && canvas
        ? new ResizeObserver(() => {
            if (!cancelled) rafId = requestAnimationFrame(renderFrame);
          })
        : null;
    if (ro && canvas) ro.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [
    animPulseKey,
    activeSpeaker,
    interestPct,
    interestMood.label,
    career.manager.appearance,
    clubPrimaryColor,
    player.name,
  ]);

  const latestDialogue = dialogue[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-1.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ruang Negosiasi ${player.name}`}
    >
      <div className="w-full max-w-4xl rounded-2xl pxf-card border overflow-hidden max-h-[96dvh] flex flex-col shadow-2xl">
        {/* Compact Header */}
        <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-b border-[var(--pxf-border)] pxf-card-alt flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-display text-sm sm:text-xl font-bold text-[var(--pxf-text)] truncate leading-tight">
                {isOutgoing
                  ? `${mode === 'LOAN_OUT' ? 'Pinjamkan' : 'Jual'} | ${player.name}`
                  : player.name}
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-mono-num text-[10px] font-bold shrink-0">
                {player.role} {player.ovr}/{player.potential}
              </span>
              {isFreeAgent && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                  Gratis
                </span>
              )}
              {mediaHype && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                  Hype {hypeMultiplier >= 1 ? '+' : ''}
                  {Math.round((hypeMultiplier - 1) * 100)}%
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-[var(--pxf-text-muted)] mt-0.5 truncate">
              <CountryBadge nationality={player.nationality} size={13} />
              <span className="truncate">
                {isOutgoing ? counterpartyClubName || fromClubName : fromClubName}
              </span>
              <span>|</span>
              <span className="font-mono-num shrink-0">
                {isFreeAgent
                  ? 'Agen Bebas'
                  : `Val ${formatMoney(hypedValuationEurM, career.currency)}`}
              </span>
              <span className="hidden sm:inline">|</span>
              <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400 font-mono-num font-semibold">
                Kas {formatMoney(clubBudgetEurM, career.currency)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-lg pxf-card border hover:border-emerald-500/60 text-[11px] font-semibold text-[var(--pxf-text)] shrink-0 cursor-pointer"
          >
            Kembali
          </button>
        </div>

        {/* Pinned Animation + Live Interest + Latest Chat Strip (always visible on mobile!) */}
        <div className="shrink-0 border-b border-[var(--pxf-border)] bg-[#090f1b]">
          <canvas
            ref={canvasRef}
            data-testid="negotiation-25d-canvas"
            className="w-full block h-[126px] sm:h-[188px]"
          />
          <div className="px-3 py-1.5 pxf-card-alt border-t border-[var(--pxf-border)] flex items-center justify-between gap-2 text-[10px] sm:text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-20 sm:w-32 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
                <div
                  className={`h-full transition-all duration-300 ${interestMood.bar}`}
                  style={{ width: `${interestPct}%` }}
                />
              </div>
              <span
                className={`font-mono-num font-bold truncate ${
                  interestPct >= 75
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : interestPct >= 55
                    ? 'text-sky-600 dark:text-sky-400'
                    : interestPct >= 38
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {interestPct}% | {interestMood.label}
              </span>
            </div>
            <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
              Budget {formatMoney(clubBudgetEurM, career.currency)}
            </span>
          </div>
          {latestDialogue && (
            <div
              className={`px-3 py-1.5 border-t text-[11px] leading-snug lg:hidden ${
                latestDialogue.speaker === 'Manager'
                  ? 'bg-emerald-950/75 border-emerald-500/30 text-emerald-100'
                  : latestDialogue.speaker === 'Pemain'
                  ? 'bg-sky-950/75 border-sky-500/30 text-sky-100'
                  : latestDialogue.speaker === 'Agen Pemain'
                  ? 'bg-amber-950/75 border-amber-500/30 text-amber-100'
                  : 'bg-rose-950/75 border-rose-500/30 text-rose-100'
              }`}
            >
              <strong className="mr-1">{latestDialogue.speaker}:</strong>
              <span className="line-clamp-2">{latestDialogue.text}</span>
            </div>
          )}
        </div>

        {/* Mobile Compact Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-[var(--pxf-border)] pxf-card-alt lg:hidden shrink-0 text-[11px]">
          {(
            [
              { id: 'offer', label: 'Tawaran' },
              { id: 'clauses', label: 'Rayuan & Klausul' },
              { id: 'chat', label: `Chat (${dialogue.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id)}
              className={`py-1.5 px-2 rounded-lg font-bold transition-colors cursor-pointer ${
                mobileTab === t.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'pxf-card text-[var(--pxf-text-muted)] border'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body (short & clean on mobile, 2-column on desktop) */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* Left: Offer Configuration */}
            <div
              className={`lg:col-span-7 space-y-2.5 ${
                mobileTab === 'chat' ? 'hidden lg:block' : 'block'
              }`}
            >
              {/* Primary Offer Tab on Mobile (always visible on lg) */}
              <div
                className={`rounded-xl pxf-card-alt border p-2.5 sm:p-3.5 space-y-2.5 ${
                  mobileTab === 'offer' ? 'block' : 'hidden lg:block'
                }`}
              >
                {/* Type Toggle */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleType('PERMANENT')}
                    className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      dealType === 'PERMANENT'
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                        : 'pxf-card border text-[var(--pxf-text)] hover:border-emerald-500/50'
                    }`}
                  >
                    Permanen
                  </button>
                  <button
                    type="button"
                    disabled={isFreeAgent}
                    onClick={() => handleToggleType('LOAN')}
                    className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      dealType === 'LOAN'
                        ? 'bg-sky-600 border-sky-500 text-white shadow-sm'
                        : 'pxf-card border text-[var(--pxf-text)] hover:border-sky-500/50'
                    }`}
                  >
                    {isFreeAgent ? 'Pinjam (N/A)' : 'Pinjam (1 Msm)'}
                  </button>
                </div>

                {/* Compact Window Info */}
                <div className="px-2.5 py-1.5 rounded-lg pxf-card border flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
                  <span className="text-[var(--pxf-text-muted)] truncate">
                    {windowInfo.isCurrentlyOpen
                      ? !isOutgoing && !isFreeAgent
                        ? 'Bursa buka | Keputusan maks. 2 hari.'
                        : 'Bursa buka | Pilih waktu gabung:'
                      : `Pra-kontrak | Gabung ${formatDateID(windowInfo.nextEffectiveDateISO, false)}`}
                  </span>
                  {windowInfo.isCurrentlyOpen && (
                    <select
                      aria-label="Waktu Bergabung"
                      value={joinImmediately ? 'now' : 'next'}
                      onChange={(e) => setJoinImmediately(e.target.value === 'now')}
                      className="px-2 py-1 rounded pxf-input border text-[10px] shrink-0"
                    >
                      <option value="now">Sekarang</option>
                      <option value="next">Bursa Depan</option>
                    </select>
                  )}
                </div>

                {/* Fee & Wage Inputs (always 2-col even on mobile!) */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="nego-fee" className="block text-[10px] sm:text-[11px] text-[var(--pxf-text)] font-semibold mb-0.5">
                      {isFreeAgent ? 'Transfer (Gratis)' : dealType === 'LOAN' ? 'Biaya Pinjam (€M)' : 'Biaya (€M)'}
                    </label>
                    <input
                      id="nego-fee"
                      type="number"
                      step="0.2"
                      min={isFreeAgent ? '0' : '0.1'}
                      disabled={isFreeAgent}
                      value={isFreeAgent ? 0 : feeEurM}
                      onChange={(e) => {
                        if (isFreeAgent) return;
                        const val = Number(e.target.value);
                        setFeeEurM(Number.isFinite(val) ? Math.max(0, val) : 0);
                        setOfferSubmitted(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg pxf-input border font-mono-num text-xs disabled:opacity-70"
                    />
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 truncate">
                      {formatMoney(isFreeAgent ? 0 : feeEurM, career.currency)}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="nego-wage" className="block text-[10px] sm:text-[11px] text-[var(--pxf-text)] font-semibold mb-0.5">
                      Gaji/Mgg (€K)
                    </label>
                    <input
                      id="nego-wage"
                      type="number"
                      step="2"
                      min="2"
                      value={wageEurK}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setWageEurK(Number.isFinite(val) ? Math.max(2, val) : 2);
                        setOfferSubmitted(false);
                        setAnimPulseKey((k) => k + 1);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg pxf-input border font-mono-num text-xs"
                    />
                    <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5 truncate">
                      {formatWeeklyWage(wageEurK, career.currency)}
                    </p>
                  </div>
                </div>

                {/* Squad Role & Contract Duration (always 2-col!) */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="nego-role" className="block text-[10px] sm:text-[11px] text-[var(--pxf-text)] font-semibold mb-0.5">
                      Peran Skuad
                    </label>
                    <select
                      id="nego-role"
                      value={squadRole}
                      onChange={(e) => {
                        setSquadRole(e.target.value as SquadRoleOffer);
                        setOfferSubmitted(false);
                        setAnimPulseKey((k) => k + 1);
                      }}
                      className="w-full px-2 py-1.5 rounded-lg pxf-input border text-[11px]"
                    >
                      <option value="Pemain Kunci">Kunci (+Minat)</option>
                      <option value="Starter">Starter</option>
                      <option value="Rotasi">Rotasi</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="nego-years" className="block text-[10px] sm:text-[11px] text-[var(--pxf-text)] font-semibold mb-0.5">
                      Durasi
                    </label>
                    <select
                      id="nego-years"
                      disabled={dealType === 'LOAN'}
                      value={dealType === 'LOAN' ? 1 : contractYears}
                      onChange={(e) => setContractYears(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded-lg pxf-input border text-[11px] disabled:opacity-50"
                    >
                      {dealType === 'LOAN' ? (
                        <option value={1}>1 Musim</option>
                      ) : (
                        <>
                          <option value={2}>2 Tahun</option>
                          <option value={3}>3 Tahun</option>
                          <option value={4}>4 Tahun</option>
                          <option value={5}>5 Tahun</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Persuasion Pitches + Clauses (dedicated mobile tab, always visible on lg) */}
              <div
                className={`rounded-xl pxf-card-alt border p-2.5 sm:p-3.5 space-y-2.5 ${
                  mobileTab === 'clauses' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="space-y-1.5">
                  <p className="text-[10px] sm:text-[11px] font-semibold text-[var(--pxf-text-muted)]">
                    Rayuan Manager (+Minat):
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={usedPitches.includes('trophy')}
                      onClick={() =>
                        handlePitch(
                          'trophy',
                          'Proyek Juara',
                          8,
                          `Ambisi ${clubName} memburu trofi sangat menggoda bagi karier saya!`
                        )
                      }
                      className="px-2 py-1.5 rounded-lg pxf-card border hover:border-emerald-500/60 disabled:opacity-40 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      + Proyek Juara
                    </button>
                    <button
                      type="button"
                      disabled={usedPitches.includes('minutes')}
                      onClick={() =>
                        handlePitch(
                          'minutes',
                          'Jaminan Menit Bermain',
                          9,
                          'Menit bermain reguler sangat penting untuk perkembangan OVR saya.'
                        )
                      }
                      className="px-2 py-1.5 rounded-lg pxf-card border hover:border-sky-500/60 disabled:opacity-40 text-[10px] font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
                    >
                      + Menit Bermain
                    </button>
                    <button
                      type="button"
                      disabled={usedPitches.includes('bonus')}
                      onClick={() =>
                        handlePitch(
                          'bonus',
                          'Bonus & Fasilitas VIP',
                          6,
                          'Paket bonus gol dan fasilitas latihan klub terlihat profesional.'
                        )
                      }
                      className="px-2 py-1.5 rounded-lg pxf-card border hover:border-amber-500/60 disabled:opacity-40 text-[10px] font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
                    >
                      + Bonus &amp; VIP
                    </button>
                    <button
                      type="button"
                      disabled={usedPitches.includes('marquee')}
                      onClick={() =>
                        handlePitch(
                          'marquee',
                          'Bintang Utama',
                          7,
                          `Menjadi wajah utama proyek ${clubName} sangat memotivasi saya!`
                        )
                      }
                      className="px-2 py-1.5 rounded-lg pxf-card border hover:border-purple-500/60 disabled:opacity-40 text-[10px] font-semibold text-purple-700 dark:text-purple-300 cursor-pointer"
                    >
                      + Bintang Utama
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--pxf-border)] space-y-1.5">
                  <p className="text-[10px] sm:text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    Klausul Kontrak:
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div>
                      <label htmlFor="clause-buyback" className="block text-[var(--pxf-text-muted)] mb-0.5">
                        Buy-Back (€M)
                      </label>
                      <input
                        id="clause-buyback"
                        type="number"
                        min="0"
                        step="1"
                        value={buyBackEurM}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setBuyBackEurM(Number.isFinite(val) ? Math.max(0, val) : 0);
                        }}
                        className="w-full px-2 py-1 rounded pxf-input border font-mono-num"
                      />
                    </div>
                    <div>
                      <label htmlFor="clause-sellon" className="block text-[var(--pxf-text-muted)] mb-0.5">
                        Sell-On (%)
                      </label>
                      <input
                        id="clause-sellon"
                        type="number"
                        min="0"
                        max="40"
                        step="5"
                        value={sellOnPct}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSellOnPct(Number.isFinite(val) ? Math.max(0, Math.min(40, val)) : 0);
                        }}
                        className="w-full px-2 py-1 rounded pxf-input border font-mono-num"
                      />
                    </div>
                    <div>
                      <label htmlFor="clause-release" className="block text-[var(--pxf-text-muted)] mb-0.5">
                        Rilis (€M)
                      </label>
                      <input
                        id="clause-release"
                        type="number"
                        min="0"
                        step="1"
                        value={releaseClauseEurM}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setReleaseClauseEurM(Number.isFinite(val) ? Math.max(0, val) : 0);
                        }}
                        className="w-full px-2 py-1 rounded pxf-input border font-mono-num"
                      />
                    </div>
                    <div>
                      <label htmlFor="clause-goal" className="block text-[var(--pxf-text-muted)] mb-0.5">
                        Bonus Gol (€K)
                      </label>
                      <input
                        id="clause-goal"
                        type="number"
                        min="0"
                        step="2"
                        value={goalBonusEurK}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setGoalBonusEurK(Number.isFinite(val) ? Math.max(0, val) : 0);
                        }}
                        className="w-full px-2 py-1 rounded pxf-input border font-mono-num"
                      />
                    </div>
                    <div>
                      <label htmlFor="clause-app" className="block text-[var(--pxf-text-muted)] mb-0.5">
                        Bonus Main (€K)
                      </label>
                      <input
                        id="clause-app"
                        type="number"
                        min="0"
                        step="1"
                        value={appearanceBonusEurK}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setAppearanceBonusEurK(Number.isFinite(val) ? Math.max(0, val) : 0);
                        }}
                        className="w-full px-2 py-1 rounded pxf-input border font-mono-num"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Dialogue History (always visible on lg, tab on mobile) */}
            <div
              className={`lg:col-span-5 flex flex-col gap-2.5 ${
                mobileTab === 'chat' ? 'block' : 'hidden lg:flex'
              }`}
            >
              <div className="rounded-xl pxf-card-alt border p-2.5 sm:p-3.5 space-y-2">
                <h3 className="font-bold text-[var(--pxf-text)] text-xs sm:text-sm">
                  Riwayat Percakapan
                </h3>
                <div className="space-y-1.5 max-h-52 lg:max-h-72 overflow-y-auto pr-0.5">
                  {dialogue.map((d) => (
                    <div
                      key={d.id}
                      className={`p-2 rounded-lg border text-[11px] leading-snug ${
                        d.speaker === 'Manager'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-[var(--pxf-text)]'
                          : d.speaker === 'Pemain'
                          ? 'bg-sky-500/10 border-sky-500/30 text-[var(--pxf-text)]'
                          : d.speaker === 'Agen Pemain'
                          ? 'bg-amber-500/10 border-amber-500/30 text-[var(--pxf-text)]'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-200'
                      }`}
                    >
                      <span className="font-bold block">{d.speaker}</span>
                      <span>{d.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar (1 thumb reach on mobile!) */}
        <div className="shrink-0 p-2.5 sm:px-4 sm:py-3 border-t border-[var(--pxf-border)] pxf-card-alt grid grid-cols-12 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleSubmitOffer}
            className="col-span-5 py-2 px-2 sm:px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] sm:text-xs font-semibold cursor-pointer shadow-sm truncate"
          >
            {isOutgoing ? 'Ajukan Harga' : 'Ajukan Tawaran'}
          </button>
          <button
            type="button"
            disabled={!offerSubmitted}
            onClick={handleConfirmDeal}
            className="col-span-5 py-2 px-2 sm:px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[11px] sm:text-xs font-bold cursor-pointer shadow-sm truncate"
          >
            {isOutgoing
              ? 'Sepakati & Lepas'
              : !isFreeAgent
              ? 'Kirim Resmi'
              : windowInfo.isCurrentlyOpen && joinImmediately
              ? 'Sepakati Deal'
              : 'Pra-Kontrak'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              if (onCancelOffer) onCancelOffer(player);
              else onClose();
            }}
            className="col-span-2 py-2 px-1 rounded-xl bg-rose-600/12 hover:bg-rose-600 border border-rose-500/40 text-rose-700 dark:text-rose-200 hover:text-white text-[11px] font-semibold cursor-pointer transition-colors"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
};
