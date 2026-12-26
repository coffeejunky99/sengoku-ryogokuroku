import { compareGameDates, createGameDate } from '../time/game-date';
import type { GameDate } from '../time/game-date';
import { hasStableId } from '../types/ids';
import type { ClanId } from '../types/ids';

export const diplomaticStatuses = ['friendly', 'neutral', 'wary', 'hostile', 'allied', 'truce', 'vassal', 'at_war'] as const;
export type DiplomaticStatus = typeof diplomaticStatuses[number];
export interface DiplomaticRelationState {
  readonly pairKey: string;
  readonly clanAId: ClanId;
  readonly clanBId: ClanId;
  readonly status: DiplomaticStatus;
  readonly affinity: number;
  readonly treatyExpiresAt: GameDate | null;
  readonly overlordClanId: ClanId | null;
  readonly brokenPromiseCount: number;
  readonly lastChangedAt: GameDate;
}
export type RelationTerms = Pick<DiplomaticRelationState, 'status' | 'affinity' | 'treatyExpiresAt' | 'overlordClanId' | 'brokenPromiseCount'>;
type Reason = 'invalid_relation' | 'invalid_terms' | 'stale_relation' | 'stale_date' | 'treaty_not_due';
export type RelationResult = { readonly ok: true; readonly state: DiplomaticRelationState } | { readonly ok: false; readonly reason: Reason };
const fail = (reason: Reason): RelationResult => ({ ok: false, reason });

/** Canonical pair key; ID shapes exclude the separator, so distinct pairs cannot collide. */
export function normalizeClanPair(first: ClanId, second: ClanId): Pick<DiplomaticRelationState, 'pairKey' | 'clanAId' | 'clanBId'> | null {
  if (!hasStableId(first, 'clan_') || !hasStableId(second, 'clan_') || first === second) return null;
  const [clanAId, clanBId] = first < second ? [first, second] : [second, first];
  return { pairKey: `${clanAId}|${clanBId}`, clanAId, clanBId };
}
function dateValid(date: GameDate): boolean {
  try { createGameDate(date.year, date.month, date.day); return true; } catch { return false; }
}
function dateCopy(date: GameDate): GameDate { return { year: date.year, month: date.month, day: date.day }; }
function hasTreaty(status: DiplomaticStatus): boolean { return status === 'allied' || status === 'truce'; }

/** Validates the local data contract, not diplomatic success, costs, or master-data existence. */
export function validateDiplomaticRelation(state: DiplomaticRelationState): boolean {
  const pair = normalizeClanPair(state.clanAId, state.clanBId);
  if (pair?.pairKey !== state.pairKey || pair.clanAId !== state.clanAId || pair.clanBId !== state.clanBId) return false;
  if (!diplomaticStatuses.includes(state.status) || !Number.isFinite(state.affinity) ||
      !Number.isSafeInteger(state.brokenPromiseCount) || state.brokenPromiseCount < 0 ||
      !dateValid(state.lastChangedAt)) return false;
  if (state.status === 'vassal') {
    if (state.overlordClanId !== state.clanAId && state.overlordClanId !== state.clanBId) return false;
  } else if (state.overlordClanId !== null) return false;
  if (state.treatyExpiresAt !== null) {
    if (!hasTreaty(state.status) || !dateValid(state.treatyExpiresAt) ||
        compareGameDates(state.treatyExpiresAt, state.lastChangedAt) <= 0) return false;
  }
  return true;
}

export function createDiplomaticRelation(first: ClanId, second: ClanId, terms: RelationTerms, date: GameDate): RelationResult {
  const pair = normalizeClanPair(first, second);
  if (!pair) return fail('invalid_relation');
  const state: DiplomaticRelationState = {
    ...pair,
    status: terms.status, affinity: terms.affinity, brokenPromiseCount: terms.brokenPromiseCount,
    overlordClanId: terms.overlordClanId, treatyExpiresAt: terms.treatyExpiresAt,
    lastChangedAt: date,
  };
  if (!validateDiplomaticRelation(state)) return fail('invalid_terms');
  return { ok: true, state: { ...state, lastChangedAt: dateCopy(date), treatyExpiresAt: state.treatyExpiresAt ? dateCopy(state.treatyExpiresAt) : null } };
}
function sameDate(a: GameDate | null, b: GameDate | null): boolean {
  return a === null || b === null ? a === b : compareGameDates(a, b) === 0;
}
function sameRelation(a: DiplomaticRelationState, b: DiplomaticRelationState): boolean {
  return a.pairKey === b.pairKey && a.status === b.status && a.affinity === b.affinity &&
    a.overlordClanId === b.overlordClanId && a.brokenPromiseCount === b.brokenPromiseCount &&
    sameDate(a.treatyExpiresAt, b.treatyExpiresAt) && sameDate(a.lastChangedAt, b.lastChangedAt);
}
/** The policy layer must supply a resolved outcome and the exact previous state.
 * There are deliberately no implicit success rates, declaration rules or balance values.
 * A stale outcome cannot overwrite a different relation; date/history cannot move backwards. */
export function applyResolvedRelation(
  current: DiplomaticRelationState, expected: DiplomaticRelationState, terms: RelationTerms, date: GameDate,
): RelationResult {
  if (!validateDiplomaticRelation(current) || !validateDiplomaticRelation(expected)) return fail('invalid_relation');
  if (!sameRelation(current, expected)) return fail('stale_relation');
  if (!dateValid(date) || compareGameDates(date, current.lastChangedAt) < 0) return fail('stale_date');
  if (terms.brokenPromiseCount < current.brokenPromiseCount) return fail('invalid_terms');
  return createDiplomaticRelation(current.clanAId, current.clanBId, terms, date);
}

/** An expired treaty is observable at the exact game date, not device time.
 * Expiry itself does not invent a replacement relationship. The caller supplies resolved
 * post-expiry terms; repeating a stale expiry cannot apply to a new treaty. */
export function isTreatyDue(state: DiplomaticRelationState, date: GameDate): boolean {
  return validateDiplomaticRelation(state) && dateValid(date) && state.treatyExpiresAt !== null &&
    compareGameDates(date, state.treatyExpiresAt) >= 0;
}
export function applyResolvedTreatyExpiry(
  current: DiplomaticRelationState, expected: DiplomaticRelationState, terms: RelationTerms, date: GameDate,
): RelationResult {
  if (!validateDiplomaticRelation(current) || !validateDiplomaticRelation(expected)) return fail('invalid_relation');
  if (!sameRelation(current, expected)) return fail('stale_relation');
  if (!isTreatyDue(current, date)) return fail('treaty_not_due');
  return applyResolvedRelation(current, expected, terms, date);
}
