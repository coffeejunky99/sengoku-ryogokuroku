import pilot from '../../data/pilots/kaizu-commerce.json';
import { InvalidCastleStateError, validateCastleState, type CastleCapacities, type CastleState } from '../castle/castle-state';
import { addDay, createGameDate, type GameDate } from '../time/game-date';
import { hasStableId, type CastleId, type GeneralId, type TaskId } from '../types/ids';

export interface CommerceTask {
  readonly id: TaskId;
  readonly type: 'promote_commerce';
  readonly castleId: CastleId;
  readonly assignedGeneralId: GeneralId;
  readonly startedAt: GameDate;
  readonly completesAt: GameDate;
  readonly cost: number;
  readonly plannedGain: number;
  readonly status: 'active' | 'completed';
}

export interface CommerceStart {
  readonly id: TaskId;
  readonly assignedGeneralId: GeneralId;
  readonly startedAt: GameDate;
  readonly treasury: number;
}

export type CommercePreview =
  | { readonly ok: true; readonly cost: number; readonly durationDays: number; readonly gain: number }
  | { readonly ok: false; readonly reason: 'not_pilot_castle' | 'unsupported_configuration' | 'busy' | 'capacity' | 'insufficient_funds' | 'invalid_input' };

export function previewCommerce(castle: CastleState, caps: CastleCapacities, treasury: number): CommercePreview {
  if (castle.castleId !== pilot.castleId) return { ok: false, reason: 'not_pilot_castle' };
  try {
    validateCastleState(castle, caps);
  } catch (error) {
    if (error instanceof InvalidCastleStateError) return { ok: false, reason: 'invalid_input' };
    throw error;
  }
  // This pilot has no defined facility/port modifier path; refuse other configurations.
  if (!supportsKaizuCommerceConfiguration(castle, caps)) {
    return { ok: false, reason: 'unsupported_configuration' };
  }
  if (!Number.isFinite(treasury) || treasury < 0) return { ok: false, reason: 'invalid_input' };
  if (castle.activeTaskIds.length > 0) return { ok: false, reason: 'busy' };
  const gain = calculateKaizuCommerceGain(castle, caps);
  if (gain <= 0) return { ok: false, reason: 'capacity' };
  if (treasury < pilot.cost) return { ok: false, reason: 'insufficient_funds' };
  return { ok: true, cost: pilot.cost, durationDays: pilot.durationDays, gain };
}

type StartResult = Extract<CommercePreview, { ok: false }> |
  { readonly ok: true; readonly treasury: number; readonly castle: CastleState; readonly task: CommerceTask };

export function startCommerce(castle: CastleState, caps: CastleCapacities, request: CommerceStart): StartResult {
  if (!hasStableId(request.id, 'task_') || !hasStableId(request.assignedGeneralId, 'general_')) {
    return { ok: false, reason: 'invalid_input' };
  }
  const estimate = previewCommerce(castle, caps, request.treasury);
  if (!estimate.ok) return estimate;
  const startedAt = checkedDate(request.startedAt);
  let completesAt = startedAt;
  for (let day = 0; day < estimate.durationDays; day += 1) completesAt = addDay(completesAt);
  return {
    ok: true,
    treasury: request.treasury - estimate.cost,
    castle: { ...castle, activeTaskIds: [...castle.activeTaskIds, request.id] },
    task: {
      id: request.id, assignedGeneralId: request.assignedGeneralId,
      type: 'promote_commerce', castleId: castle.castleId, startedAt, completesAt,
      cost: estimate.cost, plannedGain: estimate.gain, status: 'active',
    },
  };
}

type Completion = { readonly applied: false } |
  { readonly applied: true; readonly gain: number; readonly castle: CastleState; readonly task: CommerceTask };

export function completeCommerce(castle: CastleState, caps: CastleCapacities, task: CommerceTask, today: GameDate): Completion {
  if (castle.castleId !== pilot.castleId || !supportsKaizuCommerceConfiguration(castle, caps) || task.status !== 'active' || task.castleId !== castle.castleId ||
      !castle.activeTaskIds.includes(task.id)) return { applied: false };
  const date = checkedDate(today);
  const due = checkedDate(task.completesAt);
  if ((date.year - due.year || date.month - due.month || date.day - due.day) < 0) return { applied: false };
  validateCastleState(castle, caps);
  if (!Number.isFinite(task.plannedGain) || task.plannedGain < 0 || task.plannedGain > pilot.baseGain) {
    return { applied: false };
  }
  const gain = Math.min(task.plannedGain, caps.commerceCapacity - castle.commerce);
  return {
    applied: true, gain, task: { ...task, status: 'completed' },
    castle: { ...castle, commerce: castle.commerce + gain, activeTaskIds: castle.activeTaskIds.filter((id) => id !== task.id) },
  };
}

/** Estimate from validated stats for an eligible Kaizu commerce configuration. */
export function calculateKaizuCommerceGain(castle: CastleState, caps: CastleCapacities): number {
  return Math.min(caps.commerceCapacity - castle.commerce, pilot.baseGain);
}

export function supportsKaizuCommerceConfiguration(castle: CastleState, caps: CastleCapacities): boolean {
  return castle.facilityIds.length === 0 && caps.commerceCapacity === pilot.commerceCapacity;
}

function checkedDate({ year, month, day }: GameDate): GameDate {
  return createGameDate(year, month, day);
}
