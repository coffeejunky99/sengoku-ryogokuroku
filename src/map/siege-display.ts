// Siege / battle display geometry for the map (AK map lead, 2026-12-27).
//
// CJ's synthetic assault slice (declare war -> march -> repeated assault ->
// castle falls -> occupied-castle domestic orders) landed 2026-12-27
// 03:15-04:15, with the occupied castle's flag/name updating on the map.
// What the map still cannot show is the battle itself: that a castle is
// under siege, from which side the attacker came, and how the two forces
// compare. This module is that display groundwork, as pure functions:
//
//   - approachAngle: direction from the target castle toward the
//     attacker's approach point (e.g. the last march-path position CJ
//     already computes), so the siege ring opens toward the attacker.
//   - siegeRingSegments: dashed arc segments around the castle at a
//     radius outside the selection ring, covering an encirclement
//     fraction 0..1 supplied by CJ. Fraction 0 draws nothing, 1 is a
//     full dashed ring; coverage grows symmetrically from the approach
//     side, so a partial siege reads as closing in around the castle.
//   - battleMarkerPositions: attacker marker just outside the ring on
//     the approach side, defender marker on the castle itself.
//   - strengthSegments: attacker/defender share of a fixed segment bar
//     (e.g. 10 blocks), proportional to the troop counts CJ supplies.
//   - siegePulseScale: deterministic breathing scale for the ring from a
//     phase fraction 0..1 (CJ's clock supplies the phase; no timers here).
//
// Display geometry only: it decides nothing about assault damage, siege
// duration, surrender, supply or who wins. Those stay with CJ's rules;
// counts and fractions in, positions out. Nothing in the runtime imports
// this yet and the frozen v16 build is untouched.
import { SELECTION_RING_RADIUS, type CastleView } from "./tile-map";

/** Siege ring radius in logical px: outside the selection ring (44) so a
 *  selected castle under siege shows both rings without overlap. */
export const SIEGE_RING_RADIUS = SELECTION_RING_RADIUS + 16;

/** Dashed ring: each dash spans this many radians, then a gap. */
export const SIEGE_DASH_SPAN = Math.PI / 9;
export const SIEGE_GAP_SPAN = Math.PI / 18;

export interface SiegeSegment {
  /** Arc start/end angles in radians, start < end, measured from +x axis. */
  startAngle: number;
  endAngle: number;
  /** Segment endpoints in logical px, for renderers that draw polylines. */
  start: { x: number; y: number };
  end: { x: number; y: number };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/**
 * Angle from the target castle toward the attacker's approach point.
 * Returns null when the points coincide (no approach side to show).
 */
export function approachAngle(
  castle: Pick<CastleView, "position">,
  approach: { x: number; y: number },
): number | null {
  const dx = approach.x - castle.position.x;
  const dy = approach.y - castle.position.y;
  if (dx === 0 && dy === 0) return null;
  return Math.atan2(dy, dx);
}

/**
 * Dashed siege-ring segments covering `encirclement` (0..1) of the full
 * circle, growing symmetrically both ways from `approach` angle (default
 * north, -PI/2). Segments never overlap and stay within the covered arc;
 * the covered arc length is encirclement * 2PI before dash gaps.
 */
export function siegeRingSegments(
  castle: Pick<CastleView, "position">,
  encirclement: number,
  approach: number | null = null,
  radius: number = SIEGE_RING_RADIUS,
): SiegeSegment[] {
  const frac = clamp01(encirclement);
  if (frac === 0 || !(radius > 0)) return [];
  const centre = approach ?? -Math.PI / 2;
  const half = frac * Math.PI;
  const arcStart = centre - half;
  const arcEnd = centre + half;
  const step = SIEGE_DASH_SPAN + SIEGE_GAP_SPAN;
  const segments: SiegeSegment[] = [];
  for (let s = arcStart; s < arcEnd; s += step) {
    const e = Math.min(s + SIEGE_DASH_SPAN, arcEnd);
    if (e - s <= 1e-9) continue;
    segments.push({
      startAngle: s,
      endAngle: e,
      start: {
        x: castle.position.x + radius * Math.cos(s),
        y: castle.position.y + radius * Math.sin(s),
      },
      end: {
        x: castle.position.x + radius * Math.cos(e),
        y: castle.position.y + radius * Math.sin(e),
      },
    });
  }
  return segments;
}

/**
 * Attacker marker sits outside the siege ring on the approach side (so it
 * never covers the castle icon or its label at the castle), defender
 * marker on the castle. With no approach side, the attacker marker goes
 * north of the castle.
 */
export function battleMarkerPositions(
  castle: Pick<CastleView, "position">,
  approach: number | null = null,
  ringRadius: number = SIEGE_RING_RADIUS,
): { attacker: { x: number; y: number }; defender: { x: number; y: number } } {
  const angle = approach ?? -Math.PI / 2;
  const dist = ringRadius + 18;
  return {
    attacker: {
      x: castle.position.x + dist * Math.cos(angle),
      y: castle.position.y + dist * Math.sin(angle),
    },
    defender: { x: castle.position.x, y: castle.position.y },
  };
}

/**
 * Split a fixed segment bar between attacker and defender in proportion
 * to troop counts. Both counts zero (or invalid) splits evenly; a side
 * with troops always gets at least one segment while the other side also
 * has troops, so a lopsided battle still shows both forces.
 */
export function strengthSegments(
  attackerTroops: number,
  defenderTroops: number,
  totalSegments = 10,
): { attacker: number; defender: number } {
  const total = Math.max(1, Math.floor(totalSegments) || 1);
  const a = Math.max(0, Number.isFinite(attackerTroops) ? attackerTroops : 0);
  const d = Math.max(0, Number.isFinite(defenderTroops) ? defenderTroops : 0);
  if (a === 0 && d === 0) {
    const attacker = Math.floor(total / 2);
    return { attacker, defender: total - attacker };
  }
  if (a === 0) return { attacker: 0, defender: total };
  if (d === 0) return { attacker: total, defender: 0 };
  let attacker = Math.round((a / (a + d)) * total);
  attacker = Math.min(total - 1, Math.max(1, attacker));
  return { attacker, defender: total - attacker };
}

/**
 * Breathing scale for the siege ring from a phase fraction 0..1.
 * Deterministic and periodic: phase 0 and 1 give the same scale, and the
 * scale stays within [1, 1.08] so the ring never swallows the castle icon.
 */
export function siegePulseScale(phase: number): number {
  const p = clamp01(phase);
  return 1 + 0.04 * (1 - Math.cos(p * 2 * Math.PI));
}
