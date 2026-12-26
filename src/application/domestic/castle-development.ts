import { InvalidCastleStateError, validateCastleState, type CastleState, type CastleCapacities } from '../../domain/castle/castle-state';
import { hasValidCastleTaskReferences, isDomesticTaskState, type DomesticTaskState } from '../../domain/domestic/domestic-task-state';
import { createTaskDates } from '../../domain/domestic/task-dates';
import { compareGameDates, type GameDate } from '../../domain/time/game-date';
import { hasStableId, type CastleId, type ClanId, type GeneralId, type TaskId } from '../../domain/types/ids';

import type { CastleRegistry } from './initialize-castle-registry';

export type DevelopmentKind = 'develop_agriculture' | 'promote_commerce';

/**
 * Resolved values from a scenario's trusted rule service, NOT UI input or the
 * Kaizu-only profile. The service (politics, facilities, numerical data) is not
 * implemented here. No gameplay defaults are supplied.
 */
export interface DevelopmentTerms {
  readonly castleId: CastleId;
  readonly kind: DevelopmentKind;
  readonly cost: number;
  readonly durationDays: number;
  readonly uncappedGain: number;
  readonly concurrentOrderLimit: number;
}

export interface DevelopmentOfficer {
  readonly generalId: GeneralId;
  readonly clanId: ClanId | null;
  readonly currentCastleId: CastleId | null;
  readonly status: string;
  readonly taskId: TaskId | null;
}

export interface CastleDevelopmentTask extends DomesticTaskState {
  readonly type: DevelopmentKind;
  readonly payingClanId: ClanId;
  readonly plannedGain: number;
  readonly durationDays: number;
}

export interface CastleDevelopmentState extends CastleRegistry {
  readonly treasuryByClan: Readonly<Partial<Record<ClanId, number>>>;
  readonly officers: Readonly<Partial<Record<GeneralId, DevelopmentOfficer>>>;
  readonly tasks: Readonly<Partial<Record<TaskId, DomesticTaskState>>>;
}

export interface DevelopmentRequest {
  readonly actorClanId: ClanId;
  readonly castleId: CastleId;
  readonly officerId: GeneralId;
  readonly kind: DevelopmentKind;
}

export type DevelopmentFailure = 'invalid_input' | 'missing_castle' | 'not_owner' |
  'officer_unavailable' | 'terms_unavailable' | 'busy' | 'capacity' |
  'insufficient_funds' | 'duplicate_task' | 'invalid_task' | 'not_due';
interface Failure { readonly ok: false; readonly reason: DevelopmentFailure }
interface Quote { readonly ok: true; readonly cost: number; readonly durationDays: number; readonly gain: number }
export type DevelopmentQuote = Quote | Failure;
export type DevelopmentResult = { readonly ok: true; readonly state: CastleDevelopmentState; readonly task: CastleDevelopmentTask } | Failure;

const reject = (reason: DevelopmentFailure): Failure => ({ ok: false, reason });
const positive = (value: number): boolean => Number.isFinite(value) && value > 0;
function isKind(kind: unknown): kind is DevelopmentKind {
  return kind === 'develop_agriculture' || kind === 'promote_commerce';
}
function validCastle(castle: CastleState, caps: CastleCapacities): boolean {
  try { validateCastleState(castle, caps); return true; }
  catch (error) { if (error instanceof InvalidCastleStateError) return false; throw error; }
}
function gainRoom(kind: DevelopmentKind, castle: CastleState, caps: CastleCapacities): number {
  return kind === 'develop_agriculture'
    ? caps.agricultureCapacity - castle.agriculture
    : caps.commerceCapacity - castle.commerce;
}

/** Re-evaluate ownership, officer, treasury, configuration and capacity on every call. */
export function previewCastleDevelopment(
  state: CastleDevelopmentState, request: DevelopmentRequest, terms: DevelopmentTerms | undefined,
): DevelopmentQuote {
  const { actorClanId, castleId, officerId, kind } = request;
  if (!hasStableId(actorClanId, 'clan_') || !hasStableId(castleId, 'castle_') ||
      !hasStableId(officerId, 'general_') || !isKind(kind)) return reject('invalid_input');
  const castle = state.castles[castleId], caps = state.capacities[castleId];
  if (!castle || !caps || castle.castleId !== castleId) return reject('missing_castle');
  if (!validCastle(castle, caps) || !hasValidCastleTaskReferences(castle, state.tasks)) return reject('invalid_input');
  if (castle.ownerClanId !== actorClanId) return reject('not_owner');
  const officer = state.officers[officerId];
  if (officer?.generalId !== officerId || officer.clanId !== actorClanId || officer.currentCastleId !== castleId ||
      officer.status !== 'idle' || officer.taskId !== null) return reject('officer_unavailable');
  if (terms?.castleId !== castleId || terms.kind !== kind ||
      !positive(terms.cost) || !positive(terms.uncappedGain) ||
      !Number.isSafeInteger(terms.durationDays) || terms.durationDays <= 0 ||
      !Number.isSafeInteger(terms.concurrentOrderLimit) || terms.concurrentOrderLimit <= 0) return reject('terms_unavailable');
  if (castle.activeTaskIds.length >= terms.concurrentOrderLimit) return reject('busy');
  const gain = Math.min(terms.uncappedGain, gainRoom(kind, castle, caps));
  if (gain <= 0) return reject('capacity');
  const treasury = state.treasuryByClan[actorClanId];
  if (treasury === undefined || !Number.isFinite(treasury) || treasury < 0) return reject('invalid_input');
  if (treasury < terms.cost) return reject('insufficient_funds');
  return { ok: true, cost: terms.cost, durationDays: terms.durationDays, gain };
}

/** Atomically return updated castle, clan funds, officer and normalized task or no mutation. */
export function startCastleDevelopment(
  state: CastleDevelopmentState, request: DevelopmentRequest & { readonly id: TaskId; readonly today: GameDate },
  terms: DevelopmentTerms | undefined,
): DevelopmentResult {
  if (!hasStableId(request.id, 'task_')) return reject('invalid_input');
  if (Object.hasOwn(state.tasks, request.id)) return reject('duplicate_task');
  const quote = previewCastleDevelopment(state, request, terms);
  if (!quote.ok) return quote;
  const dates = createTaskDates(request.today, quote.durationDays);
  if (!dates) return reject('invalid_input');
  const castle = state.castles[request.castleId], officer = state.officers[request.officerId];
  const treasury = state.treasuryByClan[request.actorClanId];
  if (!castle || !officer || treasury === undefined) return reject('invalid_input');
  const task: CastleDevelopmentTask = {
    id: request.id, type: request.kind, castleId: request.castleId,
    assignedGeneralId: request.officerId, payingClanId: request.actorClanId,
    ...dates, cost: quote.cost, plannedGain: quote.gain, durationDays: quote.durationDays, status: 'active',
  };
  return { ok: true, task, state: {
    ...state,
    castles: { ...state.castles, [castle.castleId]: { ...castle, activeTaskIds: [...castle.activeTaskIds, task.id] } },
    treasuryByClan: { ...state.treasuryByClan, [request.actorClanId]: treasury - quote.cost },
    officers: { ...state.officers, [officer.generalId]: { ...officer, status: 'domestic_task', taskId: task.id } },
    tasks: { ...state.tasks, [task.id]: task },
  } };
}

function isDevelopmentTask(task: DomesticTaskState): task is CastleDevelopmentTask {
  return isDomesticTaskState(task) && isKind(task.type) && positive(task.cost) &&
    'payingClanId' in task && hasStableId(task.payingClanId, 'clan_') &&
    'plannedGain' in task && typeof task.plannedGain === 'number' && positive(task.plannedGain) &&
    'durationDays' in task && typeof task.durationDays === 'number' && Number.isSafeInteger(task.durationDays) && task.durationDays > 0;
}

/** Complete exactly the recorded order once. Ownership or officer conflicts are
 * returned for separate resolution; this function does not invent cancellation/refund rules. */
export function completeCastleDevelopment(
  state: CastleDevelopmentState, id: TaskId, today: GameDate,
): DevelopmentResult {
  const task = state.tasks[id];
  if (!hasStableId(id, 'task_') || task?.id !== id || !isDevelopmentTask(task) || task.status !== 'active') return reject('invalid_task');
  const dates = createTaskDates(task.startedAt, task.durationDays), now = createTaskDates(today, 0);
  if (!dates || !now || compareGameDates(dates.completesAt, task.completesAt) !== 0) return reject('invalid_task');
  if (compareGameDates(now.startedAt, task.completesAt) < 0) return reject('not_due');
  const castle = state.castles[task.castleId], caps = state.capacities[task.castleId];
  const officer = state.officers[task.assignedGeneralId];
  if (!castle || !caps || castle.castleId !== task.castleId || !validCastle(castle, caps) ||
      !hasValidCastleTaskReferences(castle, state.tasks) || !castle.activeTaskIds.includes(id)) return reject('invalid_task');
  if (castle.ownerClanId !== task.payingClanId) return reject('not_owner');
  if (officer?.generalId !== task.assignedGeneralId || officer.clanId !== task.payingClanId ||
      officer.currentCastleId !== task.castleId || officer.status !== 'domestic_task' || officer.taskId !== id) return reject('officer_unavailable');
  const gain = Math.min(task.plannedGain, gainRoom(task.type, castle, caps));
  const completed: CastleDevelopmentTask = { ...task, status: 'completed' };
  const changed = task.type === 'develop_agriculture'
    ? { ...castle, agriculture: castle.agriculture + gain }
    : { ...castle, commerce: castle.commerce + gain };
  return { ok: true, task: completed, state: {
    ...state,
    castles: { ...state.castles, [castle.castleId]: { ...changed, activeTaskIds: castle.activeTaskIds.filter(value => value !== id) } },
    officers: { ...state.officers, [officer.generalId]: { ...officer, status: 'idle', taskId: null } },
    tasks: { ...state.tasks, [id]: completed },
  } };
}
