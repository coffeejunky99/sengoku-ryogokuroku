import type { CastleId, ClanId, FacilityId, GeneralId, TaskId } from '../types/ids';

const STAT_MAX = 100;

export interface CastleState {
  readonly castleId: CastleId;
  readonly ownerClanId: ClanId;
  readonly governorGeneralId: GeneralId | null;
  readonly population: number;
  readonly agriculture: number;
  readonly commerce: number;
  readonly publicLoyalty: number;
  readonly security: number;
  readonly defense: number;
  readonly troopCount: number;
  readonly training: number;
  readonly devastation: number;
  readonly facilityIds: readonly FacilityId[];
  readonly activeTaskIds: readonly TaskId[];
}

export interface CastleCapacities {
  readonly agricultureCapacity: number;
  readonly commerceCapacity: number;
  readonly defenseCapacity: number;
  readonly facilitySlots: number;
}

export class InvalidCastleStateError extends Error {
  public constructor(field: string) {
    super(`Invalid castle field: ${field}`);
    this.name = 'InvalidCastleStateError';
  }
}

function requireRange(field: string, value: number, max = Number.POSITIVE_INFINITY): void {
  if (!Number.isFinite(value) || value < 0 || value > max) throw new InvalidCastleStateError(field);
}

/** Validates local limits only. Governor eligibility needs officer location and allegiance. */
export function validateCastleState(state: CastleState, caps: CastleCapacities): void {
  requireRange('agricultureCapacity', caps.agricultureCapacity);
  requireRange('commerceCapacity', caps.commerceCapacity);
  requireRange('defenseCapacity', caps.defenseCapacity);
  requireRange('facilitySlots', caps.facilitySlots);
  if (!Number.isInteger(caps.facilitySlots)) throw new InvalidCastleStateError('facilitySlots');

  requireRange('population', state.population);
  requireRange('troopCount', state.troopCount);
  requireRange('agriculture', state.agriculture, caps.agricultureCapacity);
  requireRange('commerce', state.commerce, caps.commerceCapacity);
  requireRange('defense', state.defense, caps.defenseCapacity);
  requireRange('publicLoyalty', state.publicLoyalty, STAT_MAX);
  requireRange('security', state.security, STAT_MAX);
  requireRange('training', state.training, STAT_MAX);
  requireRange('devastation', state.devastation, STAT_MAX);
  requireRange('facilityIds', state.facilityIds.length, caps.facilitySlots);
}
