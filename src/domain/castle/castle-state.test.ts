import { describe, expect, it } from 'vitest';

import type { CastleId, ClanId, FacilityId, GeneralId, TaskId } from '../types/ids';

import { InvalidCastleStateError, validateCastleState, type CastleState } from './castle-state';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const facility = 'facility_market' as FacilityId;
const sample: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 70, commerce: 65, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [facility], activeTaskIds: [],
};

describe('CastleState local constraints', () => {
  it('allows zero quantities and exact caps', () => {
    expect(() => { validateCastleState(sample, caps); }).not.toThrow();
  });

  it.each([
    ['population', -1], ['troopCount', -1], ['agriculture', 71], ['commerce', 66],
    ['defense', 21], ['publicLoyalty', -1], ['security', 101], ['training', NaN],
    ['devastation', Infinity],
  ] as const)('rejects %s = %s', (key, value) => {
    expect(() => { validateCastleState({ ...sample, [key]: value }, caps); }).toThrow(new InvalidCastleStateError(key));
  });

  it.each([
    ['castleId', { castleId: 'clan_kaizu' as CastleId }],
    ['ownerClanId', { ownerClanId: 'castle_kaizu' as ClanId }],
    ['governorGeneralId', { governorGeneralId: 'general_' as GeneralId }],
    ['facilityIds', { facilityIds: ['市場' as FacilityId] }],
    ['activeTaskIds', { activeTaskIds: ['general_test' as TaskId] }],
    ['activeTaskIds', { activeTaskIds: ['task_same' as TaskId, 'task_same' as TaskId] }],
  ] as const)('rejects malformed or duplicate reference in %s', (field, change) => {
    expect(() => { validateCastleState({ ...sample, ...change }, caps); }).toThrow(new InvalidCastleStateError(field));
  });

  it('accepts distinct task references and a correctly shaped governor reference', () => {
    expect(() => { validateCastleState({
      ...sample, governorGeneralId: 'general_test' as GeneralId,
      activeTaskIds: ['task_first' as TaskId, 'task_second' as TaskId],
    }, caps); }).not.toThrow();
  });

  it('rejects occupied slots beyond the castle capacity', () => {
    expect(() => { validateCastleState(sample, { ...caps, facilitySlots: 0 }); }).toThrow(new InvalidCastleStateError('facilityIds'));
  });

  it('rejects invalid capacity even if currently unoccupied', () => {
    expect(() => { validateCastleState(sample, { ...caps, commerceCapacity: NaN }); }).toThrow(new InvalidCastleStateError('commerceCapacity'));
  });
});
