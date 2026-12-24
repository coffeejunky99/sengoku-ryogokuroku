import { describe, expect, it } from "vitest";

import stage1Raw from "./assets/castle_stage_1.svg?raw";
import stage2Raw from "./assets/castle_stage_2.svg?raw";
import stage3Raw from "./assets/castle_stage_3.svg?raw";
import stage4Raw from "./assets/castle_stage_4.svg?raw";
import stage5Raw from "./assets/castle_stage_5.svg?raw";
import manifest from "./data/asset-manifest.json";
import overviewRaw from "./data/japan-overview.v9.json?raw";
import routesRaw from "./data/routes-historical.v8.json?raw";
import tileMapRaw from "./data/tile-map.v3.json?raw";

// Freeze guard for the 12/27 playtest candidate: the shipped terrain JSON,
// overview, route notes and castle-stage SVGs must match the recorded
// SHA-256 manifest. If an asset changes on purpose, update
// data/asset-manifest.json in the same commit so CJ can re-verify the
// integrated build against the same hashes.
const RAW_BY_PATH: Record<string, string> = {
  "src/map/data/tile-map.v3.json": tileMapRaw,
  "src/map/data/japan-overview.v9.json": overviewRaw,
  "src/map/data/routes-historical.v8.json": routesRaw,
  "src/map/assets/castle_stage_1.svg": stage1Raw,
  "src/map/assets/castle_stage_2.svg": stage2Raw,
  "src/map/assets/castle_stage_3.svg": stage3Raw,
  "src/map/assets/castle_stage_4.svg": stage4Raw,
  "src/map/assets/castle_stage_5.svg": stage5Raw,
};

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("AK map asset manifest (playtest freeze guard)", () => {
  it("covers exactly the terrain, overview, route notes and 5 castle stages", () => {
    const paths = manifest.assets.map((asset) => asset.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect([...paths].sort()).toEqual(Object.keys(RAW_BY_PATH).sort());
  });

  it.each(manifest.assets)("$path matches its recorded SHA-256 and size", async (asset) => {
    const raw = RAW_BY_PATH[asset.path];
    expect(raw).toBeDefined();
    if (raw === undefined) return;
    expect(new TextEncoder().encode(raw).length).toBe(asset.bytes);
    await expect(sha256Hex(raw)).resolves.toBe(asset.sha256);
  });
});
