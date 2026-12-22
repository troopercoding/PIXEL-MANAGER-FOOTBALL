import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, Minus, Plus, RotateCcw, Hammer, Clock } from 'lucide-react';
import {
  FACILITY_LABEL_MAP,
  getFacilityConstructionProgress,
  getFacilityUpgradeDays,
} from '../engine/calendarAndFixtures';
import { ClubProfile, CurrencyCode, FacilityConstructionProject, FacilityKind } from '../types/game';
import { formatDateID, formatMoney } from '../utils/format';

interface CampusMap25DProps {
  club: ClubProfile;
  currency: CurrencyCode;
  currentDateISO: string;
  constructions: FacilityConstructionProject[];
  totalClubFunds: number;
  onStartUpgrade: (kind: FacilityKind) => void;
}

const WORLD_W = 1120;
const WORLD_H = 620;

interface BuildingHotspot {
  kind: FacilityKind;
  x: number;
  y: number;
  w: number;
  h: number;
  badgeX: number;
  badgeY: number;
}

const HOTSPOTS: BuildingHotspot[] = [
  { kind: 'stadium', x: 70, y: 185, w: 460, h: 270, badgeX: 296, badgeY: 454 },
  { kind: 'pitch', x: 180, y: 270, w: 240, h: 115, badgeX: 296, badgeY: 382 },
  { kind: 'training', x: 580, y: 170, w: 275, h: 155, badgeX: 718, badgeY: 162 },
  { kind: 'youth', x: 885, y: 170, w: 180, h: 155, badgeX: 975, badgeY: 162 },
  { kind: 'gym', x: 580, y: 375, w: 145, h: 130, badgeX: 652, badgeY: 365 },
  { kind: 'physio', x: 745, y: 375, w: 145, h: 130, badgeX: 817, badgeY: 365 },
  { kind: 'merchandise', x: 910, y: 375, w: 165, h: 135, badgeX: 992, badgeY: 365 },
];

const COST_UNIT: Record<FacilityKind, number> = {
  stadium: 12,
  training: 8,
  youth: 7,
  gym: 5,
  physio: 5,
  pitch: 4,
  merchandise: 6,
};

const DESC_MAP: Record<FacilityKind, string> = {
  stadium: '+6.500 kursi & naikkan hasil tiket tiap laga.',
  training: 'Percepat kenaikan OVR & buka slot staf baru.',
  youth: 'Naikkan potensi lulusan akademi tiap Jan & Agu.',
  gym: 'Percepat pemulihan stamina & bonus EXP gym.',
  physio: 'Tekan risiko cedera & percepat pemulihan pemain.',
  pitch: 'Kualitas rumput naikkan akurasi umpan kandang.',
  merchandise: 'Tambah pemasukan penjualan jersey tiap laga.',
};

function drawWorld(
  ctx: CanvasRenderingContext2D,
  rawTimeSec: number,
  club: ClubProfile,
  constructions: FacilityConstructionProject[],
  currentDateISO: string,
  selectedKind: FacilityKind | null,
  showHotspotRings: boolean
) {
  const timeSec = Math.max(0, rawTimeSec);
  const f = club.facilities;
  const stLv = f.stadiumLevel;
  const trLv = f.trainingLevel;
  const acLv = f.youthLevel;
  const gymLv = f.gymLevel ?? 2;
  const medLv = f.physioLevel ?? 2;
  const pitchLv = f.pitchLevel ?? 2;
  const merchLv = f.merchandiseLevel ?? 2;

  const projectByKind = new Map<FacilityKind, FacilityConstructionProject>();
  for (const p of constructions) projectByKind.set(p.kind, p);

  const primary = club.primaryColor || '#10b981';
  const secondary = club.secondaryColor || '#e2e8f0';

  // 1. Sky backdrop & distant skyline
  const sky = ctx.createLinearGradient(0, 0, 0, 145);
  sky.addColorStop(0, '#071426');
  sky.addColorStop(0.65, '#0f2847');
  sky.addColorStop(1, '#1a4259');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, 145);

  // Twinkling stars
  for (let i = 0; i < 24; i++) {
    const sx = (i * 97 + 31) % WORLD_W;
    const sy = 10 + ((i * 53) % 62);
    const alpha = 0.25 + 0.5 * Math.abs(Math.sin(timeSec * 0.9 + i));
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Drifting pixel clouds
  for (let c = 0; c < 5; c++) {
    const cx = ((timeSec * (8 + c * 2) + c * 250) % (WORLD_W + 140)) - 70;
    const cy = 22 + (c % 3) * 18;
    ctx.fillStyle = 'rgba(148, 197, 224, 0.16)';
    ctx.fillRect(cx, cy, 56, 10);
    ctx.fillRect(cx + 10, cy - 6, 36, 8);
    ctx.fillRect(cx + 22, cy - 10, 18, 6);
  }

  // Distant city skyline silhouettes
  ctx.fillStyle = '#0c1f36';
  for (let bx = 0; bx < WORLD_W; bx += 38) {
    const bh = 22 + ((bx * 29) % 42);
    ctx.fillRect(bx, 145 - bh, 32, bh);
    if (bx % 76 === 0) {
      ctx.fillStyle = '#fef08a66';
      ctx.fillRect(bx + 8, 145 - bh + 8, 4, 4);
      ctx.fillRect(bx + 18, 145 - bh + 18, 4, 4);
      ctx.fillStyle = '#0c1f36';
    }
  }

  // 2. Campus Turf Grounds with subtle mowing bands
  for (let row = 0; row < 12; row++) {
    ctx.fillStyle = row % 2 === 0 ? '#113a27' : '#0f3322';
    ctx.fillRect(0, 145 + row * 40, WORLD_W, 40);
  }
  // Campus perimeter fence line
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 145);
  ctx.lineTo(WORLD_W, 145);
  ctx.stroke();

  // Subtle decorative path border
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 520, WORLD_W - 48, 62);
  ctx.fillStyle = '#334155';
  ctx.fillRect(24, 524, WORLD_W - 48, 54);
  // Road center dashed markings
  ctx.fillStyle = '#cbd5e1';
  for (let rx = 40; rx < WORLD_W - 40; rx += 34) {
    ctx.fillRect(rx, 550, 18, 3);
  }
  // Crosswalks
  for (let cw = 0; cw < 4; cw++) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(540, 527 + cw * 12, 16, 6);
    ctx.fillRect(978, 527 + cw * 12, 16, 6);
  }

  // Vertical boulevard linking stadium & campus buildings
  ctx.fillStyle = '#334155';
  ctx.fillRect(525, 160, 40, 368);
  ctx.fillStyle = '#94a3b8';
  for (let ry = 172; ry < 516; ry += 28) {
    ctx.fillRect(544, ry, 3, 14);
  }

  // Horizontal campus promenade between top & bottom rows
  ctx.fillStyle = '#475569';
  ctx.fillRect(565, 336, 525, 28);
  // Cobblestone plaza under Merchandise Shop
  ctx.fillStyle = '#475569';
  ctx.fillRect(900, 442, 185, 80);
  ctx.fillStyle = '#64748b';
  for (let px = 906; px < 1076; px += 14) {
    for (let py = 448; py < 514; py += 12) {
      ctx.fillRect(px, py, 10, 8);
    }
  }

  // Parking lot beside stadium (bottom-left)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(58, 468, 310, 46);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  for (let p = 0; p < 7; p++) {
    ctx.beginPath();
    ctx.moveTo(98 + p * 38, 472);
    ctx.lineTo(98 + p * 38, 510);
    ctx.stroke();
  }
  const carColors = ['#ef4444', '#38bdf8', '#facc15', '#f8fafc', '#10b981'];
  for (let c = 0; c < Math.min(5, stLv + 1); c++) {
    const cx = 68 + c * 38;
    ctx.fillStyle = carColors[c % carColors.length];
    ctx.fillRect(cx, 482, 22, 14);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(cx + 5, 484, 12, 5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx + 2, 496, 5, 3);
    ctx.fillRect(cx + 15, 496, 5, 3);
  }

  // Moving tiny car along bottom road
  const roadCarX = ((timeSec * 65) % (WORLD_W + 80)) - 40;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(roadCarX, 533, 28, 12);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(roadCarX + 8, 535, 12, 4);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(roadCarX + 4, 545, 5, 3);
  ctx.fillRect(roadCarX + 19, 545, 5, 3);

  const roadCar2X = WORLD_W + 40 - ((timeSec * 52 + 340) % (WORLD_W + 80));
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(roadCar2X, 558, 28, 12);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(roadCar2X + 8, 560, 12, 4);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(roadCar2X + 4, 570, 5, 3);
  ctx.fillRect(roadCar2X + 19, 570, 5, 3);

  // Helpers
  const drawTree = (tx: number, ty: number, scale = 1, seed = 0) => {
    const sway = Math.sin(timeSec * 1.8 + seed) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 4 * scale, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(tx - 3 * scale, ty - 10 * scale, 6 * scale, 13 * scale);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(tx + sway, ty - 15 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(tx - 3 * scale + sway, ty - 18 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawBuilding = (
    x: number,
    y: number,
    bw: number,
    bd: number,
    bh: number,
    front: string,
    side: string,
    roof: string,
    rows: number,
    cols: number
  ) => {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(x + bw * 0.54, y + bd * 0.45, bw * 0.62, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = front;
    ctx.fillRect(x, y - bh, bw, bh + bd * 0.35);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y - bh, bw, 4);

    const padX = 8;
    const winW = Math.max(6, Math.floor((bw - padX * 2 - (cols - 1) * 5) / cols));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = x + padX + c * (winW + 5);
        const wy = y - bh + 10 + r * 14;
        if (wy + 8 < y + bd * 0.25) {
          ctx.fillStyle = (r + c + Math.floor(timeSec * 0.25)) % 3 === 0 ? '#fef08a' : '#bae6fd';
          ctx.fillRect(wx, wy, winW, 8);
        }
      }
    }

    ctx.fillStyle = side;
    ctx.beginPath();
    ctx.moveTo(x + bw, y - bh);
    ctx.lineTo(x + bw + bd * 0.55, y - bh - bd * 0.28);
    ctx.lineTo(x + bw + bd * 0.55, y + bd * 0.08);
    ctx.lineTo(x + bw, y + bd * 0.35);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(x, y - bh);
    ctx.lineTo(x + bd * 0.55, y - bh - bd * 0.28);
    ctx.lineTo(x + bw + bd * 0.55, y - bh - bd * 0.28);
    ctx.lineTo(x + bw, y - bh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  const drawPixelPerson = (
    px: number,
    py: number,
    shirt: string,
    hair: string,
    stepPhase: number,
    carryBag?: string,
    hat?: string
  ) => {
    const legSwing = Math.sin(stepPhase) * 2.5;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 4, py + 1, 8, 3);
    // legs
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 3, py - 4 + legSwing * 0.4, 2.5, 5);
    ctx.fillRect(px + 0.5, py - 4 - legSwing * 0.4, 2.5, 5);
    // torso
    ctx.fillStyle = shirt;
    ctx.fillRect(px - 3.5, py - 11, 7, 7);
    // head
    ctx.fillStyle = '#f3c6a5';
    ctx.fillRect(px - 3, py - 16, 6, 5);
    // hair / helmet
    ctx.fillStyle = hat || hair;
    ctx.fillRect(px - 3.5, py - 18, 7, hat ? 3.5 : 2.5);
    if (carryBag) {
      ctx.fillStyle = carryBag;
      ctx.fillRect(px + 4, py - 8, 4.5, 5.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px + 5, py - 10, 2.5, 2);
    }
  };

  // Perimeter decorative trees
  drawTree(42, 230, 1.15, 0.2);
  drawTree(46, 390, 1.05, 1.1);
  drawTree(512, 185, 0.95, 2.0);
  drawTree(508, 480, 1.1, 2.7);
  drawTree(1090, 200, 1.0, 3.3);
  drawTree(1094, 340, 0.95, 4.1);
  drawTree(410, 492, 0.9, 5.0);

  // 3. STADIUM 2.5D EVOLUTION (Lv 1 Small -> Lv 5 Massive Arena!)
  const stX = 296;
  const stY = 326;
  const tierRx = 112 + stLv * 21;
  const tierRy = 52 + stLv * 9;
  const wallH = stLv === 1 ? 0 : stLv === 2 ? 12 : 18 + stLv * 9;

  if (stLv === 1) {
    // Small village open field with dirt edge, wooden bench & chain-link fence
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(stX - tierRx, stY - tierRy, tierRx * 2, tierRy * 2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(stX - tierRx - 4, stY - tierRy - 4, tierRx * 2 + 8, tierRy * 2 + 8);
    ctx.setLineDash([]);
    // Rustic wooden bench on north edge
    ctx.fillStyle = '#92400e';
    ctx.fillRect(stX - 58, stY - tierRy - 16, 116, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(stX - 52, stY - tierRy - 13, 104, 4);
    // Tiny standing fans
    for (let i = 0; i < 6; i++) {
      drawPixelPerson(
        stX - 46 + i * 18,
        stY - tierRy - 2,
        i % 2 === 0 ? primary : '#e2e8f0',
        '#1e293b',
        timeSec * 3 + i
      );
    }
  } else if (stLv === 2) {
    // Medium dual covered side stands
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(stX - tierRx - 10, stY - tierRy - 18, (tierRx + 10) * 2, (tierRy + 18) * 2);
    // North covered main stand
    ctx.fillStyle = '#475569';
    ctx.fillRect(stX - 132, stY - tierRy - 22, 264, 30);
    ctx.fillStyle = primary;
    ctx.fillRect(stX - 128, stY - tierRy - 16, 256, 10);
    // South open terrace
    ctx.fillStyle = '#334155';
    ctx.fillRect(stX - 124, stY + tierRy - 8, 248, 22);
    ctx.fillStyle = secondary;
    ctx.fillRect(stX - 120, stY + tierRy - 3, 240, 7);
    // East small stand
    ctx.fillStyle = '#475569';
    ctx.fillRect(stX + tierRx - 18, stY - 46, 22, 92);
    // Pixel crowd dots cheering
    for (let c = -112; c <= 112; c += 14) {
      const hop = Math.sin(timeSec * 4 + c) > 0.6 ? -1.5 : 0;
      ctx.fillStyle = c % 28 === 0 ? '#fef08a' : '#38bdf8';
      ctx.fillRect(stX + c, stY - tierRy - 8 + hop, 5, 4);
      ctx.fillRect(stX + c, stY + tierRy - 2 + hop, 5, 4);
    }
  } else {
    // Lv 3, 4, 5 Full 360° Bowl Evolution
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(stX, stY + wallH * 0.48, tierRx + 22, tierRy + 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concrete drum & exterior structural ribs
    ctx.fillStyle = stLv >= 4 ? '#475569' : '#334155';
    ctx.beginPath();
    ctx.ellipse(stX, stY + wallH * 0.34, tierRx + 6, tierRy + 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = primary;
    ctx.lineWidth = stLv >= 4 ? 4 : 2.5;
    ctx.stroke();

    if (stLv >= 4) {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(stX, stY + wallH * 0.16, tierRx + 4, tierRy + 2, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();

      // Glowing VIP entrance gates along lower bowl
      [-0.58, -0.22, 0.22, 0.58].forEach((gx) => {
        const ex = stX + gx * tierRx;
        const ey = stY + wallH * 0.34 + Math.sqrt(Math.max(0.1, 1 - gx * gx)) * tierRy;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ex - 9, ey - 10, 18, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(ex - 6, ey - 7, 12, 3);
      });
    }

    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      if (Math.sin(rad) > -0.1) {
        const rx1 = stX + Math.cos(rad) * (tierRx + 2);
        const ry1 = stY + Math.sin(rad) * (tierRy + 2);
        const ry2 = stY + wallH * 0.34 + Math.sin(rad) * (tierRy + 2);
        ctx.strokeStyle = stLv === 5 ? '#cbd5e1' : '#64748b';
        ctx.lineWidth = stLv >= 4 ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(rx1, ry1);
        ctx.lineTo(rx1, ry2);
        ctx.stroke();
      }
    }

    // Inner seating tiers + animated pixel crowd shimmer
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(stX, stY, tierRx, tierRy, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let r = 0; r < Math.min(4, stLv); r++) {
      const frac = 0.72 + r * 0.062;
      ctx.strokeStyle = r % 2 === 0 ? primary : secondary;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(stX, stY, tierRx * frac, tierRy * frac, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Animated cheering dots on seating ring
    for (let deg = 0; deg < 360; deg += 18) {
      const rad = (deg * Math.PI) / 180;
      const bounce = Math.sin(timeSec * 5 + deg) > 0.65 ? -1.5 : 0;
      ctx.fillStyle = deg % 36 === 0 ? '#fef08a' : '#f8fafc';
      ctx.fillRect(
        stX + Math.cos(rad) * tierRx * 0.8 - 2,
        stY + Math.sin(rad) * tierRy * 0.8 - 2 + bounce,
        3.5,
        3.5
      );
    }
  }

  // Stadium pitch surface (reflects pitchLv!)
  const turfRx = 82 + stLv * 11.5;
  const turfRy = 34 + stLv * 4.2;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(stX, stY + 2, turfRx, turfRy, 0, 0, Math.PI * 2);
  ctx.clip();
  const stripes = 10;
  const sw = (turfRx * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle =
      i % 2 === 0
        ? pitchLv >= 4
          ? '#22c55e'
          : '#16a34a'
        : pitchLv >= 4
        ? '#16a34a'
        : '#15803d';
    ctx.fillRect(stX - turfRx + i * sw, stY - turfRy, sw + 1, turfRy * 2 + 8);
  }
  ctx.restore();
  // Crisp pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(stX - turfRx * 0.74, stY - turfRy * 0.66, turfRx * 1.48, turfRy * 1.32);
  ctx.beginPath();
  ctx.moveTo(stX, stY - turfRy * 0.66);
  ctx.lineTo(stX, stY + turfRy * 0.66);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(stX, stY, 18, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(stX - turfRx * 0.74, stY - turfRy * 0.34, 18, turfRy * 0.68);
  ctx.strokeRect(stX + turfRx * 0.74 - 18, stY - turfRy * 0.34, 18, turfRy * 0.68);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(stX - turfRx * 0.74 - 5, stY - 7, 5, 14);
  ctx.fillRect(stX + turfRx * 0.74, stY - 7, 5, 14);

  // Subtle animated sprinkler shimmer if pitchLv >= 3
  if (pitchLv >= 3 && !projectByKind.has('pitch')) {
    const sprayR = Math.max(0.8, (timeSec * 14) % 16);
    const alpha = Math.max(0, Math.min(0.55, 0.55 - sprayR / 30));
    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(stX - 38, stY - 6, sprayR, Math.max(0.5, sprayR * 0.5), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(stX + 38, stY + 6, sprayR, Math.max(0.5, sprayR * 0.5), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stadium Roof & Lv 5 Sky Towers
  if (stLv === 3) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(stX, stY - 7, tierRx - 9, tierRy - 4, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (stLv >= 4) {
    ctx.strokeStyle = stLv === 5 ? '#f8fafc' : '#cbd5e1';
    ctx.lineWidth = stLv === 5 ? 13 : 9;
    ctx.beginPath();
    ctx.ellipse(stX, stY - 9, tierRx - 8, tierRy - 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(stX, stY - 9, tierRx - 16, tierRy - 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (stLv === 5) {
      // 4 Iconic futuristic glass sky-towers
      [
        [-0.78, -0.66],
        [0.78, -0.66],
        [-0.78, 0.72],
        [0.78, 0.72],
      ].forEach(([ox, oy]) => {
        const tx = stX + ox * tierRx;
        const ty = stY + oy * tierRy;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(tx - 13, ty - 34, 26, 34);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(tx - 10, ty - 28, 20, 4);
        ctx.fillRect(tx - 10, ty - 19, 20, 4);
        ctx.fillRect(tx - 10, ty - 10, 20, 4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(tx, ty - 34, 13, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  // Stadium Scoreboard Header
  if (stLv >= 2) {
    ctx.fillStyle = '#020617';
    ctx.fillRect(stX - 78, stY - tierRy - 34, 156, 20);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    ctx.strokeRect(stX - 78, stY - tierRy - 34, 156, 20);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${club.name.slice(0, 14).toUpperCase()} | LV ${stLv}`, stX, stY - tierRy - 20);
  }

  // Animated Floodlight Pylons & sweeping light beams
  const lightCount = stLv === 1 ? 0 : stLv === 2 ? 2 : Math.min(6, stLv + 1);
  for (let i = 0; i < lightCount; i++) {
    const angle = -Math.PI * 0.86 + (i * Math.PI * 0.72) / Math.max(1, lightCount - 1);
    const lx = stX + Math.cos(angle) * (tierRx + 10);
    const ly = stY + Math.sin(angle) * (tierRy + 6);
    const towerH = 34 + stLv * 6;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = stLv >= 4 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx, ly - towerH);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lx - 13, ly - towerH - 9, 26, 10);
    ctx.fillStyle = '#fef08a';
    for (let b = 0; b < 4; b++) {
      ctx.fillRect(lx - 11 + b * 6, ly - towerH - 7, 4, 6);
    }
    const pulse = 0.06 + 0.025 * Math.sin(timeSec * 2 + i);
    const beamGrad = ctx.createLinearGradient(lx, ly - towerH, stX, stY);
    beamGrad.addColorStop(0, `rgba(254, 240, 138, ${(pulse + stLv * 0.02).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 9, ly - towerH);
    ctx.lineTo(lx + 9, ly - towerH);
    ctx.lineTo(stX + 42, stY + 22);
    ctx.lineTo(stX - 42, stY + 22);
    ctx.closePath();
    ctx.fill();
  }

  // 4. TRAINING CENTER (with LIVE moving pixel players & bouncing football!)
  const trX = 588;
  const trY = 192;
  const trW = 260;
  const trH = 114;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(trX - 6, trY - 6, trW + 12, trH + 12);
  if (trLv === 1) {
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(trX, trY, trW, trH);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(trX + 16, trY + 12, trW - 32, trH - 24);
  } else if (trLv === 2) {
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(trX, trY, trW * 0.78, trH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(trX + 6, trY + 6, trW * 0.78 - 12, trH - 12);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(trX + trW * 0.81, trY + 22, trW * 0.18, 66);
  } else {
    // Full lush pitch + blue tactical agility court (+ analytics hall Lv 4-5!)
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(trX, trY, trW * 0.62, trH);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(trX + 4, trY + 4, trW * 0.62 - 8, trH - 8);
    ctx.beginPath();
    ctx.moveTo(trX + trW * 0.31, trY + 4);
    ctx.lineTo(trX + trW * 0.31, trY + trH - 4);
    ctx.stroke();

    // Blue agility/tennis court
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(trX + trW * 0.65, trY + 44, trW * 0.34, trH - 46);
    ctx.strokeStyle = '#e0f2fe';
    ctx.strokeRect(trX + trW * 0.65 + 4, trY + 48, trW * 0.34 - 8, trH - 54);

    if (trLv >= 4) {
      drawBuilding(
        trX + trW * 0.65,
        trY + 34,
        trW * 0.32,
        18,
        24 + (trLv - 3) * 10,
        '#cbd5e1',
        '#64748b',
        '#94a3b8',
        2,
        3
      );
    }
  }
  // Training orange cones
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(trX + 26 + i * 28, trY + 90, 5, 5);
  }
  // LIVE ANIMATED PLAYERS TRAINING!
  const pitchLeft = trX + 20;
  const pitchRight = trX + (trLv >= 3 ? trW * 0.56 : trW * 0.68);
  const playerCount = Math.min(7, 3 + trLv);
  for (let p = 0; p < playerCount; p++) {
    const orbit = p % 2 === 0;
    const px = orbit
      ? pitchLeft + 18 + Math.sin(timeSec * (1.2 + p * 0.15) + p) * ((pitchRight - pitchLeft) * 0.42) + (pitchRight - pitchLeft) * 0.38
      : pitchLeft + 24 + ((timeSec * 30 + p * 36) % Math.max(40, pitchRight - pitchLeft - 24));
    const py = trY + 26 + (p * 17) % 66;
    drawPixelPerson(px, py, p === 0 ? '#facc15' : primary, p % 2 === 0 ? '#1e293b' : '#78350f', timeSec * 8 + p);
  }
  // Moving pixel football passed back and forth!
  const ballX = pitchLeft + 26 + ((Math.sin(timeSec * 2.4) + 1) / 2) * (pitchRight - pitchLeft - 36);
  const ballY = trY + 58 + Math.cos(timeSec * 4.8) * 10;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(ballX - 2, ballY + 2, 6, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ballX - 2.5, ballY - 2.5, 5, 5);

  // 5. YOUTH ACADEMY BUILDING (Lv 1 -> Lv 5 + junior players)
  const acX = 895;
  const acY = 266;
  const acW = 140;
  const acH = 26 + acLv * 9;
  drawBuilding(acX, acY, acW, 28, acH, acLv >= 4 ? '#2563eb' : '#1d4ed8', '#1e3a8a', '#0284c7', 1 + Math.ceil(acLv / 2), acLv >= 3 ? 4 : 3);
  // Roof triangle accent
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(acX - 4, acY - acH);
  ctx.lineTo(acX + acW / 2, acY - acH - 14 - acLv * 2);
  ctx.lineTo(acX + acW + 4, acY - acH);
  ctx.closePath();
  ctx.fill();
  // Mini youth yard with 3 animated kids
  ctx.fillStyle = '#15803d';
  ctx.fillRect(acX + 8, acY + 12, acW - 16, 26);
  for (let k = 0; k < 3; k++) {
    const kx = acX + 26 + k * 34 + Math.sin(timeSec * 2.5 + k * 2) * 10;
    drawPixelPerson(kx, acY + 30, '#38bdf8', '#0f172a', timeSec * 7 + k);
  }

  // 6. GYM CENTER (Lv 1 -> Lv 5 + athlete bouncing)
  const gymX = 594;
  const gymY = 468;
  const gymW = 112;
  const gymH = 22 + gymLv * 8;
  drawBuilding(gymX, gymY, gymW, 24, gymH, gymLv >= 4 ? '#4f46e5' : '#4338ca', '#312e81', '#6366f1', gymLv >= 3 ? 2 : 1, 3);
  // Animated barbell rooftop sign
  const barLift = Math.abs(Math.sin(timeSec * 3.2)) * 5;
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(gymX + gymW / 2 - 14, gymY - gymH - 16 - barLift, 6, 10);
  ctx.fillRect(gymX + gymW / 2 - 8, gymY - gymH - 12 - barLift, 16, 3);
  ctx.fillRect(gymX + gymW / 2 + 8, gymY - gymH - 16 - barLift, 6, 10);
  // Athlete jogging outside gym
  drawPixelPerson(
    gymX + 28 + ((timeSec * 18) % 64),
    gymY + 22,
    '#a78bfa',
    '#1e293b',
    timeSec * 9
  );

  // 7. PHYSIO CLINIC (Lv 1 -> Lv 5 + pulsing red-cross beacon)
  const medX = 758;
  const medY = 468;
  const medW = 112;
  const medH = 22 + medLv * 8;
  drawBuilding(medX, medY, medW, 24, medH, '#e2e8f0', '#94a3b8', medLv >= 4 ? '#e11d48' : '#be123c', medLv >= 3 ? 2 : 1, 3);
  const pulseCross = Math.sin(timeSec * 4) > 0 ? '#ff4d6d' : '#ef4444';
  ctx.fillStyle = pulseCross;
  ctx.fillRect(medX + medW / 2 - 3, medY - medH - 19, 6, 14);
  ctx.fillRect(medX + medW / 2 - 7, medY - medH - 15, 14, 6);
  // Tiny parked medical cart
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(medX + 18, medY + 12, 24, 12);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(medX + 28, medY + 14, 4, 8);
  ctx.fillRect(medX + 26, medY + 16, 8, 4);

  // 8. MERCHANDISE STORE (Lv 1 -> Lv 5 + LIVE SHOPPING FANS!)
  const shopX = 924;
  const shopY = 468;
  const shopW = 126;
  const shopH = 22 + merchLv * 8;
  if (merchLv === 1) {
    // Open tent stall
    ctx.fillStyle = '#78350f';
    ctx.fillRect(shopX + 14, shopY - 22, shopW - 28, 28);
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 === 0 ? primary : '#f8fafc';
      ctx.fillRect(shopX + 10 + s * ((shopW - 20) / 6), shopY - 30, (shopW - 20) / 6, 10);
    }
  } else {
    drawBuilding(
      shopX,
      shopY,
      shopW,
      24,
      shopH,
      merchLv >= 4 ? '#d97706' : '#b45309',
      '#78350f',
      primary,
      merchLv >= 3 ? 2 : 1,
      merchLv >= 4 ? 4 : 3
    );
    // Striped retail awning
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 === 0 ? primary : '#f8fafc';
      ctx.fillRect(shopX + 2 + s * ((shopW - 4) / 6), shopY - 12, (shopW - 4) / 6, 7);
    }
    // Illuminated glass storefront with jerseys inside
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(shopX + 10, shopY - 4, shopW - 20, 12);
    ctx.fillStyle = primary;
    ctx.fillRect(shopX + 22, shopY - 1, 9, 7);
    ctx.fillRect(shopX + 46, shopY - 1, 9, 7);
    ctx.fillStyle = secondary;
    ctx.fillRect(shopX + 74, shopY - 1, 9, 7);
    // Store sign
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(shopX + shopW / 2 - 38, shopY - shopH - 18, 76, 14);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 9px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(merchLv >= 5 ? 'MEGA STORE' : 'CLUB SHOP', shopX + shopW / 2, shopY - shopH - 8);
  }
  // LIVE ANIMATED FANS WALKING & SHOPPING AT MERCHANDISE STORE!
  const shopFanCount = Math.min(6, 2 + merchLv);
  for (let i = 0; i < shopFanCount; i++) {
    const cycle = (timeSec * 0.28 + i * 0.19) % 1;
    const entering = cycle < 0.5;
    const t = entering ? cycle * 2 : (cycle - 0.5) * 2;
    const fx = entering
      ? 902 + t * (shopX + shopW / 2 - 902)
      : shopX + shopW / 2 + t * (1080 - (shopX + shopW / 2));
    const fy = 496 + (i % 2 === 0 ? -4 : 8);
    drawPixelPerson(
      fx,
      fy,
      i % 2 === 0 ? primary : '#f8fafc',
      i % 3 === 0 ? '#78350f' : '#0f172a',
      timeSec * 6.5 + i,
      entering ? undefined : i % 2 === 0 ? '#facc15' : '#34d399'
    );
  }

  // Walking fans strolling along main boulevard connecting stadium & campus
  for (let w = 0; w < 5; w++) {
    const fy = 185 + ((timeSec * (18 + w * 4) + w * 70) % 315);
    const fx = 536 + (w % 2) * 18;
    drawPixelPerson(
      fx,
      fy,
      w % 2 === 0 ? primary : '#38bdf8',
      '#0f172a',
      timeSec * 6 + w,
      w === 2 ? '#facc15' : undefined
    );
  }

  // 9. ACTIVE CONSTRUCTION SITES (cranes, scaffolding, workers, dust puffs & progress bar!)
  const drawConstructionSite = (proj: FacilityConstructionProject, spot: BuildingHotspot) => {
    const { pct, remainingDays } = getFacilityConstructionProgress(proj, currentDateISO);
    const cx = spot.x + spot.w * 0.5;
    const cy = spot.y + spot.h * 0.48;

    // Hazard perimeter dashed tape
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(spot.x + 12, spot.y + 18, spot.w - 24, spot.h - 28);
    ctx.setLineDash([]);

    // Blinking hazard beacon lights
    const blink = Math.sin(timeSec * 7) > 0;
    ctx.fillStyle = blink ? '#f97316' : '#7c2d12';
    ctx.fillRect(spot.x + 8, spot.y + 14, 7, 7);
    ctx.fillRect(spot.x + spot.w - 15, spot.y + 14, 7, 7);

    // Tall animated yellow tower crane
    const craneX = cx + spot.w * 0.24;
    const craneBaseY = spot.y + spot.h - 14;
    const craneTopY = spot.y - 12;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(craneX - 4, craneTopY, 8, craneBaseY - craneTopY);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(craneX - 78, craneTopY, 96, 6);
    // Rotating hoist cable & swinging girder
    const hoistDrop = 26 + ((Math.sin(timeSec * 1.9) + 1) / 2) * 38;
    const hookX = craneX - 58 + Math.sin(timeSec * 1.1) * 14;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hookX, craneTopY + 6);
    ctx.lineTo(hookX, craneTopY + 6 + hoistDrop);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(hookX - 16, craneTopY + 6 + hoistDrop, 32, 7);

    // Two hard-hat pixel workers moving back & forth
    const w1x = cx - 40 + Math.sin(timeSec * 2.2) * 28;
    const w2x = cx + 22 + Math.cos(timeSec * 1.7) * 20;
    drawPixelPerson(w1x, cy + 28, '#f97316', '#0f172a', timeSec * 7, undefined, '#facc15');
    drawPixelPerson(w2x, cy + 32, '#eab308', '#0f172a', timeSec * 6.5, undefined, '#facc15');

    // Dust puff particle
    const puffAge = (timeSec * 1.4) % 1;
    ctx.fillStyle = `rgba(226, 232, 240, ${(0.5 * (1 - puffAge)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 16 - puffAge * 26, 8 + puffAge * 10, 0, Math.PI * 2);
    ctx.fill();

    // Floating construction progress pill (clamped nicely inside canvas!)
    const bw = 136;
    const bh = 28;
    const bx = Math.max(8, Math.min(WORLD_W - bw - 8, spot.badgeX - bw / 2));
    const by = Math.max(12, Math.min(WORLD_H - bh - 12, spot.badgeY - 40));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 6, by + 18, bw - 12, 5);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx + 6, by + 18, ((bw - 12) * Math.max(6, pct)) / 100, 5);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Bangun ${pct}% | ${remainingDays} hr`, bx + bw / 2, by + 13);
  };

  for (const spot of HOTSPOTS) {
    const proj = projectByKind.get(spot.kind);
    if (proj) drawConstructionSite(proj, spot);
  }

  // 10. Crisp Nameplate Badges for Every Zone
  const levelMap: Record<FacilityKind, number> = {
    stadium: stLv,
    training: trLv,
    youth: acLv,
    gym: gymLv,
    physio: medLv,
    pitch: pitchLv,
    merchandise: merchLv,
  };
  for (const spot of HOTSPOTS) {
    if (spot.kind === 'pitch') continue; // Stadium badge represents stadium + pitch on overview
    const isSel = selectedKind === spot.kind;
    if (showHotspotRings && isSel) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.strokeRect(spot.x + 6, spot.y + 8, spot.w - 12, spot.h - 14);
    }
    const label = `${FACILITY_LABEL_MAP[spot.kind].replace(' & Tribun', '').replace(' & Kebugaran', '').replace(' & Fisioterapi', '')} Lv ${levelMap[spot.kind]}`;
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(label).width;
    const pw = tw + 16;
    const px = spot.badgeX - pw / 2;
    const py = spot.badgeY - 12;
    ctx.fillStyle = isSel ? 'rgba(16, 185, 129, 0.96)' : 'rgba(8, 22, 34, 0.90)';
    ctx.fillRect(px, py, pw, 20);
    ctx.strokeStyle = isSel ? '#ffffff' : projectByKind.has(spot.kind) ? '#f59e0b' : 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, 20);
    ctx.fillStyle = isSel ? '#022c22' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(label, spot.badgeX, py + 14);
  }
}

export const CampusMap25D: React.FC<CampusMap25DProps> = ({
  club,
  currency,
  currentDateISO,
  constructions,
  totalClubFunds,
  onStartUpgrade,
}) => {
  const inlineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1.25);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedKind, setSelectedKind] = useState<FacilityKind | null>('stadium');
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  // Live animation loop for inline preview
  useEffect(() => {
    const canvas = inlineCanvasRef.current;
    if (!canvas || isFullscreen) return;
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (canvas.width !== WORLD_W || canvas.height !== WORLD_H) {
          canvas.width = WORLD_W;
          canvas.height = WORLD_H;
        }
        drawWorld(ctx, (now - t0) / 1000, club, constructions, currentDateISO, null, false);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [club, constructions, currentDateISO, isFullscreen]);

  // Live animation loop for fullscreen interactive pan/zoom canvas
  useEffect(() => {
    if (!isFullscreen) return;
    const canvas = fullCanvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (canvas.width !== WORLD_W || canvas.height !== WORLD_H) {
          canvas.width = WORLD_W;
          canvas.height = WORLD_H;
        }
        drawWorld(ctx, (now - t0) / 1000, club, constructions, currentDateISO, selectedKind, true);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [club, constructions, currentDateISO, isFullscreen, selectedKind]);

  // Prevent background page scrolling while fullscreen map is open
  useEffect(() => {
    if (!isFullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isFullscreen]);

  const f = club.facilities;
  const levelByKind = useMemo<Record<FacilityKind, number>>(
    () => ({
      stadium: f.stadiumLevel,
      training: f.trainingLevel,
      youth: f.youthLevel,
      gym: f.gymLevel ?? 2,
      physio: f.physioLevel ?? 2,
      pitch: f.pitchLevel ?? 2,
      merchandise: f.merchandiseLevel ?? 2,
    }),
    [f]
  );

  const selectedProject = selectedKind
    ? constructions.find((p) => p.kind === selectedKind) || null
    : null;
  const selectedLv = selectedKind ? levelByKind[selectedKind] : 1;
  const selectedCost = selectedKind ? selectedLv * COST_UNIT[selectedKind] : 0;
  const selectedDays = selectedKind ? getFacilityUpgradeDays(selectedKind, selectedLv) : 0;

  const handleOpenFullscreen = () => {
    setZoom(window.innerWidth < 640 ? 1.5 : 1);
    setPan({ x: 0, y: 0 });
    setSelectedKind('stadium');
    setIsFullscreen(true);
  };

  const clampPan = (nx: number, ny: number, z: number) => {
    const limitX = Math.max(120, Math.round(WORLD_W * 0.42 * z));
    const limitY = Math.max(90, Math.round(WORLD_H * 0.38 * z));
    return {
      x: Math.max(-limitX, Math.min(limitX, nx)),
      y: Math.max(-limitY, Math.min(limitY, ny)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
    setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTap = dragRef.current.active && !dragRef.current.moved;
    dragRef.current.active = false;
    if (wasTap && fullCanvasRef.current) {
      const rect = fullCanvasRef.current.getBoundingClientRect();
      const wx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
      const wy = ((e.clientY - rect.top) / rect.height) * WORLD_H;
      // Check hit against building hotspots (skip pitch so stadium is always easy to tap)
      const hit = HOTSPOTS.find(
        (s) => s.kind !== 'pitch' && wx >= s.x && wx <= s.x + s.w && wy >= s.y && wy <= s.y + s.h
      );
      if (hit) setSelectedKind(hit.kind);
    }
  };

  return (
    <>
      {/* Inline Clickable Living 2.5D Campus Map */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleOpenFullscreen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleOpenFullscreen();
        }}
        data-testid="stadium-25d-card"
        className="group relative rounded-xl bg-[#091220] border border-[var(--pxf-border)] hover:border-emerald-500/70 overflow-hidden shadow-sm cursor-pointer transition-colors"
      >
        <canvas
          ref={inlineCanvasRef}
          data-testid="stadium-25d-canvas"
          className="w-full aspect-[1120/620] max-h-[340px] object-cover block pixel-crisp"
          aria-label="Peta 2.5D Kompleks Stadion dan Fasilitas Klub"
        />

        {/* Subtle interactive corner prompt */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-emerald-400/50 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5 shadow">
          <Maximize2 className="w-3 h-3" />
          <span>Perbesar Peta</span>
        </div>

        {constructions.length > 0 && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-amber-950/95 border border-amber-400/60 text-amber-200 text-[10px] font-bold flex items-center gap-1.5 shadow">
            <Hammer className="w-3 h-3 text-amber-400" />
            <span>{constructions.length} Proyek Aktif</span>
          </div>
        )}
      </div>

      {/* Fullscreen Pan & Zoom Interactive Campus Map Modal */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] h-[100dvh] w-screen bg-[#050d18] flex flex-col select-none overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Peta Kompleks Stadion 2.5D"
            data-testid="campus-map-fullscreen"
          >
          {/* Top Bar */}
          <div className="shrink-0 px-3 py-2.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                Peta Kompleks {club.name}
              </h3>
              <p className="text-[10px] text-slate-400 truncate">
                Geser untuk jelajah | Ketuk bangunan untuk detail
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {constructions.length > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                  <Hammer className="w-3 h-3" /> {constructions.length} Aktif
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" /> Tutup
              </button>
            </div>
          </div>

          {/* Interactive Pan & Zoom Viewport */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={(e) => {
              const delta = e.deltaY < 0 ? 0.18 : -0.18;
              setZoom((z) => {
                const next = Math.max(0.75, Math.min(2.6, Math.round((z + delta) * 100) / 100));
                setPan((p) => clampPan(p.x, p.y, next));
                return next;
              });
            }}
            className="flex-1 relative overflow-hidden flex items-center justify-center touch-none cursor-grab active:cursor-grabbing bg-[#071426]"
          >
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="will-change-transform"
            >
              <canvas
                ref={fullCanvasRef}
                data-testid="campus-map-fullscreen-canvas"
                className="block max-w-[96vw] max-h-[calc(100dvh-205px)] w-auto h-auto aspect-[1120/620] pixel-crisp rounded-xl shadow-2xl border border-slate-700/80"
              />
            </div>

            {/* Zoom Controls */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="absolute right-3 top-3 flex flex-col gap-1.5 z-10"
            >
              <button
                type="button"
                aria-label="Perbesar peta"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => Math.min(2.6, Math.round((z + 0.25) * 100) / 100));
                }}
                className="w-9 h-9 rounded-xl bg-slate-950/92 border border-slate-600 text-white flex items-center justify-center cursor-pointer shadow-lg hover:border-emerald-400"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Perkecil peta"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => {
                    const next = Math.max(0.75, Math.round((z - 0.25) * 100) / 100);
                    setPan((p) => clampPan(p.x, p.y, next));
                    return next;
                  });
                }}
                className="w-9 h-9 rounded-xl bg-slate-950/92 border border-slate-600 text-white flex items-center justify-center cursor-pointer shadow-lg hover:border-emerald-400"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Reset posisi peta"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="w-9 h-9 rounded-xl bg-slate-950/92 border border-slate-600 text-slate-200 flex items-center justify-center cursor-pointer shadow-lg hover:border-emerald-400"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom Floating Building Quick Selector & Info Card */}
          <div className="shrink-0 p-2.5 sm:px-4 sm:py-3 border-t border-slate-800 bg-slate-950 space-y-2">
            {/* Quick building chips */}
            <div className="grid grid-cols-3 sm:flex gap-1.5 pb-0.5 text-[10px] sm:text-[11px]">
              {(['stadium', 'training', 'youth', 'gym', 'physio', 'merchandise'] as FacilityKind[]).map((k) => {
                const isBuild = constructions.some((p) => p.kind === k);
                const shortLabel: Record<FacilityKind, string> = {
                  stadium: 'Stadion',
                  training: 'Latihan',
                  youth: 'Akademi',
                  gym: 'Gym',
                  physio: 'Medis',
                  pitch: 'Rumput',
                  merchandise: 'Toko',
                };
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSelectedKind(k)}
                    className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg font-bold shrink-0 border cursor-pointer flex items-center justify-center gap-1 ${
                      selectedKind === k
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : isBuild
                        ? 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {isBuild && <Hammer className="w-3 h-3" />}
                    <span>{shortLabel[k]}</span>
                    <span className="font-mono-num opacity-80">Lv{levelByKind[k]}</span>
                  </button>
                );
              })}
            </div>

            {selectedKind && (() => {
              const prog = selectedProject
                ? getFacilityConstructionProgress(selectedProject, currentDateISO)
                : null;
              const isMax = selectedLv >= 5;
              const canAfford = totalClubFunds >= selectedCost;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-slate-900 border border-slate-700 p-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">{FACILITY_LABEL_MAP[selectedKind]}</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-num text-[10px] font-bold">
                        Lv {selectedLv}/5
                      </span>
                      {selectedKind === 'stadium' && (
                        <span className="text-[10px] text-sky-300 font-mono-num">
                          {f.stadiumCapacity.toLocaleString('id-ID')} kursi
                        </span>
                      )}
                    </div>
                    {selectedProject && prog ? (
                      <div className="mt-1.5 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-semibold">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Progres Lv {selectedProject.targetLevel} | Sisa {prog.remainingDays} hari
                          </span>
                          <span className="font-mono-num">{prog.pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-amber-400" style={{ width: `${Math.max(4, prog.pct)}%` }} />
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Target selesai {formatDateID(selectedProject.endDateISO, false)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 mt-0.5">{DESC_MAP[selectedKind]}</p>
                    )}
                  </div>

                  {!selectedProject && (
                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onStartUpgrade(selectedKind)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {isMax
                        ? 'Maksimal'
                        : `Bangun Lv ${selectedLv + 1} (${formatMoney(selectedCost, currency)} | ${selectedDays} hr)`}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
          </div>,
          document.body
        )}
    </>
  );
};
