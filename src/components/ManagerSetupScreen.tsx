import React, { useState } from 'react';
import { PRESET_FORMATIONS } from '../engine/formations';
import {
  CurrencyCode,
  FormationId,
  ManagerAppearance,
  ManagerProfile,
  TacticalPhilosophy,
} from '../types/game';
import { CountryBadge, FlagIcon, WORLD_COUNTRIES } from './FlagIcon';
import { ManagerPixelAvatar } from './PixelArtwork';

interface ManagerSetupScreenProps {
  onBack: () => void;
  onComplete: (manager: ManagerProfile, currency: CurrencyCode) => void;
}

const SKIN_TONES = ['#f5d0b5', '#e2a67d', '#c68652', '#9c6239', '#6e4023'];
const HAIR_COLORS = ['#0f172a', '#451a03', '#854d0e', '#cbd5e1', '#b45309'];
const SUIT_COLORS = ['#10b981', '#0ea5e9', '#1e293b', '#b91c1c', '#d97706', '#7c3aed'];
const BG_COLORS = ['#e2e8f0', '#cbd5e1', '#dbeafe', '#fef3c7', '#dcfce7'];
const GLASSES_COLORS = ['#0f172a', '#334155', '#0284c7', '#b45309', '#be123c'];

const PHILOSOPHIES: { id: TacticalPhilosophy; desc: string }[] = [
  { id: 'Gegenpressing', desc: 'Tekanan tinggi segera setelah kehilangan bola' },
  { id: 'Tiki-Taka', desc: 'Penguasaan bola dominan dengan umpan pendek cepat' },
  { id: 'Serangan Balik', desc: 'Pertahanan rapat lalu transisi cepat ke depan' },
  { id: 'Pertahanan Total', desc: 'Disiplin lini belakang dan efisiensi bola mati' },
];

export const ManagerSetupScreen: React.FC<ManagerSetupScreenProps> = ({
  onBack,
  onComplete,
}) => {
  const [name, setName] = useState('Coach Nusantara');
  const [nationality, setNationality] = useState('Indonesia');
  const [age, setAge] = useState(35);
  const [philosophy, setPhilosophy] = useState<TacticalPhilosophy>('Gegenpressing');
  const [preferredFormation, setPreferredFormation] = useState<FormationId>('4-3-3');
  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [errorMsg, setErrorMsg] = useState('');

  const [appearance, setAppearance] = useState<ManagerAppearance>({
    skinTone: SKIN_TONES[1],
    bgColor: BG_COLORS[0],
    hairStyle: 'short',
    hairColor: HAIR_COLORS[0],
    suitColor: SUIT_COLORS[0],
    outfitStyle: 'suit',
    accessory: 'none',
    glasses: false,
    glassesStyle: 'none',
    glassesColor: GLASSES_COLORS[0],
    beard: false,
    facialHair: 'beard_mustache',
    eyeStyle: 'normal',
    mouthStyle: 'smile',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Nama manager minimal 2 karakter.');
      return;
    }
    setErrorMsg('');
    onComplete(
      {
        name: trimmed,
        nationality,
        age,
        philosophy,
        preferredFormation,
        appearance: {
          ...appearance,
          glasses: (appearance.glassesStyle ?? 'none') !== 'none',
          beard: (appearance.facialHair ?? 'none') !== 'none',
        },
        wins: 0,
        draws: 0,
        losses: 0,
        trophies: 0,
        reputation: 70,
      },
      currency
    );
  };

  return (
    <div className="min-h-screen pxf-shell-bg py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pxf-border)] pb-4">
          <div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider">
              PROFIL MANAGER
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase mt-0.5 text-[var(--pxf-text)]">
              BUAT PROFIL
            </h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-lg pxf-card-alt border hover:border-emerald-500/50 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Kembali
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Avatar Customizer Column */}
          <div className="lg:col-span-5 rounded-xl pxf-card border p-5 space-y-4">
            <div className="flex items-center gap-4">
              <ManagerPixelAvatar appearance={appearance} size={96} />
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--pxf-text)]">
                  {name.trim() || 'Nama Manager'}
                </h2>
                <div className="text-xs text-[var(--pxf-text-muted)] mt-1 flex items-center gap-2">
                  <CountryBadge nationality={nationality} size={18} />
                  <span>| Usia {age} thn</span>
                </div>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                  {philosophy}
                </p>
              </div>
            </div>

            <div className="space-y-3.5 pt-2 border-t border-[var(--pxf-border)]">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Warna Kulit
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {SKIN_TONES.map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        aria-label={`Warna kulit ${tone}`}
                        onClick={() => setAppearance((a) => ({ ...a, skinTone: tone }))}
                        className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                          appearance.skinTone === tone
                            ? 'border-emerald-500 scale-105'
                            : 'border-[var(--pxf-border)]'
                        }`}
                        style={{ backgroundColor: tone }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Background
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {BG_COLORS.map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        aria-label={`Background ${bg}`}
                        onClick={() => setAppearance((a) => ({ ...a, bgColor: bg }))}
                        className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                          appearance.bgColor === bg
                            ? 'border-emerald-500 scale-105'
                            : 'border-[var(--pxf-border)]'
                        }`}
                        style={{ backgroundColor: bg }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                  Gaya Rambut (10 Variasi)
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'short', label: 'Pendek' },
                      { id: 'fade', label: 'Fade' },
                      { id: 'pompadour', label: 'Pompa' },
                      { id: 'curly', label: 'Ikal' },
                      { id: 'long', label: 'Panjang' },
                      { id: 'undercut', label: 'Undercut' },
                      { id: 'afro', label: 'Afro' },
                      { id: 'sidepart', label: 'Belah' },
                      { id: 'buzz', label: 'Cepak' },
                      { id: 'bald', label: 'Botak' },
                    ] as const
                  ).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, hairStyle: h.id }))}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-semibold border cursor-pointer truncate ${
                        appearance.hairStyle === h.id
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                          : 'pxf-card-alt text-[var(--pxf-text-muted)] hover:border-emerald-500/40'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Bentuk Mata
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'normal', label: 'Normal' },
                        { id: 'sharp', label: 'Tajam' },
                        { id: 'relaxed', label: 'Tenang' },
                        { id: 'determined', label: 'Tegas' },
                      ] as const
                    ).map((eye) => (
                      <button
                        key={eye.id}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, eyeStyle: eye.id }))}
                        className={`py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                          appearance.eyeStyle === eye.id
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            : 'pxf-card-alt text-[var(--pxf-text-muted)]'
                        }`}
                      >
                        {eye.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Ekspresi Mulut
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'smile', label: 'Senyum' },
                        { id: 'neutral', label: 'Netral' },
                        { id: 'smirk', label: 'Percaya Diri' },
                        { id: 'serious', label: 'Serius' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, mouthStyle: m.id }))}
                        className={`py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                          appearance.mouthStyle === m.id
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            : 'pxf-card-alt text-[var(--pxf-text-muted)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                  Kumis &amp; Jenggot
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'none', label: 'Bersih' },
                      { id: 'mustache', label: 'Kumis' },
                      { id: 'beard_mustache', label: 'Kumis+Jenggot' },
                      { id: 'goatee', label: 'Goatee' },
                      { id: 'stubble', label: 'Tipis' },
                    ] as const
                  ).map((fh) => (
                    <button
                      key={fh.id}
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, facialHair: fh.id }))}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-semibold border cursor-pointer truncate ${
                        appearance.facialHair === fh.id
                          ? 'bg-sky-600/20 border-sky-500 text-sky-700 dark:text-sky-300'
                          : 'pxf-card-alt text-[var(--pxf-text-muted)]'
                      }`}
                    >
                      {fh.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Model Kacamata
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'none', label: 'Tanpa' },
                        { id: 'round', label: 'Bulat' },
                        { id: 'square', label: 'Kotak' },
                      ] as const
                    ).map((gl) => (
                      <button
                        key={gl.id}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, glassesStyle: gl.id }))}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          appearance.glassesStyle === gl.id
                            ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300'
                            : 'pxf-card-alt text-[var(--pxf-text-muted)]'
                        }`}
                      >
                        {gl.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Warna Frame Kacamata
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {GLASSES_COLORS.map((gc) => (
                      <button
                        key={gc}
                        type="button"
                        disabled={appearance.glassesStyle === 'none'}
                        aria-label={`Warna kacamata ${gc}`}
                        onClick={() => setAppearance((a) => ({ ...a, glassesColor: gc }))}
                        className={`w-6 h-6 rounded-md border-2 cursor-pointer disabled:opacity-35 ${
                          appearance.glassesColor === gc
                            ? 'border-amber-500'
                            : 'border-[var(--pxf-border)]'
                        }`}
                        style={{ backgroundColor: gc }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Busana Pelatih
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'suit', label: 'Jas' },
                        { id: 'tracksuit', label: 'Jaket' },
                        { id: 'turtleneck', label: 'Kasual' },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, outfitStyle: o.id }))}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          appearance.outfitStyle === o.id
                            ? 'bg-sky-600/20 border-sky-500 text-sky-700 dark:text-sky-300'
                            : 'pxf-card-alt text-[var(--pxf-text-muted)]'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Aksesori
                  </label>
                  <select
                    aria-label="Aksesori Pelatih"
                    value={appearance.accessory}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        accessory: e.target.value as ManagerAppearance['accessory'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg pxf-input border text-xs"
                  >
                    <option value="none">Tanpa Aksesori</option>
                    <option value="whistle">Peluit Pelatih</option>
                    <option value="cap">Topi Taktik</option>
                    <option value="headset">Headset Analis</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Warna Rambut
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Warna rambut ${c}`}
                        onClick={() => setAppearance((a) => ({ ...a, hairColor: c }))}
                        className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                          appearance.hairColor === c
                            ? 'border-emerald-500'
                            : 'border-[var(--pxf-border)]'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5">
                    Warna Busana
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {SUIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Warna jas ${c}`}
                        onClick={() => setAppearance((a) => ({ ...a, suitColor: c }))}
                        className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                          appearance.suitColor === c
                            ? 'border-emerald-500'
                            : 'border-[var(--pxf-border)]'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Identity & Tactical Setup Column */}
          <div className="lg:col-span-7 rounded-xl pxf-card border p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="mgr-name"
                  className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5"
                >
                  Nama Manager
                </label>
                <input
                  id="mgr-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Coach Shin"
                  className="w-full px-3.5 py-2.5 rounded-lg pxf-input border text-sm focus:outline-none focus:border-emerald-500"
                />
                {errorMsg && <p className="text-xs text-rose-500 mt-1">{errorMsg}</p>}
              </div>

              <div>
                <label
                  htmlFor="mgr-nat"
                  className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5"
                >
                  Negara Asal
                </label>
                <div className="flex items-center gap-2">
                  <FlagIcon country={nationality} size={26} />
                  <select
                    id="mgr-nat"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-lg pxf-input border text-sm focus:outline-none focus:border-emerald-500"
                  >
                    {WORLD_COUNTRIES.map((nat) => (
                      <option key={nat} value={nat}>
                        {nat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="mgr-age"
                  className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5"
                >
                  Usia ({age} Tahun)
                </label>
                <input
                  id="mgr-age"
                  type="range"
                  min={25}
                  max={68}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full accent-emerald-500 mt-2"
                />
              </div>

              <div>
                <label
                  htmlFor="mgr-currency"
                  className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-1.5"
                >
                  Mata Uang
                </label>
                <select
                  id="mgr-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2.5 rounded-lg pxf-input border text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="IDR">IDR (Rp)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-base sm:text-lg font-bold text-[var(--pxf-text)] text-center mb-3">
                Filosofi Taktik
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PHILOSOPHIES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPhilosophy(p.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      philosophy === p.id
                        ? 'bg-emerald-600/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : 'pxf-card-alt hover:border-emerald-500/40'
                    }`}
                  >
                    <p className="text-xs font-bold">{p.id}</p>
                    <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">{p.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--pxf-text-muted)] mb-2">
                Formasi Favorit
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_FORMATIONS.slice(0, 8).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPreferredFormation(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      preferredFormation === f
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'pxf-card-alt hover:border-emerald-500/40'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center border-t border-[var(--pxf-border)]">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl pxf-card-alt border hover:border-emerald-500/50 font-semibold text-xs cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase tracking-wide text-xs sm:text-sm transition-colors cursor-pointer"
              >
                PILIH KLUB
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
