import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CastleState } from '../domain/castle/castle-state';
import * as agricultureTasks from '../domain/domestic/agriculture-task';
import { previewCommerce } from '../domain/domestic/commerce-task';
import * as monthlyCredit from '../domain/domestic/kaizu-monthly-credit';
import { SIMULATION_STEP_MS, SIMULATION_TICKS_PER_GAME_DAY } from '../domain/time/simulation-constants';
import type { CastleId, ClanId, GeneralId, TaskId } from '../domain/types/ids';

import { useGameStore } from './game-store';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};
const order = { id: 'task_first' as TaskId, assignedGeneralId: 'general_test' as GeneralId, politics: 50 };
const dayMs = SIMULATION_STEP_MS * SIMULATION_TICKS_PER_GAME_DAY;
const game = useGameStore.getState;

describe('Kaizu agriculture game clock integration', () => {
  beforeEach(() => { game().resetTime(); });

  it('charges once and only applies at the completion date, after paused time is ignored', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().orderKaizuAgriculture(order)).toBe(true);
    expect(game().orderKaizuAgriculture({ ...order, id: 'task_busy' as TaskId })).toBe(false);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 160, castle: { agriculture: 40 } });
    game().advanceTime(dayMs);
    expect(game().currentDate).toEqual({ year: 1561, month: 9, day: 1 });
    game().setTimeScale(1);
    for (let completed = 0; completed < 17; completed += 1) game().advanceTime(dayMs);
    expect(game().kaizuAgriculture?.task?.status).toBe('active');
    game().advanceTime(dayMs - 1);
    expect(game().kaizuAgriculture?.castle.agriculture).toBe(40);
    game().advanceTime(1);
    expect(game().currentDate).toEqual({ year: 1561, month: 9, day: 19 });
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 160, castle: { agriculture: 48, activeTaskIds: [] }, task: { status: 'completed' },
    });
    expect(game().orderKaizuAgriculture(order)).toBe(false);
    game().advanceTime(dayMs);
    expect(game().kaizuAgriculture?.castle.agriculture).toBe(48);
  });

  it.each(['requestDecisionPause', 'pauseForBackground'] as const)(
    'preserves the final day of agriculture across %s until the player resumes',
    (pause) => {
      expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
      expect(game().orderKaizuAgriculture(order)).toBe(true);
      game().consumeSimulationTicks(17 * SIMULATION_TICKS_PER_GAME_DAY);
      game().setTimeScale(1);
      game().advanceTime(dayMs - 1);

      game()[pause]();
      game().advanceTime(120 * dayMs);
      expect(game().timeScale).toBe(0);
      expect(game().currentDate).toEqual({ year: 1561, month: 9, day: 18 });
      expect(game().pendingSimulationTicks).toBe(SIMULATION_TICKS_PER_GAME_DAY - 1);
      expect(game().kaizuAgriculture).toMatchObject({
        treasury: 160, castle: { agriculture: 40 }, task: { status: 'active' },
      });

      game().setTimeScale(1);
      game().advanceTime(SIMULATION_STEP_MS - 1);
      expect(game().kaizuAgriculture?.task?.status).toBe('active');
      game().advanceTime(1);
      expect(game().currentDate).toEqual({ year: 1561, month: 9, day: 19 });
      expect(game().kaizuAgriculture).toMatchObject({
        treasury: 160, castle: { agriculture: 48, activeTaskIds: [] }, task: { status: 'completed' },
      });
      game().advanceTime(dayMs);
      expect(game().kaizuAgriculture?.castle.agriculture).toBe(48);
    },
  );

  it('credits the old agriculture first on a shared due date, then uses the new value next month', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    game().consumeSimulationTicks(12 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().orderKaizuAgriculture(order)).toBe(true);
    expect(game().kaizuAgriculture?.task?.completesAt).toEqual({ year: 1561, month: 10, day: 1 });
    game().consumeSimulationTicks(18 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 212, lastCreditedMonth: { year: 1561, month: 10 }, castle: { agriculture: 48 },
    });
    game().consumeSimulationTicks(31 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture?.treasury).toBe(268);
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture?.treasury).toBe(268);
  });

  it('charges commerce once, shares the task slot, and credits the pre-completion month-start values', () => {
    game().initializeKaizuAgriculture(castle, caps, 240);
    game().consumeSimulationTicks(6 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 140, task: { type: 'promote_commerce' } });
    expect(game().orderKaizuAgriculture({ ...order, id: 'task_other' as TaskId })).toBe(false);
    game().consumeSimulationTicks(23 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 140, castle: { commerce: 32 } });
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 192, lastCreditedMonth: { year: 1561, month: 10 },
      castle: { commerce: 39 }, task: { status: 'completed' },
    });
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 192, castle: { commerce: 39 } });
  });

  it('reuses the domestic slot after agriculture and carries both gains into the next month', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const commerceOrder = { ...order, id: 'task_followup_commerce' as TaskId };
    const tickDay = SIMULATION_TICKS_PER_GAME_DAY;

    expect(game().orderKaizuAgriculture(order)).toBe(true);
    game().consumeSimulationTicks(17 * tickDay);
    const before = game().kaizuAgriculture;
    expect(game().orderKaizuCommerce(commerceOrder)).toBe(false);
    expect(game().kaizuAgriculture).toBe(before);

    game().consumeSimulationTicks(tickDay);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 160, castle: { agriculture: 48, commerce: 32, activeTaskIds: [] },
    });
    expect(game().orderKaizuCommerce(commerceOrder)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 60, castle: { activeTaskIds: [commerceOrder.id] },
      task: { id: commerceOrder.id, completesAt: { year: 1561, month: 10, day: 13 } },
    });

    game().consumeSimulationTicks(12 * tickDay);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 116, castle: { agriculture: 48, commerce: 32 }, task: { status: 'active' },
    });
    game().consumeSimulationTicks(12 * tickDay);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 116, castle: { agriculture: 48, commerce: 39, activeTaskIds: [] },
      task: { status: 'completed' },
    });
    game().consumeSimulationTicks(19 * tickDay);
    expect(game().currentDate).toEqual({ year: 1561, month: 11, day: 1 });
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 179, lastCreditedMonth: { year: 1561, month: 11 },
    });
  });

  it('restores capped commerce at exact cost and rejects new orders after reaching capacity', () => {
    const almostFull = { ...castle, commerce: 64 };
    expect(game().initializeKaizuAgriculture(almostFull, caps, 100)).toBe(true);
    expect(previewCommerce(almostFull, caps, 100))
      .toEqual({ ok: true, cost: 100, durationDays: 24, gain: 1 });
    expect(game().orderKaizuCommerce(order)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 0, castle: { commerce: 64 }, task: { status: 'active', plannedGain: 1 },
    });

    game().consumeSimulationTicks(23 * SIMULATION_TICKS_PER_GAME_DAY);
    const checkpoint = game().exportKaizuCheckpoint();
    if (checkpoint === null) throw new Error('Expected a valid Kaizu checkpoint.');
    game().resetTime();
    expect(game().restoreKaizuCheckpoint(checkpoint)).toBe(true);
    game().consumeSimulationTicks(SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture).toMatchObject({
      treasury: 0, castle: { commerce: 65, activeTaskIds: [] }, task: { status: 'completed' },
    });

    game().consumeSimulationTicks(6 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().currentDate).toEqual({ year: 1561, month: 10, day: 1 });
    expect(game().kaizuAgriculture?.treasury).toBe(85);
    game().consumeSimulationTicks(31 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().currentDate).toEqual({ year: 1561, month: 11, day: 1 });
    const before = game();
    const trial = before.kaizuAgriculture;
    if (!trial) throw new Error('Kaizu trial did not restore.');
    expect(trial.treasury).toBe(170);
    expect(previewCommerce(trial.castle, trial.capacities, trial.treasury))
      .toEqual({ ok: false, reason: 'capacity' });
    expect(game().orderKaizuCommerce({ ...order, id: 'task_at_capacity' as TaskId })).toBe(false);
    expect(game()).toBe(before);
  });

  it('rechecks a previously affordable commerce quote after another order changes the treasury', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 179)).toBe(true);
    expect(previewCommerce(castle, caps, 179)).toMatchObject({ ok: true, cost: 100 });
    const commerce = { ...order, id: 'task_stale_quote' as TaskId };

    expect(game().orderKaizuAgriculture(order)).toBe(true);
    const occupied = game();
    expect(game().orderKaizuCommerce(commerce)).toBe(false);
    expect(game()).toBe(occupied);

    game().consumeSimulationTicks(18 * SIMULATION_TICKS_PER_GAME_DAY);
    const afterAgriculture = game();
    const trial = afterAgriculture.kaizuAgriculture;
    if (!trial) throw new Error('Kaizu trial did not initialize.');
    expect(trial).toMatchObject({ treasury: 99, castle: { commerce: 32, activeTaskIds: [] } });
    expect(previewCommerce(trial.castle, trial.capacities, trial.treasury))
      .toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(game().orderKaizuCommerce(commerce)).toBe(false);
    expect(game()).toBe(afterAgriculture);

    game().consumeSimulationTicks(12 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().orderKaizuCommerce(commerce)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 55, task: { id: commerce.id, status: 'active' } });
  });

  it('does not debit an order whose identifiers the checkpoint cannot represent', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    const before = game();
    const checkpoint = game().exportKaizuCheckpoint();
    for (const request of [
      { ...order, id: 'task_' as TaskId },
      { ...order, assignedGeneralId: 'general_Invalid' as GeneralId },
    ]) {
      expect(game().orderKaizuAgriculture(request)).toBe(false);
      expect(game().orderKaizuCommerce(request)).toBe(false);
      expect(game()).toBe(before);
      expect(game().exportKaizuCheckpoint()).toBe(checkpoint);
    }
    expect(game().orderKaizuCommerce(order)).toBe(true);
    const saved = game().exportKaizuCheckpoint();
    if (saved === null) throw new Error('Expected a valid Kaizu checkpoint.');
    expect(game().restoreKaizuCheckpoint(saved)).toBe(true);
    expect(game().kaizuAgriculture).toMatchObject({ treasury: 140, task: { id: order.id } });
  });

  it('leaves normal startup and reset free of trial state and rejects non-Kaizu initialization', () => {
    expect(game().kaizuAgriculture).toBeNull();
    expect(game().orderKaizuAgriculture(order)).toBe(false);
    expect(game().initializeKaizuAgriculture({ ...castle, castleId: 'castle_kofu' as CastleId }, caps, 240)).toBe(false);
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(false);
    game().resetTime();
    expect(game().kaizuAgriculture).toBeNull();
  });
  it('does not activate the trial during ordinary play after resetting an active order', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().orderKaizuCommerce(order)).toBe(true);
    game().consumeSimulationTicks(7 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().kaizuAgriculture?.task?.status).toBe('active');

    game().resetTime();
    game().setTimeScale(1);
    for (let day = 0; day < 40; day += 1) game().advanceTime(dayMs);
    expect(game().currentDate).toEqual({ year: 1561, month: 10, day: 11 });
    expect(game().kaizuAgriculture).toBeNull();
    expect(game().exportKaizuCheckpoint()).toBeNull();
    expect(game().orderKaizuCommerce(order)).toBe(false);
  });

  it('visits only month starts and the active completion when a single update spans several months', () => {
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    game().consumeSimulationTicks(12 * SIMULATION_TICKS_PER_GAME_DAY);
    expect(game().orderKaizuAgriculture(order)).toBe(true);
    const credit = vi.spyOn(monthlyCredit, 'creditKaizuMonth');
    const complete = vi.spyOn(agricultureTasks, 'completeAgriculture');
    try {
      // The first event is both a month start and the completion date.
      game().consumeSimulationTicks(100 * SIMULATION_TICKS_PER_GAME_DAY);
      expect(game().currentDate).toEqual({ year: 1561, month: 12, day: 22 });
      expect(game().kaizuAgriculture).toMatchObject({
        treasury: 324, castle: { agriculture: 48, activeTaskIds: [] },
        lastCreditedMonth: { year: 1561, month: 12 }, task: { status: 'completed' },
      });
      expect(credit.mock.calls.map(call => call[2])).toEqual([
        { year: 1561, month: 10, day: 1 }, { year: 1561, month: 11, day: 1 },
        { year: 1561, month: 12, day: 1 },
      ]);
      expect(complete.mock.calls.map(call => call[3])).toEqual([{ year: 1561, month: 10, day: 1 }]);
    } finally {
      credit.mockRestore();
      complete.mockRestore();
    }
  });

  it.each(['agriculture', 'commerce'] as const)('matches daily stepping across a year boundary for %s', (kind) => {
    const run = (step: number) => {
      game().resetTime();
      expect(game().initializeKaizuAgriculture(castle, caps, 240.25)).toBe(true);
      game().consumeSimulationTicks(110 * SIMULATION_TICKS_PER_GAME_DAY);
      expect(kind === 'agriculture' ? game().orderKaizuAgriculture(order) : game().orderKaizuCommerce(order)).toBe(true);
      for (let left = 400; left > 0; left -= step) {
        game().consumeSimulationTicks(Math.min(left, step) * SIMULATION_TICKS_PER_GAME_DAY);
      }
      return { date: game().currentDate, pilot: game().kaizuAgriculture };
    };
    const daily = run(1);
    const batched = run(400);
    expect(batched).toEqual(daily);
    expect(batched.pilot?.task?.status).toBe('completed');
  });

  it('keeps the internal date and carried ticks unchanged when a monthly award fails', () => {
    const large = Number.MAX_VALUE;
    expect(game().initializeKaizuAgriculture({ ...castle, agriculture: large },
      { ...caps, agricultureCapacity: large }, large)).toBe(true);
    game().consumeSimulationTicks(29 * SIMULATION_TICKS_PER_GAME_DAY + 1);
    const before = game();
    expect(before.currentDate).toEqual({ year: 1561, month: 9, day: 30 });
    expect(before.pendingSimulationTicks).toBe(1);
    expect(() => { game().consumeSimulationTicks(3); }).toThrow(RangeError);
    expect(game()).toBe(before);
    game().consumeSimulationTicks(1);
    expect(game().currentDate).toEqual(before.currentDate);
    expect(game().pendingSimulationTicks).toBe(2);
    expect(game().kaizuAgriculture).toBe(before.kaizuAgriculture);
  });

  it('discards a rejected frame without changing the earlier fractional clock remainder', () => {
    const large = Number.MAX_VALUE;
    expect(game().initializeKaizuAgriculture({ ...castle, agriculture: large },
      { ...caps, agricultureCapacity: large }, large)).toBe(true);
    game().consumeSimulationTicks(29 * SIMULATION_TICKS_PER_GAME_DAY);
    game().setTimeScale(1);
    game().advanceTime(SIMULATION_STEP_MS - 1);
    const before = game();
    expect(() => { game().advanceTime(4 * SIMULATION_STEP_MS); }).toThrow(RangeError);
    expect(game()).toBe(before);
    game().advanceTime(1);
    expect(game().currentDate).toEqual(before.currentDate);
    expect(game().pendingSimulationTicks).toBe(1);
    expect(game().kaizuAgriculture).toBe(before.kaizuAgriculture);
  });

  it('rejects malformed reference arrays before reading or copying them', () => {
    game().setTimeScale(1);
    game().advanceTime(SIMULATION_STEP_MS);
    const before = game();
    const sparseFacilities = new Array<CastleState['facilityIds'][number]>(1);
    for (const fields of [
      { facilityIds: null }, { facilityIds: 'facility_market' },
      { activeTaskIds: null }, { activeTaskIds: '' },
      { facilityIds: sparseFacilities },
    ]) {
      // This fixture deliberately crosses the runtime data boundary, not the typed API.
      const untrusted = { ...castle, ...fields } as unknown as CastleState;
      expect(game().initializeKaizuAgriculture(untrusted, caps, 240)).toBe(false);
      expect(game()).toBe(before);
      expect(game().exportKaizuCheckpoint()).toBeNull();
    }
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().pendingSimulationTicks).toBe(before.pendingSimulationTicks);
    expect(game().timeScale).toBe(before.timeScale);
  });

  it('rejects invalid trial seed values without touching the clock or occupying the trial slot', () => {
    game().setTimeScale(1);
    game().advanceTime(SIMULATION_STEP_MS);
    const before = game();
    for (const input of [
      { ...castle, commerce: caps.commerceCapacity + 1 },
      { ...castle, publicLoyalty: -1 },
      { ...castle, security: Number.NaN },
    ]) {
      expect(game().initializeKaizuAgriculture(input, caps, 240)).toBe(false);
      expect(game()).toBe(before);
    }
    expect(game().initializeKaizuAgriculture(castle, { ...caps, facilitySlots: 0.5 }, 240)).toBe(false);
    expect(game()).toBe(before);
    expect(game().initializeKaizuAgriculture(castle, caps, 240)).toBe(true);
    expect(game().pendingSimulationTicks).toBe(before.pendingSimulationTicks);
    expect(game().timeScale).toBe(before.timeScale);
  });
});
