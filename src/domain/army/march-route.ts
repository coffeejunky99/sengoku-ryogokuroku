import type { CastleId, RouteId } from '../types/ids';
import type { MapDefinition } from '../types/map-definition';

/** Resolved travel times and access from a trusted rule service.
 * null deliberately excludes a route; no absent route or estimated speed is used.
 * Ticks are simulation ticks, not renderer frames. */
export interface RouteTravelTerm {
  readonly routeId: RouteId;
  readonly durationTicks: number | null;
}
export interface MarchLeg {
  readonly routeId: RouteId;
  readonly fromCastleId: CastleId;
  readonly toCastleId: CastleId;
  readonly durationTicks: number;
}
export interface MarchPlan {
  readonly originCastleId: CastleId;
  readonly destinationCastleId: CastleId;
  readonly legs: readonly MarchLeg[];
  readonly durationTicks: number;
}
type PlanFailure = 'unknown_castle' | 'same_castle' | 'invalid_graph' | 'terms_unavailable' | 'unreachable' | 'duration_overflow';
export type MarchPlanResult = { readonly ok: true; readonly plan: MarchPlan } | { readonly ok: false; readonly reason: PlanFailure };
const fail = (reason: PlanFailure): MarchPlanResult => ({ ok: false, reason });
const positiveTicks = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

/** Shortest supplied travel time, not shortest visual distance. Equal-cost
 * paths are deterministic by stable castle/route IDs irrespective of input order.
 * No army, diplomacy, supply or map-owner mutation is performed here. */
export function planMarch(
  map: Pick<MapDefinition, 'castles' | 'routes'>,
  from: CastleId, to: CastleId, terms: readonly RouteTravelTerm[],
): MarchPlanResult {
  const graph = new Map<CastleId, MarchLeg[]>();
  for (const castle of map.castles) {
    if (graph.has(castle.id)) return fail('invalid_graph');
    graph.set(castle.id, []);
  }
  if (!graph.has(from) || !graph.has(to)) return fail('unknown_castle');
  if (from === to) return fail('same_castle');
  const durations = new Map<RouteId, number | null>();
  for (const term of terms) {
    if (durations.has(term.routeId) || (term.durationTicks !== null && !positiveTicks(term.durationTicks))) return fail('terms_unavailable');
    durations.set(term.routeId, term.durationTicks);
  }
  const routeIds = new Set<RouteId>();
  for (const route of map.routes) {
    const a = graph.get(route.fromCastleId), b = graph.get(route.toCastleId);
    if (!a || !b || a === b || routeIds.has(route.id)) return fail('invalid_graph');
    routeIds.add(route.id);
    const duration = durations.get(route.id);
    if (duration === undefined) return fail('terms_unavailable');
    if (duration === null) continue;
    a.push({ routeId: route.id, fromCastleId: route.fromCastleId, toCastleId: route.toCastleId, durationTicks: duration });
    b.push({ routeId: route.id, fromCastleId: route.toCastleId, toCastleId: route.fromCastleId, durationTicks: duration });
  }
  if (durations.size !== routeIds.size) return fail('terms_unavailable');

  // BigInt guarantees exactly comparable costs even for unrepresentable paths.
  const distance = new Map<CastleId, bigint>([[from, 0n]]);
  const parent = new Map<CastleId, MarchLeg>();
  const settled = new Set<CastleId>();
  const nodes = [...graph.keys()].sort();
  for (const edges of graph.values()) edges.sort((a, b) => a.routeId < b.routeId ? -1 : a.routeId > b.routeId ? 1 : 0);
  while (settled.size < nodes.length) {
    let nearest: CastleId | undefined;
    let shortest: bigint | undefined;
    for (const node of nodes) {
      const weight = distance.get(node);
      if (!settled.has(node) && weight !== undefined && (shortest === undefined || weight < shortest)) {
        nearest = node; shortest = weight;
      }
    }
    if (nearest === undefined || shortest === undefined) break;
    if (nearest === to) break;
    settled.add(nearest);
    for (const edge of graph.get(nearest) ?? []) {
      if (settled.has(edge.toCastleId)) continue;
      const candidate = shortest + BigInt(edge.durationTicks);
      const old = distance.get(edge.toCastleId);
      if (old === undefined || candidate < old) {
        distance.set(edge.toCastleId, candidate);
        parent.set(edge.toCastleId, edge);
      }
    }
  }
  const duration = distance.get(to);
  if (duration === undefined) return fail('unreachable');
  if (duration > BigInt(Number.MAX_SAFE_INTEGER)) return fail('duration_overflow');
  const legs: MarchLeg[] = [];
  let cursor = to;
  while (cursor !== from) {
    const leg = parent.get(cursor);
    if (!leg) return fail('invalid_graph');
    legs.push(leg); cursor = leg.fromCastleId;
  }
  return { ok: true, plan: { originCastleId: from, destinationCastleId: to, legs: legs.reverse(), durationTicks: Number(duration) } };
}

export type MarchPosition =
  | { readonly kind: 'moving'; readonly leg: MarchLeg; readonly elapsedLegTicks: number; readonly remainingTicks: number }
  | { readonly kind: 'arrived'; readonly castleId: CastleId };

/** Read-only movement position at an elapsed fixed simulation tick count.
 * Starts on the first leg, switches at exact leg boundaries, arrives once
 * duration is reached. Arrived is never simultaneously moving. No state change. */
export function marchPositionAt(plan: MarchPlan, elapsedTicks: number): MarchPosition | null {
  if (!Number.isSafeInteger(elapsedTicks) || elapsedTicks < 0 || !positiveTicks(plan.durationTicks) || plan.legs.length === 0) return null;
  let cursor = plan.originCastleId;
  let total = 0;
  let active: MarchPosition | null = null;
  const visited = new Set<CastleId>([cursor]);
  for (const leg of plan.legs) {
    if (leg.fromCastleId !== cursor || visited.has(leg.toCastleId) || !positiveTicks(leg.durationTicks)) return null;
    const end = total + leg.durationTicks;
    if (!Number.isSafeInteger(end)) return null;
    if (active === null && elapsedTicks < end) {
      active = { kind: 'moving', leg: { ...leg }, elapsedLegTicks: elapsedTicks - total, remainingTicks: plan.durationTicks - elapsedTicks };
    }
    total = end; cursor = leg.toCastleId; visited.add(cursor);
  }
  if (cursor !== plan.destinationCastleId || total !== plan.durationTicks) return null;
  return active ?? { kind: 'arrived', castleId: cursor };
}
