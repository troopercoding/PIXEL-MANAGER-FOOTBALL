import React, { useMemo, useState } from 'react';
import { Handshake } from 'lucide-react';
import { buildInitialLeaguesMap } from '../data/worldLeagues';
import {
  generateBoardTargets,
  generateDivisionFixtures,
} from '../engine/calendarAndFixtures';
import { ContinentCode, CurrencyCode, ManagerProfile } from '../types/game';
import { formatMoney } from '../utils/format';
import { FlagIcon } from './FlagIcon';
import { ClubCrest } from './PixelArtwork';

interface ClubSelectionScreenProps {
  manager: ManagerProfile;
  currency: CurrencyCode;
  onBack: () => void;
  onSelectClub: (leagueKey: string, divIndex: number, clubId: string) => void;
}

export const ClubSelectionScreen: React.FC<ClubSelectionScreenProps> = ({
  manager,
  currency,
  onBack,
  onSelectClub,
}) => {
  const leaguesMap = useMemo(() => {
    const map = buildInitialLeaguesMap();
    for (const lKey of Object.keys(map)) {
      map[lKey].divisions.forEach((d, dIdx) => {
        d.fixtures = generateDivisionFixtures(d.clubs, lKey, dIdx, 2026);
      });
    }
    return map;
  }, []);

  const initialPick = useMemo(() => {
    const spain = leaguesMap['spain'];
    const madrid = spain?.divisions[0]?.clubs.find((c) => c.id === 'real-madrid');
    if (madrid) {
      return { leagueKey: 'spain', divIndex: 0, clubId: madrid.id };
    }
    const firstKey = Object.keys(leaguesMap)[0] || 'england';
    const firstClub = leaguesMap[firstKey]?.divisions[0]?.clubs[0]?.id || 'real-madrid';
    return { leagueKey: firstKey, divIndex: 0, clubId: firstClub };
  }, [leaguesMap]);

  const [continent, setContinent] = useState<'ALL' | ContinentCode>('ALL');
  const [leagueKey, setLeagueKey] = useState(initialPick.leagueKey);
  const [divIndex, setDivIndex] = useState(initialPick.divIndex);
  const [selectedClubId, setSelectedClubId] = useState(initialPick.clubId);

  const filteredLeagues = useMemo(() => {
    return Object.values(leaguesMap).filter(
      (l) => continent === 'ALL' || l.continent === continent
    );
  }, [leaguesMap, continent]);

  const activeLeague = leaguesMap[leagueKey] || filteredLeagues[0] || Object.values(leaguesMap)[0];
  const activeDiv = activeLeague?.divisions[divIndex] || activeLeague?.divisions[0];
  const selectedClub =
    activeDiv?.clubs.find((c) => c.id === selectedClubId) || activeDiv?.clubs[0];

  const previewTargets = useMemo(
    () => (selectedClub && activeDiv ? generateBoardTargets(selectedClub, activeDiv) : []),
    [selectedClub, activeDiv]
  );

  if (!activeLeague || !activeDiv || !selectedClub) return null;

  const handleContinentChange = (nextCont: 'ALL' | ContinentCode) => {
    setContinent(nextCont);
    const matching = Object.values(leaguesMap).filter(
      (l) => nextCont === 'ALL' || l.continent === nextCont
    );
    if (matching.length > 0 && !matching.some((l) => l.key === leagueKey)) {
      const firstL = matching[0];
      setLeagueKey(firstL.key);
      setDivIndex(0);
      const nextClubId = firstL.divisions[0]?.clubs[0]?.id;
      if (nextClubId) setSelectedClubId(nextClubId);
    }
  };

  const handleLeagueChange = (nextKey: string) => {
    setLeagueKey(nextKey);
    const targetLeague = leaguesMap[nextKey];
    setDivIndex(0);
    const nextClubId = targetLeague?.divisions[0]?.clubs[0]?.id;
    if (nextClubId) setSelectedClubId(nextClubId);
  };

  const handleDivChange = (nextDiv: number) => {
    setDivIndex(nextDiv);
    const nextClubId = activeLeague.divisions[nextDiv]?.clubs[0]?.id;
    if (nextClubId) setSelectedClubId(nextClubId);
  };

  return (
    <div className="min-h-screen pxf-shell-bg py-8 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--pxf-border)] pb-4">
          <div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider">
              PEMILIHAN KLUB
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase mt-0.5 text-[var(--pxf-text)]">
              PILIH KLUB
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

        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
          Bebas pilih klub dari 13 liga dunia.
        </div>

        <div className="rounded-xl pxf-card border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'EROPA', label: 'Eropa' },
                { id: 'AMERIKA', label: 'Amerika' },
                { id: 'ASIA', label: 'Asia' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleContinentChange(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  continent === c.id
                    ? 'bg-emerald-600 text-white'
                    : 'pxf-card-alt border hover:border-emerald-500/40'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FlagIcon country={activeLeague.country} size={22} />
            <select
              aria-label="Pilih Liga"
              value={activeLeague.key}
              onChange={(e) => handleLeagueChange(e.target.value)}
              className="px-3 py-2 rounded-lg pxf-input border text-xs focus:outline-none focus:border-emerald-500"
            >
              {filteredLeagues.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.country} — {l.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 pxf-card-alt p-1 rounded-lg border">
              {activeLeague.divisions.map((d, idx) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => handleDivChange(idx)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    divIndex === idx
                      ? 'bg-sky-600 text-white'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  Div {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-xl pxf-card border p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--pxf-text-muted)]">
              <span className="font-semibold inline-flex items-center gap-2 text-[var(--pxf-text)]">
                <FlagIcon country={activeLeague.country} size={18} />
                <span>{activeDiv.name}</span>
              </span>
              <span>{activeDiv.clubs.length} Klub</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
              {activeDiv.clubs.map((club) => {
                const isSelected = club.id === selectedClub.id;
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setSelectedClubId(club.id)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600/15 border-emerald-500 ring-1 ring-emerald-500/40'
                        : 'pxf-card-alt hover:border-emerald-500/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest
                        name={club.name}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        size={36}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--pxf-text)] truncate">
                          {club.name}
                        </p>
                        <p className="text-[11px] text-[var(--pxf-text-muted)] font-mono-num">
                          Dana {formatMoney(club.transferBudgetEurM, currency)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-xs font-bold font-mono-num text-amber-600 dark:text-amber-400">
                        OVR {club.baseOvr}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl pxf-card border p-5 space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-[var(--pxf-border)]">
              <ClubCrest
                name={selectedClub.name}
                primaryColor={selectedClub.primaryColor}
                secondaryColor={selectedClub.secondaryColor}
                size={56}
              />
              <div>
                <h2 className="font-display text-2xl font-bold text-[var(--pxf-text)]">
                  {selectedClub.name}
                </h2>
                <div className="text-xs text-[var(--pxf-text-muted)] flex items-center gap-1.5 mt-0.5">
                  <FlagIcon country={activeLeague.country} size={15} />
                  <span>
                    {activeLeague.country} | {activeDiv.name} | Rep {selectedClub.reputation}/99
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg pxf-card-alt border">
                <p className="text-[var(--pxf-text-muted)]">Anggaran</p>
                <p className="text-base font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {formatMoney(selectedClub.transferBudgetEurM, currency)}
                </p>
              </div>
              <div className="p-3 rounded-lg pxf-card-alt border">
                <p className="text-[var(--pxf-text-muted)]">Kekuatan Skuad</p>
                <p className="text-base font-bold font-mono-num text-amber-600 dark:text-amber-400 mt-0.5">
                  {selectedClub.baseOvr} OVR
                </p>
              </div>
              <div className="p-3 rounded-lg pxf-card-alt border col-span-2 flex items-center justify-between">
                <div>
                  <p className="text-[var(--pxf-text-muted)]">Stadion</p>
                  <p className="font-semibold mt-0.5 text-[var(--pxf-text)]">
                    {selectedClub.facilities.stadiumName}
                  </p>
                </div>
                <span className="font-mono-num font-semibold text-[var(--pxf-text)]">
                  {selectedClub.facilities.stadiumCapacity.toLocaleString('id-ID')} kursi
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[var(--pxf-text-muted)] uppercase tracking-wider">
                TARGET MUSIM
              </h3>
              <div className="space-y-2">
                {previewTargets.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-lg pxf-card-alt border text-xs"
                  >
                    <p className="font-semibold text-[var(--pxf-text)]">{t.title}</p>
                    <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">{t.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSelectClub(activeLeague.key, divIndex, selectedClub.id)
              }
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm uppercase tracking-wide inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Handshake className="w-4 h-4 shrink-0" />
              <span>TANDA TANGAN KONTRAK</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
