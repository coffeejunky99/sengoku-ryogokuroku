import { beforeEach, describe, expect, it } from 'vitest';

import {
  createKaizuTrialMemorySlot, readKaizuTrialCheckpoint, storeKaizuTrialCheckpoint,
} from '../application/domestic/kaizu-checkpoint-repository';
import { readKaizuCheckpoint } from '../application/domestic/kaizu-restore-contract';
import type { CastleState } from '../domain/castle/castle-state';
import { InvalidGameDateError } from '../domain/time/game-date';
import { SIMULATION_STEP_MS, SIMULATION_TICKS_PER_GAME_DAY } from '../domain/time/simulation-constants';
import type { CastleId, ClanId, FacilityId, GeneralId, TaskId } from '../domain/types/ids';

import { useGameStore } from './game-store';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};
const order = { id: 'task_commerce' as TaskId, assignedGeneralId: 'general_test' as GeneralId };
const dayMs = SIMULATION_STEP_MS * SIMULATION_TICKS_PER_GAME_DAY;
const game = useGameStore.getState;
const september30 = { year: 1561, month: 9, day: 30 };
const october1 = { year: 1561, month: 10, day: 1 };

function checkpoint(): string {
  const data = game().exportKaizuCheckpoint();
  if (data === null) throw new Error('Expected opt-in Kaizu checkpoint.');
  return data;
}

describe('explicit Kaizu in-memory checkpoint', () => {
  beforeEach(() => { game().resetTime(); });

  it.each<Partial<CastleState>>([
    { ownerClanId: 'clan_' as ClanId },
    { governorGeneralId: 'general_Invalid' as GeneralId },
    { facilityIds: ['castle_kaizu' as FacilityId] },
  ])('rejects a trial seed with an unsavable identifier: %o', (invalid) => {
    game().consumeSimulationTicks(3);
    const before = game();
    expect(game().initializeKaizuAgriculture({ ...castle, ...invalid }, caps, 240)).toBe(false);
    expect(game()).toBe(before);
    expect(game().exportKaizuCheckpoint()).toBeNull();
  });

  it.each(['agriculture', 'commerce'] as const)(
    'rejects a completed %s checkpoint whose stat is below the recorded gain',
    (stat) => {
      expect(game().initializeKaizuAgriculture({ ...castle, [stat]: 0 }, caps, 240)).toBe(true);
      expect(stat === 'agriculture'
        ? game().orderKaizuAgriculture({ ...order, politics: 50 })
        : game().orderKaizuCommerce(order)).toBe(true);
      const days = stat === 'agriculture' ? 18 : 24;
      game().consumeSimulationTicks(days * SIMULATION_TICKS_PER_GAME_DAY);
      const wire = checkpoint();
      const saved = readKaizuCheckpoint(wire);
      if (!saved.task) throw new Error('Expected completed pilot order.');
      expect(saved.task.status).toBe('completed');
      expect(saved.castle[stat]).toBe(saved.task.plannedGain);

      game().setTimeScale(2);
      const before = game();
      const impossible = JSON.stringify({
        kind: 'kaizu-phase04-trial-v1',
        ...saved,
        castle: { ...saved.castle, [stat]: saved.task.plannedGain - 1 },
      });
      expect(game().restoreKaizuCheckpoint(impossible)).toBe(false);
      expect(game()).toBe(before);
      expect(checkpoint()).toBe(wire);
      expect(game().restoreKaizuCheckpoint(wire)).toBe(true);
      expect(readKaizuCheckpoint(checkpoint())).toEqual(saved);
    },
  );

  it.each([Number.MAX_SAFE_INTEGER + 1, Number.MAX_VALUE])(
    'rejects a checkpoint with an unrepresentable calendar year %s without replacing the active trial',
    (year) => {
      expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
      game().setTimeScale(2);
      const before = game();
      const wire = checkpoint();
      const saved = readKaizuCheckpoint(wire);
      const invalid = JSON.stringify({
        kind: 'kaizu-phase04-trial-v1',
        ...saved,
        date: { year, month: 1, day: 1 },
      });
      expect(game().restoreKaizuCheckpoint(invalid)).toBe(false);
      expect(game()).toBe(before);
      expect(checkpoint()).toBe(wire);
    },
  );

  it('refuses both orders and a partial date overflow without changing the restored trial', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const date = { year: Number.MAX_SAFE_INTEGER, month: 12, day: 30 };
    const wire = JSON.stringify({
      kind: 'kaizu-phase04-trial-v1',
      ...readKaizuCheckpoint(checkpoint()),
      date, pendingTicks: 1,
    });
    expect(game().restoreKaizuCheckpoint(wire)).toBe(true);
    const before = game();
    const restored = checkpoint();
    expect(game().orderKaizuAgriculture({ ...order, politics: 50 })).toBe(false);
    expect(game().orderKaizuCommerce(order)).toBe(false);
    expect(game()).toBe(before);
    expect(checkpoint()).toBe(restored);
    expect(() => { game().consumeSimulationTicks(2 * SIMULATION_TICKS_PER_GAME_DAY - 1); })
      .toThrow(InvalidGameDateError);
    expect(game()).toBe(before);
    expect(checkpoint()).toBe(restored);

    // A smaller valid retry must use the original internal date and pending ticks.
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY - 1);
    expect(game().currentDate).toEqual({ ...date, day: 31 });
    expect(game().pendingSimulationTicks).toBe(0);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 240, task: null, castle: { activeTaskIds: [] } });
    const after = checkpoint();
    expect(game().restoreKaizuCheckpoint(after)).toBe(true);
    expect(readKaizuCheckpoint(checkpoint())).toEqual(readKaizuCheckpoint(after));
  });

  it('round-trips a trial seed with valid governor and facility identifiers', () => {
    const seed: CastleState = {
      ...castle,
      governorGeneralId: 'general_test' as GeneralId,
      facilityIds: ['facility_test' as FacilityId],
    };
    expect(game().initializeKaizuAgriculture(seed, caps, 240)).toBe(true);
    const saved = checkpoint();
    game().resetTime();
    expect(game().restoreKaizuCheckpoint(saved)).toBe(true);
    expect(game().kaizuAgriculture?.castle).toEqual(seed);
  });

  it('restores three pending ticks but not partial frame time, pauses, and never double credits', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    game().consumeSimulationTicks(6 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    game().consumeSimulationTicks(23 * SIMULATION_TICKS_PER_GAME_DAY);
    game().setTimeScale(1);
    game().advanceTime(dayMs - 1);
    expect(game().currentDate).toEqual(september30);
    expect(game().pendingSimulationTicks).toBe(3);
    const prior = checkpoint();

    game().resetTime();
    expect(game().exportKaizuCheckpoint()).toBeNull();
    expect(game().restoreKaizuCheckpoint(prior)).toBe(true);
    expect(game().timeScale).toBe(0);
    game().advanceTime(dayMs);
    expect(game().currentDate).toEqual(september30);
    game().setTimeScale(1);
    game().advanceTime(1);
    expect(game().currentDate).toEqual(september30);
    game().advanceTime(SIMULATION_STEP_MS - 1);
    expect(game().currentDate).toEqual(october1);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 192, lastCreditedMonth: { year: 1561, month: 10 }, castle: { commerce: 39 },
    });
    const after = checkpoint();
    expect(game().restoreKaizuCheckpoint(after)).toBe(true);
    expect(game().restoreKaizuCheckpoint(after)).toBe(true);
    expect(game().timeScale).toBe(0);
    game().setTimeScale(1);
    game().advanceTime(dayMs);
    expect(game().currentDate).toEqual({ ...october1, day: 2 });
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 192, castle: { commerce: 39 } });
  });

  it('resumes from the last good trial slot after a failed replacement at month rollover', () => {
    const slot = createKaizuTrialMemorySlot();
    const advanceDays = (days: number) => { game().consumeSimulationTicks(days * SIMULATION_TICKS_PER_GAME_DAY); };
    const restoreFromSlot = () => {
      const saved = readKaizuTrialCheckpoint(slot);
      if (saved === null) throw new Error('Expected the previous verified trial slot.');
      expect(game().restoreKaizuCheckpoint(saved)).toBe(true);
    };

    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    advanceDays(6);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    advanceDays(23);
    expect(game().currentDate).toEqual(september30);
    const beforeRollover = checkpoint();
    expect(storeKaizuTrialCheckpoint(slot, beforeRollover)).toBe(true);

    advanceDays(1);
    expect(game().currentDate).toEqual(october1);
    const afterRollover = checkpoint();
    expect(storeKaizuTrialCheckpoint({ ...slot, replaceCurrentWithStaged: () => {
      throw new Error('Trial slot write interrupted');
    } }, afterRollover)).toBe(false);
    expect(slot.readStaged()).toBeNull();
    expect(readKaizuTrialCheckpoint(slot)).toBe(beforeRollover);

    game().resetTime();
    restoreFromSlot();
    expect(game().currentDate).toEqual(september30);
    advanceDays(1);
    expect(readKaizuCheckpoint(checkpoint())).toEqual(readKaizuCheckpoint(afterRollover));
    expect(storeKaizuTrialCheckpoint(slot, checkpoint())).toBe(true);

    game().resetTime();
    restoreFromSlot();
    advanceDays(1);
    expect(game().currentDate).toEqual({ ...october1, day: 2 });
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 192, castle: { commerce: 39, activeTaskIds: [] },
    });
  });

  it('rejects stale or future credit markers after a multi-day year crossing', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    game().consumeSimulationTicks(98 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().currentDate).toEqual({ year: 1561, month: 12, day: 8 });
    expect(game().orderKaizuCommerce(order)).toBe(true);
    game().consumeSimulationTicks(24 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().currentDate).toEqual({ year: 1562, month: 1, day: 1 });
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 348, lastCreditedMonth: { year: 1562, month: 1 }, castle: { commerce: 39 },
    });
    const wire = checkpoint();
    expect(game().restoreKaizuCheckpoint(wire)).toBe(true);
    const before = game();
    for (const token of ['{"year":1561,"month":12}', '{"year":1562,"month":2}']) {
      expect(game().restoreKaizuCheckpoint(
        wire.replace('"lastCreditedMonth":{"year":1562,"month":1}', '"lastCreditedMonth":' + token),
      )).toBe(false);
      expect(game()).toBe(before);
    }
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture?.treasury).toBe(348);
  });

  it('restores a capped agriculture order across the year and pays next month at the completed values', () => {
    const advanceDays = (days: number) => { game().consumeSimulationTicks(days * SIMULATION_TICKS_PER_GAME_DAY); };
    const agricultureOrder = { ...order, id: 'task_agriculture' as TaskId, politics: 50 };
    const january1 = { year: 1562, month: 1, day: 1 };
    expect(game().initializeKaizuAgriculture({ ...castle, agriculture: 69 }, caps, 240)).toBe(true);
    advanceDays(104);
    expect(game().currentDate).toEqual({ year: 1561, month: 12, day: 14 });
    expect(game().orderKaizuAgriculture(agricultureOrder)).toBe(true);
    advanceDays(17);
    const december31 = checkpoint();
    game().resetTime();
    expect(game().restoreKaizuCheckpoint(december31)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 358, castle: { agriculture: 69 } });
    advanceDays(1);
    expect(game().currentDate).toEqual(january1);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 424, lastCreditedMonth: { year: 1562, month: 1 },
      castle: { agriculture: 70, activeTaskIds: [] },
    });
    expect(game().restoreKaizuCheckpoint(checkpoint())).toBe(true);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    advanceDays(31);
    expect(game().currentDate).toEqual({ year: 1562, month: 2, day: 1 });
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 398, lastCreditedMonth: { year: 1562, month: 2 },
      castle: { agriculture: 70, commerce: 39, activeTaskIds: [] },
    });
    expect(game().restoreKaizuCheckpoint(checkpoint())).toBe(true);
    advanceDays(1);
    expect(game().kaizuAgriculture?.treasury).toBe(398);
  });

  it('restores a commerce order on leap day and keeps batched month credits identical to daily steps', () => {
    const advanceDays = (days: number) => { game().consumeSimulationTicks(days * SIMULATION_TICKS_PER_GAME_DAY); };
    advanceDays(888);
    expect(game().currentDate).toEqual({ year: 1564, month: 2, day: 6 });
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    const march1 = { year: 1564, month: 3, day: 1 };
    expect(game().kaizuAgriculture?.task?.completesAt).toEqual(march1);

    advanceDays(23);
    expect(game().currentDate).toEqual({ year: 1564, month: 2, day: 29 });
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 140, task: { status: 'active' } });
    const leapDay = checkpoint();

    game().resetTime();
    expect(game().restoreKaizuCheckpoint(leapDay)).toBe(true);
    advanceDays(1);
    expect(game().currentDate).toEqual(march1);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 192, lastCreditedMonth: { year: 1564, month: 3 },
      castle: { commerce: 39, activeTaskIds: [] }, task: { status: 'completed' },
    });
    for (let day = 0; day < 31; day += 1) advanceDays(1);
    const daily = readKaizuCheckpoint(checkpoint());
    expect(daily).toMatchObject({
      date: { year: 1564, month: 4, day: 1 }, treasury: 251, lastCreditedMonth: { year: 1564, month: 4 },
    });

    expect(game().restoreKaizuCheckpoint(leapDay)).toBe(true);
    advanceDays(32);
    expect(readKaizuCheckpoint(checkpoint())).toEqual(daily);
  });

  it('accepts explicit first-day opt-in without crediting that same day retroactively', () => {
    game().consumeSimulationTicks(30 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().currentDate).toEqual(october1);
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const wire = checkpoint();
    expect(wire).toContain('"lastCreditedMonth":null');
    expect(game().restoreKaizuCheckpoint(wire)).toBe(true);
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 240, lastCreditedMonth: null });
    game().consumeSimulationTicks(30 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 292, lastCreditedMonth: { year: 1561, month: 11 },
    });
  });

  it('keeps the original order runnable when a restore tries to add a facility to the commerce pilot', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    const wire = checkpoint();
    expect(wire).toContain('"facilityIds":[]');
    const incompatible = wire.replace('"facilityIds":[]', '"facilityIds":["facility_market"]');
    const before = game();
    expect(game().restoreKaizuCheckpoint(incompatible)).toBe(false);
    expect(game()).toBe(before);
    game().consumeSimulationTicks(24 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 140, castle: { commerce: 39, activeTaskIds: [] },
    });
  });

  it('rejects a trial configuration that it cannot export and restore', () => {
    const before = game();
    expect(game().initializeKaizuAgriculture(castle, { ...caps, commerceCapacity: caps.commerceCapacity + 1 }, 240)).toBe(false);
    expect(game()).toBe(before);
    expect(game().exportKaizuCheckpoint()).toBeNull();

    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const wire = checkpoint();
    expect(game().restoreKaizuCheckpoint(wire)).toBe(true);
    expect(readKaizuCheckpoint(checkpoint())).toEqual(readKaizuCheckpoint(wire));
  });

  it('drops the previous session’s notification reason only after a successful trial restore', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const saved = checkpoint();
    game().setTimeScale(1);
    expect(game().requestAutoPause('historical_event')).toBe(true);
    const paused = game();
    expect(paused.lastAutoPauseReason).toBe('historical_event');

    expect(game().restoreKaizuCheckpoint('{}')).toBe(false);
    expect(game()).toBe(paused);

    expect(game().restoreKaizuCheckpoint(saved)).toBe(true);
    expect(game().timeScale).toBe(0);
    expect(game().lastAutoPauseReason).toBeNull();
    expect(readKaizuCheckpoint(checkpoint())).toEqual(readKaizuCheckpoint(saved));
  });

  it('rejects an invalid checkpoint without changing the store or the running frame accumulator', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    game().setTimeScale(1);
    game().advanceTime(dayMs - 1);
    const before = game();
    expect(game().restoreKaizuCheckpoint(checkpoint().replace('"pendingTicks":3', '"pendingTicks":4'))).toBe(false);
    expect(game()).toBe(before);
    game().advanceTime(1);
    expect(game().currentDate).toEqual({ year: 1561, month: 9, day: 2 });
  });
});
