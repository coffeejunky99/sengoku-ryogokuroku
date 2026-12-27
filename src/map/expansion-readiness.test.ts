import { describe, expect, it } from "vitest";

import type { CastleDataset } from "./castles";
import castlesJson from "./data/castles-japan.json";
import tileMapJson from "./data/tile-map.v3.json";
import { planStage1Expansion, type MapProjection } from "./expansion";
import {
  readinessByTier,
  STAGE1_ERA_VERIFICATIONS,
  stage1Readiness,
} from "./expansion-readiness";
import type { TileMapData } from "./tile-map";

const castles = (castlesJson as CastleDataset).castles;
const tileMap = tileMapJson as unknown as TileMapData & { projection: MapProjection };
const plan = planStage1Expansion(castles, tileMap, tileMap.projection);
const readiness = stage1Readiness(plan);
const tiers = readinessByTier(readiness);

describe("stage-1 expansion readiness (era/lord verification)", () => {
  it("covers exactly the 16 new stage-1 candidates", () => {
    const freshIds = plan.filter((c) => !c.existing).map((c) => c.castleId).sort();
    expect(STAGE1_ERA_VERIFICATIONS.map((v) => v.castleId).sort()).toEqual(freshIds);
    expect(readiness).toHaveLength(16);
  });

  it("excludes castles built after the 1550s-1570s window", () => {
    expect(tiers.excluded.sort()).toEqual(["上田城", "甲府城", "高島城"].sort());
    for (const r of readiness.filter((x) => x.tier === "excluded")) {
      expect(r.verification.eraLordHouse).toBeNull();
    }
  });

  it("holds Sakura and Sunpu for a CJ rename/relocation decision", () => {
    expect(tiers["needs-decision"].sort()).toEqual(["佐倉城", "駿府城"].sort());
    const sakura = readiness.find((r) => r.verification.name === "佐倉城");
    expect(sakura?.verification.eraName).toBe("本佐倉城");
    const sunpu = readiness.find((r) => r.verification.name === "駿府城");
    expect(sunpu?.verification.eraName).toBe("今川館");
  });

  it("marks era-fitting, kamon-confirmed, cleanly placed castles ready", () => {
    expect(tiers.ready.sort()).toEqual(
      ["川越城", "宇都宮城", "結城城", "忍城", "小諸城"].sort(),
    );
  });

  it("keeps caveated castles in ready-with-notes, kamon never guessed", () => {
    expect(tiers["ready-with-notes"].sort()).toEqual(
      ["会津若松城", "江戸城", "唐沢山城", "土浦城", "岩槻城", "高遠城"].sort(),
    );
    // Unconfirmed kamon stays null: Ashina, Sano and Sugaya houses.
    for (const name of ["会津若松城", "唐沢山城", "土浦城"]) {
      const r = readiness.find((x) => x.verification.name === name);
      expect(r?.verification.eraKamon, name).toBeNull();
      expect(r?.verification.notes.length, name).toBeGreaterThan(0);
    }
    // River/edge placement issues surface from the plan join.
    const edo = readiness.find((r) => r.verification.name === "江戸城");
    expect(edo?.placementIssues).toContain("on-river");
    const tsuchiura = readiness.find((r) => r.verification.name === "土浦城");
    expect(tsuchiura?.placementIssues).toContain("near-edge");
  });

  it("records an era lord and a source for every non-excluded castle", () => {
    for (const v of STAGE1_ERA_VERIFICATIONS) {
      expect(v.sourceUrl.startsWith("http"), v.name).toBe(true);
      if (v.verdict !== "era-incompatible") {
        expect(v.eraLordHouse, v.name).not.toBeNull();
      }
    }
    // Era lords differ from the dataset's Edo-period factions where noted.
    const byName = new Map(STAGE1_ERA_VERIFICATIONS.map((v) => [v.name, v]));
    expect(byName.get("高遠城")?.eraLordHouse).toBe("武田氏");
    expect(byName.get("小諸城")?.eraLordHouse).toBe("武田氏");
    expect(byName.get("土浦城")?.eraLordHouse).toBe("菅谷氏");
    expect(byName.get("会津若松城")?.eraName).toBe("黒川城");
  });
});
