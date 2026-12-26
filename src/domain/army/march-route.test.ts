import { describe, expect, it } from 'vitest';

import { loadMapDefinition } from '../../infrastructure/data/load-map-definition';
import type { CastleId, RouteId } from '../types/ids';

import { marchPositionAt, planMarch, type RouteTravelTerm } from './march-route';

const map = loadMapDefinition();
const from = 'castle_kaizu' as CastleId;
const to = 'castle_fukashi' as CastleId;
const via = 'castle_katsurao' as CastleId;
const direct = 'route_kaizu_fukashi' as RouteId;
// All travel terms are synthetic. Official movement and supply values are absent.
const fixture = (): RouteTravelTerm[] => map.routes.map(r => ({
  routeId: r.id, durationTicks: r.id === direct ? 9 : 3,
}));

describe('map march planning', () => {
  it('uses shortest elapsed ticks instead of geometric distance and supports reverse travel', () => {
    const forward = planMarch(map, from, to, fixture());
    expect(forward.ok).toBe(true);
    if (!forward.ok) throw new Error('expected path');
    expect(forward.plan.legs.map(l => l.toCastleId)).toEqual([via, to]);
    expect(forward.plan.durationTicks).toBe(6);
    const reverse = planMarch(map, to, from, fixture());
    expect(reverse.ok).toBe(true);
    if (!reverse.ok) throw new Error('expected reverse path');
    expect(reverse.plan.legs.map(l => l.toCastleId)).toEqual([via, from]);
    expect(reverse.plan.durationTicks).toBe(6);
  });

  it('finds all connected pairs using only validated map routes', () => {
    for (const a of map.castles) for (const b of map.castles) {
      if (a.id === b.id) continue;
      const result = planMarch(map, a.id, b.id, fixture());
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('connected map expected');
      expect(result.plan.legs[0]?.fromCastleId).toBe(a.id);
      expect(result.plan.legs.at(-1)?.toCastleId).toBe(b.id);
      expect(result.plan.legs.reduce((sum, leg) => sum + leg.durationTicks, 0)).toBe(result.plan.durationTicks);
      expect(marchPositionAt(result.plan, result.plan.durationTicks)).toEqual({ kind: 'arrived', castleId: b.id });
    }
  });

  it('is deterministic even when equal time edges and input ordering change', () => {
    const all = map.routes.map(r => ({ routeId: r.id, durationTicks: 1 }));
    for (const a of map.castles) for (const b of map.castles) {
      expect(planMarch({ castles: [...map.castles].reverse(), routes: [...map.routes].reverse() }, a.id, b.id, [...all].reverse()))
        .toEqual(planMarch(map, a.id, b.id, all));
    }
  });

  it('requires explicit complete terms and rejects malformed or unknown terms', () => {
    const all = fixture();
    const first = all[0];
    if (!first) throw new Error('missing fixture');
    for (const value of [0, -1, 1.2, Infinity, NaN, Number.MAX_SAFE_INTEGER+1]) {
      expect(planMarch(map, from, to, [{ ...first, durationTicks: value }, ...all.slice(1)])).toEqual({ ok: false, reason: 'terms_unavailable' });
    }
    expect(planMarch(map, from, to, all.slice(1))).toEqual({ ok: false, reason: 'terms_unavailable' });
    expect(planMarch(map, from, to, [...all, first])).toEqual({ ok: false, reason: 'terms_unavailable' });
    expect(planMarch(map, from, to, [...all, {routeId:'route_unknown' as RouteId,durationTicks:1}])).toEqual({ ok:false,reason:'terms_unavailable' });
  });

  it('refuses unknown/same destinations and explicitly blocked travel', () => {
    expect(planMarch(map, from, from, fixture())).toEqual({ ok: false, reason: 'same_castle' });
    expect(planMarch(map, from, 'castle_unknown' as CastleId, fixture())).toEqual({ ok: false, reason: 'unknown_castle' });
    expect(planMarch(map, from, to, fixture().map(r => ({ ...r, durationTicks: null })))).toEqual({ ok: false, reason: 'unreachable' });
    const only = fixture().map(r => ({ ...r, durationTicks: r.routeId === direct ? 9 : null }));
    const result = planMarch(map, from, to, only);
    expect(result.ok && result.plan.durationTicks).toBe(9);
  });

  it('represents only one movement state at exact boundaries and rejects invalid progress', () => {
    const result = planMarch(map, from, to, fixture());
    if (!result.ok) throw new Error('expected path');
    const {plan} = result;
    expect(marchPositionAt(plan, 0)).toMatchObject({kind:'moving',leg:{fromCastleId:from,toCastleId:via},elapsedLegTicks:0,remainingTicks:6});
    expect(marchPositionAt(plan, 2)).toMatchObject({kind:'moving',elapsedLegTicks:2,remainingTicks:4});
    expect(marchPositionAt(plan, 3)).toMatchObject({kind:'moving',leg:{fromCastleId:via,toCastleId:to},elapsedLegTicks:0,remainingTicks:3});
    expect(marchPositionAt(plan, 6)).toEqual({kind:'arrived',castleId:to});
    expect(marchPositionAt(plan, 99)).toEqual({kind:'arrived',castleId:to});
    expect(marchPositionAt(plan, -1)).toBeNull();
    expect(marchPositionAt({...plan,durationTicks:7},0)).toBeNull();
    expect(marchPositionAt({...plan,legs:[...plan.legs].reverse()},0)).toBeNull();
  });

  it('does not accept an overflowing duration or mutate inputs', () => {
    const terms = fixture().map(r => ({ ...r, durationTicks: r.routeId === direct ? null : Number.MAX_SAFE_INTEGER }));
    const before = structuredClone(terms);
    expect(planMarch(map, from, to, terms)).toEqual({ok:false,reason:'duration_overflow'});
    expect(terms).toEqual(before);
  });
});
