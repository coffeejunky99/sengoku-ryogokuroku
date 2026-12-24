import type { CastleState } from '../castle/castle-state';
import { compareGameDates, type GameDate } from '../time/game-date';
import { hasStableId } from '../types/ids';

import { createTaskDates } from './task-dates';

interface ActiveTaskReference {
  readonly id: string;
  readonly type: string;
  readonly castleId: string;
  readonly assignedGeneralId: string;
  readonly startedAt: GameDate;
  readonly completesAt: GameDate;
  readonly cost: number;
  readonly plannedGain: number;
  readonly status: string;
}

interface CompletionProfile {
  readonly castleId: string;
  readonly cost: number;
  readonly durationDays: number;
}

/** Check the approved single-order pilot envelope before applying any effect.
 * This does not prove officer eligibility or the provenance of an order. */
export function isKaizuTaskReady(
  castle: CastleState, task: ActiveTaskReference, today: GameDate,
  profile: CompletionProfile, expectedType: string, maximumGain: number,
): boolean {
  if (castle.castleId !== profile.castleId || task.castleId !== castle.castleId ||
      task.type !== expectedType || task.status !== 'active' ||
      !hasStableId(task.id, 'task_') || !hasStableId(task.assignedGeneralId, 'general_') ||
      castle.activeTaskIds.length !== 1 || castle.activeTaskIds[0] !== task.id ||
      task.cost !== profile.cost || !Number.isFinite(task.plannedGain) ||
      task.plannedGain <= 0 || task.plannedGain > maximumGain) return false;

  const expected = createTaskDates(task.startedAt, profile.durationDays);
  const due = createTaskDates(task.completesAt, 0);
  const now = createTaskDates(today, 0);
  return expected !== null && due !== null && now !== null &&
    compareGameDates(expected.completesAt, due.startedAt) === 0 &&
    compareGameDates(now.startedAt, due.startedAt) >= 0;
}
