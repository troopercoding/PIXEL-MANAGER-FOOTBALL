import React, { useMemo, useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { STAFF_ROLE_LABELS } from '../data/coachingAndRivalries';
import { computeStaffSeveranceFee } from '../engine/staffAndRules';
import type { CareerState, CoachingStaffMember, CurrencyCode } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatMoney } from '../utils/format';

interface FireStaffModalProps {
  career: CareerState;
  member: CoachingStaffMember;
  currency: CurrencyCode;
  onClose: () => void;
  onConfirm: (staffId: string, reason: string, markTargetMissed: boolean) => void;
}

const REASON_PRESETS = [
  'Performa tim menurun',
  'Target kontrak tidak tercapai',
  'Efisiensi pagu gaji staf',
  'Perubahan taktik & strategi',
  'Ingin merekrut pelatih spesialis baru',
];

export const FireStaffModal: React.FC<FireStaffModalProps> = ({
  career,
  member,
  currency,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState<string>(
    member.freeFireIfTargetMissed ? 'Target kontrak tidak tercapai' : REASON_PRESETS[0]
  );
  const [markTargetMissed, setMarkTargetMissed] = useState<boolean>(
    Boolean(member.freeFireIfTargetMissed && member.targetMissed)
  );

  const severance = useMemo(
    () => computeStaffSeveranceFee(career, member, markTargetMissed),
    [career, member, markTargetMissed]
  );

  const canConfirm = reason.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[66] bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pecat ${member.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--pxf-surface-solid)] border border-rose-500/50 shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-4 py-3 bg-rose-950/80 border-b border-rose-500/40 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-rose-400" />
            <h3 className="font-display font-black text-sm">Pemutusan Kontrak Staf</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1 rounded hover:bg-white/15 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-xl pxf-card-alt border p-3 space-y-1">
            <p className="font-bold text-sm text-[var(--pxf-text)]">{member.name}</p>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              {STAFF_ROLE_LABELS[member.role]} | Kontrak hingga {member.contractUntilYear}
            </p>
            {member.performanceTarget && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold pt-0.5">
                Target Kontrak: {member.performanceTarget}
              </p>
            )}
          </div>

          {member.freeFireIfTargetMissed && (
            <label className="flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={markTargetMissed}
                onChange={(e) => setMarkTargetMissed(e.target.checked)}
                className="mt-0.5 accent-emerald-600"
              />
              <span className="text-[11px] text-emerald-800 dark:text-emerald-200 leading-snug">
                <strong>Klaim Klausul Target Gagal</strong>
                <span className="block text-[10px] opacity-85">
                  Jika target tidak tercapai, pemutusan kontrak bebas denda (€0).
                </span>
              </span>
            </label>
          )}

          {/* Severance / Penalty Box */}
          <div
            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
              severance.waivedByClause
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-rose-500/10 border-rose-500/40'
            }`}
          >
            <div className="min-w-0">
              <span className="block text-[10px] font-bold uppercase text-[var(--pxf-text-muted)]">
                Denda Putus Kontrak
              </span>
              <span className="text-[10.5px] text-[var(--pxf-text)] block mt-0.5">
                {severance.clauseNote}
              </span>
            </div>
            <div className="text-right shrink-0">
              {severance.waivedByClause ? (
                <span className="inline-flex items-center gap-1 font-display font-black text-base text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck size={16} /> Bebas Denda
                </span>
              ) : (
                <span className="font-display font-black text-base font-mono-num text-rose-600 dark:text-rose-400">
                  {formatMoney(severance.feeEurM, currency)}
                </span>
              )}
            </div>
          </div>

          {/* Reason Input */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[var(--pxf-text)]">
              Alasan Pemecatan <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan alasan pemutusan kontrak..."
              className="w-full px-3 py-2 rounded-xl pxf-input text-xs resize-none"
            />
            <div className="flex flex-wrap gap-1">
              {REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="px-2 py-0.5 rounded-lg border border-[var(--pxf-border)] bg-[var(--pxf-surface)] text-[10px] text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--pxf-border)] font-bold text-[var(--pxf-text)] cursor-pointer hover:bg-slate-500/10"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => {
                soundEngine.playClick();
                onConfirm(member.id, reason.trim(), markTargetMissed);
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white font-bold cursor-pointer shadow-md"
            >
              Konfirmasi Pecat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
