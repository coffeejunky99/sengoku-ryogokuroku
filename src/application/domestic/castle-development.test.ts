import { describe, expect, it } from 'vitest';

import { createGameDate } from '../../domain/time/game-date';
import type { CastleId, ClanId, GeneralId, TaskId } from '../../domain/types/ids';
import { loadMapDefinition } from '../../infrastructure/data/load-map-definition';

import { completeCastleDevelopment, previewCastleDevelopment, startCastleDevelopment, type CastleDevelopmentState, type DevelopmentTerms } from './castle-development';
import { initializeCastleRegistry } from './initialize-castle-registry';

// All amounts here are synthetic test fixtures, not historical/game master data.
const castleA = 'castle_kasugayama' as CastleId, castleB = 'castle_sakado' as CastleId;
const clan = 'clan_uesugi' as ClanId, rival = 'clan_takeda' as ClanId;
const officerA = 'general_fixture_a' as GeneralId, officerB = 'general_fixture_b' as GeneralId;
const idA = 'task_fixture_a' as TaskId, idB = 'task_fixture_b' as TaskId;
const start = createGameDate(1561, 9, 30), due = createGameDate(1561, 10, 2);
const reqA = { actorClanId: clan, castleId: castleA, officerId: officerA, kind: 'develop_agriculture' as const };
const reqB = { actorClanId: clan, castleId: castleB, officerId: officerB, kind: 'promote_commerce' as const };
const termsA: DevelopmentTerms = { castleId: castleA, kind: reqA.kind, cost: 11, durationDays: 2, uncappedGain: 7, concurrentOrderLimit: 1 };
const termsB: DevelopmentTerms = { castleId: castleB, kind: reqB.kind, cost: 17, durationDays: 2, uncappedGain: 5, concurrentOrderLimit: 1 };

function fixture(): CastleDevelopmentState {
  const map = loadMapDefinition();
  const registry = initializeCastleRegistry(map, map.castles.map(c => ({
    state: { castleId: c.id, ownerClanId: c.initialOwnerClanId, governorGeneralId: null,
      population: 100, agriculture: 8, commerce: 8, defense: 4, troopCount: 0,
      publicLoyalty: 50, security: 50, training: 0, devastation: 0, facilityIds: [], activeTaskIds: [] },
    capacities: { agricultureCapacity: 12, commerceCapacity: 20, defenseCapacity: 20, facilitySlots: 0 },
  })));
  if (!registry.ok) throw new Error('test fixture failed');
  return { ...registry.registry, treasuryByClan: { [clan]: 30, [rival]: 100 }, tasks: {},
    officers: {
      [officerA]: { generalId: officerA, clanId: clan, currentCastleId: castleA, status: 'idle', taskId: null },
      [officerB]: { generalId: officerB, clanId: clan, currentCastleId: castleB, status: 'idle', taskId: null },
    } };
}

describe('all-castle development command', () => {
  it('quotes separately and bounds gain at each castle cap, no mutation', () => {
    const s = fixture(), before = structuredClone(s);
    expect(previewCastleDevelopment(s, reqA, termsA)).toEqual({ ok: true, cost: 11, durationDays: 2, gain: 4 });
    expect(previewCastleDevelopment(s, reqB, termsB)).toEqual({ ok: true, cost: 17, durationDays: 2, gain: 5 });
    expect(s).toEqual(before);
  });

  it('starts two castle orders against one clan treasury; date-gates and completes each exactly once', () => {
    const s = fixture(), before = structuredClone(s);
    const a = startCastleDevelopment(s, { ...reqA, id: idA, today: start }, termsA);
    if (!a.ok) throw new Error(a.reason);
    expect(a.state.treasuryByClan[clan]).toBe(19);
    expect(a.state.officers[officerA]?.status).toBe('domestic_task');
    expect(a.state.castles[castleB]).toEqual(s.castles[castleB]);
    const b = startCastleDevelopment(a.state, { ...reqB, id: idB, today: start }, termsB);
    if (!b.ok) throw new Error(b.reason);
    expect(b.state.treasuryByClan[clan]).toBe(2); expect(b.state.treasuryByClan[rival]).toBe(100);
    expect(completeCastleDevelopment(b.state, idA, start)).toEqual({ ok: false, reason: 'not_due' });
    const ca = completeCastleDevelopment(b.state, idA, due);
    if (!ca.ok) throw new Error(ca.reason);
    expect(ca.state.castles[castleA]?.agriculture).toBe(12);
    expect(ca.state.castles[castleB]?.commerce).toBe(8);
    expect(ca.state.officers[officerA]?.taskId).toBeNull();
    expect(ca.state.officers[officerB]?.status).toBe('domestic_task');
    expect(completeCastleDevelopment(ca.state, idA, due)).toEqual({ ok: false, reason: 'invalid_task' });
    const cb = completeCastleDevelopment(ca.state, idB, due);
    if (!cb.ok) throw new Error(cb.reason);
    expect(cb.state.castles[castleB]?.commerce).toBe(13);
    expect(cb.state.treasuryByClan[clan]).toBe(2);
    expect(cb.state.tasks[idA]?.status).toBe('completed');
    expect(cb.state.tasks[idB]?.status).toBe('completed');
    expect(s).toEqual(before);
  });

  it('fails closed when rule is absent, wrong castle or wrong type, and checks clan and officer', () => {
    const s = fixture();
    expect(previewCastleDevelopment(s, reqA, undefined)).toEqual({ ok: false, reason: 'terms_unavailable' });
    expect(previewCastleDevelopment(s, reqA, termsB)).toEqual({ ok: false, reason: 'terms_unavailable' });
    expect(previewCastleDevelopment(s, { ...reqA, actorClanId: rival }, termsA)).toEqual({ ok: false, reason: 'not_owner' });
    expect(previewCastleDevelopment(s, { ...reqA, officerId: officerB }, termsA)).toEqual({ ok: false, reason: 'officer_unavailable' });
    expect(previewCastleDevelopment(s, reqA, { ...termsA, durationDays: NaN })).toEqual({ ok: false, reason: 'terms_unavailable' });
  });

  it('rechecks clan funds after another order and rejects duplicate IDs', () => {
    const s = fixture();
    const a = startCastleDevelopment(s, { ...reqA, id: idA, today: start }, { ...termsA, cost: 20 });
    if (!a.ok) throw new Error(a.reason);
    expect(startCastleDevelopment(a.state, { ...reqB, id: idB, today: start }, termsB)).toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(startCastleDevelopment(a.state, { ...reqB, id: idA, today: start }, termsB)).toEqual({ ok: false, reason: 'duplicate_task' });
    expect(a.state.treasuryByClan[clan]).toBe(10);
  });

  it('enforces the explicit slot limit and recomputes remaining capacity at completion', () => {
    const a = startCastleDevelopment(fixture(), { ...reqA, id: idA, today: start }, termsA);
    if (!a.ok) throw new Error(a.reason);
    const castle = a.state.castles[castleA], extra = a.state.officers[officerB];
    if (!castle || !extra) throw new Error('fixture missing');
    const s = { ...a.state, officers: { ...a.state.officers, [officerB]: { ...extra, currentCastleId: castleA } } };
    expect(previewCastleDevelopment(s, { ...reqA, officerId: officerB }, termsA)).toEqual({ ok: false, reason: 'busy' });
    const changed = { ...s, castles: { ...s.castles, [castleA]: { ...castle, agriculture: 11 } } };
    const completed = completeCastleDevelopment(changed, idA, due);
    if (!completed.ok) throw new Error(completed.reason);
    expect(completed.state.castles[castleA]?.agriculture).toBe(12);
    expect(completed.state.treasuryByClan[clan]).toBe(19);
    expect(completed.state.castles[castleA]?.activeTaskIds).toEqual([]);
    expect(previewCastleDevelopment(completed.state, reqA, termsA)).toEqual({ ok: false, reason: 'capacity' });
  });

  it('rejects ownership change or an invalid officer link at completion without guessing refund or cancellation', () => {
    const a = startCastleDevelopment(fixture(), { ...reqA, id: idA, today: start }, termsA);
    if (!a.ok) throw new Error(a.reason);
    const castle = a.state.castles[castleA], officer = a.state.officers[officerA];
    if (!castle || !officer) throw new Error('fixture missing');
    expect(completeCastleDevelopment({ ...a.state, castles: { ...a.state.castles, [castleA]: { ...castle, ownerClanId: rival } } }, idA, due))
      .toEqual({ ok: false, reason: 'not_owner' });
    expect(completeCastleDevelopment({ ...a.state, officers: { ...a.state.officers, [officerA]: { ...officer, taskId: null } } }, idA, due))
      .toEqual({ ok: false, reason: 'officer_unavailable' });
    expect(a.state.tasks[idA]?.status).toBe('active');
  });
});
