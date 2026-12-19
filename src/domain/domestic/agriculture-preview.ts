import { InvalidCastleStateError, validateCastleState, type CastleCapacities, type CastleState } from '../castle/castle-state';

export interface AgriculturePilot {
  readonly castleId: string;
  readonly cost: number;
  readonly durationDays: number;
  readonly baseGain: number;
  readonly politicsPerBonus: number;
}

export type AgriculturePreview =
  | { readonly ok: true; readonly cost: number; readonly durationDays: number; readonly gain: number }
  | { readonly ok: false; readonly reason: 'not_pilot_castle' | 'busy' | 'capacity' | 'insufficient_funds' | 'invalid_input' };

const MAX_POLITICS = 100;
const positiveInteger = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

export function maximumAgricultureGain(pilot: AgriculturePilot): number {
  return uncappedGain(pilot, MAX_POLITICS);
}

function uncappedGain(pilot: AgriculturePilot, politics: number): number {
  return pilot.baseGain + Math.floor(politics / pilot.politicsPerBonus);
}

/** A saved active order has no saved officer politics; check all attainable gains. */
export function isPossibleActiveAgricultureGain(
  state: CastleState, capacities: CastleCapacities, pilot: AgriculturePilot, gain: number,
): boolean {
  const remaining = capacities.agricultureCapacity - state.agriculture;
  const maximum = maximumAgricultureGain(pilot);
  if (gain <= 0 || gain > maximum || gain > remaining) return false;
  return gain === remaining || (Number.isInteger(gain) && gain >= uncappedGain(pilot, 0));
}

export function previewAgriculture(
  state: CastleState,
  capacities: CastleCapacities,
  treasury: number,
  politics: number,
  pilot: AgriculturePilot,
): AgriculturePreview {
  if (state.castleId !== pilot.castleId) return { ok: false, reason: 'not_pilot_castle' };
  try {
    validateCastleState(state, capacities);
  } catch (error) {
    if (error instanceof InvalidCastleStateError) return { ok: false, reason: 'invalid_input' };
    throw error;
  }
  if (!Number.isFinite(treasury) || treasury < 0 || !Number.isSafeInteger(politics) ||
      politics < 0 || politics > MAX_POLITICS || !positiveInteger(pilot.cost) ||
      !positiveInteger(pilot.durationDays) || !positiveInteger(pilot.baseGain) ||
      !positiveInteger(pilot.politicsPerBonus)) return { ok: false, reason: 'invalid_input' };
  if (state.activeTaskIds.length > 0) return { ok: false, reason: 'busy' };
  const remaining = capacities.agricultureCapacity - state.agriculture;
  if (remaining <= 0) return { ok: false, reason: 'capacity' };
  if (treasury < pilot.cost) return { ok: false, reason: 'insufficient_funds' };

  return {
    ok: true,
    cost: pilot.cost,
    durationDays: pilot.durationDays,
    gain: Math.min(remaining, uncappedGain(pilot, politics)),
  };
}
