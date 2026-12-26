import { create } from 'zustand';

import { readKaizuCheckpoint, serializeKaizuCheckpoint } from '../application/domestic/kaizu-restore-contract';
import { GameDateProgression } from '../application/time/game-date-progression';
import { shouldAutoPause } from '../application/time/should-auto-pause';
import { SimulationClock } from '../application/time/simulation-clock';
import kaizuAgriculture from '../data/pilots/kaizu-agriculture.json';
import kaizuCommerce from '../data/pilots/kaizu-commerce.json';
import { InvalidCastleStateError, validateCastleState, type CastleCapacities, type CastleState } from '../domain/castle/castle-state';
import { completeAgriculture, startAgriculture, type AgricultureStart, type AgricultureTask } from '../domain/domestic/agriculture-task';
import { completeCommerce, startCommerce, type CommerceStart, type CommerceTask } from '../domain/domestic/commerce-task';
import { creditKaizuMonth, type KaizuLedger } from '../domain/domestic/kaizu-monthly-credit';
import { createTaskDates } from '../domain/domestic/task-dates';
import type { AutoPauseReason } from '../domain/time/auto-pause';
import { addDay, compareGameDates, nextMonthBoundary, type GameDate } from '../domain/time/game-date';
import type { TimeScale } from '../domain/time/time-scale';
import type { MapDefinition } from '../domain/types/map-definition';
import { loadMapDefinition } from '../infrastructure/data/load-map-definition';

import { useSettingsStore } from './settings-store';

const INITIAL_TIME_SCALE: TimeScale = 0;

interface KaizuAgricultureState extends KaizuLedger {
  readonly castle: CastleState;
  readonly capacities: CastleCapacities;
  readonly task: AgricultureTask | CommerceTask | null;
}

export interface GameStateStore {
  readonly kaizuAgriculture: KaizuAgricultureState | null;
  readonly initializeKaizuAgriculture: (castle: CastleState, capacities: CastleCapacities, treasury: number) => boolean;
  readonly orderKaizuAgriculture: (request: Omit<AgricultureStart, 'treasury' | 'startedAt'>) => boolean;
  readonly orderKaizuCommerce: (request: Omit<CommerceStart, 'treasury' | 'startedAt'>) => boolean;
  readonly exportKaizuCheckpoint: () => string | null;
  readonly restoreKaizuCheckpoint: (wire: string) => boolean;
  readonly initialized: boolean;
  readonly mapDefinition: MapDefinition | null;
  readonly currentDate: GameDate;
  readonly timeScale: TimeScale;
  readonly pendingSimulationTicks: number;
  readonly lastAutoPauseReason: AutoPauseReason | null;
  readonly initializeMap: () => void;
  readonly setTimeScale: (timeScale: TimeScale) => void;
  readonly advanceTime: (deltaMs: number) => void;
  readonly consumeSimulationTicks: (ticks: number) => void;
  readonly requestDecisionPause: () => void;
  readonly pauseForBackground: () => void;
  readonly requestAutoPause: (reason: AutoPauseReason) => boolean;
  readonly resetTime: () => void;
}

export const useGameStore = create<GameStateStore>((set, get) => {
  let simulationClock = new SimulationClock(INITIAL_TIME_SCALE);
  let gameDateProgression = new GameDateProgression();

  const consumeTicks = (ticks: number, nextClock = simulationClock): void => {
    // Stage the date and remainder before applying domestic effects. A failed
    // monthly award or completion must not commit an invisible clock advance.
    const nextProgression = new GameDateProgression(
      gameDateProgression.currentDate, gameDateProgression.pendingSimulationTicks,
    );
    nextProgression.consumeSimulationTicks(ticks);

    const state = get();
    const currentDate = nextProgression.currentDate;
    const pendingSimulationTicks = nextProgression.pendingSimulationTicks;
    const dateChanged = !areGameDatesEqual(state.currentDate, currentDate);

    if (dateChanged || state.pendingSimulationTicks !== pendingSimulationTicks) {
      let pilot = state.kaizuAgriculture;
      if (dateChanged && pilot) {
        pilot = advanceKaizuPilot(pilot, state.currentDate, currentDate);
      }
      gameDateProgression = nextProgression;
      simulationClock = nextClock;
      set({
        kaizuAgriculture: pilot,
        currentDate: dateChanged ? currentDate : state.currentDate,
        pendingSimulationTicks,
      });
    } else {
      gameDateProgression = nextProgression;
      simulationClock = nextClock;
    }
  };

  const pauseWithoutNotification = (): void => {
    simulationClock.pauseAndClearAccumulator();
    if (get().timeScale !== simulationClock.timeScale) {
      set({ timeScale: simulationClock.timeScale });
    }
  };

  return {
    kaizuAgriculture: null,
    initializeKaizuAgriculture: (castle, capacities, treasury) => {
      if (get().kaizuAgriculture || castle.castleId !== kaizuAgriculture.castleId ||
          capacities.commerceCapacity !== kaizuCommerce.commerceCapacity ||
          !Number.isFinite(treasury) || treasury < 0) return false;
      // Validate reference arrays before reading their lengths or copying them.
      // A malformed scenario seed must not throw or partially initialize the trial.
      try {
        validateCastleState(castle, capacities);
      } catch (error) {
        if (error instanceof InvalidCastleStateError) return false;
        throw error;
      }
      if (castle.activeTaskIds.length > 0) return false;
      const facilityIds = [...castle.facilityIds];
      set({
        kaizuAgriculture: {
          castle: { ...castle, facilityIds, activeTaskIds: [] },
          capacities: { ...capacities },
          treasury,
          lastCreditedMonth: null,
          task: null,
        },
      });
      return true;
    },
    orderKaizuAgriculture: (request) => {
      const state = get();
      const pilot = state.kaizuAgriculture;
      if (!pilot || pilot.task?.id === request.id) return false;
      const result = startAgriculture(pilot.castle, pilot.capacities, kaizuAgriculture, {
        ...request, startedAt: state.currentDate, treasury: pilot.treasury,
      });
      if (!result.ok) return false;
      set({ kaizuAgriculture: { ...pilot, castle: result.castle, treasury: result.treasury, task: result.task } });
      return true;
    },
    orderKaizuCommerce: (request) => {
      const state = get();
      const pilot = state.kaizuAgriculture;
      if (!pilot || pilot.task?.id === request.id) return false;
      const result = startCommerce(pilot.castle, pilot.capacities, {
        ...request, startedAt: state.currentDate, treasury: pilot.treasury,
      });
      if (!result.ok) return false;
      set({ kaizuAgriculture: { ...pilot, castle: result.castle, treasury: result.treasury, task: result.task } });
      return true;
    },
    exportKaizuCheckpoint: () => {
      const state = get();
      return state.kaizuAgriculture ? serializeKaizuCheckpoint({
        ...state.kaizuAgriculture, date: state.currentDate, pendingTicks: state.pendingSimulationTicks,
      }) : null;
    },
    restoreKaizuCheckpoint: (wire) => {
      let restored: ReturnType<typeof readKaizuCheckpoint>;
      let nextDateProgression: GameDateProgression;
      try {
        restored = readKaizuCheckpoint(wire);
        nextDateProgression = new GameDateProgression(restored.date, restored.pendingTicks);
      } catch {
        // A rejected import keeps the existing clock and trial state intact.
        return false;
      }
      const { date, pendingTicks, ...kaizuAgricultureState } = restored;
      simulationClock = new SimulationClock(INITIAL_TIME_SCALE);
      gameDateProgression = nextDateProgression;
      set({
        currentDate: date,
        pendingSimulationTicks: pendingTicks,
        timeScale: INITIAL_TIME_SCALE,
        lastAutoPauseReason: null,
        kaizuAgriculture: kaizuAgricultureState,
      });
      return true;
    },
    initialized: false,
    mapDefinition: null,
    currentDate: gameDateProgression.currentDate,
    timeScale: simulationClock.timeScale,
    pendingSimulationTicks: gameDateProgression.pendingSimulationTicks,
    lastAutoPauseReason: null,
    initializeMap: () => {
      const mapDefinition = loadMapDefinition();
      set({ initialized: true, mapDefinition });
    },
    setTimeScale: (timeScale) => {
      simulationClock.setTimeScale(timeScale);
      if (get().timeScale !== simulationClock.timeScale) {
        set({ timeScale: simulationClock.timeScale });
      }
    },
    advanceTime: (deltaMs) => {
      const nextClock = simulationClock.copy();
      nextClock.setTimeScale(get().timeScale);
      const ticks = nextClock.update(deltaMs);

      if (ticks > 0) {
        consumeTicks(ticks, nextClock);
      } else {
        simulationClock = nextClock;
      }
    },
    consumeSimulationTicks: (ticks) => { consumeTicks(ticks); },
    requestDecisionPause: pauseWithoutNotification,
    pauseForBackground: pauseWithoutNotification,
    requestAutoPause: (reason) => {
      const settings = useSettingsStore.getState().autoPauseSettings;
      if (!shouldAutoPause(settings, reason)) {
        return false;
      }

      simulationClock.pauseAndClearAccumulator();
      const state = get();
      if (state.timeScale !== simulationClock.timeScale || state.lastAutoPauseReason !== reason) {
        set({
          timeScale: simulationClock.timeScale,
          lastAutoPauseReason: reason,
        });
      }

      return true;
    },
    resetTime: () => {
      simulationClock = new SimulationClock(INITIAL_TIME_SCALE);
      gameDateProgression = new GameDateProgression();
      set({
        kaizuAgriculture: null,
        currentDate: gameDateProgression.currentDate,
        timeScale: simulationClock.timeScale,
        pendingSimulationTicks: gameDateProgression.pendingSimulationTicks,
        lastAutoPauseReason: null,
      });
    },
  };
});

function areGameDatesEqual(left: GameDate, right: GameDate): boolean {
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

function advanceKaizuPilot(
  before: KaizuAgricultureState, start: GameDate, end: GameDate,
): KaizuAgricultureState {
  let result = before;
  // In this approved pilot, only month starts and the one active order's due
  // date can change domestic state. Skip intervening no-op days, but preserve
  // the order and arithmetic of individual monthly credits.
  let cursor = start;
  const due = before.task?.status === 'active'
    ? createTaskDates(before.task.completesAt, 0)?.startedAt ?? null : null;
  let completionDate = due !== null && compareGameDates(due, start) <= 0 ? addDay(start) : due;
  while (compareGameDates(cursor, end) < 0) {
    const month = nextMonthBoundary(cursor)?.date ?? null;
    const day = completionDate !== null && (month === null || compareGameDates(completionDate, month) <= 0)
      ? completionDate : month;
    if (day === null || compareGameDates(day, end) > 0) break;

    // Income at a shared month-start/completion boundary uses the pre-completion stats.
    if (month !== null && areGameDatesEqual(day, month)) {
      const ledger = creditKaizuMonth(result.castle, result, day);
      if (ledger !== result) result = { ...result, ...ledger };
    }

    if (completionDate !== null && areGameDatesEqual(day, completionDate)) {
      completionDate = null; // No other castle changes can make a rejected order valid in this batch.
      if (result.task?.status === 'active') {
        const completion = result.task.type === 'develop_agriculture'
          ? completeAgriculture(result.castle, result.capacities, result.task, day)
          : completeCommerce(result.castle, result.capacities, result.task, day);
        if (completion.applied) result = { ...result, castle: completion.castle, task: completion.task };
      }
    }
    cursor = day;
  }
  return result;
}
