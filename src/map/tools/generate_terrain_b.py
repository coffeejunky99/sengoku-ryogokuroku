#!/usr/bin/env python3
"""Regenerate / verify wide-area terrain B (data/tile-map-b.v1.json).

AK map lead. This is the in-repo, self-contained version of the ad-hoc
scripts used on 2026-12-27/28 (MAP-95/96); it exists so CJ can check
the "terrain generation reproducibility" acceptance condition without
AK's scratch directory. Nothing in the runtime imports this file.

Pipeline (thresholds are pinned here and in the data file):
  1. Embed the existing 96x116 terrainRows of tile-map.v3.json verbatim,
     shifted north 12 (padNorth=12, padEast=21 -> 117x128).
  2. Classify only the 3,840 padded tiles from GSI elevation tiles
     (DEM10B PNG, z=10, x=903-912, y=395-405; 110 tiles, 9 HTTP 404
     treated as all-NA). Per game tile, from the DEM samples inside it:
       NA rate > 50%                       -> water (W)
       relief (p99-p1) >= 500 m
         or p90 elevation >= 1800 m        -> M (mountain)
       relief >= 200 m, or mean >= 300 m
         and relief >= 120 m               -> F (forest)
       otherwise                           -> . (plain)
     W connected (4-neighbour) to the map border or to an existing S
     tile becomes S (sea); other W becomes L (lake).
     Relief is p99-p1, not max-min: p99-p1 reproduces 96.2% of the v3
     land/sea codes, max-min only 90.6% (over-calls mountains).
  3. Rivers/lakes in the padding from GSI experimental vector tiles
     (experimental_bvmap): z=7 "river" lines (major rivers only;
     z>=8 would paint ~30% of the padding R vs 4.9% R density in v3),
     sampled every 0.0015 degrees; z=10 "waterarea" polygons at >=50%
     tile coverage (8x8 subpoints) in 4-neighbour clusters of >=2.
     Sea tiles and the 4 target-castle tiles are never overwritten.

Usage:
  python3 generate_terrain_b.py --dem-cache DIR --bvmap-cache DIR
      Verify mode (default): regenerate from the cached source tiles
      and compare terrainRows / paddingCounts / riverTilesApplied /
      lakeTilesApplied / riverTilesRaw / v3 reproduction /
      source-tile SHA-256 manifests against the committed JSON.
      Exit 0 only on exact match. Missing cache files are fetched
      from GSI only when --fetch is given; the manifest check runs
      after any fetching, so a freshly fetched cache is judged on
      what was actually downloaded. A hash mismatch against the
      recorded manifest means the upstream tile changed, which is
      reported, not silently accepted.
  python3 generate_terrain_b.py --dem-cache DIR --bvmap-cache DIR --write
      Rewrite terrainRows/paddingCounts/water counts in the JSON
      (all other fields, incl. sources and manifests, are kept).
      Refuses to write and exits 1 when the source-tile manifests or
      the v3 reproduction do not match the committed JSON, because
      the rewritten file would then disagree with its own recorded
      manifests/classification.

Cache layout: DIR/10_{x}_{y}.png for DEM, DIR/{z}_{x}_{y}.pbf for
vector tiles. 404 DEM tiles are simply absent from the cache.
Dependencies: numpy, Pillow. The MVT decoder below is self-contained.
Sources/licenses are recorded in the data file ("sources") and in
../data/terrain-b-reproducibility.md.
"""

import argparse
import collections
import hashlib
import json
import math
import os
import sys
import urllib.error
import urllib.request
from collections import deque

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_B = os.path.join(HERE, "..", "data", "tile-map-b.v1.json")
DATA_V3 = os.path.join(HERE, "..", "data", "tile-map.v3.json")

COLS, ROWS, PAD_NORTH, PAD_EAST = 117, 128, 12, 21
DEM_X, DEM_Y = range(903, 913), range(395, 406)  # z=10
RIVER_Z, RIVER_X, RIVER_Y = 7, range(112, 115), range(49, 51)


# ---------------------------------------------------------------- MVT
def _varint(buf, pos):
    result = shift = 0
    while True:
        byte = buf[pos]
        pos += 1
        result |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return result, pos
        shift += 7


def _fields(buf):
    """Yield (field_number, wire_type, value) for a protobuf message."""
    pos = 0
    while pos < len(buf):
        key, pos = _varint(buf, pos)
        number, wire = key >> 3, key & 7
        if wire == 0:
            value, pos = _varint(buf, pos)
        elif wire == 2:
            length, pos = _varint(buf, pos)
            value, pos = buf[pos:pos + length], pos + length
        elif wire == 5:
            value, pos = buf[pos:pos + 4], pos + 4
        elif wire == 1:
            value, pos = buf[pos:pos + 8], pos + 8
        else:
            raise ValueError(f"unsupported wire type {wire}")
        yield number, wire, value


def _packed(buf):
    out, pos = [], 0
    while pos < len(buf):
        value, pos = _varint(buf, pos)
        out.append(value)
    return out


def _geom_paths(geometry):
    """Decode MVT geometry commands into paths of (x, y) tile coords."""
    paths, path = [], None
    x = y = 0
    i = 0
    while i < len(geometry):
        command = geometry[i] & 7
        count = geometry[i] >> 3
        i += 1
        if command in (1, 2):  # MoveTo / LineTo
            for _ in range(count):
                dx = (geometry[i] >> 1) ^ -(geometry[i] & 1)
                dy = (geometry[i + 1] >> 1) ^ -(geometry[i + 1] & 1)
                i += 2
                x, y = x + dx, y + dy
                if command == 1:
                    if path:
                        paths.append(path)
                    path = [(x, y)]
                else:
                    path.append((x, y))
        elif command == 7:  # ClosePath: close the ring explicitly
            if path and path[-1] != path[0]:
                path.append(path[0])
        else:
            raise ValueError(f"unsupported geometry command {command}")
    if path:
        paths.append(path)
    return paths


def mvt_layer_paths(data, layer_name):
    """Return (extent, [paths per feature]) for one MVT layer."""
    for number, _wire, layer_buf in _fields(data):
        if number != 3:  # Tile.layers
            continue
        name, extent, features = None, 4096, []
        for fnum, _w, value in _fields(layer_buf):
            if fnum == 1:
                name = value.decode("utf-8")
            elif fnum == 5:
                extent = value
            elif fnum == 2:
                features.append(value)
        if name != layer_name:
            continue
        out = []
        for feature_buf in features:
            geometry = []
            for fnum, wire, value in _fields(feature_buf):
                if fnum == 4:  # Feature.geometry (packed)
                    geometry = _packed(value) if wire == 2 else [value]
            out.append(_geom_paths(geometry))
        return extent, out
    return 4096, []


# ------------------------------------------------------------ fetching
def load_tile(cache_dir, filename, url, fetch):
    path = os.path.join(cache_dir, filename)
    if os.path.exists(path):
        with open(path, "rb") as fh:
            return fh.read()
    if not fetch:
        return None
    try:
        with urllib.request.urlopen(url, timeout=30) as resp:
            data = resp.read()
    except urllib.error.HTTPError as err:
        if err.code == 404:
            return b""
        raise
    os.makedirs(cache_dir, exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(data)
    return data


def check_manifest(label, manifest, cache_dir, filename_of, problems):
    for entry in manifest:
        filename = filename_of(entry)
        path = os.path.join(cache_dir, filename)
        if entry["status"] == 404:
            if os.path.exists(path) and os.path.getsize(path) > 0:
                problems.append(f"{label} {filename}: recorded 404 but cache has data")
            continue
        if not os.path.exists(path):
            problems.append(f"{label} {filename}: missing from cache")
            continue
        with open(path, "rb") as fh:
            data = fh.read()
        if len(data) != entry["bytes"]:
            problems.append(f"{label} {filename}: bytes {len(data)} != {entry['bytes']}")
        digest = hashlib.sha256(data).hexdigest()
        if digest != entry["sha256"]:
            problems.append(f"{label} {filename}: sha256 mismatch (upstream changed?)")


# ------------------------------------------------------------- terrain
def build_elevation(dem_cache, fetch):
    """Global DEM sample array for x903-912/y395-405 at z=10 (2560x2816)."""
    elev = np.full((11 * 256, 10 * 256), np.nan, dtype=np.float32)
    for ty in DEM_Y:
        for tx in DEM_X:
            data = load_tile(
                dem_cache, f"10_{tx}_{ty}.png",
                f"https://cyberjapandata.gsi.go.jp/xyz/dem_png/10/{tx}/{ty}.png",
                fetch)
            if not data:
                continue  # 404: all-NA
            import io
            im = np.asarray(Image.open(io.BytesIO(data)).convert("RGB")).astype(np.int64)
            x = im[:, :, 0] * 65536 + im[:, :, 1] * 256 + im[:, :, 2]
            h = np.where(x < 2**23, x * 0.01,
                         np.where(x == 2**23, np.nan, (x - 2**24) * 0.01))
            elev[(ty - 395) * 256:(ty - 394) * 256,
                 (tx - 903) * 256:(tx - 902) * 256] = h
    return elev


def make_classifier(elev):
    def px(lon):
        return (lon + 180) / 360 * 262144 - 903 * 256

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


def generate_base_rows(v3, classify):
    """Embed v3 verbatim (+12 north) and classify the padding."""
    pr, cols, rows = v3["projection"], v3["columns"], v3["rows"]
    dlon = (pr["lon1"] - pr["lon0"]) / cols
    dlat = (pr["lat1"] - pr["lat0"]) / rows
    blat1 = pr["lat0"] + ROWS * dlat
    grid = []
    for gy in range(ROWS):
        row = ""
        for gx in range(COLS):
            if PAD_NORTH <= gy < PAD_NORTH + rows and gx < cols:
                row += v3["terrainRows"][gy - PAD_NORTH][gx]
            else:
                row += classify(pr["lon0"] + gx * dlon, pr["lon0"] + (gx + 1) * dlon,
                                blat1 - (gy + 1) * dlat, blat1 - gy * dlat)
        grid.append(row)
    # W connected to border / existing S -> sea, else lake.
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


def reproduction_on_v3(v3, classify):
    pr, cols, rows = v3["projection"], v3["columns"], v3["rows"]
    dlon = (pr["lon1"] - pr["lon0"]) / cols
    dlat = (pr["lat1"] - pr["lat0"]) / rows
    conf, tot = collections.Counter(), collections.Counter()
    for gy in range(rows):
        for gx in range(cols):
            old = v3["terrainRows"][gy][gx]
            if old in "RL":
                continue
            c = classify(pr["lon0"] + gx * dlon, pr["lon0"] + (gx + 1) * dlon,
                         pr["lat1"] - (gy + 1) * dlat, pr["lat1"] - gy * dlat)
            new = "S" if c == "W" else c
            tot[old] += 1
            conf[(old, new)] += 1
    per_code = {o: {"total": tot[o], "match": conf[(o, o)]} for o in ".MFS"}
    overall = round(sum(conf[(o, o)] for o in ".MFS") / sum(tot.values()), 4)
    return per_code, overall


# ---------------------------------------------------------------- water
def apply_water(b, base_rows, bvmap_cache, fetch):
    rows = [list(r) for r in base_rows]
    lon0, lon1 = b["projection"]["lon0"], b["projection"]["lon1"]
    lat0, lat1 = b["projection"]["lat0"], b["projection"]["lat1"]
    dlon, dlat = (lon1 - lon0) / COLS, (lat1 - lat0) / ROWS
    targets = {(c["tile"]["x"], c["tile"]["y"]) for c in b["targetCastles"]}

    def is_pad(x, y):
        return not (0 <= x < 96 and PAD_NORTH <= y < PAD_NORTH + 116)

    def to_lonlat(z, tx, ty, extent, px_, py_):
        n = 2**z
        gx, gy = (tx + px_ / extent) / n, (ty + py_ / extent) / n
        return gx * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * gy))))

    # Rivers: z=7 lines sampled every 0.0015 degrees.
    river_tiles = set()
    for tx in RIVER_X:
        for ty in RIVER_Y:
            data = load_tile(
                bvmap_cache, f"{RIVER_Z}_{tx}_{ty}.pbf",
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/{RIVER_Z}/{tx}/{ty}.pbf",
                fetch)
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
                            if 0 <= x < COLS and 0 <= y < ROWS and is_pad(x, y):
                                river_tiles.add((x, y))

    # Lakes: z=10 waterarea coverage (8x8 subpoints, even-odd fill).
    polys = []
    for ty in DEM_Y:
        for tx in DEM_X:
            data = load_tile(
                bvmap_cache, f"10_{tx}_{ty}.pbf",
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/10/{tx}/{ty}.pbf",
                fetch)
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
            if is_pad(x, y) and rows[y][x] != "S":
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
    return ["".join(r) for r in rows], len(applied_river), len(applied_lake), len(river_tiles)


# ----------------------------------------------------------------- main
def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dem-cache", required=True)
    parser.add_argument("--bvmap-cache", required=True)
    parser.add_argument("--fetch", action="store_true",
                        help="fetch missing source tiles from GSI into the caches")
    parser.add_argument("--write", action="store_true",
                        help="rewrite generated fields in tile-map-b.v1.json")
    args = parser.parse_args()

    with open(DATA_B, encoding="utf-8") as fh:
        b = json.load(fh)
    with open(DATA_V3, encoding="utf-8") as fh:
        v3 = json.load(fh)

    # Generate first: build_elevation/apply_water are what fetch missing
    # tiles into the caches under --fetch, so the manifest check below
    # must run after them or a fresh cache is reported "missing" even
    # though the fetch just filled it (CJ 2026-12-28 22:15 finding).
    classify = make_classifier(build_elevation(args.dem_cache, args.fetch))
    per_code, overall = reproduction_on_v3(v3, classify)
    base_rows = generate_base_rows(v3, classify)
    rows, river_applied, lake_applied, river_raw = apply_water(
        b, base_rows, args.bvmap_cache, args.fetch)
    padding = collections.Counter(
        rows[y][x] for y in range(ROWS) for x in range(COLS)
        if not (0 <= x < 96 and PAD_NORTH <= y < PAD_NORTH + 116))

    print(f"reproduction on v3: overall={overall} perCode={per_code}")
    print(f"paddingCounts={dict(sorted(padding.items()))} "
          f"riverApplied={river_applied} lakeApplied={lake_applied} riverRaw={river_raw}")

    # Source-integrity problems: these block --write as well as verify,
    # because --write keeps the recorded manifests/classification, so
    # writing rows generated from different source tiles (or a changed
    # classifier) would leave the JSON internally inconsistent.
    problems = []
    check_manifest("dem", b["demTiles"], args.dem_cache,
                   lambda e: f"10_{e['x']}_{e['y']}.png", problems)
    check_manifest("bvmap-river", b["water"]["bvmapRiverTiles"], args.bvmap_cache,
                   lambda e: f"{e['z']}_{e['x']}_{e['y']}.pbf", problems)
    check_manifest("bvmap-lake", b["water"]["bvmapLakeTiles"], args.bvmap_cache,
                   lambda e: f"{e['z']}_{e['x']}_{e['y']}.pbf", problems)
    recorded = b["classification"]["reproductionOnV3"]
    if overall != recorded["overallMatch"] or per_code != recorded["perCode"]:
        problems.append(f"reproduction {overall}/{per_code} != recorded {recorded}")

    if args.write:
        if problems:
            print("MISMATCH (not written):")
            for problem in problems:
                print(" -", problem)
            return 1
        b["terrainRows"] = rows
        b["paddingCounts"] = dict(sorted(padding.items()))
        b["water"]["riverTilesApplied"] = river_applied
        b["water"]["lakeTilesApplied"] = lake_applied
        b["water"]["riverTilesRaw"] = river_raw
        with open(DATA_B, "w", encoding="utf-8") as fh:
            json.dump(b, fh, ensure_ascii=False, indent=1)
        print(f"written {DATA_B}")
        return 0

    if rows != b["terrainRows"]:
        diff = [(x, y, b["terrainRows"][y][x], rows[y][x])
                for y in range(ROWS) for x in range(COLS)
                if rows[y][x] != b["terrainRows"][y][x]]
        problems.append(f"terrainRows differ in {len(diff)} tiles, first: {diff[:10]}")
    if dict(sorted(padding.items())) != b["paddingCounts"]:
        problems.append(f"paddingCounts {dict(sorted(padding.items()))} != {b['paddingCounts']}")
    if river_applied != b["water"]["riverTilesApplied"]:
        problems.append(f"riverTilesApplied {river_applied} != {b['water']['riverTilesApplied']}")
    if lake_applied != b["water"]["lakeTilesApplied"]:
        problems.append(f"lakeTilesApplied {lake_applied} != {b['water']['lakeTilesApplied']}")
    if river_raw != b["water"]["riverTilesRaw"]:
        problems.append(f"riverTilesRaw {river_raw} != {b['water']['riverTilesRaw']}")

    if problems:
        print("MISMATCH:")
        for problem in problems:
            print(" -", problem)
        return 1
    print("OK: terrain B regenerated exactly from cached source tiles "
          "(rows, counts, manifests all match the committed JSON)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
