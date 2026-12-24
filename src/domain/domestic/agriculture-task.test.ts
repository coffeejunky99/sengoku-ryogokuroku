import { describe, expect, it } from 'vitest';

import pilot from '../../data/pilots/kaizu-agriculture.json';
import type { CastleState } from '../castle/castle-state';
import type { CastleId, ClanId, GeneralId, TaskId } from '../types/ids';

import { completeAgriculture, startAgriculture } from './agriculture-task';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};
const request = {
  id: 'task_agri' as TaskId, assignedGeneralId: 'general_test' as GeneralId,
  startedAt: { year: 1561, month: 9, day: 30 }, treasury: 240, politics: 50,
};
const due = { year: 1561, month: 10, day: 18 };
const start = () => {
  const result = startAgriculture(castle, caps, pilot, request);
  if (!result.ok) throw new Error(result.reason);
  return result;
};

describe('Kaizu agriculture lifecycle', () => {
  it('starts once, charges 80 and sets the date without changing agriculture', () => {
    const result = start();
    expect(result.treasury).toBe(160);
    expect(result.task.completesAt).toEqual(due);
    expect(result.task.plannedGain).toBe(8);
    expect(result.castle.agriculture).toBe(40);
    expect(result.castle.activeTaskIds).toEqual([request.id]);
    expect(castle.activeTaskIds).toEqual([]);
    expect(startAgriculture(result.castle, caps, pilot, { ...request, treasury: result.treasury }))
      .toEqual({ ok: false, reason: 'busy' });
  });

  it('rechecks funds and state at execution', () => {
    expect(startAgriculture(castle, caps, pilot, { ...request, treasury: 79 }))
      .toEqual({ ok: false, reason: 'insufficient_funds' });
  });

  it('does not complete early or when the task is missing from the castle', () => {
    const result = start();
    expect(completeAgriculture(result.castle, caps, result.task, { ...due, day: 17 }))
      .toEqual({ applied: false });
    expect(completeAgriculture(castle, caps, result.task, due)).toEqual({ applied: false });
  });

  it('completes exactly once and rejects replay using the old task', () => {
    const result = start();
    const completion = completeAgriculture(result.castle, caps, result.task, due);
    if (!completion.applied) throw new Error('expected completion');
    expect(completion.gain).toBe(8);
    expect(completion.castle.agriculture).toBe(48);
    expect(completion.castle.activeTaskIds).toEqual([]);
    expect(completion.task.status).toBe('completed');
    expect(completeAgriculture(completion.castle, caps, result.task, due)).toEqual({ applied: false });
    expect(completeAgriculture(result.castle, caps, completion.task, due)).toEqual({ applied: false });
  });

  it.each([
    ['incorrect cost', { cost: 0 }],
    ['oversized gain', { plannedGain: 100 }],
    ['zero gain', { plannedGain: 0 }],
    ['incorrect due date', { completesAt: { year: 1561, month: 10, day: 17 } }],
    ['invalid due date', { completesAt: { year: 1561, month: 9, day: 31 } }],
    ['invalid start date', { startedAt: { year: 1561, month: 9, day: 31 } }],
    ['invalid officer ID', { assignedGeneralId: 'clan_test' as GeneralId }],
  ] as const)('does not apply a malformed active agriculture order: %s', (_reason, patch) => {
    const result = start();
    const before = structuredClone(result.castle);
    expect(completeAgriculture(result.castle, caps, { ...result.task, ...patch }, due)).toEqual({ applied: false });
    expect(result.castle).toEqual(before);
  });

  it('does not use the Kaizu pilot outside Kaizu or with competing active orders', () => {
    const result = start();
    const otherCastle = 'castle_kofu' as CastleId;
    expect(completeAgriculture({ ...result.castle, castleId: otherCastle }, caps,
      { ...result.task, castleId: otherCastle }, due)).toEqual({ applied: false });
    expect(completeAgriculture({ ...result.castle, activeTaskIds: [request.id, 'task_other' as TaskId] },
      caps, result.task, due)).toEqual({ applied: false });
  });

  it('clips to the current cap at completion without a second charge', () => {
    const result = start();
    const completion = completeAgriculture({ ...result.castle, agriculture: 68 }, caps, result.task, due);
    expect(completion).toMatchObject({ applied: true, gain: 2, castle: { agriculture: 70 } });
  });
});
