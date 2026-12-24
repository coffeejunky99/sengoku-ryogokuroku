import { describe, expect, it } from 'vitest';

import type { CastleState } from '../castle/castle-state';
import type { CastleId, ClanId, FacilityId, GeneralId, TaskId } from '../types/ids';

import { completeCommerce, previewCommerce, startCommerce } from './commerce-task';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId, governorGeneralId: null,
  population: 0, agriculture: 40, commerce: 63, publicLoyalty: 0, security: 100, defense: 20,
  troopCount: 0, training: 0, devastation: 100, facilityIds: [], activeTaskIds: [],
};
const start = {
  id: 'task_test' as TaskId, assignedGeneralId: 'general_test' as GeneralId,
  startedAt: { year: 1561, month: 12, day: 20 }, treasury: 100,
};

describe('Kaizu commerce pilot boundaries', () => {
  it('requires the previewed cost and caps the gain across the year boundary', () => {
    expect(previewCommerce(castle, caps, 99)).toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(previewCommerce({ ...castle, commerce: 65 }, caps, 100)).toEqual({ ok: false, reason: 'capacity' });
    expect(previewCommerce(castle, caps, 100)).toEqual({ ok: true, cost: 100, durationDays: 24, gain: 2 });
    const result = startCommerce(castle, caps, start);
    if (!result.ok) throw new Error('Trial start failed');
    expect(result.treasury).toBe(0);
    expect(result.task.completesAt).toEqual({ year: 1562, month: 1, day: 13 });
    expect(completeCommerce(result.castle, caps, result.task, { year: 1562, month: 1, day: 12 })).toEqual({ applied: false });
    const completed = completeCommerce(result.castle, caps, result.task, result.task.completesAt);
    expect(completed).toMatchObject({ applied: true, gain: 2, castle: { commerce: 65, activeTaskIds: [] } });
    if (completed.applied) {
      expect(completeCommerce(completed.castle, caps, completed.task, result.task.completesAt)).toEqual({ applied: false });
    }
  });

  it.each([
    ['incorrect cost', { cost: 0 }],
    ['zero gain', { plannedGain: 0 }],
    ['incorrect due date', { completesAt: { year: 1562, month: 1, day: 12 } }],
    ['invalid due date', { completesAt: { year: 1561, month: 12, day: 32 } }],
    ['invalid start date', { startedAt: { year: 1561, month: 12, day: 32 } }],
    ['invalid officer ID', { assignedGeneralId: 'clan_test' as GeneralId }],
  ] as const)('does not apply a malformed active commerce order: %s', (_reason, patch) => {
    const result = startCommerce(castle, caps, start);
    if (!result.ok) throw new Error('Trial start failed');
    const before = structuredClone(result.castle);
    expect(completeCommerce(result.castle, caps, { ...result.task, ...patch }, result.task.completesAt))
      .toEqual({ applied: false });
    expect(result.castle).toEqual(before);
  });

  it('does not complete when another order is active', () => {
    const result = startCommerce(castle, caps, start);
    if (!result.ok) throw new Error('Trial start failed');
    expect(completeCommerce({ ...result.castle, activeTaskIds: [start.id, 'task_other' as TaskId] },
      caps, result.task, result.task.completesAt)).toEqual({ applied: false });
  });

  it('does not complete in a configuration that the trial does not support', () => {
    const result = startCommerce(castle, caps, start);
    if (!result.ok) throw new Error('Trial start failed');
    const other = { ...caps, commerceCapacity: 66 };
    const withMarket = { ...result.castle, facilityIds: ['facility_market' as FacilityId] };
    expect(completeCommerce(withMarket, caps, result.task, result.task.completesAt)).toEqual({ applied: false });
    expect(completeCommerce(result.castle, other, result.task, result.task.completesAt)).toEqual({ applied: false });
    expect(completeCommerce(result.castle, caps, result.task, result.task.completesAt)).toMatchObject({ applied: true, gain: 2 });
  });
});
