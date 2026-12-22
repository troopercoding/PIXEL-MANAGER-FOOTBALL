export type AudioChannel = 'master' | 'bgm' | 'sfx' | 'crowd';
export type BgmTrackId = 'menu';
export type SfxSoundType =
  | 'cling'
  | 'confirm'
  | 'cancel'
  | 'error'
  | 'coin'
  | 'levelUp'
  | 'goal'
  | 'whistleGoal'
  | 'whistleFoul'
  | 'crowdGoal'
  | 'crowdMiss';

export interface AudioSettings {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  crowdVolume: number;
  masterMuted: boolean;
  bgmMuted: boolean;
  sfxMuted: boolean;
  crowdMuted: boolean;
  trackId: BgmTrackId;
  autoCycleTracks: boolean;
}

export interface BgmTrackInfo {
  id: BgmTrackId;
  name: string;
  desc: string;
  bpm: number;
  url: string;
}

const STORAGE_KEY = 'pxf_audio_settings';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  bgmVolume: 0.65,
  sfxVolume: 0.85,
  crowdVolume: 0.6,
  masterMuted: false,
  bgmMuted: false,
  sfxMuted: false,
  crowdMuted: false,
  trackId: 'menu',
  autoCycleTracks: false,
};

export const MENU_BGM_URL = '/assets/aistudio/Midnight_Playbook_7903f1cd.mp3';

export const PXF_BGM_TRACKS: BgmTrackInfo[] = [
  {
    id: 'menu',
    name: 'Midnight Playbook',
    desc: 'Musik latar utama di seluruh menu. Otomatis mati saat bertanding.',
    bpm: 92,
    url: MENU_BGM_URL,
  },
];

interface CrowdNodes {
  pinkSrc: AudioBufferSourceNode;
  brownSrc: AudioBufferSourceNode;
  lfo: OscillatorNode;
  lfoVol: OscillatorNode;
  chantOsc1: OscillatorNode;
  chantOsc2: OscillatorNode;
  mixGain: GainNode;
}

class PXFAudioEngine {
  readonly storageKey = STORAGE_KEY;
  readonly tracks: BgmTrackInfo[] = PXF_BGM_TRACKS;
  settings: AudioSettings;
  isBgmPlaying = false;
  isCrowdPlaying = false;
  onStateChange: ((settings: AudioSettings, bgmPlaying: boolean, crowdPlaying: boolean) => void) | null = null;
  onBeat: ((melodyLevel: number, bassLevel: number) => void) | null = null;

  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private menuAudioEl: HTMLAudioElement | null = null;
  private desiredBgmPlaying = true;
  private unlockBound = false;
  private crowdNodes: CrowdNodes | null = null;
  private crowdChantTimer: ReturnType<typeof setInterval> | null = null;
  private crowdClapTimer: ReturnType<typeof setInterval> | null = null;
  private inMatchFocus = false;
  private musicSuppressed = false;
  private listeners = new Set<(settings: AudioSettings, bgmPlaying: boolean, crowdPlaying: boolean) => void>();

  constructor() {
    this.settings = this.loadSettings();
    this.desiredBgmPlaying = !this.settings.bgmMuted && !this.settings.masterMuted;
  }

  private get shouldSuppressMusic(): boolean {
    return this.inMatchFocus || this.musicSuppressed;
  }

  private ensureMenuAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.menuAudioEl) {
      const el = new Audio(MENU_BGM_URL);
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', 'true');
      el.addEventListener('ended', () => {
        if (this.desiredBgmPlaying && !this.shouldSuppressMusic && !this.settings.bgmMuted && !this.settings.masterMuted) {
          el.currentTime = 0;
          void el.play().catch(() => undefined);
        }
      });
      this.menuAudioEl = el;
    }
    this.syncMenuAudioVolume();
    return this.menuAudioEl;
  }

  private syncMenuAudioVolume() {
    if (!this.menuAudioEl) return;
    const master = this.settings.masterMuted ? 0 : this.settings.masterVolume;
    const bgmVol = this.settings.bgmMuted ? 0 : Math.max(0, Math.min(1, this.settings.bgmVolume * master * 0.85));
    this.menuAudioEl.volume = bgmVol;
    this.menuAudioEl.muted = this.settings.masterMuted || this.settings.bgmMuted || this.shouldSuppressMusic;
  }

  enableAutoPlay() {
    if (typeof window === 'undefined') return;
    this.settings.trackId = 'menu';
    this.desiredBgmPlaying = !this.settings.bgmMuted && !this.settings.masterMuted;

    const tryStart = () => {
      if (this.shouldSuppressMusic || this.settings.bgmMuted || this.settings.masterMuted) return;
      if (!this.desiredBgmPlaying) return;
      this.playBGM();
    };

    tryStart();

    if (!this.unlockBound) {
      this.unlockBound = true;
      const unlockHandler = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => undefined);
        }
        if (
          this.desiredBgmPlaying &&
          !this.shouldSuppressMusic &&
          !this.settings.bgmMuted &&
          !this.settings.masterMuted
        ) {
          const el = this.ensureMenuAudio();
          if (el && el.paused) {
            this.syncMenuAudioVolume();
            void el.play()
              .then(() => {
                this.isBgmPlaying = true;
                this.emitState();
              })
              .catch(() => undefined);
          }
        }
        if (this.isBgmPlaying && this.menuAudioEl && !this.menuAudioEl.paused) {
          window.removeEventListener('pointerdown', unlockHandler);
          window.removeEventListener('keydown', unlockHandler);
          window.removeEventListener('touchstart', unlockHandler);
          this.unlockBound = false;
        }
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
      window.addEventListener('touchstart', unlockHandler, { passive: true });
    }
  }

  private loadSettings(): AudioSettings {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        ...DEFAULT_AUDIO_SETTINGS,
        ...parsed,
        trackId: 'menu',
        autoCycleTracks: false,
      };
    } catch {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
  }

  private saveSettings() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this.storageKey, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.crowdGain = this.ctx.createGain();

        this.bgmGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.crowdGain.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  applyVolumes() {
    this.syncMenuAudioVolume();
    if (!this.ctx || !this.bgmGain || !this.sfxGain || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.masterMuted ? 0 : this.settings.masterVolume;
    const bgm = this.settings.bgmMuted ? 0 : this.settings.bgmVolume * master * 0.45;
    const sfx = this.settings.sfxMuted ? 0 : this.settings.sfxVolume * master * 0.85;
    const crowd = this.settings.crowdMuted ? 0 : this.settings.crowdVolume * master * 0.65;

    this.bgmGain.gain.setTargetAtTime(bgm, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.02);
    this.crowdGain.gain.setTargetAtTime(crowd, now, 0.05);
  }

  subscribe(
    listener: (settings: AudioSettings, bgmPlaying: boolean, crowdPlaying: boolean) => void
  ): () => void {
    this.listeners.add(listener);
    listener({ ...this.settings }, this.isBgmPlaying, this.isCrowdPlaying);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState() {
    const snap = { ...this.settings };
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(snap, this.isBgmPlaying, this.isCrowdPlaying);
    }
    this.listeners.forEach((fn) => fn(snap, this.isBgmPlaying, this.isCrowdPlaying));
  }

  setVolume(channel: AudioChannel, value: number) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    if (channel === 'master') this.settings.masterVolume = clamped;
    if (channel === 'bgm') this.settings.bgmVolume = clamped;
    if (channel === 'sfx') this.settings.sfxVolume = clamped;
    if (channel === 'crowd') this.settings.crowdVolume = clamped;
    this.saveSettings();
    this.applyVolumes();
    this.emitState();
  }

  toggleMute(channel: AudioChannel = 'master'): boolean {
    if (channel === 'master') this.settings.masterMuted = !this.settings.masterMuted;
    if (channel === 'bgm') this.settings.bgmMuted = !this.settings.bgmMuted;
    if (channel === 'sfx') this.settings.sfxMuted = !this.settings.sfxMuted;
    if (channel === 'crowd') this.settings.crowdMuted = !this.settings.crowdMuted;
    this.saveSettings();
    this.applyVolumes();
    this.emitState();
    return this.settings.masterMuted;
  }

  setTrack(_trackId?: BgmTrackId) {
    this.settings.trackId = 'menu';
    this.saveSettings();
    if (!this.shouldSuppressMusic && this.desiredBgmPlaying && !this.settings.bgmMuted && !this.settings.masterMuted) {
      this.playBGM();
    } else {
      this.emitState();
    }
  }

  setContextTrack(_trackId?: string) {
    this.settings.trackId = 'menu';
  }

  setAutoCycleTracks(_enabled: boolean) {
    this.settings.autoCycleTracks = false;
    this.saveSettings();
    this.emitState();
  }

  setMusicSuppressed(suppressed: boolean) {
    if (this.musicSuppressed === suppressed) return;
    this.musicSuppressed = suppressed;
    if (suppressed) {
      this.stopBGM(true);
      this.syncMenuAudioVolume();
    } else {
      this.syncMenuAudioVolume();
      if (
        !this.inMatchFocus &&
        this.desiredBgmPlaying &&
        !this.settings.bgmMuted &&
        !this.settings.masterMuted
      ) {
        this.playBGM();
      }
    }
  }

  setMatchAudioFocus(inMatch: boolean) {
    if (inMatch) {
      this.inMatchFocus = true;
      this.stopBGM(true);
      this.syncMenuAudioVolume();
      if (!this.isCrowdPlaying) {
        this.startCrowd();
      }
    } else {
      this.inMatchFocus = false;
      this.stopCrowd();
      this.syncMenuAudioVolume();
      if (
        !this.musicSuppressed &&
        this.desiredBgmPlaying &&
        !this.settings.bgmMuted &&
        !this.settings.masterMuted
      ) {
        this.playBGM();
      }
    }
  }

  resetDefaults() {
    this.settings = { ...DEFAULT_AUDIO_SETTINGS };
    this.desiredBgmPlaying = true;
    this.saveSettings();
    this.applyVolumes();
    if (!this.shouldSuppressMusic) {
      this.playBGM();
    } else {
      this.emitState();
    }
  }

  playBGM(_trackId?: BgmTrackId) {
    this.settings.trackId = 'menu';
    if (this.shouldSuppressMusic) {
      this.syncMenuAudioVolume();
      return;
    }
    this.desiredBgmPlaying = true;
    this.saveSettings();

    const el = this.ensureMenuAudio();
    if (!el) return;
    this.syncMenuAudioVolume();
    if (el.paused) {
      void el.play()
        .then(() => {
          this.isBgmPlaying = true;
          this.emitState();
        })
        .catch(() => {
          this.isBgmPlaying = false;
          this.emitState();
        });
    } else {
      this.isBgmPlaying = true;
      this.emitState();
    }
  }

  stopBGM(preserveDesired = false) {
    if (!preserveDesired) {
      this.desiredBgmPlaying = false;
    }
    if (this.menuAudioEl && !this.menuAudioEl.paused) {
      this.menuAudioEl.pause();
    }
    this.isBgmPlaying = false;
    this.emitState();
  }

  private createNoiseBuffer(type: 'pink' | 'white' = 'pink', seconds = 2): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return null;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'white') {
        data[i] = white * 0.25;
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private createStereoNoiseBuffer(type: 'pink' | 'brown' = 'pink', seconds = 5): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return null;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === 'brown') {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.0;
        }
      } else {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  private spawnClapBurst(targetNode: AudioNode, intensity = 0.18, panValue = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    try {
      const buffer = this.createNoiseBuffer('pink', 0.14);
      if (!buffer) return;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450 + Math.random() * 950, now);
      filter.Q.setValueAtTime(1.8 + Math.random() * 1.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(Math.max(0.01, intensity), now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08 + Math.random() * 0.04);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(panValue, now);
        src.connect(filter).connect(gain).connect(panner).connect(targetNode);
      } else {
        src.connect(filter).connect(gain).connect(targetNode);
      }

      src.start(now);
      src.stop(now + 0.13);
    } catch {
      // Ignore transient Web Audio disconnection errors
    }
  }

  startCrowd() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain || this.isCrowdPlaying) return;
    const now = ctx.currentTime;

    const mixGain = ctx.createGain();
    mixGain.gain.setValueAtTime(0.001, now);
    mixGain.gain.linearRampToValueAtTime(0.95, now + 0.65);
    mixGain.connect(this.crowdGain);

    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = this.createStereoNoiseBuffer('pink', 5);
    pinkSrc.loop = true;

    const midBand = ctx.createBiquadFilter();
    midBand.type = 'bandpass';
    midBand.frequency.setValueAtTime(680, now);
    midBand.Q.setValueAtTime(0.55, now);

    const airBand = ctx.createBiquadFilter();
    airBand.type = 'bandpass';
    airBand.frequency.setValueAtTime(1450, now);
    airBand.Q.setValueAtTime(0.85, now);

    const midGain = ctx.createGain();
    midGain.gain.setValueAtTime(0.68, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.32, now);

    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = this.createStereoNoiseBuffer('brown', 5);
    brownSrc.loop = true;

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(280, now);

    const lowGain = ctx.createGain();
    lowGain.gain.setValueAtTime(0.75, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.22, now);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(210, now);
    lfo.connect(lfoDepth).connect(midBand.frequency);

    const lfoVol = ctx.createOscillator();
    lfoVol.type = 'sine';
    lfoVol.frequency.setValueAtTime(0.14, now);
    const lfoVolGain = ctx.createGain();
    lfoVolGain.gain.setValueAtTime(0.18, now);
    lfoVol.connect(lfoVolGain).connect(mixGain.gain);

    const chantOsc1 = ctx.createOscillator();
    const chantOsc2 = ctx.createOscillator();
    const chantFilter = ctx.createBiquadFilter();
    const chantGain = ctx.createGain();
    chantOsc1.type = 'sawtooth';
    chantOsc2.type = 'triangle';
    chantOsc1.frequency.setValueAtTime(146.83, now);
    chantOsc2.frequency.setValueAtTime(220.0, now);
    chantFilter.type = 'bandpass';
    chantFilter.frequency.setValueAtTime(420, now);
    chantFilter.Q.setValueAtTime(2.6, now);
    chantGain.gain.setValueAtTime(0.032, now);

    chantOsc1.connect(chantFilter);
    chantOsc2.connect(chantFilter);
    chantFilter.connect(chantGain).connect(mixGain);

    pinkSrc.connect(midBand).connect(midGain).connect(mixGain);
    pinkSrc.connect(airBand).connect(airGain).connect(mixGain);
    brownSrc.connect(lowFilter).connect(lowGain).connect(mixGain);

    pinkSrc.start(now);
    brownSrc.start(now);
    lfo.start(now);
    lfoVol.start(now);
    chantOsc1.start(now);
    chantOsc2.start(now);

    let chantStep = 0;
    const chantNotes = [
      [146.83, 220.0, 420],
      [164.81, 246.94, 490],
      [146.83, 220.0, 440],
      [130.81, 196.0, 390],
    ];
    this.crowdChantTimer = setInterval(() => {
      if (!this.isCrowdPlaying || !this.ctx) return;
      const t = this.ctx.currentTime;
      const [f1, f2, cf] = chantNotes[chantStep % chantNotes.length];
      chantOsc1.frequency.setTargetAtTime(f1, t, 0.35);
      chantOsc2.frequency.setTargetAtTime(f2, t, 0.35);
      chantFilter.frequency.setTargetAtTime(cf, t, 0.35);
      chantStep++;
      if (typeof this.onBeat === 'function') {
        this.onBeat(0.45 + (chantStep % 2) * 0.25, 0.55);
      }
    }, 1600);

    this.crowdClapTimer = setInterval(() => {
      if (!this.isCrowdPlaying || !this.ctx) return;
      if (Math.random() < 0.72) {
        this.spawnClapBurst(mixGain, 0.08 + Math.random() * 0.07, (Math.random() * 2 - 1) * 0.8);
      }
    }, 380);

    this.crowdNodes = { pinkSrc, brownSrc, lfo, lfoVol, chantOsc1, chantOsc2, mixGain };
    this.isCrowdPlaying = true;
    this.emitState();
  }

  stopCrowd() {
    if (!this.isCrowdPlaying) return;
    this.isCrowdPlaying = false;
    if (this.crowdChantTimer) {
      clearInterval(this.crowdChantTimer);
      this.crowdChantTimer = null;
    }
    if (this.crowdClapTimer) {
      clearInterval(this.crowdClapTimer);
      this.crowdClapTimer = null;
    }
    if (this.crowdNodes && this.ctx) {
      const { pinkSrc, brownSrc, lfo, lfoVol, chantOsc1, chantOsc2, mixGain } = this.crowdNodes;
      const now = this.ctx.currentTime;
      mixGain.gain.cancelScheduledValues(now);
      mixGain.gain.setTargetAtTime(0.001, now, 0.14);
      setTimeout(() => {
        [pinkSrc, brownSrc, lfo, lfoVol, chantOsc1, chantOsc2].forEach((n) => {
          try {
            n.stop();
          } catch {
            // ignore
          }
        });
      }, 360);
      this.crowdNodes = null;
    }
    this.emitState();
  }

  toggleCrowd(): boolean {
    if (this.isCrowdPlaying) {
      this.stopCrowd();
    } else {
      this.startCrowd();
    }
    return this.isCrowdPlaying;
  }

  cheerBurst() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createStereoNoiseBuffer('pink', 2.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(1550, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(640, now + 1.9);
    filter.Q.setValueAtTime(0.7, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(1.1, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    src.connect(filter).connect(gain).connect(this.crowdGain);
    src.start(now);
    src.stop(now + 2.05);

    if (typeof this.onBeat === 'function') this.onBeat(0.92, 0.8);
  }

  playCrowdGoalCheer() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain) return;
    const now = ctx.currentTime;
    const out = this.crowdGain;

    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = this.createStereoNoiseBuffer('pink', 3.4);

    const roarLow = ctx.createBiquadFilter();
    roarLow.type = 'lowshelf';
    roarLow.frequency.setValueAtTime(280, now);
    roarLow.gain.setValueAtTime(5, now);

    const formantA = ctx.createBiquadFilter();
    formantA.type = 'bandpass';
    formantA.frequency.setValueAtTime(620, now);
    formantA.frequency.exponentialRampToValueAtTime(1180, now + 0.28);
    formantA.frequency.exponentialRampToValueAtTime(1650, now + 0.95);
    formantA.frequency.exponentialRampToValueAtTime(840, now + 3.0);
    formantA.Q.setValueAtTime(1.15, now);

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(1.35, now + 0.18);
    roarGain.gain.setValueAtTime(1.15, now + 1.25);
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + 3.25);

    roarSrc.connect(roarLow).connect(formantA).connect(roarGain).connect(out);
    roarSrc.start(now);
    roarSrc.stop(now + 3.3);

    const subSrc = ctx.createBufferSource();
    subSrc.buffer = this.createStereoNoiseBuffer('brown', 3.2);
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(320, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.85, now + 0.22);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    subSrc.connect(subFilter).connect(subGain).connect(out);
    subSrc.start(now);
    subSrc.stop(now + 3.1);

    for (let i = 0; i < 16; i++) {
      const delayMs = 120 + i * 135 + Math.random() * 60;
      setTimeout(() => {
        if (!this.ctx || this.ctx.state === 'closed') return;
        this.spawnClapBurst(out, 0.22 + Math.random() * 0.14, (Math.random() * 2 - 1) * 0.9);
      }, delayMs);
    }

    [392.0, 493.88, 587.33].forEach((freq, idx) => {
      const t = now + idx * 0.06;
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 1.2);
      f.type = 'bandpass';
      f.frequency.setValueAtTime(820, t);
      f.Q.setValueAtTime(1.8, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + 1.9);
    });

    if (typeof this.onBeat === 'function') this.onBeat(1.0, 0.95);
  }

  playCrowdMiss() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain) return;
    const now = ctx.currentTime;
    const out = this.crowdGain;

    const groanSrc = ctx.createBufferSource();
    groanSrc.buffer = this.createStereoNoiseBuffer('pink', 2.4);

    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(880, now);
    formant1.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    formant1.frequency.exponentialRampToValueAtTime(340, now + 1.75);
    formant1.Q.setValueAtTime(2.8, now);

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(1450, now);
    formant2.frequency.exponentialRampToValueAtTime(760, now + 0.55);
    formant2.frequency.exponentialRampToValueAtTime(520, now + 1.7);
    formant2.Q.setValueAtTime(2.2, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(1.1, now + 0.14);
    g1.gain.setValueAtTime(0.95, now + 0.48);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.001, now);
    g2.gain.linearRampToValueAtTime(0.45, now + 0.16);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 1.7);

    groanSrc.connect(formant1).connect(g1).connect(out);
    groanSrc.connect(formant2).connect(g2).connect(out);
    groanSrc.start(now);
    groanSrc.stop(now + 2.25);

    const sighSrc = ctx.createBufferSource();
    sighSrc.buffer = this.createStereoNoiseBuffer('brown', 2.2);
    const sighFilter = ctx.createBiquadFilter();
    sighFilter.type = 'lowpass';
    sighFilter.frequency.setValueAtTime(420, now);
    sighFilter.frequency.exponentialRampToValueAtTime(180, now + 1.8);
    const sighGain = ctx.createGain();
    sighGain.gain.setValueAtTime(0.001, now);
    sighGain.gain.linearRampToValueAtTime(0.68, now + 0.22);
    sighGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);

    sighSrc.connect(sighFilter).connect(sighGain).connect(out);
    sighSrc.start(now);
    sighSrc.stop(now + 2.15);

    if (typeof this.onBeat === 'function') this.onBeat(0.75, 0.45);
  }

  play(type: SfxSoundType = 'cling') {
    if (type === 'crowdGoal') {
      this.playCrowdGoalCheer();
      return;
    }
    if (type === 'crowdMiss') {
      this.playCrowdMiss();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.sfxGain;

    switch (type) {
      case 'cling': {
        const o1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        o1.type = 'square';
        o1.frequency.setValueAtTime(987.77, now);
        o1.frequency.setValueAtTime(1318.51, now + 0.032);
        g1.gain.setValueAtTime(0.24, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        o1.connect(g1).connect(out);
        o1.start(now);
        o1.stop(now + 0.16);

        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(2093.0, now + 0.025);
        o2.frequency.exponentialRampToValueAtTime(2637.02, now + 0.18);
        g2.gain.setValueAtTime(0.32, now + 0.025);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        o2.connect(g2).connect(out);
        o2.start(now + 0.025);
        o2.stop(now + 0.22);
        break;
      }

      case 'confirm': {
        [880.0, 1318.51].forEach((freq, i) => {
          const t = now + i * 0.07;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.32, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          o.connect(g).connect(out);
          o.start(t);
          o.stop(t + 0.24);
        });
        break;
      }

      case 'cancel': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(523.25, now);
        o.frequency.exponentialRampToValueAtTime(293.66, now + 0.12);
        g.gain.setValueAtTime(0.3, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + 0.15);
        break;
      }

      case 'error': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(175, now);
        o.frequency.setValueAtTime(140, now + 0.08);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + 0.21);
        break;
      }

      case 'coin': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(987.77, now);
        o.frequency.setValueAtTime(1479.98, now + 0.055);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + 0.25);
        break;
      }

      case 'levelUp': {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          const t = now + i * 0.06;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = i >= 3 ? 'triangle' : 'square';
          o.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(i >= 3 ? 0.26 : 0.16, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          o.connect(g).connect(out);
          o.start(t);
          o.stop(t + 0.26);
        });
        break;
      }

      case 'goal': {
        const hornChord = [261.63, 329.63, 392.0, 523.25];
        hornChord.forEach((freq) => {
          const o = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(freq, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1250, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.11, now + 0.08);
          g.gain.setValueAtTime(0.1, now + 0.72);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
          o.connect(filter).connect(g).connect(out);
          o.start(now);
          o.stop(now + 1.4);
        });

        const cheerSrc = ctx.createBufferSource();
        cheerSrc.buffer = this.createNoiseBuffer('pink', 2.2);
        const cheerFilter = ctx.createBiquadFilter();
        cheerFilter.type = 'bandpass';
        cheerFilter.frequency.setValueAtTime(950, now);
        cheerFilter.frequency.exponentialRampToValueAtTime(1600, now + 0.4);
        cheerFilter.frequency.exponentialRampToValueAtTime(750, now + 2.0);
        cheerFilter.Q.setValueAtTime(0.7, now);

        const cheerGain = ctx.createGain();
        cheerGain.gain.setValueAtTime(0.001, now);
        cheerGain.gain.linearRampToValueAtTime(0.55, now + 0.22);
        cheerGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);

        cheerSrc.connect(cheerFilter).connect(cheerGain).connect(out);
        cheerSrc.start(now);
        cheerSrc.stop(now + 2.15);
        break;
      }

      case 'whistleGoal': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(2750, now);
        o.frequency.linearRampToValueAtTime(2820, now + 0.12);
        o.frequency.setValueAtTime(2760, now + 0.42);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.02);
        g.gain.setValueAtTime(0.3, now + 0.42);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + 0.58);
        break;
      }

      case 'whistleFoul': {
        const bursts = [0, 0.21];
        bursts.forEach((offset) => {
          const t = now + offset;
          const o = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          const g = ctx.createGain();

          o.type = 'triangle';
          o.frequency.setValueAtTime(2650, t);

          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(42, t);
          lfoGain.gain.setValueAtTime(140, t);
          lfo.connect(lfoGain).connect(o.frequency);

          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.36, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

          o.connect(g).connect(out);
          lfo.start(t);
          o.start(t);
          lfo.stop(t + 0.17);
          o.stop(t + 0.17);
        });
        break;
      }
    }

    if (typeof this.onBeat === 'function') {
      this.onBeat(0.9, 0.7);
    }
  }

  /* -------- Legacy Method Aliases for Seamless App Compatibility -------- */

  playClick() {
    this.play('cling');
  }

  playWhistle(kind: 'goal' | 'foul' = 'goal') {
    this.play(kind === 'foul' ? 'whistleFoul' : 'whistleGoal');
  }

  playKick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(165, now);
    o.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    o.connect(g).connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.1);
  }

  playGoalFanfare() {
    this.play('goal');
    this.play('crowdGoal');
  }

  startCrowdAmbience() {
    this.startCrowd();
  }

  stopCrowdAmbience() {
    this.stopCrowd();
  }

  startMusic(_theme?: string) {
    this.playBGM();
  }

  stopMusic() {
    this.stopBGM();
  }

  toggleMusic(): boolean {
    const muted = !this.settings.bgmMuted;
    this.settings.bgmMuted = muted;
    this.desiredBgmPlaying = !muted;
    this.saveSettings();
    this.applyVolumes();
    if (!muted && !this.shouldSuppressMusic) {
      this.playBGM();
    } else if (muted && this.isBgmPlaying) {
      this.stopBGM(false);
    } else {
      this.emitState();
    }
    return muted;
  }

  isMuted(): boolean {
    return this.settings.masterMuted;
  }

  isMusicMuted(): boolean {
    return this.settings.bgmMuted;
  }
}

export const soundEngine = new PXFAudioEngine();
if (typeof window !== 'undefined') {
  (window as unknown as { PXFAudio?: PXFAudioEngine }).PXFAudio = soundEngine;
}
