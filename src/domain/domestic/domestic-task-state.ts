import { compareGameDates, type GameDate } from '../time/game-date';
import { hasStableId, type CastleId, type GeneralId, type TaskId } from '../types/ids';

import { createTaskDates } from './task-dates';

/** Data design §16. These names do not make the corresponding orders playable. */
export const DOMESTIC_TASK_TYPES = [
  'develop_agriculture', 'promote_commerce', 'relief', 'maintain_security',
  'fortify_castle', 'military_training', 'recruit_soldiers', 'build_facility',
] as const;
export type DomesticTaskType = typeof DOMESTIC_TASK_TYPES[number];

export const DOMESTIC_TASK_STATUSES = ['queued', 'active', 'completed', 'cancelled'] as const;
export type DomesticTaskStatus = typeof DOMESTIC_TASK_STATUSES[number];

export interface DomesticTaskState {
  readonly id: TaskId;
  readonly type: DomesticTaskType;
  readonly castleId: CastleId;
  readonly assignedGeneralId: GeneralId;
  readonly startedAt: GameDate;
  readonly completesAt: GameDate;
  readonly cost: number;
  readonly status: DomesticTaskStatus;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validDate(value: unknown): GameDate | null {
  if (!isRecord(value) || !['year', 'month', 'day'].every(key => Object.hasOwn(value, key))) return null;
  return createTaskDates(value, 0)?.startedAt ?? null;
}

/** Inspect only shared structural fields. Extra specialized fields (e.g.
 * pilot plannedGain) require their own validator. No master lookup, timing
 * policy, cost table, state transition, effect, or save authorization. */
export function isDomesticTaskState(value: unknown): value is DomesticTaskState {
  if (!isRecord(value) ||
      !['id', 'type', 'castleId', 'assignedGeneralId', 'startedAt', 'completesAt', 'cost', 'status']
        .every(key => Object.hasOwn(value, key)) ||
      !hasStableId(value.id, 'task_') || !hasStableId(value.castleId, 'castle_') ||
      !hasStableId(value.assignedGeneralId, 'general_') ||
      !DOMESTIC_TASK_TYPES.some(type => type === value.type) ||
      !DOMESTIC_TASK_STATUSES.some(status => status === value.status) ||
      typeof value.cost !== 'number' || !Number.isFinite(value.cost) || value.cost < 0) return false;
  const started = validDate(value.startedAt);
  const completes = validDate(value.completesAt);
  // Same-day is allowed at this structural boundary; do not invent a minimum duration.
  return started !== null && completes !== null && compareGameDates(started, completes) <= 0;
}

/** Validate a normalized record without selecting, executing or restoring it.
 * Key and entity must agree; a task cannot be aliased under another ID. */
export function isDomesticTaskRecord(value: unknown): value is Readonly<Record<TaskId, DomesticTaskState>> {
  return isRecord(value) && Object.entries(value).every(([key, task]) =>
    hasStableId(key, 'task_') && isDomesticTaskState(task) && task.id === key);
}

/** Data design §§9,16,19: verify the forward link between a castle's
 * listed order IDs and the normalized task record. This is a structural
 * boundary, not a decision about queued/active lifecycle or slot limits. */
export function hasValidCastleTaskReferences(castle: unknown, tasks: unknown): boolean {
  if (!isRecord(castle) || !Object.hasOwn(castle, 'castleId') ||
      !Object.hasOwn(castle, 'activeTaskIds') || !hasStableId(castle.castleId, 'castle_') ||
      !Array.isArray(castle.activeTaskIds) || !isRecord(tasks) || !isDomesticTaskRecord(tasks)) return false;
  const seen = new Set<string>();
  for (const id of castle.activeTaskIds) {
    if (!hasStableId(id, 'task_') || seen.has(id) || !Object.hasOwn(tasks, id)) return false;
    const task: unknown = Reflect.get(tasks, id);
    if (!isDomesticTaskState(task) || task.castleId !== castle.castleId) return false;
    seen.add(id);
  }
  return true;
}
