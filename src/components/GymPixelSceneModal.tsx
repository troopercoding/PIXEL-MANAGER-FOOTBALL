import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Flame,
  RotateCcw,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { GYM_PROGRAMS } from '../engine/playerProgression';
import { GymProgramKey, GymSessionSummary, Player } from '../types/game';
import { soundEngine } from '../utils/audio';

interface GymPixelSceneModalProps {
  program: GymProgramKey;
  clubName: string;
  primaryColor: string;
  secondaryColor: string;
  gymLevel: number;
  trainingLevel: number;
  featuredPlayers: Player[];
  gkCoachName?: string;
  summary: GymSessionSummary | null; // null = preview mode
  estimatedBaseExp: number;
  estimatedFocusExp: number;
  onClose: () => void;
}

const VIRTUAL_W = 320;
const VIRTUAL_H = 180;
const SESSION_DURATION_MS = 6500;

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

type ArmPose =
  | 'idle'
  | 'liftUp'
  | 'liftMid'
  | 'curlL'
  | 'curlR'
  | 'run'
  | 'kick'
  | 'diveLeft'
  | 'diveRight'
  | 'header'
  | 'tackle'
  | 'cheer'
  | 'pullUp';

type FaceMood = 'normal' | 'strain' | 'happy' | 'focused';

interface PlayerDrawOpts {
  jersey: string;
  trim: string;
  shorts: string;
  skin: string;
  hair: string;
  hairStyle?: 'short' | 'spiky' | 'curly';
  pose: ArmPose;
  face?: FaceMood;
  t: number;
  facing?: 1 | -1;
  bib?: string;
  bulky?: number; // 0..2 extra pixel shoulder/arm pump for muscle growth!
  sweat?: boolean;
  label?: string;
}

function r(v: number) {
  return Math.round(v);
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(r(x), r(y), r(w), r(h));
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  size = 8,
  align: CanvasTextAlign = 'center'
) {
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const rx = r(x);
  const ry = r(y);
  ctx.fillStyle = '#090d16';
  ctx.fillText(text, rx - 1, ry);
  ctx.fillText(text, rx + 1, ry);
  ctx.fillText(text, rx, ry - 1);
  ctx.fillText(text, rx, ry + 1);
  ctx.fillText(text, rx + 1, ry + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, rx, ry);
}

function drawPixelBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spin = 0,
  groundY?: number
) {
  if (groundY !== undefined) {
    const dist = Math.max(0, groundY - y);
    const sw = Math.max(3, 8 - dist * 0.08);
    px(ctx, x - sw / 2, groundY - 1, sw, 2, 'rgba(0,0,0,0.28)');
  }
  const bx = r(x) - 3;
  const by = r(y) - 3;
  px(ctx, bx + 1, by, 5, 7, '#f8fafc');
  px(ctx, bx, by + 1, 7, 5, '#f8fafc');
  // black pentagon spots rotating
  const s = Math.floor(spin * 4) % 4;
  px(ctx, bx + 2 + (s % 2), by + 2 + (s > 1 ? 1 : 0), 2, 2, '#0f172a');
  px(ctx, bx + (s === 0 ? 1 : 4), by + 4, 1, 1, '#334155');
  px(ctx, bx + 1, by + 1, 1, 1, '#ffffff');
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w = 26) {
  px(ctx, x, y + 3, w, 6, '#e0f2fe');
  px(ctx, x + 4, y, w - 8, 5, '#ffffff');
  px(ctx, x + 2, y + 2, w - 4, 5, '#ffffff');
}

function drawPixelPlayer(ctx: CanvasRenderingContext2D, cx: number, feetY: number, o: PlayerDrawOpts) {
  const dir = o.facing ?? 1;
  const bulk = o.bulky ?? 0;
  const runSwing = o.pose === 'run' ? Math.sin(o.t * 18) : 0;
  const bob =
    o.pose === 'run'
      ? Math.abs(Math.sin(o.t * 18)) * -2.5
      : o.pose === 'cheer'
      ? Math.abs(Math.sin(o.t * 10)) * -4
      : o.pose === 'idle'
      ? Math.sin(o.t * 5) * 0.8
      : 0;

  // Special rotated poses for goalkeeper dive or defender slide tackle
  if (o.pose === 'diveLeft' || o.pose === 'diveRight') {
    const s = o.pose === 'diveRight' ? 1 : -1;
    const bx = cx;
    const by = feetY - 12;
    // Shadow
    px(ctx, bx - 16, feetY - 1, 32, 3, 'rgba(0,0,0,0.28)');
    // Legs
    px(ctx, bx - s * 13, by + 4, 9, 4, o.shorts);
    px(ctx, bx - s * 18, by + 5, 5, 3, o.trim);
    px(ctx, bx - s * 20, by + 5, 3, 3, '#1e293b');
    // Torso
    px(ctx, bx - 6, by + 1, 13, 8, o.jersey);
    px(ctx, bx - 4, by + 3, 9, 2, o.trim);
    // Outstretched arms + gloves
    px(ctx, bx + s * 6, by - 1, s * 12, 4, o.skin);
    px(ctx, bx + s * 17, by - 2, 4, 5, '#bef264');
    // Head
    px(ctx, bx + s * 2, by - 7, 9, 8, o.skin);
    px(ctx, bx + s * 2, by - 8, 9, 3, o.hair);
    px(ctx, bx + s * (s > 0 ? 7 : 3), by - 4, 2, 2, '#0f172a');
    if (o.label) {
      drawOutlinedText(ctx, o.label, bx, by - 14, '#fef08a', 6);
    }
    return;
  }

  if (o.pose === 'tackle') {
    px(ctx, cx - 14, feetY - 1, 28, 3, 'rgba(0,0,0,0.3)');
    // Extended sliding leg
    px(ctx, cx + dir * 2, feetY - 5, dir * 13, 4, o.shorts);
    px(ctx, cx + dir * 14, feetY - 5, dir * 4, 4, '#111827');
    // Bent torso leaning back
    px(ctx, cx - dir * 8, feetY - 12, 11, 8, o.jersey);
    px(ctx, cx - dir * 6, feetY - 10, 7, 2, o.trim);
    // Head
    px(ctx, cx - dir * 10, feetY - 19, 9, 8, o.skin);
    px(ctx, cx - dir * 10, feetY - 21, 9, 3, o.hair);
    px(ctx, cx - dir * 4, feetY - 16, 2, 2, '#0f172a');
    if (o.label) {
      drawOutlinedText(ctx, o.label, cx, feetY - 27, '#e2e8f0', 6);
    }
    return;
  }

  const y = feetY + bob;

  // Ground shadow
  px(ctx, cx - 8 - bulk, feetY - 1, 16 + bulk * 2, 3, 'rgba(0,0,0,0.28)');

  // Legs
  const leftLegY = y - 8 + runSwing * 2.5;
  const rightLegY = y - 8 - runSwing * 2.5;
  const legSpread = o.pose === 'liftUp' || o.pose === 'liftMid' ? 2 : 1;

  // Left leg
  px(ctx, cx - 5 - legSpread, leftLegY, 4, 5, o.shorts);
  px(ctx, cx - 5 - legSpread, leftLegY + 4, 4, 3, o.trim);
  px(ctx, cx - 6 - legSpread, leftLegY + 6, 5, 2, '#0f172a');
  // Right leg
  px(ctx, cx + 1 + legSpread, rightLegY, 4, 5, o.shorts);
  px(ctx, cx + 1 + legSpread, rightLegY + 4, 4, 3, o.trim);
  if (o.pose === 'kick') {
    px(ctx, cx + dir * 6, y - 7, 6, 3, o.trim);
    px(ctx, cx + dir * 10, y - 8, 4, 3, '#0f172a');
  } else {
    px(ctx, cx + 1 + legSpread, rightLegY + 6, 5, 2, '#0f172a');
  }

  // Torso (wider when bulky!)
  const tw = 12 + bulk * 2;
  const tx = cx - tw / 2;
  const ty = y - 18;
  px(ctx, tx, ty, tw, 10, o.bib || o.jersey);
  // Stripe / trim accent
  if (!o.bib) {
    px(ctx, tx + 2, ty + 2, tw - 4, 2, o.trim);
  } else {
    px(ctx, tx + 2, ty + 4, tw - 4, 1, '#ffffff');
  }

  // Arms
  const armColor = o.skin;
  if (o.pose === 'liftUp') {
    // Overhead press high!
    px(ctx, tx - 3 - bulk * 0.5, ty - 9, 4 + bulk * 0.5, 11, armColor);
    px(ctx, tx + tw - 1, ty - 9, 4 + bulk * 0.5, 11, armColor);
    px(ctx, tx - 3, ty - 1, 3, 3, o.jersey);
    px(ctx, tx + tw, ty - 1, 3, 3, o.jersey);
  } else if (o.pose === 'liftMid') {
    // Barbell at chest / shoulders
    px(ctx, tx - 4 - bulk * 0.5, ty - 1, 4 + bulk * 0.5, 6, armColor);
    px(ctx, tx + tw, ty - 1, 4 + bulk * 0.5, 6, armColor);
  } else if (o.pose === 'curlL' || o.pose === 'curlR') {
    const lUp = o.pose === 'curlL';
    px(ctx, tx - 4, lUp ? ty - 3 : ty + 2, 4, lUp ? 7 : 6, armColor);
    px(ctx, tx + tw, !lUp ? ty - 3 : ty + 2, 4, !lUp ? 7 : 6, armColor);
    // Mini dumbbells!
    const dlY = lUp ? ty - 5 : ty + 7;
    const drY = !lUp ? ty - 5 : ty + 7;
    px(ctx, tx - 6, dlY, 7, 2, '#94a3b8');
    px(ctx, tx - 7, dlY - 1, 2, 4, '#334155');
    px(ctx, tx - 1, dlY - 1, 2, 4, '#334155');
    px(ctx, tx + tw - 1, drY, 7, 2, '#94a3b8');
    px(ctx, tx + tw - 1, drY - 1, 2, 4, '#334155');
    px(ctx, tx + tw + 5, drY - 1, 2, 4, '#334155');
  } else if (o.pose === 'cheer') {
    px(ctx, tx - 3, ty - 8, 3, 9, armColor);
    px(ctx, tx + tw, ty - 8, 3, 9, armColor);
  } else if (o.pose === 'pullUp') {
    px(ctx, tx - 2, ty - 10, 3, 12, armColor);
    px(ctx, tx + tw - 1, ty - 10, 3, 12, armColor);
  } else if (o.pose === 'run') {
    px(ctx, tx - 3, ty + 1 - runSwing * 3, 3, 6, armColor);
    px(ctx, tx + tw, ty + 1 + runSwing * 3, 3, 6, armColor);
  } else if (o.pose === 'header') {
    px(ctx, tx - 4, ty - 2, 4, 6, armColor);
    px(ctx, tx + tw, ty - 2, 4, 6, armColor);
  } else {
    px(ctx, tx - 3, ty + 2, 3, 6, armColor);
    px(ctx, tx + tw, ty + 2, 3, 6, armColor);
  }

  // Head
  const hx = cx - 5;
  const hy = ty - 10;
  px(ctx, hx, hy, 10, 10, o.skin);
  // Hair
  px(ctx, hx - 1, hy - 2, 12, 4, o.hair);
  if (o.hairStyle === 'spiky') {
    px(ctx, hx, hy - 4, 2, 2, o.hair);
    px(ctx, hx + 4, hy - 5, 2, 3, o.hair);
    px(ctx, hx + 8, hy - 4, 2, 2, o.hair);
  } else if (o.hairStyle === 'curly') {
    px(ctx, hx - 2, hy, 2, 4, o.hair);
    px(ctx, hx + 10, hy, 2, 4, o.hair);
  }
  // Eyes
  const eyeOff = dir > 0 ? 1 : -1;
  px(ctx, hx + 2 + eyeOff, hy + 4, 2, 2, '#0f172a');
  px(ctx, hx + 6 + eyeOff, hy + 4, 2, 2, '#0f172a');
  // Blush for cute vibe
  px(ctx, hx + 1, hy + 6, 1, 1, '#f43f5e');
  px(ctx, hx + 8, hy + 6, 1, 1, '#f43f5e');
  // Mouth
  if (o.face === 'strain') {
    px(ctx, hx + 3, hy + 7, 4, 2, '#7f1d1d');
    px(ctx, hx + 4, hy + 7, 2, 1, '#ffffff');
  } else if (o.face === 'happy') {
    px(ctx, hx + 3, hy + 7, 4, 1, '#7f1d1d');
    px(ctx, hx + 4, hy + 8, 2, 1, '#fb7185');
  } else if (o.face === 'focused') {
    px(ctx, hx + 3, hy + 7, 4, 1, '#1e293b');
  } else {
    px(ctx, hx + 4, hy + 7, 2, 1, '#7c2d12');
  }

  // Sweat droplets!
  if (o.sweat && Math.sin(o.t * 14) > 0) {
    const sy = hy + 1 + ((o.t * 20) % 6);
    px(ctx, hx + (dir > 0 ? -2 : 11), sy, 2, 2, '#38bdf8');
  }

  // Tiny name label underneath
  if (o.label) {
    drawOutlinedText(ctx, o.label, cx, feetY + 6, '#f8fafc', 6);
  }
}

function drawBarbell(ctx: CanvasRenderingContext2D, cx: number, y: number, heavy = true) {
  px(ctx, cx - 22, y, 44, 2, '#cbd5e1');
  if (heavy) {
    px(ctx, cx - 26, y - 5, 4, 12, '#1e293b');
    px(ctx, cx - 21, y - 4, 3, 10, '#ef4444');
    px(ctx, cx + 18, y - 4, 3, 10, '#ef4444');
    px(ctx, cx + 22, y - 5, 4, 12, '#1e293b');
    // Gloss
    px(ctx, cx - 25, y - 4, 1, 4, '#64748b');
    px(ctx, cx + 23, y - 4, 1, 4, '#64748b');
  } else {
    px(ctx, cx - 22, y - 3, 3, 8, '#334155');
    px(ctx, cx + 19, y - 3, 3, 8, '#334155');
  }
}

const SKIN_TONES = ['#f5cba7', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#0f172a', '#451a03', '#713f12', '#1e293b'];
const HAIR_STYLES: ('short' | 'spiky' | 'curly')[] = ['short', 'spiky', 'curly'];

function shortFirstName(name: string) {
  const clean = name.trim().split(/\s+/);
  return clean[clean.length - 1].slice(0, 9);
}

export const GymPixelSceneModal: React.FC<GymPixelSceneModalProps> = ({
  program,
  clubName,
  primaryColor,
  secondaryColor,
  gymLevel,
  trainingLevel,
  featuredPlayers,
  gkCoachName,
  summary,
  estimatedBaseExp,
  estimatedFocusExp,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [replayKey, setReplayKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState(false);

  const isPreview = summary === null;
  const programMeta = useMemo(
    () => GYM_PROGRAMS.find((gp) => gp.key === program) || GYM_PROGRAMS[0],
    [program]
  );

  const baseExpDisplay = summary ? summary.baseExpPerPlayer : estimatedBaseExp;
  const focusExpDisplay = summary ? summary.focusExpPerPlayer : estimatedFocusExp;
  const totalExpDisplay = summary
    ? summary.totalExpPool
    : Number(((estimatedBaseExp + estimatedFocusExp) * Math.max(1, featuredPlayers.length)).toFixed(2));

  const castNames = useMemo(() => {
    const out = featuredPlayers.slice(0, 5).map((p) => shortFirstName(p.name));
    if (program === 'REFLEK_KIPER') return out;
    while (out.length < 5) {
      out.push(`Pemain ${out.length + 1}`);
    }
    return out;
  }, [featuredPlayers, program]);

  // Animate pixel canvas scene + progress
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    let rafId = 0;
    const startTime = performance.now();
    let lastEventTick = -1;
    let finishedFired = false;

    const popups: FloatingPopup[] = [];
    const particles: PixelParticle[] = [];

    const spawnPopup = (x: number, y: number, text: string, color = '#fde047') => {
      popups.push({ x, y, vy: -18, text, color, life: 0, maxLife: 1.35 });
    };

    const spawnBurst = (x: number, y: number, color: string, count = 8, gravity = 60) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 20 + Math.random() * 38;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 15,
          size: Math.random() > 0.5 ? 2 : 3,
          color,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
          gravity,
        });
      }
    };

    const renderFrame = (now: number) => {
      const elapsedMs = Math.max(0, now - startTime);
      const t = elapsedMs / 1000;
      const dt = 1 / 60;
      const pct = Math.min(1, elapsedMs / SESSION_DURATION_MS);

      setProgress(pct);
      if (pct >= 1 && !finishedFired) {
        finishedFired = true;
        setFinished(true);
        if (!isPreview) {
          soundEngine.playGoalFanfare();
        } else {
          soundEngine.playWhistle('goal');
        }
      }

      // Periodic EXP popups & subtle SFX
      const tick = Math.floor(t / 1.15);
      if (tick > lastEventTick && pct < 1) {
        lastEventTick = tick;
        const expStr = `+${baseExpDisplay.toFixed(2)} EXP`;
        if (program === 'KEKUATAN_STAMINA') {
          spawnPopup(160, 88, expStr, '#4ade80');
          spawnPopup(tick % 2 === 0 ? 80 : 240, 102, '+PHY / Otot!', '#fde047');
          spawnBurst(160, 80, '#fde047', 6, 30);
          soundEngine.playClick();
        } else if (program === 'KECEPATAN_KELINCAHAN') {
          spawnPopup(110 + (tick % 3) * 45, 92, expStr, '#38bdf8');
          spawnPopup(170, 74, '+PAC / +DRI', '#fde047');
          soundEngine.playClick();
        } else if (program === 'FINISHING_TEMBAKAN') {
          spawnPopup(245, 68, tick % 2 === 0 ? 'GOL!!' : expStr, '#fde047');
          spawnPopup(100, 95, '+SHO', '#fb7185');
          spawnBurst(256, 86, '#fde047', 12, 45);
          soundEngine.playKick();
        } else if (program === 'VISI_UMPAN') {
          spawnPopup(160, 76, expStr, '#4ade80');
          spawnPopup(120 + (tick % 2) * 80, 98, '+PAS & TEAM', '#38bdf8');
          soundEngine.playKick();
        } else if (program === 'PERTAHANAN_DUEL') {
          spawnPopup(160, 62, expStr, '#fde047');
          spawnPopup(220, 94, '+DEF & PHY', '#60a5fa');
          spawnBurst(160, 70, '#f8fafc', 8, 55);
          soundEngine.playKick();
        } else if (program === 'REFLEK_KIPER') {
          spawnPopup(212, 72, 'SAVE!!', '#bef264');
          spawnPopup(160, 92, expStr, '#fde047');
          spawnBurst(216, 90, '#bef264', 10, 40);
          soundEngine.playKick();
        } else {
          spawnPopup(80 + (tick % 3) * 80, 82, expStr, '#4ade80');
          spawnPopup(160, 66, '+ALL STATS', '#fde047');
          spawnBurst(160, 90, '#38bdf8', 8, 35);
          soundEngine.playClick();
        }
      }

      // Draw scene background & choreography
      ctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      const shirtA = primaryColor || '#10b981';
      const shirtB = secondaryColor || '#f8fafc';

      if (program === 'KEKUATAN_STAMINA') {
        // Warm indoor gym!
        px(ctx, 0, 0, VIRTUAL_W, 118, '#334155');
        // Wall panels
        for (let wx = 0; wx < VIRTUAL_W; wx += 40) {
          px(ctx, wx, 0, 1, 118, '#1e293b');
        }
        // Windows with bright sky
        for (const wx of [24, 128, 232]) {
          px(ctx, wx, 16, 62, 40, '#1e293b');
          px(ctx, wx + 3, 19, 56, 34, '#7dd3fc');
          px(ctx, wx + 3, 19, 56, 12, '#38bdf8');
          px(ctx, wx + 30, 19, 2, 34, '#1e293b');
          px(ctx, wx + 3, 35, 56, 2, '#1e293b');
        }
        // Posters
        px(ctx, 96, 24, 24, 30, '#f59e0b');
        px(ctx, 99, 28, 18, 12, '#0f172a');
        px(ctx, 102, 32, 12, 4, '#fde047');
        px(ctx, 200, 24, 24, 30, '#10b981');
        px(ctx, 203, 28, 18, 12, '#0f172a');
        px(ctx, 206, 32, 12, 4, '#4ade80');
        // Floor rubber mat
        px(ctx, 0, 118, VIRTUAL_W, 62, '#1f2937');
        px(ctx, 0, 118, VIRTUAL_W, 4, '#475569');
        for (let gx = 0; gx < VIRTUAL_W; gx += 32) {
          px(ctx, gx, 122, 1, 58, '#111827');
        }
        // Squat rack behind hero
        px(ctx, 134, 62, 4, 68, '#64748b');
        px(ctx, 182, 62, 4, 68, '#64748b');
        px(ctx, 130, 62, 60, 4, '#94a3b8');
        // Dumbbell rack left
        px(ctx, 14, 104, 40, 22, '#0f172a');
        for (let d = 0; d < 4; d++) {
          px(ctx, 18 + d * 9, 108, 6, 3, '#cbd5e1');
          px(ctx, 18 + d * 9, 116, 6, 3, '#94a3b8');
        }
        // Pull-up bar right
        px(ctx, 218, 56, 3, 76, '#64748b');
        px(ctx, 272, 56, 3, 76, '#64748b');
        px(ctx, 216, 56, 61, 3, '#e2e8f0');

        // Lift cycle (squat -> chest -> overhead press!)
        const liftCycle = Math.sin(t * 4.5);
        const isUp = liftCycle > 0.25;
        const musclePulse = Math.max(0, Math.round((Math.sin(t * 4.5) + 1) * 0.9));

        // Left player doing alternating dumbbell curls
        drawPixelPlayer(ctx, 82, 140, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[1],
          hair: HAIR_COLORS[1],
          hairStyle: 'spiky',
          pose: Math.sin(t * 6) > 0 ? 'curlL' : 'curlR',
          face: 'focused',
          t,
          bulky: 1,
          sweat: true,
          label: castNames[1],
        });

        // Hero center player lifting heavy barbell overhead!
        const heroFeet = 144 + (isUp ? 0 : 2);
        drawPixelPlayer(ctx, 160, heroFeet, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[0],
          hairStyle: 'short',
          pose: isUp ? 'liftUp' : 'liftMid',
          face: isUp ? 'happy' : 'strain',
          t,
          bulky: musclePulse + 1,
          sweat: true,
          label: castNames[0],
        });
        const barY = isUp ? heroFeet - 38 : heroFeet - 22;
        drawBarbell(ctx, 160, barY, true);
        if (isUp) {
          // Flex sparkle stars!
          px(ctx, 128, barY - 6, 3, 3, '#fde047');
          px(ctx, 190, barY - 6, 3, 3, '#fde047');
        }

        // Right player doing pull-ups
        const pullY = 104 + Math.sin(t * 4.2) * -10;
        drawPixelPlayer(ctx, 246, pullY, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[2],
          hair: HAIR_COLORS[2],
          hairStyle: 'curly',
          pose: 'pullUp',
          face: Math.sin(t * 4.2) > 0.3 ? 'happy' : 'strain',
          t,
          bulky: 1,
          sweat: true,
          label: castNames[2],
        });

        drawOutlinedText(ctx, 'ANGKAT BEBAN & OTOT +', 160, 14, '#fde047', 8);
      } else if (program === 'KECEPATAN_KELINCAHAN') {
        // Sunny outdoor speed track!
        px(ctx, 0, 0, VIRTUAL_W, 82, '#38bdf8');
        px(ctx, 0, 48, VIRTUAL_W, 34, '#7dd3fc');
        drawCloud(ctx, ((t * 14) % 380) - 40, 16, 34);
        drawCloud(ctx, ((t * 9 + 160) % 380) - 40, 28, 26);
        // Stadium stands silhouette
        px(ctx, 0, 68, VIRTUAL_W, 18, '#1e3a8a');
        for (let sx = 8; sx < VIRTUAL_W; sx += 16) {
          px(ctx, sx, 72, 6, 4, sx % 32 === 0 ? '#fde047' : '#fb7185');
        }
        // Green grass & sprint track lanes
        px(ctx, 0, 86, VIRTUAL_W, 94, '#15803d');
        px(ctx, 0, 96, VIRTUAL_W, 66, '#b45309');
        px(ctx, 0, 118, VIRTUAL_W, 2, '#f8fafc');
        px(ctx, 0, 140, VIRTUAL_W, 2, '#f8fafc');
        // Scrolling track dashes
        for (let lx = 0; lx < VIRTUAL_W + 40; lx += 36) {
          const ox = lx - ((t * 110) % 36);
          px(ctx, ox, 98, 12, 1, 'rgba(255,255,255,0.45)');
          px(ctx, ox + 10, 158, 12, 1, 'rgba(255,255,255,0.45)');
        }
        // Speed ladder on bottom lane
        for (let i = 0; i < 8; i++) {
          const lx = 36 + i * 32 - ((t * 60) % 32);
          px(ctx, lx, 145, 2, 12, '#fde047');
        }
        // Orange slalom cones moving past!
        for (let i = 0; i < 5; i++) {
          const cx = ((i * 75 - t * 85) % 375 + 375) % 375 - 20;
          px(ctx, cx, 108, 6, 2, '#c2410c');
          px(ctx, cx + 1, 103, 4, 5, '#f97316');
          px(ctx, cx + 2, 100, 2, 3, '#fb923c');
        }
        // Speed streak lines!
        for (let s = 0; s < 6; s++) {
          const sy = 98 + s * 10;
          const sx = ((340 - t * (150 + s * 20) + s * 73) % 360 + 360) % 360 - 30;
          px(ctx, sx, sy, 18, 1, 'rgba(255,255,255,0.65)');
        }
        // 3 zooming players weaving!
        const p1x = 90 + Math.sin(t * 2.2) * 40;
        const p2x = 185 + Math.cos(t * 2.6) * 45;
        const p3x = 135 + Math.sin(t * 3.1 + 1) * 38;
        drawPixelPlayer(ctx, p1x, 114 + Math.sin(t * 7) * 4, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[0],
          pose: 'run',
          face: 'focused',
          t,
          sweat: true,
          label: castNames[0],
        });
        drawPixelPlayer(ctx, p2x, 136, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[2],
          hair: HAIR_COLORS[1],
          hairStyle: 'spiky',
          pose: 'run',
          face: 'happy',
          t: t + 0.3,
          label: castNames[1],
        });
        drawPixelPlayer(ctx, p3x, 156, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[1],
          hair: HAIR_COLORS[2],
          hairStyle: 'curly',
          pose: 'run',
          face: 'focused',
          t: t + 0.6,
          sweat: true,
          label: castNames[2],
        });

        drawOutlinedText(ctx, 'SPRINT & KELINCAHAN ⚡', 160, 14, '#fde047', 8);
      } else if (program === 'FINISHING_TEMBAKAN') {
        // Sunny pitch & big goal on right!
        px(ctx, 0, 0, VIRTUAL_W, 74, '#38bdf8');
        drawCloud(ctx, 40 + ((t * 8) % 280), 14, 32);
        px(ctx, 0, 52, VIRTUAL_W, 24, '#0284c7');
        // Crowd / fence
        px(ctx, 0, 68, VIRTUAL_W, 12, '#1e293b');
        px(ctx, 0, 80, VIRTUAL_W, 100, '#16a34a');
        for (let gy = 80; gy < 180; gy += 16) {
          px(ctx, 0, gy, VIRTUAL_W, 8, '#15803d');
        }
        // Goal frame on right side
        px(ctx, 224, 58, 76, 4, '#f8fafc');
        px(ctx, 224, 58, 4, 88, '#f8fafc');
        px(ctx, 296, 58, 4, 88, '#f8fafc');
        // Goal net grid (shakes on hit!)
        const cycle = (t * 0.9) % 1;
        const netShake = cycle > 0.55 && cycle < 0.78 ? Math.sin(t * 50) * 2.5 : 0;
        for (let nx = 230; nx < 296; nx += 8) {
          px(ctx, nx + netShake, 62, 1, 82, 'rgba(248,250,252,0.45)');
        }
        for (let ny = 66; ny < 144; ny += 8) {
          px(ctx, 228 + netShake, ny, 68, 1, 'rgba(248,250,252,0.45)');
        }
        // Target bullseye in top corner!
        px(ctx, 270, 70, 14, 14, '#ef4444');
        px(ctx, 273, 73, 8, 8, '#f8fafc');
        px(ctx, 275, 75, 4, 4, '#ef4444');

        // Ball flight arc
        const strikerX = cycle < 0.25 ? 46 + cycle * 140 : 81;
        const isKicking = cycle >= 0.22 && cycle < 0.36;
        drawPixelPlayer(ctx, strikerX, 134, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[0],
          hairStyle: 'spiky',
          pose: isKicking ? 'kick' : cycle > 0.6 ? 'cheer' : 'run',
          face: cycle > 0.58 ? 'happy' : 'focused',
          t,
          label: castNames[0],
        });

        // Goalkeeper diving late!
        const keeperDiving = cycle > 0.35;
        drawPixelPlayer(ctx, keeperDiving ? 250 : 254, keeperDiving ? 132 : 138, {
          jersey: '#facc15',
          trim: '#0f172a',
          shorts: '#0f172a',
          skin: SKIN_TONES[2],
          hair: HAIR_COLORS[0],
          pose: keeperDiving ? 'diveLeft' : 'idle',
          face: 'strain',
          t,
          label: castNames[1],
        });

        // Ball arc from foot to target corner
        let bx = 92;
        let by = 130;
        if (cycle >= 0.25 && cycle < 0.6) {
          const k = (cycle - 0.25) / 0.35;
          bx = 92 + k * 184;
          by = 130 - k * 54 - Math.sin(k * Math.PI) * 28;
        } else if (cycle >= 0.6) {
          const k = (cycle - 0.6) / 0.4;
          bx = 276 + Math.sin(k * 6) * 4;
          by = 76 + k * 56;
        }
        drawPixelBall(ctx, bx, by, t * 5, 134);

        // Spare balls stack left
        drawPixelBall(ctx, 26, 136, 0);
        drawPixelBall(ctx, 36, 138, 0);
        drawPixelBall(ctx, 18, 138, 0);

        drawOutlinedText(ctx, 'LATIHAN FINISHING & TEMBAKAN', 160, 14, '#fde047', 8);
      } else if (program === 'VISI_UMPAN') {
        // Rondo passing circle on lush pitch!
        px(ctx, 0, 0, VIRTUAL_W, VIRTUAL_H, '#15803d');
        for (let gy = 0; gy < VIRTUAL_H; gy += 20) {
          px(ctx, 0, gy, VIRTUAL_W, 10, '#16a34a');
        }
        // White passing circle guide
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(160, 106, 94, 42, 0, 0, Math.PI * 2);
        ctx.stroke();

        const nodes = [
          { x: 160, y: 66 },
          { x: 254, y: 108 },
          { x: 160, y: 148 },
          { x: 66, y: 108 },
        ];
        // Ball zips rapidly around nodes!
        const passSpeed = 1.65;
        const passIdx = ((Math.floor(t * passSpeed) % nodes.length) + nodes.length) % nodes.length;
        const nextIdx = (passIdx + 1) % nodes.length;
        const k = Math.max(0, (t * passSpeed) % 1);
        const from = nodes[passIdx];
        const to = nodes[nextIdx];
        const bx = from.x + (to.x - from.x) * k;
        const by = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 8;

        // Laser dotted vision line
        ctx.strokeStyle = '#fde047';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y - 4);
        ctx.lineTo(to.x, to.y - 4);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center defender in neon orange bib chasing the ball frantically!
        const defX = 160 + (bx - 160) * 0.35;
        const defY = 108 + (by - 108) * 0.35;
        drawPixelPlayer(ctx, defX, defY, {
          jersey: '#f97316',
          trim: '#ffffff',
          shorts: '#0f172a',
          skin: SKIN_TONES[3],
          hair: HAIR_COLORS[0],
          bib: '#f97316',
          pose: 'run',
          face: 'strain',
          t: t * 1.4,
          sweat: true,
        });

        // 4 passers
        nodes.forEach((n, idx) => {
          const isKicker = idx === passIdx && k < 0.28;
          drawPixelPlayer(ctx, n.x, n.y, {
            jersey: shirtA,
            trim: shirtB,
            shorts: '#0f172a',
            skin: SKIN_TONES[idx % SKIN_TONES.length],
            hair: HAIR_COLORS[idx % HAIR_COLORS.length],
            hairStyle: HAIR_STYLES[idx % HAIR_STYLES.length],
            pose: isKicker ? 'kick' : 'idle',
            face: isKicker ? 'happy' : 'focused',
            facing: n.x > 160 ? -1 : 1,
            t: t + idx * 0.4,
            label: castNames[idx],
          });
        });

        drawPixelBall(ctx, bx, by, t * 8, by + 6);
        drawOutlinedText(ctx, 'RONDO VISI & AKURASI UMPAN', 160, 14, '#fde047', 8);
      } else if (program === 'PERTAHANAN_DUEL') {
        // Training box with aerial header duel + sliding tackle!
        px(ctx, 0, 0, VIRTUAL_W, 74, '#38bdf8');
        drawCloud(ctx, 60, 14, 30);
        drawCloud(ctx, 210, 22, 26);
        px(ctx, 0, 72, VIRTUAL_W, 108, '#15803d');
        for (let gy = 72; gy < 180; gy += 18) {
          px(ctx, 0, gy, VIRTUAL_W, 9, '#16a34a');
        }
        // White box lines
        px(ctx, 20, 110, 280, 2, 'rgba(255,255,255,0.45)');
        // Blue foam tackling dummy on left
        px(ctx, 48, 112, 14, 32, '#2563eb');
        px(ctx, 50, 104, 10, 8, '#1d4ed8');
        px(ctx, 46, 142, 18, 4, '#0f172a');

        // Left defender doing crisp sliding tackle!
        const tCycle = (t * 0.8) % 1;
        drawPixelPlayer(ctx, 72 + Math.sin(tCycle * Math.PI) * 18, 144, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[1],
          hair: HAIR_COLORS[0],
          pose: tCycle > 0.25 && tCycle < 0.8 ? 'tackle' : 'run',
          face: 'focused',
          t,
          label: castNames[1],
        });

        // Center aerial header duel!
        const jump = Math.max(0, Math.sin(t * 4.2)) * 28;
        drawPixelPlayer(ctx, 186, 144 - jump, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[1],
          hairStyle: 'spiky',
          pose: jump > 8 ? 'header' : 'idle',
          face: jump > 16 ? 'happy' : 'strain',
          t,
          bulky: 1,
          sweat: true,
          label: castNames[0],
        });
        drawPixelPlayer(ctx, 224, 144 - jump * 0.65, {
          jersey: '#64748b',
          trim: '#e2e8f0',
          shorts: '#1e293b',
          skin: SKIN_TONES[3],
          hair: HAIR_COLORS[0],
          pose: 'header',
          facing: -1,
          face: 'strain',
          t: t + 0.2,
          label: castNames[2],
        });

        // Ball soaring after winning header!
        const ballApex = 144 - 36 - Math.max(0, Math.sin(t * 4.2)) * 26;
        const ballX = 186 + Math.cos(t * 4.2) * 28;
        drawPixelBall(ctx, ballX, ballApex, t * 7, 146);
        if (jump > 24) {
          // Impact shockwave ring
          px(ctx, 174, ballApex - 6, 24, 2, '#fde047');
        }

        drawOutlinedText(ctx, 'PERTAHANAN & DUEL UDARA', 160, 14, '#fde047', 8);
      } else if (program === 'REFLEK_KIPER') {
        // Goalkeeper zone facing goal!
        px(ctx, 0, 0, VIRTUAL_W, 56, '#38bdf8');
        drawCloud(ctx, 50, 12, 34);
        px(ctx, 0, 56, VIRTUAL_W, 124, '#15803d');
        for (let gy = 56; gy < 180; gy += 16) {
          px(ctx, 0, gy, VIRTUAL_W, 8, '#16a34a');
        }
        // Wide goal centered in background
        px(ctx, 76, 46, 168, 5, '#f8fafc');
        px(ctx, 76, 46, 5, 76, '#f8fafc');
        px(ctx, 239, 46, 5, 76, '#f8fafc');
        for (let nx = 84; nx < 239; nx += 10) {
          px(ctx, nx, 51, 1, 70, 'rgba(248,250,252,0.4)');
        }
        for (let ny = 55; ny < 120; ny += 10) {
          px(ctx, 81, ny, 158, 1, 'rgba(248,250,252,0.4)');
        }

        // Goalkeeping Coach kicking shots to ALL club goalkeepers ONLY!
        const coachLabel = gkCoachName ? shortFirstName(gkCoachName) : 'Pelatih GK';
        const shotCycle = (t * 1.1) % 1;
        const goRight = Math.floor(t * 1.1) % 2 === 0;
        const diving = shotCycle > 0.28 && shotCycle < 0.85;
        const gkX = diving ? (goRight ? 202 : 118) : 160;
        const gkY = diving ? 108 : 122;

        // Primary GK diving in goal
        drawPixelPlayer(ctx, gkX, gkY, {
          jersey: '#a3e635',
          trim: '#0f172a',
          shorts: '#0f172a',
          skin: SKIN_TONES[1],
          hair: HAIR_COLORS[0],
          pose: diving ? (goRight ? 'diveRight' : 'diveLeft') : 'idle',
          face: diving ? 'strain' : 'focused',
          t,
          sweat: true,
          label: castNames[0] || 'Kiper 1',
        });

        // Additional reserve GKs (ONLY if present in squad) watching/readying on goal flanks
        if (castNames[1]) {
          drawPixelPlayer(ctx, 56, 128 + Math.sin(t * 4.5) * 1.5, {
            jersey: '#bef264',
            trim: '#0f172a',
            shorts: '#0f172a',
            skin: SKIN_TONES[0],
            hair: HAIR_COLORS[1],
            pose: Math.sin(t * 3) > 0.4 ? 'cheer' : 'idle',
            face: 'focused',
            t,
            label: castNames[1],
          });
        }
        if (castNames[2]) {
          drawPixelPlayer(ctx, 266, 128 + Math.cos(t * 4.5) * 1.5, {
            jersey: '#84cc16',
            trim: '#0f172a',
            shorts: '#0f172a',
            skin: SKIN_TONES[2],
            hair: HAIR_COLORS[2],
            pose: Math.cos(t * 3) > 0.4 ? 'cheer' : 'idle',
            face: 'focused',
            t,
            label: castNames[2],
          });
        }

        // Goalkeeping Coach in dark tracksuit kicking the drill shots (bottom left)
        const coachKicking = shotCycle < 0.28;
        drawPixelPlayer(ctx, 48, 152, {
          jersey: '#1e293b',
          trim: '#38bdf8',
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[0],
          pose: coachKicking ? 'kick' : 'idle',
          face: 'focused',
          t,
          facing: 1,
          label: coachLabel,
        });

        // Rapid shot ball from GK coach to primary keeper gloves
        let bx = 56;
        let by = 144;
        if (shotCycle < 0.55) {
          const k = shotCycle / 0.55;
          const targetX = goRight ? 216 : 104;
          bx = 56 + (targetX - 56) * k;
          by = 144 + (98 - 144) * k - Math.sin(k * Math.PI) * 18;
        } else {
          const k = (shotCycle - 0.55) / 0.45;
          const targetX = goRight ? 216 : 104;
          bx = targetX + (goRight ? 40 : -40) * k;
          by = 98 + k * 42;
        }
        drawPixelBall(ctx, bx, by, t * 10, 128);
        if (shotCycle >= 0.52 && shotCycle < 0.66) {
          px(ctx, (goRight ? 214 : 102), 92, 8, 8, '#bef264');
        }

        drawOutlinedText(ctx, 'KHUSUS KIPER | PELATIH KIPER', 160, 14, '#bef264', 8);
      } else {
        // SEIMBANG: Multi-zone festival training campus!
        px(ctx, 0, 0, VIRTUAL_W, 68, '#38bdf8');
        drawCloud(ctx, 30 + ((t * 10) % 280), 12, 30);
        drawCloud(ctx, 180 + ((t * 6) % 160), 22, 24);
        px(ctx, 0, 68, VIRTUAL_W, 112, '#16a34a');
        // Left rubber mini gym pad
        px(ctx, 18, 108, 72, 46, '#334155');
        px(ctx, 20, 110, 68, 42, '#475569');
        // Mini goal right
        px(ctx, 250, 92, 48, 3, '#f8fafc');
        px(ctx, 250, 92, 3, 44, '#f8fafc');
        px(ctx, 295, 92, 3, 44, '#f8fafc');
        // Cone center
        px(ctx, 140, 134, 6, 6, '#f97316');
        px(ctx, 178, 134, 6, 6, '#f97316');

        // Player 1 lifting left
        drawPixelPlayer(ctx, 54, 140, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[0],
          hair: HAIR_COLORS[0],
          pose: Math.sin(t * 5) > 0 ? 'curlL' : 'curlR',
          face: 'happy',
          t,
          label: castNames[0],
        });
        // Player 2 sprinting/jumping center
        drawPixelPlayer(ctx, 160 + Math.sin(t * 3) * 18, 140, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[1],
          hair: HAIR_COLORS[1],
          hairStyle: 'spiky',
          pose: 'run',
          face: 'happy',
          t,
          label: castNames[1],
        });
        // Player 3 shooting right
        const c3 = (t * 0.9) % 1;
        drawPixelPlayer(ctx, 224, 140, {
          jersey: shirtA,
          trim: shirtB,
          shorts: '#0f172a',
          skin: SKIN_TONES[2],
          hair: HAIR_COLORS[2],
          hairStyle: 'curly',
          pose: c3 > 0.3 && c3 < 0.55 ? 'kick' : 'cheer',
          face: 'happy',
          t,
          label: castNames[2],
        });
        const bx = 232 + c3 * 52;
        const by = 136 - Math.sin(c3 * Math.PI) * 28;
        drawPixelBall(ctx, bx, by, t * 7, 140);

        drawOutlinedText(ctx, 'PROGRAM GYM SEIMBANG', 160, 14, '#fde047', 8);
      }

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.globalAlpha = Math.max(0, alpha);
        px(ctx, pt.x, pt.y, pt.size, pt.size, pt.color);
        ctx.globalAlpha = 1;
      }

      // Update & draw floating EXP popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const fp = popups[i];
        fp.life += dt;
        if (fp.life >= fp.maxLife) {
          popups.splice(i, 1);
          continue;
        }
        fp.y += fp.vy * dt;
        const alpha = Math.min(1, (1 - fp.life / fp.maxLife) * 1.6);
        ctx.globalAlpha = Math.max(0, alpha);
        drawOutlinedText(ctx, fp.text, fp.x, fp.y, fp.color, 8);
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    setProgress(0);
    setFinished(false);
    rafId = requestAnimationFrame(renderFrame);

    return () => cancelAnimationFrame(rafId);
  }, [
    program,
    primaryColor,
    secondaryColor,
    castNames,
    gkCoachName,
    baseExpDisplay,
    isPreview,
    replayKey,
  ]);

  const currentBaseExp = (baseExpDisplay * progress).toFixed(2);
  const currentTotalExp = (totalExpDisplay * progress).toFixed(2);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col justify-between overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Animasi ${programMeta.label}`}
    >
      {/* Top HUD */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950/85 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
              <Flame className="w-3 h-3" />
              {isPreview ? 'Preview Animasi' : 'Sesi Gym Live'}
            </span>
            <span className="text-[11px] text-slate-400 font-mono-num">
              Gym Lv {gymLevel} | Latihan Lv {trainingLevel}
            </span>
          </div>
          <h2 className="font-display text-sm sm:text-base font-bold text-white truncate mt-0.5">
            {programMeta.label} — {clubName}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!finished && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setProgress(1);
                setFinished(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer border border-white/10"
            >
              <FastForward className="w-3.5 h-3.5" />
              Lewati
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Tutup
          </button>
        </div>
      </div>

      {/* Full-Screen Pixel Canvas Area */}
      <div className="relative flex-1 flex items-center justify-center bg-slate-950 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={VIRTUAL_W}
          height={VIRTUAL_H}
          className="w-full h-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Post-Session EXP Summary Overlay */}
        {finished && (
          <div className="absolute inset-0 z-20 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="w-full max-w-xl rounded-2xl bg-slate-900/95 border border-emerald-500/40 shadow-2xl p-4 sm:p-5 space-y-3.5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    {isPreview ? <Sparkles className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                  </span>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold leading-snug">
                      {isPreview ? 'Estimasi EXP Program' : 'Sesi Gym Selesai!'}
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {programMeta.label} | Target: {programMeta.targetStats}
                    </p>
                  </div>
                </div>
                {summary && summary.ovrBoostCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold shrink-0">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {summary.ovrBoostCount} Naik OVR!
                  </span>
                )}
              </div>

              {/* Big EXP Cards */}
              <div className="grid grid-cols-3 gap-2.5 font-mono-num">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-center">
                  <p className="text-[10px] text-emerald-200 uppercase">Base EXP</p>
                  <p className="text-lg sm:text-xl font-extrabold text-emerald-400">
                    +{baseExpDisplay.toFixed(2)}
                  </p>
                  <p className="text-[10px] text-slate-300">per pemain</p>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-500/35 text-center">
                  <p className="text-[10px] text-sky-200 uppercase">Fokus EXP</p>
                  <p className="text-lg sm:text-xl font-extrabold text-sky-400">
                    +{focusExpDisplay.toFixed(2)}
                  </p>
                  <p className="text-[10px] text-slate-300">atribut utama</p>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-center">
                  <p className="text-[10px] text-amber-200 uppercase">Total EXP</p>
                  <p className="text-lg sm:text-xl font-extrabold text-amber-300">
                    +{totalExpDisplay.toFixed(1)}
                  </p>
                  <p className="text-[10px] text-slate-300">
                    {summary ? summary.trainedCount : featuredPlayers.length} pemain
                  </p>
                </div>
              </div>

              {/* Real Player EXP Gain Breakdown */}
              {summary && summary.playerGains.length > 0 && (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {summary.playerGains.slice(0, 8).map((pg) => (
                    <div
                      key={pg.playerId}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-white/5 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-slate-700 text-[10px] font-bold text-slate-200 shrink-0">
                          {pg.role}
                        </span>
                        <span className="font-semibold text-white truncate">{pg.name}</span>
                        {pg.leveledUp && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[10px] font-bold shrink-0">
                            {pg.ovrBefore}→{pg.ovrAfter} OVR
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-mono-num shrink-0 text-[11px]">
                        <span className="text-emerald-400 font-bold">
                          +{(pg.baseExp + pg.focusExp).toFixed(2)} EXP
                        </span>
                        <span className="text-slate-400 text-[10px] hidden sm:inline">
                          ({pg.focusLabel})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setReplayKey((k) => k + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Putar Ulang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Live EXP Bar */}
      <div className="relative z-20 px-4 py-2.5 bg-slate-950/90 border-t border-white/10 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-emerald-400 font-bold">
            +{currentBaseExp} EXP / pemain
            <span className="text-slate-400 font-normal ml-2">
              (Fokus: +{focusExpDisplay.toFixed(2)} EXP | Total Tim: +{currentTotalExp} EXP)
            </span>
          </span>
          <span className="text-amber-300 font-bold">{Math.round(progress * 100)}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 via-lime-400 to-amber-400 transition-[width] duration-75"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
