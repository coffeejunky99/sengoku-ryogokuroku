import { hasStableId, type CastleId, type ClanId, type FacilityId, type GeneralId, type TaskId } from '../types/ids';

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

function requireId(field: string, value: unknown, prefix: string): void {
  if (!hasStableId(value, prefix)) throw new InvalidCastleStateError(field);
}

function requireIds(field: string, values: readonly string[], prefix: string): void {
  if (!Array.isArray(values)) throw new InvalidCastleStateError(field);
  // Iteration also detects sparse arrays, which array.every would skip.
  for (const value of values) requireId(field, value, prefix);
}

/** Validates local limits and reference shape, not existence or governor eligibility. */
export function validateCastleState(state: CastleState, caps: CastleCapacities): void {
  requireRange('agricultureCapacity', caps.agricultureCapacity);
  requireRange('commerceCapacity', caps.commerceCapacity);
  requireRange('defenseCapacity', caps.defenseCapacity);
  requireRange('facilitySlots', caps.facilitySlots);
  if (!Number.isInteger(caps.facilitySlots)) throw new InvalidCastleStateError('facilitySlots');

  requireId('castleId', state.castleId, 'castle_');
  requireId('ownerClanId', state.ownerClanId, 'clan_');
  if (state.governorGeneralId !== null) requireId('governorGeneralId', state.governorGeneralId, 'general_');
  requireIds('facilityIds', state.facilityIds, 'facility_');
  requireIds('activeTaskIds', state.activeTaskIds, 'task_');
  // A normalized task record has one ID; duplicate references must not run it twice.
  if (new Set(state.activeTaskIds).size !== state.activeTaskIds.length) throw new InvalidCastleStateError('activeTaskIds');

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
