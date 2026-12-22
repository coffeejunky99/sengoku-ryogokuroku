import { validateCastleState, type CastleCapacities, type CastleState } from '../castle/castle-state';
import { compareGameDates, type GameDate } from '../time/game-date';
import { hasStableId, type CastleId, type GeneralId, type TaskId } from '../types/ids';

import { previewAgriculture, type AgriculturePilot, type AgriculturePreview } from './agriculture-preview';
import { createTaskDates } from './task-dates';

export interface AgricultureTask {
  readonly id: TaskId;
  readonly type: 'develop_agriculture';
  readonly castleId: CastleId;
  readonly assignedGeneralId: GeneralId;
  readonly startedAt: GameDate;
  readonly completesAt: GameDate;
  readonly cost: number;
  readonly plannedGain: number;
  readonly status: 'active' | 'completed';
}

export interface AgricultureStart {
  readonly id: TaskId;
  readonly assignedGeneralId: GeneralId;
  readonly startedAt: GameDate;
  readonly politics: number;
  readonly treasury: number;
}

type StartResult = Extract<AgriculturePreview, { ok: false }> |
  { readonly ok: true; readonly treasury: number; readonly castle: CastleState; readonly task: AgricultureTask };

export function startAgriculture(
  castle: CastleState, caps: CastleCapacities, pilot: AgriculturePilot, request: AgricultureStart,
): StartResult {
  if (!hasStableId(request.id, 'task_') || !hasStableId(request.assignedGeneralId, 'general_')) {
    return { ok: false, reason: 'invalid_input' };
  }
  const estimate = previewAgriculture(castle, caps, request.treasury, request.politics, pilot);
  if (!estimate.ok) return estimate;
  const dates = createTaskDates(request.startedAt, estimate.durationDays);
  if (!dates) return { ok: false, reason: 'invalid_input' };
  const { startedAt, completesAt } = dates;
  return {
    ok: true,
    treasury: request.treasury - estimate.cost,
    castle: { ...castle, activeTaskIds: [...castle.activeTaskIds, request.id] },
    task: {
      id: request.id, assignedGeneralId: request.assignedGeneralId,
      type: 'develop_agriculture', castleId: castle.castleId,
      startedAt, completesAt, cost: estimate.cost, plannedGain: estimate.gain, status: 'active',
    },
  };
}

type Completion = { readonly applied: false } |
  { readonly applied: true; readonly gain: number; readonly castle: CastleState; readonly task: AgricultureTask };

export function completeAgriculture(
  castle: CastleState, caps: CastleCapacities, task: AgricultureTask, today: GameDate,
): Completion {
  if (task.status !== 'active' || task.castleId !== castle.castleId || !castle.activeTaskIds.includes(task.id)) {
    return { applied: false };
  }
  if (compareGameDates(today, task.completesAt) < 0) return { applied: false };
  validateCastleState(castle, caps);
  if (!Number.isFinite(task.plannedGain) || task.plannedGain < 0) return { applied: false };
  const gain = Math.min(task.plannedGain, caps.agricultureCapacity - castle.agriculture);
  return {
    applied: true, gain, task: { ...task, status: 'completed' },
    castle: {
      ...castle,
      agriculture: castle.agriculture + gain,
      activeTaskIds: castle.activeTaskIds.filter((id) => id !== task.id),
    },
  };
}
