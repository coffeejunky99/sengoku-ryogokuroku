#!/usr/bin/env python3
"""Generate / verify terrain N (data/tile-map-n.v1.json), MAP-149.

Terrain N extends terrain M (405x272) south 32 tiles to 405x304 at
the same tile scale, per the MAP-148 Satsuma/Hyuga/Osumi spec.
Terrain M rows are embedded verbatim at offset (0, 0); only the
new southern strip is classified, with exactly the terrain-B..L
pipeline and thresholds (see generate_terrain_b.py):

  GSI DEM10B PNG z=10 (x=880-912, y=395-419; 404 = all-NA):
    NA rate > 50% -> W; relief (p99-p1) >= 500 m or p90 >= 1800 m -> M;
    relief >= 200 m, or mean >= 300 m and relief >= 120 m -> F;
    otherwise '.'.
  W connected (4-neighbour) to the border or an existing 'S' -> S,
  other W -> L.
  Rivers: GSI experimental_bvmap z=7 "river" lines sampled every
  0.0015 degrees. Lakes: z=10 "waterarea" at >=50% tile coverage
  (8x8 subpoints) in 4-neighbour clusters of >=2. Sea tiles and the
  ten Satsuma/Hyuga/Osumi candidate tiles are never overwritten
  (Matsuo/Sadowara/Miyakonojo/Kiyoshiki/Okuchi lie in embedded
  terrain M; Obi/Shibushi/Kouyama/Uchi/Chiran in the new strip).

Usage:
  python3 generate_terrain_n.py --dem-cache DIR --bvmap-cache DIR [--fetch]
      Verify: regenerate and compare rows/counts/manifests with the
      committed JSON; exit 0 only on exact match.
  ... --write
      Create/rewrite tile-map-n.v1.json (manifests recorded from the
      cache actually used). Refuses to overwrite when an existing
      committed manifest disagrees with the cache.

Cache layout as generate_terrain_b.py. Dependencies: numpy, Pillow.
Sources/licenses are recorded in the data file ("sources").
Nothing in the runtime imports this file; frozen v16 unchanged.
"""

import argparse
import collections
import hashlib
import io
import json
import math
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_terrain_b import load_tile, mvt_layer_paths  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_B = os.path.join(HERE, "..", "data", "tile-map-m.v1.json")
DATA_C = os.path.join(HERE, "..", "data", "tile-map-n.v1.json")

COLS, ROWS, PAD_WEST, PAD_SOUTH = 405, 304, 0, 32
BASE_COLS, BASE_ROWS = 405, 272
DEM_X, DEM_Y = range(880, 913), range(395, 420)  # z=10
RIVER_Z, RIVER_X, RIVER_Y = 7, range(110, 115), range(49, 53)
# MAP-148 Satsuma/Hyuga/Osumi candidates (extended-grid
# tiles); protected from water.
CANDIDATES = [
    ("松尾城", 77, 231), ("佐土原城", 70, 255), ("飫肥城", 67, 273),
    ("都之城", 56, 269), ("志布志城", 58, 279), ("高山城", 53, 287),
    ("内城", 39, 274), ("清色城", 34, 265), ("知覧城", 35, 284),
    ("大口城", 41, 254),
]
PROJECTION = {"type": "equirectangular", "lon0": 129.45,
              "lon1": 140.840625, "lat0": 30.929310344827595,
              "lat1": 37.87413793103448}


def is_new(x, y):
    return not (PAD_WEST <= x < PAD_WEST + BASE_COLS and 0 <= y < BASE_ROWS)


def build_elevation(dem_cache, fetch):
    elev = np.full((len(DEM_Y) * 256, len(DEM_X) * 256), np.nan, dtype=np.float32)
    manifest = []
    for ty in DEM_Y:
        for tx in DEM_X:
            data = load_tile(
                dem_cache, f"10_{tx}_{ty}.png",
                f"https://cyberjapandata.gsi.go.jp/xyz/dem_png/10/{tx}/{ty}.png",
                fetch)
            if not data:
                manifest.append({"x": tx, "y": ty, "status": 404,
                                 "bytes": 0, "sha256": None})
                continue
            manifest.append({"x": tx, "y": ty, "status": 200,
                             "bytes": len(data),
                             "sha256": hashlib.sha256(data).hexdigest()})
            im = np.asarray(Image.open(io.BytesIO(data)).convert("RGB")).astype(np.int64)
            x = im[:, :, 0] * 65536 + im[:, :, 1] * 256 + im[:, :, 2]
            h = np.where(x < 2**23, x * 0.01,
                         np.where(x == 2**23, np.nan, (x - 2**24) * 0.01))
            elev[(ty - 395) * 256:(ty - 394) * 256,
                 (tx - 880) * 256:(tx - 879) * 256] = h
    return elev, manifest


def make_classifier(elev):
    def px(lon):
        return (lon + 180) / 360 * 262144 - 880 * 256

    def py(lat):
        r = math.radians(lat)
        return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 262144 - 395 * 256

    def classify(lon0, lon1, lat0, lat1):
        x0, x1 = int(math.floor(px(lon0))), int(math.ceil(px(lon1)))
        y0, y1 = int(math.floor(py(lat1))), int(math.ceil(py(lat0)))
        sub = elev[max(y0, 0):y1, max(x0, 0):x1]
        valid = sub[np.isfinite(sub)]
        if sub.size == 0 or valid.size == 0 or 1 - valid.size / sub.size > 0.5:
            return "W"
        relief = float(np.percentile(valid, 99) - np.percentile(valid, 1))
        p90 = float(np.percentile(valid, 90))
        mean = float(valid.mean())
        if relief >= 500 or p90 >= 1800:
            return "M"
        if relief >= 200 or (mean >= 300 and relief >= 120):
            return "F"
        return "."

    return classify


def generate_base_rows(b, classify):
    dlon = (PROJECTION["lon1"] - PROJECTION["lon0"]) / COLS
    dlat = (PROJECTION["lat1"] - PROJECTION["lat0"]) / ROWS
    grid = []
    for gy in range(ROWS):
        row = ""
        for gx in range(COLS):
            if not is_new(gx, gy):
                row += b["terrainRows"][gy][gx - PAD_WEST]
            else:
                row += classify(
                    PROJECTION["lon0"] + gx * dlon,
                    PROJECTION["lon0"] + (gx + 1) * dlon,
                    PROJECTION["lat1"] - (gy + 1) * dlat,
                    PROJECTION["lat1"] - gy * dlat)
        grid.append(row)
    sea, queue = set(), deque()
    for gy in range(ROWS):
        for gx in range(COLS):
            if grid[gy][gx] == "W" and (
                    gx in (0, COLS - 1) or gy in (0, ROWS - 1)
                    or any(0 <= gx + dx < COLS and 0 <= gy + dy < ROWS
                           and grid[gy + dy][gx + dx] == "S"
                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))):
                queue.append((gx, gy))
    while queue:
        gx, gy = queue.popleft()
        if (gx, gy) in sea or grid[gy][gx] != "W":
            continue
        sea.add((gx, gy))
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= gx + dx < COLS and 0 <= gy + dy < ROWS:
                queue.append((gx + dx, gy + dy))
    return ["".join(("S" if (gx, gy) in sea else "L") if grid[gy][gx] == "W"
                    else grid[gy][gx] for gx in range(COLS)) for gy in range(ROWS)]


def apply_water(base_rows, bvmap_cache, fetch):
    rows = [list(r) for r in base_rows]
    lon0, lat1 = PROJECTION["lon0"], PROJECTION["lat1"]
    dlon = (PROJECTION["lon1"] - lon0) / COLS
    dlat = (lat1 - PROJECTION["lat0"]) / ROWS
    targets = {(x, y) for _n, x, y in CANDIDATES}
    river_manifest, lake_manifest = [], []

    def to_lonlat(z, tx, ty, extent, px_, py_):
        n = 2**z
        gx, gy = (tx + px_ / extent) / n, (ty + py_ / extent) / n
        return gx * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * gy))))

    river_tiles = set()
    for tx in RIVER_X:
        for ty in RIVER_Y:
            data = load_tile(
                bvmap_cache, f"{RIVER_Z}_{tx}_{ty}.pbf",
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/{RIVER_Z}/{tx}/{ty}.pbf",
                fetch)
            river_manifest.append(
                {"z": RIVER_Z, "x": tx, "y": ty,
                 "status": 200 if data else 404,
                 "bytes": len(data) if data else 0,
                 "sha256": hashlib.sha256(data).hexdigest() if data else None})
            if not data:
                continue
            extent, features = mvt_layer_paths(data, "river")
            for paths in features:
                for path in paths:
                    line = [to_lonlat(RIVER_Z, tx, ty, extent, px_, py_) for px_, py_ in path]
                    for (x1, y1), (x2, y2) in zip(line, line[1:]):
                        steps = max(1, int(max(abs(x2 - x1), abs(y2 - y1)) / 0.0015))
                        for s in range(steps + 1):
                            lon = x1 + (x2 - x1) * s / steps
                            lat = y1 + (y2 - y1) * s / steps
                            x, y = int((lon - lon0) / dlon), int((lat1 - lat) / dlat)
                            if 0 <= x < COLS and 0 <= y < ROWS and is_new(x, y):
                                river_tiles.add((x, y))

    polys = []
    for ty in DEM_Y:
        for tx in DEM_X:
            data = load_tile(
                bvmap_cache, f"10_{tx}_{ty}.pbf",
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/10/{tx}/{ty}.pbf",
                fetch)
            lake_manifest.append(
                {"z": 10, "x": tx, "y": ty,
                 "status": 200 if data else 404,
                 "bytes": len(data) if data else 0,
                 "sha256": hashlib.sha256(data).hexdigest() if data else None})
            if not data:
                continue
            extent, features = mvt_layer_paths(data, "waterarea")
            for paths in features:
                polys.append([[to_lonlat(10, tx, ty, extent, px_, py_)
                               for px_, py_ in path] for path in paths])
    n = 8
    sub = [[0] * (COLS * n) for _ in range(ROWS * n)]
    for rings in polys:
        edges = [(x1, y1, x2, y2) for ring in rings
                 for (x1, y1), (x2, y2) in zip(ring, ring[1:]) if y1 != y2]
        if not edges:
            continue
        ymin = min(min(e[1], e[3]) for e in edges)
        ymax = max(max(e[1], e[3]) for e in edges)
        for j in range(max(0, int((lat1 - ymax) / dlat * n)),
                       min(ROWS * n - 1, int((lat1 - ymin) / dlat * n)) + 1):
            lat = lat1 - (j + 0.5) / n * dlat
            xs = sorted(x1 + (lat - y1) * (x2 - x1) / (y2 - y1)
                        for x1, y1, x2, y2 in edges if (y1 > lat) != (y2 > lat))
            for a, bx in zip(xs[0::2], xs[1::2]):
                for i in range(max(0, int((a - lon0) / dlon * n)),
                               min(COLS * n - 1, int((bx - lon0) / dlon * n)) + 1):
                    if a <= lon0 + (i + 0.5) / n * dlon < bx:
                        sub[j][i] = 1
    cand = set()
    for y in range(ROWS):
        for x in range(COLS):
            if is_new(x, y) and rows[y][x] != "S":
                hit = sum(sub[y * n + j][x * n + i] for j in range(n) for i in range(n))
                if hit / (n * n) >= 0.5:
                    cand.add((x, y))
    lake_tiles, seen = set(), set()
    for t in cand:
        if t in seen:
            continue
        stack, comp = [t], []
        while stack:
            c = stack.pop()
            if c in seen:
                continue
            seen.add(c)
            comp.append(c)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (c[0] + dx, c[1] + dy) in cand:
                    stack.append((c[0] + dx, c[1] + dy))
        if len(comp) >= 2:
            lake_tiles.update(comp)

    applied_lake = sorted(t for t in lake_tiles if t not in targets)
    for x, y in applied_lake:
        rows[y][x] = "L"
    applied_river = sorted(t for t in river_tiles
                           if rows[t[1]][t[0]] not in "SL" and t not in targets)
    for x, y in applied_river:
        rows[y][x] = "R"
    return (["".join(r) for r in rows], len(applied_river),
            len(applied_lake), len(river_tiles), river_manifest, lake_manifest)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dem-cache", required=True)
    parser.add_argument("--bvmap-cache", required=True)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()

    with open(DATA_B, encoding="utf-8") as fh:
        b = json.load(fh)
    elev, dem_manifest = build_elevation(args.dem_cache, args.fetch)
    base_rows = generate_base_rows(b, make_classifier(elev))
    rows, river_applied, lake_applied, river_raw, river_manifest, lake_manifest = \
        apply_water(base_rows, args.bvmap_cache, args.fetch)
    padding = collections.Counter(
        rows[y][x] for y in range(ROWS) for x in range(COLS) if is_new(x, y))
    cand_codes = {name: rows[y][x] for name, x, y in CANDIDATES}
    print(f"paddingCounts={dict(sorted(padding.items()))} "
          f"riverApplied={river_applied} lakeApplied={lake_applied} riverRaw={river_raw}")
    print(f"candidateTiles={cand_codes}")
    print(f"demTiles200={sum(1 for e in dem_manifest if e['status'] == 200)}/"
          f"{len(dem_manifest)}")

    existing = None
    if os.path.exists(DATA_C):
        with open(DATA_C, encoding="utf-8") as fh:
            existing = json.load(fh)

    if args.write:
        if existing is not None and (
                existing["demTiles"] != dem_manifest
                or existing["water"]["bvmapRiverTiles"] != river_manifest
                or existing["water"]["bvmapLakeTiles"] != lake_manifest):
            print("MISMATCH: committed manifests disagree with cache; not written")
            return 1
        c = {
            "schemaVersion": 1,
            "status": "prototype-terrain-n-gsi-elevation-water",
            "note": ("MAP-148薩摩・日向・大隅拡張仕様（南32、405x304）を受けAKが生成。"
                     "地形M 405x272はtile-map-m.v1.jsonを無変更で埋め込み、"
                     "新規南側ストリップのみ地形B〜Mと同一分類・閾値で生成。河川・湖も同一手法。"
                     "候補10城の陸水はcandidateTileCodes参照（飫肥・志布志・高山・内城・知覧が新規範囲、他5城は埋め込み済み地形Mの値）。"
                     "ランタイム未接続・固定v16不変・正式採用はCJ判断。"),
            "columns": COLS, "rows": ROWS,
            "padNorth": 0, "padEast": 0, "padWest": PAD_WEST, "padSouth": PAD_SOUTH,
            "projection": PROJECTION,
            "terrainCodes": [".", "M", "F", "R", "L", "S"],
            "terrainRows": rows,
            "targetCastles": [{"name": n, "tile": {"x": x, "y": y}}
                              for n, x, y in CANDIDATES],
            "candidateTileCodes": cand_codes,
            "classification": b["classification"],
            "paddingCounts": dict(sorted(padding.items())),
            "sources": [
                {"kind": "elevation",
                 "ref": ("国土地理院 地理院タイル 標高タイル（基盤地図情報数値標高モデル "
                         "DEM10B PNG, z=10） https://cyberjapandata.gsi.go.jp/xyz/dem_png/10/{x}/{y}.png "
                         "x=880-912,y=395-419 の825枚を2026-12-30〜2027-01-02に取得しAKが編集・加工して分類"
                         "（404は全NA扱い、demTiles参照）"),
                 "license": "出典の記載のみで利用可能（地理院タイル一覧 区分2）"},
                {"kind": "existing-terrain",
                 "ref": "src/map/data/tile-map-m.v1.jsonを無変更で埋め込み（出典は同ファイルsources参照）"},
                {"kind": "rivers-lakes",
                 "ref": ("国土地理院 ベクトルタイル提供実験 experimental_bvmap（z=7 river / "
                         "z=10 waterarea）https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/{z}/{x}/{y}.pbf "
                         "を2026-12-30〜2027-01-02に取得しAKが編集・加工してタイル化（water参照）"),
                 "license": "国土地理院コンテンツ利用規約（出典の記載で利用可能）。実験提供であり基本測量成果ではない"},
            ],
            "demTiles": dem_manifest,
            "generatedAtJst": "2027-01-02 06:45枠",
            "water": {
                "rivers": "地形B/Cと同一（z=7 river、0.0015度刻み、海・湖・候補10城タイルは上書きしない）",
                "lakes": "地形B/Cと同一（z=10 waterarea、被覆率50%以上かつクラスタ2タイル以上）",
                "riverTilesApplied": river_applied,
                "lakeTilesApplied": lake_applied,
                "riverTilesRaw": river_raw,
                "bvmapRiverTiles": river_manifest,
                "bvmapLakeTiles": lake_manifest,
            },
        }
        with open(DATA_C, "w", encoding="utf-8") as fh:
            json.dump(c, fh, ensure_ascii=False, indent=1)
        print(f"written {DATA_C}")
        return 0

    if existing is None:
        print("MISMATCH: tile-map-n.v1.json does not exist (use --write)")
        return 1
    problems = []
    if rows != existing["terrainRows"]:
        diff = [(x, y) for y in range(ROWS) for x in range(COLS)
                if rows[y][x] != existing["terrainRows"][y][x]]
        problems.append(f"terrainRows differ in {len(diff)} tiles, first: {diff[:10]}")
    if dict(sorted(padding.items())) != existing["paddingCounts"]:
        problems.append("paddingCounts mismatch")
    if river_applied != existing["water"]["riverTilesApplied"]:
        problems.append("riverTilesApplied mismatch")
    if lake_applied != existing["water"]["lakeTilesApplied"]:
        problems.append("lakeTilesApplied mismatch")
    if dem_manifest != existing["demTiles"]:
        problems.append("demTiles manifest mismatch (upstream changed?)")
    if river_manifest != existing["water"]["bvmapRiverTiles"]:
        problems.append("bvmapRiverTiles manifest mismatch")
    if lake_manifest != existing["water"]["bvmapLakeTiles"]:
        problems.append("bvmapLakeTiles manifest mismatch")
    if problems:
        print("MISMATCH:")
        for problem in problems:
            print(" -", problem)
        return 1
    print("OK: terrain N regenerated exactly from cached source tiles")
    return 0


if __name__ == "__main__":
    sys.exit(main())
