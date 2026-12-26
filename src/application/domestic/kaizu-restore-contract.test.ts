import { describe, expect, it } from 'vitest';

import kaizu from '../../data/pilots/kaizu-agriculture.json';
import type { CastleState } from '../../domain/castle/castle-state';
import { startAgriculture } from '../../domain/domestic/agriculture-task';
import { completeCommerce, startCommerce } from '../../domain/domestic/commerce-task';
import { creditKaizuMonth } from '../../domain/domestic/kaizu-monthly-credit';
import type { CastleId, ClanId, GeneralId, TaskId } from '../../domain/types/ids';

import { readKaizuCheckpoint, serializeKaizuCheckpoint } from './kaizu-restore-contract';

const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 0,
  troopCount: 0, publicLoyalty: 0, security: 0, training: 0, devastation: 0,
  facilityIds: [], activeTaskIds: [],
};
const capacities = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 0, facilitySlots: 0 };
const sep30 = { year: 1561, month: 9, day: 30 };
const oct1 = { ...sep30, month: 10, day: 1 };
const oct2 = { ...oct1, day: 2 };
function beforeBoundary() {
  const result = startCommerce(castle, capacities, {
    id: 'task_commerce' as TaskId, assignedGeneralId: 'general_test' as GeneralId,
    startedAt: { ...sep30, day: 7 }, treasury: 240,
  });
  if (!result.ok) throw new Error(result.reason);
  return { ...result, date: sep30, pendingTicks: 0, lastCreditedMonth: null, capacities };
}

describe('Phase04 Kaizu trial checkpoint', () => {
  it('round-trips Sep30 and Oct1 and does not repeat credit or completion through Oct2', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const restoredBefore = readKaizuCheckpoint(serializeKaizuCheckpoint(before));
    expect(restoredBefore.treasury).toBe(140);
    if (restoredBefore.task?.type !== 'promote_commerce') throw new Error('Expected commerce task');
    const ledger = creditKaizuMonth(restoredBefore.castle, restoredBefore, oct1);
    const completion = completeCommerce(restoredBefore.castle, capacities, restoredBefore.task, oct1);
    if (!completion.applied) throw new Error('Expected completion');
    const after = {
      ...restoredBefore, date: oct1, treasury: ledger.treasury, lastCreditedMonth: ledger.lastCreditedMonth,
      castle: completion.castle, task: completion.task,
    };
    const restoredAfter = readKaizuCheckpoint(serializeKaizuCheckpoint(after));
    expect(restoredAfter).toMatchObject({
      treasury: 192, lastCreditedMonth: { year: 1561, month: 10 }, castle: { commerce: 39 },
    });
    expect(creditKaizuMonth(restoredAfter.castle, restoredAfter, oct1)).toBe(restoredAfter);
    expect(creditKaizuMonth(restoredAfter.castle, restoredAfter, oct2)).toBe(restoredAfter);
    expect(completeCommerce(restoredAfter.castle, capacities, completion.task, oct2)).toEqual({ applied: false });
  });

  it('rejects a future month token, missing active order and pending whole days', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    expect(() => serializeKaizuCheckpoint({ ...before, lastCreditedMonth: { year: 1561, month: 10 } })).toThrow();
    expect(() => serializeKaizuCheckpoint({ ...before, task: null })).toThrow();
    expect(() => serializeKaizuCheckpoint({ ...before, pendingTicks: 4 })).toThrow();
  });

  it('rejects missing, mismatched, and duplicate active references without changing the wire schema', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const wire = serializeKaizuCheckpoint(before);
    expect(readKaizuCheckpoint(wire)).toEqual(before);
    for (const activeTaskIds of [
      [], ['task_unrelated' as TaskId], [before.task.id, before.task.id],
    ]) {
      expect(() => serializeKaizuCheckpoint({
        ...before, castle: { ...before.castle, activeTaskIds },
      })).toThrow();
    }
    expect(() => readKaizuCheckpoint(wire.replace(
      '"type":"promote_commerce","castleId":"castle_kaizu"',
      '"type":"promote_commerce","castleId":"castle_kofu"',
    ))).toThrow();
  });

  it('rejects a changed active commerce gain and allows the exact capped gain', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const wire = serializeKaizuCheckpoint(before);
    expect(() => readKaizuCheckpoint(wire.replace('"plannedGain":7', '"plannedGain":1'))).toThrow();

    const capped = startCommerce({ ...castle, commerce: 64 }, capacities, {
      id: 'task_commerce' as TaskId, assignedGeneralId: 'general_test' as GeneralId,
      startedAt: { ...sep30, day: 7 }, treasury: 240,
    });
    if (!capped.ok) throw new Error(capped.reason);
    const cappedWire = serializeKaizuCheckpoint({ ...before, castle: capped.castle, task: capped.task });
    expect(readKaizuCheckpoint(cappedWire).task?.plannedGain).toBe(1);
    expect(() => readKaizuCheckpoint(cappedWire.replace('"plannedGain":1', '"plannedGain":7'))).toThrow();
  });

  it('accepts attainable agriculture gains, including an exact cap, but not impossible values', () => {
    for (const [agriculture, expected, invalid] of [[40, 8, [1, 7.5]], [69, 1, [2, 0.5]], [69.5, 0.5, [1, 0.25]]] as const) {
      const order = startAgriculture({ ...castle, agriculture }, capacities, kaizu, {
        id: 'task_agriculture' as TaskId, assignedGeneralId: 'general_test' as GeneralId,
        startedAt: sep30, treasury: 240, politics: 50,
      });
      if (!order.ok) throw new Error(order.reason);
      const wire = serializeKaizuCheckpoint({
        date: sep30, pendingTicks: 0, lastCreditedMonth: null, capacities,
        castle: order.castle, task: order.task, treasury: order.treasury,
      });
      expect(readKaizuCheckpoint(wire).task?.plannedGain).toBe(expected);
      for (const gain of invalid) {
        expect(() => readKaizuCheckpoint(wire.replace(`"plannedGain":${String(expected)}`, `"plannedGain":${String(gain)}`))).toThrow();
      }
    }
  });

  it('rejects ambiguous duplicate JSON properties before interpreting the trial state', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const wire = serializeKaizuCheckpoint(before);
    // JSON.parse would otherwise silently keep the last value, including an
    // equivalent escaped key, so schema validation alone cannot detect ambiguity.
    const duplicates = [
      wire.replace('"treasury":140', '"treasury":999,"treasury":140'),
      wire.replace('"lastCreditedMonth":null', '"lastCreditedMonth":{"year":1561,"month":9},"lastCreditedMonth":null'),
      wire.replace('"date":{"year":1561', '"date":{"year":1600,"year":1561'),
      wire.replace('"cost":100', '"cost":80,"c\\u006fst":100'),
      wire.replace('"plannedGain":7', '"plannedGain":7,"plannedGain":7'),
    ];
    for (const duplicated of duplicates) {
      expect(duplicated).not.toBe(wire);
      expect.soft(() => readKaizuCheckpoint(duplicated)).toThrow();
    }
  });

  it('continues to accept whitespace and single escaped property names', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const wire = serializeKaizuCheckpoint(before);
    const pretty = JSON.stringify(JSON.parse(wire), null, 2);
    expect(readKaizuCheckpoint(pretty)).toEqual(readKaizuCheckpoint(wire));
    expect(readKaizuCheckpoint(wire.replace('"cost":100', '"c\\u006fst":100'))).toEqual(readKaizuCheckpoint(wire));
  });

  it('rejects another schema, extra properties and invalid time ordering', () => {
    const { ok, ...before } = beforeBoundary();
    expect(ok).toBe(true);
    const wire = serializeKaizuCheckpoint(before);
    expect(() => readKaizuCheckpoint(wire.replace('kaizu-phase04-trial-v1', 'actual-save-v1'))).toThrow();
    expect(() => readKaizuCheckpoint(wire.replace('{"kind"', '{"extra":1,"kind"'))).toThrow();
    expect(() => serializeKaizuCheckpoint({ ...before, date: oct1 })).toThrow();
  });
});
