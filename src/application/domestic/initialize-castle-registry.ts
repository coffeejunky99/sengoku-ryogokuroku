import { InvalidCastleStateError, validateCastleState, type CastleCapacities, type CastleState } from '../../domain/castle/castle-state';
import type { CastleId } from '../../domain/types/ids';
import type { MapDefinition } from '../../domain/types/map-definition';

export interface CastleScenarioSeed {
  readonly state: CastleState;
  readonly capacities: CastleCapacities;
}

/** Only the castle subset of the future normalized GameState. */
export interface CastleRegistry {
  readonly castles: Readonly<Partial<Record<CastleId, CastleState>>>;
  readonly capacities: Readonly<Partial<Record<CastleId, CastleCapacities>>>;
}

type InitializationFailure = 'duplicate_castle' | 'unknown_castle' | 'missing_castle' |
  'wrong_initial_owner' | 'invalid_castle_state';
export type CastleRegistryResult =
  | { readonly ok: true; readonly registry: CastleRegistry }
  | { readonly ok: false; readonly reason: InitializationFailure; readonly castleId: CastleId };

/**
 * Build the initial castle subset of a scenario from a validated map and
 * explicitly supplied, typed scenario seeds. Missing values cannot be filled
 * from the map nor from the Kaizu pilot. The function never modifies inputs,
 * initializes the game store, or authorizes commands. Governor/facility/task
 * master references and the other GameState records need separate validation.
 */
export function initializeCastleRegistry(
  map: MapDefinition, seeds: readonly CastleScenarioSeed[],
): CastleRegistryResult {
  const definitions = new Map(map.castles.map(castle => [castle.id, castle]));
  const states: [CastleId, CastleState][] = [];
  const capacities: [CastleId, CastleCapacities][] = [];
  const seen = new Set<CastleId>();
  for (const { state, capacities: caps } of seeds) {
    const id = state.castleId;
    if (seen.has(id)) return { ok: false, reason: 'duplicate_castle', castleId: id };
    const definition = definitions.get(id);
    if (!definition) return { ok: false, reason: 'unknown_castle', castleId: id };
    if (definition.initialOwnerClanId !== state.ownerClanId) {
      return { ok: false, reason: 'wrong_initial_owner', castleId: id };
    }
    try {
      validateCastleState(state, caps);
    } catch (error) {
      if (error instanceof InvalidCastleStateError) {
        return { ok: false, reason: 'invalid_castle_state', castleId: id };
      }
      throw error;
    }
    seen.add(id);
    states.push([id, { ...state, facilityIds: [...state.facilityIds], activeTaskIds: [...state.activeTaskIds] }]);
    capacities.push([id, { ...caps }]);
  }
  for (const castle of map.castles) {
    if (!seen.has(castle.id)) return { ok: false, reason: 'missing_castle', castleId: castle.id };
  }
  return { ok: true, registry: { castles: Object.fromEntries(states), capacities: Object.fromEntries(capacities) } };
}
