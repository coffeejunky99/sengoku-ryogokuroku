import { describe, expect, it } from 'vitest';

import pilot from '../../data/pilots/kaizu-agriculture.json';
import type { CastleState } from '../castle/castle-state';
import type { CastleId, ClanId, GeneralId, TaskId } from '../types/ids';

import { previewAgriculture } from './agriculture-preview';
import { startAgriculture } from './agriculture-task';
import { previewCommerce, startCommerce } from './commerce-task';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};

describe('Kaizu agriculture preview', () => {
  it.each([[0, 6], [24, 6], [25, 7], [50, 8], [100, 10]])('politics %i gives %i', (politics, gain) => {
    expect(previewAgriculture(castle, caps, 80, politics, pilot)).toEqual({
      ok: true, cost: 80, durationDays: 18, gain,
    });
  });

  it('clips to capacity without changing the castle', () => {
    const limited = { ...castle, agriculture: 69 };
    expect(previewAgriculture(limited, caps, 240, 100, pilot)).toMatchObject({ ok: true, gain: 1 });
    expect(limited.agriculture).toBe(69);
  });

  it('rejects insufficient funds, full capacity and a busy castle', () => {
    expect(previewAgriculture(castle, caps, 79, 50, pilot)).toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(previewAgriculture({ ...castle, agriculture: 70 }, caps, 240, 50, pilot)).toEqual({ ok: false, reason: 'capacity' });
    expect(previewAgriculture({ ...castle, activeTaskIds: ['task_busy' as TaskId] }, caps, 240, 50, pilot))
      .toEqual({ ok: false, reason: 'busy' });
  });

  it('rejects non-Kaizu inputs and invalid political ability', () => {
    expect(previewAgriculture({ ...castle, castleId: 'castle_kofu' as CastleId }, caps, 240, 50, pilot))
      .toEqual({ ok: false, reason: 'not_pilot_castle' });
    expect(previewAgriculture(castle, caps, 240, 101, pilot)).toEqual({ ok: false, reason: 'invalid_input' });
  });
});

describe('invalid Kaizu state in order estimates and starts', () => {
  it.each([
    ['an out-of-bounds castle stat', { ...castle, agriculture: caps.agricultureCapacity + 1 }, caps],
    ['invalid facility capacity', castle, { ...caps, facilitySlots: 0.5 }],
    ['invalid owner reference', { ...castle, ownerClanId: 'castle_kaizu' as ClanId }, caps],
    ['invalid governor reference', { ...castle, governorGeneralId: 'general_' as GeneralId }, caps],

  ])('rejects %s consistently for both orders', (_reason, input, capacities) => {
    const request = {
      id: 'task_new' as TaskId,
      assignedGeneralId: 'general_test' as GeneralId,
      startedAt: { year: 1561, month: 9, day: 1 },
      treasury: 240,
      politics: 50,
    };
    const rejected = { ok: false, reason: 'invalid_input' };
    expect(previewAgriculture(input, capacities, request.treasury, request.politics, pilot)).toEqual(rejected);
    expect(startAgriculture(input, capacities, pilot, request)).toEqual(rejected);
    expect(previewCommerce(input, capacities, request.treasury)).toEqual(rejected);
    expect(startCommerce(input, capacities, request)).toEqual(rejected);
    expect(input.activeTaskIds).toEqual([]);
  });
});

describe('Kaizu command date validation', () => {
  const request = {
    id: 'task_new' as TaskId,
    assignedGeneralId: 'general_test' as GeneralId,
    treasury: 240,
    politics: 50,
  };
  const starts = [
    ['agriculture', (startedAt: unknown) => startAgriculture(castle, caps, pilot, {
      ...request, startedAt: startedAt as { year: number; month: number; day: number },
    })],
    ['commerce', (startedAt: unknown) => startCommerce(castle, caps, {
      ...request, startedAt: startedAt as { year: number; month: number; day: number },
    })],
  ] as const;
  for (const [name, start] of starts) {
    it.each([
      ['non-leap February 29', { year: 1561, month: 2, day: 29 }],
      ['April 31', { year: 1561, month: 4, day: 31 }],
      ['fractional month', { year: 1561, month: 2.5, day: 1 }],
      ['unsafe year', { year: Number.MAX_SAFE_INTEGER + 1, month: 1, day: 1 }],
      ['completion beyond representable year', { year: Number.MAX_SAFE_INTEGER, month: 12, day: 31 }],
      ['absent date', undefined],
      ['null date', null],
      ['string day', { year: 1561, month: 2, day: '1' }],
    ])(name + ' rejects %s without charging or adding an order', (_label, date) => {
      const before = structuredClone(castle);
      expect(start(date)).toEqual({ ok: false, reason: 'invalid_input' });
      expect(castle).toEqual(before);
      expect(request.treasury).toBe(240);
    });
    it(name + ' accepts a valid leap-day start with a copied date', () => {
      const date = { year: 1560, month: 2, day: 29 };
      const result = start(date);
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.reason);
      expect(result.task.startedAt).toEqual(date);
      expect(result.task.startedAt).not.toBe(date);
      expect(result.task.completesAt).toEqual({
        year: 1560, month: 3, day: name === 'agriculture' ? 18 : 24,
      });
      expect(result.castle.activeTaskIds).toEqual([request.id]);
      expect(castle.activeTaskIds).toEqual([]);
    });
  }
});
