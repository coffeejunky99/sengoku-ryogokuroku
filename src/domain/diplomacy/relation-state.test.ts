import { describe, expect, it } from 'vitest';

import { createGameDate } from '../time/game-date';
import type { ClanId } from '../types/ids';

import { applyResolvedRelation, applyResolvedTreatyExpiry, createDiplomaticRelation, diplomaticStatuses, isTreatyDue, normalizeClanPair, validateDiplomaticRelation } from './relation-state';
import type { DiplomaticRelationState, RelationTerms } from './relation-state';

const a = 'clan_takeda' as ClanId;
const b = 'clan_uesugi' as ClanId;
const c = 'clan_hojo' as ClanId;
const day = createGameDate(1550, 12, 30);
const due = createGameDate(1551, 1, 1);
const neutral: RelationTerms = { status: 'neutral', affinity: 0, treatyExpiresAt: null, overlordClanId: null, brokenPromiseCount: 0 };
function state(terms = neutral): DiplomaticRelationState {
  const result = createDiplomaticRelation(a, b, terms, day);
  if (!result.ok) throw Error(result.reason);
  return result.state;
}
describe('diplomatic relation data contract', () => {
  it('normalizes both orders and separates every distinct pair', () => {
    expect(normalizeClanPair(a, b)).toEqual(normalizeClanPair(b, a));
    expect(new Set([normalizeClanPair(a,b)?.pairKey,normalizeClanPair(a,c)?.pairKey,normalizeClanPair(b,c)?.pairKey]).size).toBe(3);
    expect(normalizeClanPair(a,a)).toBeNull();
    expect(normalizeClanPair('clan_a|clan_b' as ClanId,c)).toBeNull();
  });
  it('accepts the eight specified exclusive statuses', () => {
    for (const status of diplomaticStatuses) {
      const s = state({...neutral,status,overlordClanId:status==='vassal'?a:null});
      expect(validateDiplomaticRelation(s)).toBe(true);
      expect(s.status).toBe(status);
    }
  });
  it('rejects a noncanonical record and invalid numeric history', () => {
    const s = state();
    for (const bad of [{...s,clanAId:b,clanBId:a},{...s,pairKey:'fake'},{...s,affinity:Infinity},{...s,brokenPromiseCount:-1},{...s,brokenPromiseCount:0.5}]) {
      expect(validateDiplomaticRelation(bad)).toBe(false);
    }
  });
  it('requires a vassal overlord that belongs to the pair and excludes it elsewhere', () => {
    expect(createDiplomaticRelation(a,b,{...neutral,status:'vassal'},day)).toEqual({ok:false,reason:'invalid_terms'});
    expect(createDiplomaticRelation(a,b,{...neutral,status:'vassal',overlordClanId:c},day).ok).toBe(false);
    expect(createDiplomaticRelation(a,b,{...neutral,overlordClanId:a},day).ok).toBe(false);
  });
  it('permits an optional expiry only for alliance or truce, after its change date', () => {
    for (const status of ['allied','truce'] as const) {
      expect(state({...neutral,status,treatyExpiresAt:due}).treatyExpiresAt).toEqual(due);
      expect(state({...neutral,status}).treatyExpiresAt).toBeNull();
    }
    expect(createDiplomaticRelation(a,b,{...neutral,treatyExpiresAt:due},day).ok).toBe(false);
    expect(createDiplomaticRelation(a,b,{...neutral,status:'allied',treatyExpiresAt:day},day).ok).toBe(false);
  });
  it('copies calendar inputs and uses no system clock', () => {
    const start = {...day}; const expiry = {...due};
    const result = createDiplomaticRelation(a,b,{...neutral,status:'allied',treatyExpiresAt:expiry},start);
    start.day=1; expiry.day=2;
    if (!result.ok) throw Error(result.reason);
    expect(result.state.lastChangedAt).toEqual(day);
    expect(result.state.treatyExpiresAt).toEqual(due);
  });
  it('updates from explicitly resolved terms without keeping old alliance fields', () => {
    const old = state({...neutral,status:'allied',treatyExpiresAt:due});
    const result = applyResolvedRelation(old,old,{...neutral,status:'at_war'},day);
    expect(result).toMatchObject({ok:true,state:{status:'at_war',treatyExpiresAt:null,overlordClanId:null}});
    expect(old.status).toBe('allied');
  });
  it('rejects stale outcomes, backward dates and counter rollback', () => {
    const old = state({...neutral,brokenPromiseCount:1});
    expect(applyResolvedRelation(old,state(),neutral,day)).toEqual({ok:false,reason:'stale_relation'});
    expect(applyResolvedRelation(old,old,{...neutral,brokenPromiseCount:1},createGameDate(1550,12,29))).toEqual({ok:false,reason:'stale_date'});
    expect(applyResolvedRelation(old,old,neutral,day)).toEqual({ok:false,reason:'invalid_terms'});
  });
  it('treaty boundary is inclusive; repeated stale expiry cannot modify the successor', () => {
    const old = state({...neutral,status:'truce',treatyExpiresAt:due});
    expect(isTreatyDue(old,createGameDate(1550,12,31))).toBe(false);
    expect(isTreatyDue(old,due)).toBe(true);
    expect(applyResolvedTreatyExpiry(old,old,neutral,day)).toEqual({ok:false,reason:'treaty_not_due'});
    const result = applyResolvedTreatyExpiry(old,old,neutral,due);
    if (!result.ok) throw Error(result.reason);
    expect(result.state.status).toBe('neutral');
    expect(isTreatyDue(result.state,due)).toBe(false);
    expect(applyResolvedTreatyExpiry(result.state,old,neutral,due)).toEqual({ok:false,reason:'stale_relation'});
    expect(old.treatyExpiresAt).toEqual(due);
  });
});
