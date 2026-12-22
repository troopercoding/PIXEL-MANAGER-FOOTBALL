import { FormationId, FormationSlot, Player, PositionGroup } from '../types/game';

export const PRESET_FORMATIONS: FormationId[] = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '4-1-4-1',
  '4-3-2-1',
  '3-5-2',
  '3-4-3',
  '5-3-2',
  '5-2-3',
  '4-2-4',
];

/**
 * 11 pitch slots ordered from GK (index 0) -> Defenders -> Midfielders -> Forwards (index 10).
 * Coordinates are percentages on a vertical pitch: x in [12..88], y in [10..90] (y=90 is GK).
 */
export const FORMATION_SLOTS: Record<Exclude<FormationId, 'CUSTOM'>, FormationSlot[]> = {
  '4-3-3': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 50, y: 54, roleLabel: 'CDM' },
    { x: 70, y: 44, roleLabel: 'CM' },
    { x: 30, y: 44, roleLabel: 'CM' },
    { x: 80, y: 20, roleLabel: 'RW' },
    { x: 50, y: 15, roleLabel: 'ST' },
    { x: 20, y: 20, roleLabel: 'LW' },
  ],
  '4-2-3-1': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 63, y: 56, roleLabel: 'CDM' },
    { x: 37, y: 56, roleLabel: 'CDM' },
    { x: 78, y: 36, roleLabel: 'RAM' },
    { x: 50, y: 35, roleLabel: 'CAM' },
    { x: 22, y: 36, roleLabel: 'LAM' },
    { x: 50, y: 15, roleLabel: 'ST' },
  ],
  '4-4-2': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 84, y: 46, roleLabel: 'RM' },
    { x: 61, y: 49, roleLabel: 'CM' },
    { x: 39, y: 49, roleLabel: 'CM' },
    { x: 16, y: 46, roleLabel: 'LM' },
    { x: 63, y: 17, roleLabel: 'ST' },
    { x: 37, y: 17, roleLabel: 'ST' },
  ],
  '4-1-4-1': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 50, y: 57, roleLabel: 'CDM' },
    { x: 84, y: 39, roleLabel: 'RM' },
    { x: 62, y: 41, roleLabel: 'CM' },
    { x: 38, y: 41, roleLabel: 'CM' },
    { x: 16, y: 39, roleLabel: 'LM' },
    { x: 50, y: 15, roleLabel: 'ST' },
  ],
  '4-3-2-1': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 72, y: 54, roleLabel: 'CM' },
    { x: 50, y: 56, roleLabel: 'CDM' },
    { x: 28, y: 54, roleLabel: 'CM' },
    { x: 65, y: 34, roleLabel: 'CAM' },
    { x: 35, y: 34, roleLabel: 'CAM' },
    { x: 50, y: 15, roleLabel: 'ST' },
  ],
  '3-5-2': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 74, y: 73, roleLabel: 'CB' },
    { x: 50, y: 75, roleLabel: 'CB' },
    { x: 26, y: 73, roleLabel: 'CB' },
    { x: 86, y: 48, roleLabel: 'RWB' },
    { x: 66, y: 50, roleLabel: 'CM' },
    { x: 50, y: 56, roleLabel: 'CDM' },
    { x: 34, y: 50, roleLabel: 'CM' },
    { x: 14, y: 48, roleLabel: 'LWB' },
    { x: 63, y: 17, roleLabel: 'ST' },
    { x: 37, y: 17, roleLabel: 'ST' },
  ],
  '3-4-3': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 74, y: 73, roleLabel: 'CB' },
    { x: 50, y: 75, roleLabel: 'CB' },
    { x: 26, y: 73, roleLabel: 'CB' },
    { x: 85, y: 48, roleLabel: 'RM' },
    { x: 61, y: 51, roleLabel: 'CM' },
    { x: 39, y: 51, roleLabel: 'CM' },
    { x: 15, y: 48, roleLabel: 'LM' },
    { x: 79, y: 20, roleLabel: 'RW' },
    { x: 50, y: 15, roleLabel: 'ST' },
    { x: 21, y: 20, roleLabel: 'LW' },
  ],
  '5-3-2': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 86, y: 69, roleLabel: 'RWB' },
    { x: 68, y: 74, roleLabel: 'CB' },
    { x: 50, y: 75, roleLabel: 'CB' },
    { x: 32, y: 74, roleLabel: 'CB' },
    { x: 14, y: 69, roleLabel: 'LWB' },
    { x: 70, y: 48, roleLabel: 'CM' },
    { x: 50, y: 52, roleLabel: 'CDM' },
    { x: 30, y: 48, roleLabel: 'CM' },
    { x: 63, y: 17, roleLabel: 'ST' },
    { x: 37, y: 17, roleLabel: 'ST' },
  ],
  '5-2-3': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 86, y: 68, roleLabel: 'RWB' },
    { x: 68, y: 74, roleLabel: 'CB' },
    { x: 50, y: 75, roleLabel: 'CB' },
    { x: 32, y: 74, roleLabel: 'CB' },
    { x: 14, y: 68, roleLabel: 'LWB' },
    { x: 63, y: 49, roleLabel: 'CM' },
    { x: 37, y: 49, roleLabel: 'CM' },
    { x: 80, y: 20, roleLabel: 'RW' },
    { x: 50, y: 15, roleLabel: 'ST' },
    { x: 20, y: 20, roleLabel: 'LW' },
  ],
  '4-2-4': [
    { x: 50, y: 90, roleLabel: 'GK' },
    { x: 84, y: 72, roleLabel: 'RB' },
    { x: 62, y: 74, roleLabel: 'CB' },
    { x: 38, y: 74, roleLabel: 'CB' },
    { x: 16, y: 72, roleLabel: 'LB' },
    { x: 63, y: 50, roleLabel: 'CM' },
    { x: 37, y: 50, roleLabel: 'CM' },
    { x: 84, y: 24, roleLabel: 'RW' },
    { x: 62, y: 16, roleLabel: 'ST' },
    { x: 38, y: 16, roleLabel: 'ST' },
    { x: 16, y: 24, roleLabel: 'LW' },
  ],
};

export function getSlotsForFormation(
  formation: FormationId,
  customSlots?: FormationSlot[]
): FormationSlot[] {
  if (formation === 'CUSTOM' && customSlots && customSlots.length === 11) {
    return customSlots;
  }
  const key = formation === 'CUSTOM' ? '4-3-3' : formation;
  return FORMATION_SLOTS[key].map((s) => ({ ...s }));
}

export function slotRoleToGroup(roleLabel: string): PositionGroup {
  const upper = roleLabel.trim().toUpperCase();
  if (upper === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'DF', 'SW'].includes(upper)) return 'DF';
  if (['ST', 'CF', 'LW', 'RW', 'FW', 'SS'].includes(upper)) return 'FW';
  return 'MF';
}

function areRolesNaturalMatch(playerRoleUpper: string, slotRoleUpper: string): boolean {
  if (playerRoleUpper === slotRoleUpper) return true;
  if (slotRoleUpper === 'RAM' && (playerRoleUpper === 'RW' || playerRoleUpper === 'RM' || playerRoleUpper === 'CAM')) return true;
  if (slotRoleUpper === 'LAM' && (playerRoleUpper === 'LW' || playerRoleUpper === 'LM' || playerRoleUpper === 'CAM')) return true;
  if (slotRoleUpper === 'RWB' && (playerRoleUpper === 'RB' || playerRoleUpper === 'RM')) return true;
  if (slotRoleUpper === 'LWB' && (playerRoleUpper === 'LB' || playerRoleUpper === 'LM')) return true;
  if (slotRoleUpper === 'CF' && playerRoleUpper === 'ST') return true;
  if (slotRoleUpper === 'ST' && playerRoleUpper === 'CF') return true;
  return false;
}

export interface SlotOvrEvaluation {
  effectiveOvr: number;
  penalty: number;
  fitLabel: 'Alami' | 'Cocok' | 'Adaptasi' | 'Posisi Salah';
}

/**
 * Evaluates a player's effective OVR when placed in a specific tactical formation slot.
 * Non-natural positions reduce effective OVR dynamically based on positional distance.
 */
export function getEffectiveOvrForSlot(
  player: Pick<Player, 'ovr' | 'pos' | 'role' | 'preferredRoles'>,
  slotRoleLabel: string
): SlotOvrEvaluation {
  const slotUpper = slotRoleLabel.trim().toUpperCase();
  const playerRoleUpper = (player.role || '').trim().toUpperCase();
  const slotGroup = slotRoleToGroup(slotUpper);

  if (areRolesNaturalMatch(playerRoleUpper, slotUpper)) {
    return {
      effectiveOvr: player.ovr,
      penalty: 0,
      fitLabel: 'Alami',
    };
  }

  // Secondary role matches listed in preferredRoles
  const secondaryMatch = (player.preferredRoles || []).find(
    (pr) => areRolesNaturalMatch(pr.role.trim().toUpperCase(), slotUpper)
  );
  if (secondaryMatch) {
    const fam = (secondaryMatch.familiarity || '').toLowerCase();
    const secPenalty = fam.includes('starter') || fam.includes('alami') ? 0 : 2;
    return {
      effectiveOvr: Math.max(35, player.ovr - secPenalty),
      penalty: secPenalty,
      fitLabel: secPenalty === 0 ? 'Alami' : 'Cocok',
    };
  }

  // GK mismatch is severe
  if ((player.pos === 'GK' && slotGroup !== 'GK') || (player.pos !== 'GK' && slotGroup === 'GK')) {
    const penalty = 34;
    return {
      effectiveOvr: Math.max(35, player.ovr - penalty),
      penalty,
      fitLabel: 'Posisi Salah',
    };
  }

  // Same positional line (e.g. CB at LB, CM at CAM, LW at ST)
  if (player.pos === slotGroup) {
    const wingCrossPenalty =
      ((playerRoleUpper === 'LB' || playerRoleUpper === 'LWB' || playerRoleUpper === 'LW' || playerRoleUpper === 'LM') &&
        (slotUpper === 'RB' || slotUpper === 'RWB' || slotUpper === 'RW' || slotUpper === 'RM')) ||
      ((playerRoleUpper === 'RB' || playerRoleUpper === 'RWB' || playerRoleUpper === 'RW' || playerRoleUpper === 'RM') &&
        (slotUpper === 'LB' || slotUpper === 'LWB' || slotUpper === 'LW' || slotUpper === 'LM'));
    const penalty = wingCrossPenalty ? 5 : 4;
    return {
      effectiveOvr: Math.max(40, player.ovr - penalty),
      penalty,
      fitLabel: 'Cocok',
    };
  }

  // Adjacent lines: DF <-> MF or MF <-> FW
  if (
    (player.pos === 'DF' && slotGroup === 'MF') ||
    (player.pos === 'MF' && (slotGroup === 'DF' || slotGroup === 'FW')) ||
    (player.pos === 'FW' && slotGroup === 'MF')
  ) {
    // Wingback <-> Winger/Wide Midfield is a slightly smoother transition
    const wideOverlap =
      (['RB', 'RWB', 'RM', 'RW', 'RAM'].includes(playerRoleUpper) &&
        ['RB', 'RWB', 'RM', 'RW', 'RAM'].includes(slotUpper)) ||
      (['LB', 'LWB', 'LM', 'LW', 'LAM'].includes(playerRoleUpper) &&
        ['LB', 'LWB', 'LM', 'LW', 'LAM'].includes(slotUpper));
    const penalty = wideOverlap ? 7 : 11;
    return {
      effectiveOvr: Math.max(38, player.ovr - penalty),
      penalty,
      fitLabel: 'Adaptasi',
    };
  }

  // Opposite outfield lines: DF <-> FW
  const penalty = 20;
  return {
    effectiveOvr: Math.max(35, player.ovr - penalty),
    penalty,
    fitLabel: 'Posisi Salah',
  };
}

