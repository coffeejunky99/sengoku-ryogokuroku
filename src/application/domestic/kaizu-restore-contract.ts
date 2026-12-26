import kaizu from '../../data/pilots/kaizu-agriculture.json';
import commerce from '../../data/pilots/kaizu-commerce.json';
import { validateCastleState, type CastleCapacities, type CastleState } from '../../domain/castle/castle-state';
import { isPossibleActiveAgricultureGain, maximumAgricultureGain } from '../../domain/domestic/agriculture-preview';
import type { AgricultureTask } from '../../domain/domestic/agriculture-task';
import { calculateKaizuCommerceGain, supportsKaizuCommerceConfiguration, type CommerceTask } from '../../domain/domestic/commerce-task';
import { hasValidCastleTaskReferences } from '../../domain/domestic/domestic-task-state';
import type { KaizuLedger } from '../../domain/domestic/kaizu-monthly-credit';
import { addGameDays, compareGameDates, createGameDate, type GameDate } from '../../domain/time/game-date';
import { SIMULATION_TICKS_PER_GAME_DAY } from '../../domain/time/simulation-constants';
import { hasStableId, type Brand } from '../../domain/types/ids';

interface KaizuCheckpoint extends KaizuLedger {
  readonly date: GameDate;
  readonly pendingTicks: number;
  readonly castle: CastleState;
  readonly capacities: CastleCapacities;
  readonly task: AgricultureTask | CommerceTask | null;
}

const TRIAL_CHECKPOINT_KIND = 'kaizu-phase04-trial-v1';
const MAX_CHECKPOINT_LENGTH = 8192;
const MONTH_START = 1;

export function serializeKaizuCheckpoint(snapshot: KaizuCheckpoint): string {
  const wire = JSON.stringify({ kind: TRIAL_CHECKPOINT_KIND, ...snapshot });
  readKaizuCheckpoint(wire);
  return wire;
}

export function readKaizuCheckpoint(wire: string): KaizuCheckpoint {
  if (wire.length > MAX_CHECKPOINT_LENGTH) return invalid();
  const raw: unknown = JSON.parse(wire);
  rejectDuplicateProperties(wire, raw);
  const fields = object(raw, 'kind date pendingTicks castle capacities treasury lastCreditedMonth task');
  if (fields.kind !== TRIAL_CHECKPOINT_KIND) return invalid();
  const date = readDate(fields.date);
  const pendingTicks = number(fields.pendingTicks);
  if (!Number.isInteger(pendingTicks) || pendingTicks >= SIMULATION_TICKS_PER_GAME_DAY) return invalid();

  const castle = readCastle(fields.castle);
  const caps = object(fields.capacities, 'agricultureCapacity commerceCapacity defenseCapacity facilitySlots');
  const capacities = {
    agricultureCapacity: number(caps.agricultureCapacity), commerceCapacity: number(caps.commerceCapacity),
    defenseCapacity: number(caps.defenseCapacity), facilitySlots: number(caps.facilitySlots),
  };
  validateCastleState(castle, capacities);
  if (capacities.commerceCapacity !== commerce.commerceCapacity) return invalid();

  let lastCreditedMonth = null;
  if (fields.lastCreditedMonth !== null) {
    const token = object(fields.lastCreditedMonth, 'year month');
    const checked = createGameDate(number(token.year), number(token.month), MONTH_START);
    // An active trial visits every month boundary. Once a credit exists, it must describe the date's month.
    if (checked.year !== date.year || checked.month !== date.month) return invalid();
    lastCreditedMonth = { year: checked.year, month: checked.month };
  }
  const task = fields.task === null ? null : readTask(fields.task, date, castle);
  // A restored commerce order must remain eligible to finish under the pilot rules.
  if (task?.type === 'promote_commerce') {
    if (!supportsKaizuCommerceConfiguration(castle, capacities)) return invalid();
    // No other pilot order can change commerce or capacity while this task is active.
    if (task.status === 'active' && task.plannedGain !== calculateKaizuCommerceGain(castle, capacities)) return invalid();
  }
  if (task?.type === 'develop_agriculture' && task.status === 'active' &&
      !isPossibleActiveAgricultureGain(castle, capacities, kaizu, task.plannedGain)) return invalid();
  if (task?.status === 'completed') {
    // The pilot has no stat decreases or competing orders; the final value
    // cannot be lower than the gain even when the starting value was zero.
    const finalStat = task.type === 'develop_agriculture' ? castle.agriculture : castle.commerce;
    if (finalStat < task.plannedGain) return invalid();
  }
  // Project the trial's single order into the shared normalized reference
  // contract without changing the existing checkpoint wire or pilot slot policy.
  if (!hasValidCastleTaskReferences(castle, task ? { [task.id]: task } : {})) return invalid();
  if (!task || task.status === 'completed') {
    if (castle.activeTaskIds.length !== 0) return invalid();
  } else if (castle.activeTaskIds.length !== 1 || castle.activeTaskIds[0] !== task.id) return invalid();
  return { date, pendingTicks, treasury: number(fields.treasury), lastCreditedMonth, castle, capacities, task };
}

function readCastle(raw: unknown): CastleState {
  const f = object(raw, 'castleId ownerClanId governorGeneralId population agriculture commerce publicLoyalty security defense troopCount training devastation facilityIds activeTaskIds');
  if (f.castleId !== kaizu.castleId) return invalid();
  return {
    castleId: id<'CastleId'>(f.castleId, 'castle_'),
    ownerClanId: id<'ClanId'>(f.ownerClanId, 'clan_'),
    governorGeneralId: f.governorGeneralId === null ? null : id<'GeneralId'>(f.governorGeneralId, 'general_'),
    population: number(f.population), agriculture: number(f.agriculture), commerce: number(f.commerce),
    publicLoyalty: number(f.publicLoyalty), security: number(f.security), defense: number(f.defense),
    troopCount: number(f.troopCount), training: number(f.training), devastation: number(f.devastation),
    facilityIds: readIds<'FacilityId'>(f.facilityIds, 'facility_'),
    activeTaskIds: readIds<'TaskId'>(f.activeTaskIds, 'task_'),
  };
}

function readTask(raw: unknown, date: GameDate, castle: CastleState): AgricultureTask | CommerceTask {
  const f = object(raw, 'id type castleId assignedGeneralId startedAt completesAt cost plannedGain status');
  if (f.castleId !== castle.castleId || (f.status !== 'active' && f.status !== 'completed') ||
      (f.type !== 'develop_agriculture' && f.type !== 'promote_commerce')) return invalid();
  const startedAt = readDate(f.startedAt);
  const completesAt = readDate(f.completesAt);
  const profile = f.type === 'develop_agriculture' ? kaizu : commerce;
  const cost = number(f.cost);
  const plannedGain = number(f.plannedGain);
  const limit = f.type === 'develop_agriculture' ? maximumAgricultureGain(kaizu) : commerce.baseGain;
  const statusMatchesDate = f.status === 'active' ? compareGameDates(date, completesAt) < 0 : compareGameDates(date, completesAt) >= 0;
  const expectedDue = addGameDays(startedAt, profile.durationDays);
  if (!statusMatchesDate || compareGameDates(startedAt, date) > 0 || compareGameDates(expectedDue, completesAt) !== 0 ||
      cost !== profile.cost || plannedGain <= 0 || plannedGain > limit) return invalid();
  return {
    id: id<'TaskId'>(f.id, 'task_'), type: f.type, castleId: castle.castleId,
    assignedGeneralId: id<'GeneralId'>(f.assignedGeneralId, 'general_'),
    startedAt, completesAt, cost, plannedGain, status: f.status,
  };
}

/** JSON.parse has already validated syntax, but collapses repeated names.
 * Count lexical property tokens (whole escaped strings), then count the
 * decoded object's own keys. A duplicate anywhere can only reduce this count.
 * The existing wire length bound limits work; use an iterative traversal. */
function rejectDuplicateProperties(wire: string, raw: unknown): void {
  let sourceCount = 0;
  for (const token of wire.matchAll(/"(?:[^"\\]|\\.)*"\s*(:)?/gu)) {
    if (token[1] === ':') sourceCount += 1;
  }
  let decodedCount = 0;
  const pending: unknown[] = [raw];
  while (pending.length > 0) {
    const value = pending.pop();
    if (value === null || typeof value !== 'object') continue;
    if (Array.isArray(value)) {
      for (const child of value) pending.push(child);
    } else {
      decodedCount += Object.keys(value).length;
      for (const child of Object.values(value)) pending.push(child);
    }
  }
  if (sourceCount !== decodedCount) return invalid();
}

function object(value: unknown, keys: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const expected = keys.split(' ');
  if (Object.keys(value).length !== expected.length || !expected.every((key) => Object.hasOwn(value, key))) return invalid();
  return value as Record<string, unknown>;
}

function readDate(value: unknown): GameDate {
  const date = object(value, 'year month day');
  return createGameDate(number(date.year), number(date.month), number(date.day));
}

function number(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return invalid();
  return value;
}

function id<Name extends string>(value: unknown, prefix: string): Brand<string, Name> {
  if (!hasStableId(value, prefix)) return invalid();
  return value as Brand<string, Name>;
}

function readIds<Name extends string>(value: unknown, prefix: string): Brand<string, Name>[] {
  if (!Array.isArray(value)) return invalid();
  return value.map((entry: unknown) => id<Name>(entry, prefix));
}

function invalid(): never {
  throw new Error('Invalid Phase04 Kaizu trial checkpoint.');
}
