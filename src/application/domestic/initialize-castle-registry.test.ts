import { describe, expect, it } from 'vitest';

import type { CastleId, FacilityId } from '../../domain/types/ids';
import { loadMapDefinition } from '../../infrastructure/data/load-map-definition';

import { initializeCastleRegistry, type CastleScenarioSeed } from './initialize-castle-registry';

// Synthetic numbers only; intentionally not a scenario data proposal.
const map = loadMapDefinition();
const seeds = (): CastleScenarioSeed[] => map.castles.map((c, index) => ({
  state: {
    castleId: c.id, ownerClanId: c.initialOwnerClanId, governorGeneralId: null,
    population: 10 + index, agriculture: index, commerce: index, publicLoyalty: 50,
    security: 50, defense: index, troopCount: index, training: 50, devastation: 0,
    facilityIds: [], activeTaskIds: [],
  },
  capacities: { agricultureCapacity: 20 + index, commerceCapacity: 20, defenseCapacity: 20, facilitySlots: 1 },
}));

function requiredSeed(input: readonly CastleScenarioSeed[], index: number): CastleScenarioSeed {
  const seed = input[index];
  if (!seed) throw new Error('missing test fixture');
  return seed;
}

describe('initial map-wide castle registry', () => {
  it('covers every map castle with separate, explicitly provided values and ownership', () => {
    const input = seeds();
    const result = initializeCastleRegistry(map, input);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected registry');
    expect(Object.keys(result.registry.castles)).toHaveLength(map.castles.length);
    expect(Object.keys(result.registry.capacities)).toHaveLength(map.castles.length);
    for (const seed of input) {
      const id = seed.state.castleId;
      expect(result.registry.castles[id]).toEqual(seed.state);
      expect(result.registry.castles[id]).not.toBe(seed.state);
      expect(result.registry.capacities[id]).toEqual(seed.capacities);
      expect(result.registry.capacities[id]).not.toBe(seed.capacities);
      expect(result.registry.castles[id]?.facilityIds).not.toBe(seed.state.facilityIds);
      expect(result.registry.castles[id]?.activeTaskIds).not.toBe(seed.state.activeTaskIds);
    }
    expect(result.registry.castles[requiredSeed(input, 0).state.castleId]?.agriculture).not.toEqual(
      result.registry.castles[requiredSeed(input, 1).state.castleId]?.agriculture);
  });

  it('does not depend on order', () => {
    const input = seeds();
    expect(initializeCastleRegistry(map, [...input].reverse())).toEqual(initializeCastleRegistry(map, input));
  });

  it('rejects missing and duplicate entries rather than falling back to the Kaizu seed', () => {
    const input = seeds();
    expect(initializeCastleRegistry(map, input.slice(1))).toEqual({
      ok: false, reason: 'missing_castle', castleId: requiredSeed(input, 0).state.castleId,
    });
    expect(initializeCastleRegistry(map, [...input, requiredSeed(input, 0)])).toEqual({
      ok: false, reason: 'duplicate_castle', castleId: requiredSeed(input, 0).state.castleId,
    });
  });

  it('rejects unknown castle and ownership mismatch', () => {
    const input = seeds();
    const first = requiredSeed(input, 0);
    const unknown = 'castle_not_in_map' as CastleId;
    expect(initializeCastleRegistry(map, [{ ...first, state: { ...first.state, castleId: unknown } }, ...input.slice(1)]))
      .toEqual({ ok: false, reason: 'unknown_castle', castleId: unknown });
    const wrong = map.clans.find(c => c.id !== first.state.ownerClanId);
    if (!wrong) throw new Error('expected different clan');
    expect(initializeCastleRegistry(map, [{ ...first, state: { ...first.state, ownerClanId: wrong.id } }, ...input.slice(1)]))
      .toEqual({ ok: false, reason: 'wrong_initial_owner', castleId: first.state.castleId });
  });

  it('rejects invalid limit or missing facility capacity without modifying valid seeds', () => {
    const input = seeds();
    const first = requiredSeed(input, 0);
    const before = structuredClone(input);
    expect(initializeCastleRegistry(map, [...input.slice(1), { ...first, state: { ...first.state, agriculture: 999 } }]))
      .toEqual({ ok: false, reason: 'invalid_castle_state', castleId: first.state.castleId });
    expect(initializeCastleRegistry(map, [{ ...first, capacities: { ...first.capacities, facilitySlots: 0 },
      state: { ...first.state, facilityIds: ['facility_market' as FacilityId] } }, ...input.slice(1)]))
      .toEqual({ ok: false, reason: 'invalid_castle_state', castleId: first.state.castleId });
    expect(input).toEqual(before);
  });
});
