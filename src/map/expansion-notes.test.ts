import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import { planStage1Expansion, type MapProjection } from "./expansion";
import {
  KAMON_UPDATES_20261227,
  KAMON_UPDATES_20261228,
  KAMON_UPDATES_20261229,
  notesCastlePlans,
} from "./expansion-notes";
import { stage1Readiness } from "./expansion-readiness";
import type { TileMapData } from "./tile-map";

const castles = (castlesJson as CastleDataset).castles;
const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const plan = planStage1Expansion(castles, tileMap, tileMap.projection);
const plans = notesCastlePlans(tileMap, plan, stage1Readiness(plan));
const byName = new Map(plans.map((p) => [p.name, p]));

describe("ready-with-notes castle placement/road plans", () => {
  it("covers exactly the six ready-with-notes castles with land placement", () => {
    expect(plans.map((p) => p.name).sort()).toEqual(
      ["会津若松城", "江戸城", "唐沢山城", "土浦城", "岩槻城", "高遠城"].sort(),
    );
    for (const p of plans) {
      expect([".", "F", "M"], p.name).toContain(p.placementTerrain);
      expect(p.toCurrent, p.name).toHaveLength(2);
      expect(p.roadSpur, p.name).not.toBeNull();
    }
  });

  it("moves river-projected Edo/Takato to a neighbouring land tile only", () => {
    for (const name of ["江戸城", "高遠城"]) {
      const p = byName.get(name);
      expect(p?.projectedTerrain, name).toBe("R");
      expect(p?.placementOffsetTiles, name).toBeGreaterThan(0);
      expect(p?.placementOffsetTiles, name).toBeLessThanOrEqual(Math.SQRT2);
    }
    for (const name of ["会津若松城", "唐沢山城", "土浦城", "岩槻城"]) {
      expect(byName.get(name)?.placementOffsetTiles, name).toBe(0);
    }
  });

  it("flags the map-edge castles (Tsuchiura east, Aizu north)", () => {
    expect(byName.get("土浦城")?.edgeDistanceTiles).toBe(1);
    expect(byName.get("会津若松城")?.edgeDistanceTiles).toBe(4);
    expect(byName.get("会津若松城")?.eraName).toBe("黒川城");
  });

  it("never crosses sea/lake or a third castle tile", () => {
    const castleTiles = new Set<string>();
    for (const c of tileMap.castles) {
      if (c.tile) castleTiles.add(`${String(c.tile.x)},${String(c.tile.y)}`);
    }
    for (const p of plans) {
      castleTiles.add(`${String(p.placementTile.x)},${String(p.placementTile.y)}`);
    }
    for (const p of plans) {
      const links = [...p.toCurrent, ...(p.toPeer ? [p.toPeer] : []), ...(p.roadSpur ? [p.roadSpur] : [])];
      for (const link of links) {
        for (const t of link.pathTiles) {
          expect(["S", "L"], `${p.name}->${link.targetName}`).not.toContain(
            tileMap.terrainRows[t.y]?.[t.x],
          );
          const isEndpoint =
            (t.x === p.placementTile.x && t.y === p.placementTile.y) ||
            (t.x === link.targetTile.x && t.y === link.targetTile.y);
          if (!isEndpoint) {
            expect(castleTiles.has(`${String(t.x)},${String(t.y)}`), `${p.name}->${link.targetName}`).toBe(false);
          }
        }
        for (let i = 1; i < link.pathTiles.length; i++) {
          const a = link.pathTiles[i - 1];
          const b = link.pathTiles[i];
          if (a && b) {
            expect(Math.abs(b.x - a.x)).toBeLessThanOrEqual(1);
            expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it("records the kamon re-check: Ashina/Sano confirmed, Sugaya still null", () => {
    expect(byName.get("会津若松城")?.kamon).toBe("丸に三引両");
    expect(byName.get("唐沢山城")?.kamon).toBe("三つ巴");
    expect(byName.get("土浦城")?.kamon).toBeNull();
    expect(KAMON_UPDATES_20261227).toHaveLength(3);
    for (const k of KAMON_UPDATES_20261227) {
      expect(k.sourceUrl.startsWith("http")).toBe(true);
      expect(k.note.length).toBeGreaterThan(0);
    }
  });

  it("records the 2026-12-28 kamon checks without guessing Sugaya/Oi", () => {
    const byCastle = new Map(KAMON_UPDATES_20261228.map((k) => [k.castleId, k]));
    expect(KAMON_UPDATES_20261228).toHaveLength(4);
    expect(byCastle.get("nihonmatsu-jo")?.kamon).toBe("足利二つ引");
    expect(byCastle.get("mito-jo")?.kamon).toBe("左三つ巴");
    expect(byCastle.get("tsuchiura-jo")?.kamon).toBeNull();
    expect(byCastle.get("komoro-jo")?.kamon).toBeNull();
    for (const k of KAMON_UPDATES_20261228) {
      expect(k.sourceUrl.startsWith("http")).toBe(true);
      expect(k.note.length).toBeGreaterThan(0);
      // Every referenced castle exists in the nationwide dataset.
      expect(castles.some((c) => c.id === k.castleId)).toBe(true);
    }
  });

  it("records 2026-12-29: Sugaya confirmed, Oi still null (MAP-111)", () => {
    const byCastle = new Map(KAMON_UPDATES_20261229.map((k) => [k.castleId, k]));
    expect(KAMON_UPDATES_20261229).toHaveLength(2);
    expect(byCastle.get("tsuchiura-jo")?.kamon).toBe("亀甲の内に桔梗");
    expect(byCastle.get("tsuchiura-jo")?.sourceUrl).toContain("city.tsuchiura.lg.jp");
    expect(byCastle.get("komoro-jo")?.kamon).toBeNull();
    for (const k of KAMON_UPDATES_20261229)
      expect(castles.some((c) => c.id === k.castleId)).toBe(true);
  });

  it("is deterministic", () => {
    const again = notesCastlePlans(tileMap, plan, stage1Readiness(plan));
    expect(JSON.stringify(again)).toBe(JSON.stringify(plans));
  });
});
