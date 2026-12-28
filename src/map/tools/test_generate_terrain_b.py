#!/usr/bin/env python3
"""Regression tests for generate_terrain_b.py's integrity checks.

Covers the three findings from CJ's 2026-12-28 22:15 independent check:
  1. the manifest check ran before --fetch filled the caches, so a
     fresh cache was reported "missing" even after a successful fetch;
  2. --write ignored mismatches and always exited 0;
  3. verify mode never compared riverTilesRaw.

Generation itself is stubbed: these tests pin main()'s ordering and
exit-code contract, not the terrain classification (that is verified
against the real GSI caches by running the script itself).

Run: python3 -m unittest discover -s src/map/tools -v
Dependencies: numpy, Pillow (same as the generator).
"""

import hashlib
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import generate_terrain_b as gen  # noqa: E402

DEM_BYTES = b"fake-dem-tile"
RIVER_BYTES = b"fake-river-tile"
LAKE_BYTES = b"fake-lake-tile"


def manifest_entry(data, **coords):
    entry = dict(coords)
    entry.update(status=200, bytes=len(data),
                 sha256=hashlib.sha256(data).hexdigest())
    return entry


class MainIntegrityTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = self.tmp.name
        self.dem_cache = os.path.join(root, "dem")
        self.bvmap_cache = os.path.join(root, "bvmap")
        os.makedirs(self.dem_cache)
        os.makedirs(self.bvmap_cache)
        self.data_b = os.path.join(root, "tile-map-b.v1.json")
        self.data_v3 = os.path.join(root, "tile-map.v3.json")
        rows = ["." * gen.COLS for _ in range(gen.ROWS)]
        self.b = {
            "terrainRows": rows,
            # All-plain rows: every one of the 3,840 padding tiles is ".".
            "paddingCounts": {".": 3840},
            "classification": {"reproductionOnV3": {
                "overallMatch": 0.9616, "perCode": {".": {"total": 1, "match": 1}}}},
            "demTiles": [manifest_entry(DEM_BYTES, x=903, y=395)],
            "water": {
                "riverTilesApplied": 0,
                "lakeTilesApplied": 0,
                "riverTilesRaw": 3,
                "bvmapRiverTiles": [manifest_entry(RIVER_BYTES, z=7, x=112, y=49)],
                "bvmapLakeTiles": [manifest_entry(LAKE_BYTES, z=10, x=903, y=395)],
            },
        }
        self.write_b()
        with open(self.data_v3, "w", encoding="utf-8") as fh:
            json.dump({}, fh)

    def write_b(self):
        with open(self.data_b, "w", encoding="utf-8") as fh:
            json.dump(self.b, fh)

    def read_b(self):
        with open(self.data_b, encoding="utf-8") as fh:
            return json.load(fh)

    def fill_caches(self):
        for cache, name, data in (
                (self.dem_cache, "10_903_395.png", DEM_BYTES),
                (self.bvmap_cache, "7_112_49.pbf", RIVER_BYTES),
                (self.bvmap_cache, "10_903_395.pbf", LAKE_BYTES)):
            with open(os.path.join(cache, name), "wb") as fh:
                fh.write(data)

    def run_main(self, extra_args=(), river_raw=3, overall=0.9616,
                 fetch_fills_cache=False):
        """Run main() with generation stubbed to the committed values."""
        rows = self.b["terrainRows"]

        def build_elevation(cache, fetch):
            if fetch_fills_cache:
                # Simulate --fetch downloading the DEM tile mid-run.
                with open(os.path.join(cache, "10_903_395.png"), "wb") as fh:
                    fh.write(DEM_BYTES)
            return None

        def apply_water(b, base_rows, cache, fetch):
            if fetch_fills_cache:
                for name, data in (("7_112_49.pbf", RIVER_BYTES),
                                   ("10_903_395.pbf", LAKE_BYTES)):
                    with open(os.path.join(cache, name), "wb") as fh:
                        fh.write(data)
            return rows, 0, 0, river_raw

        argv = ["generate_terrain_b.py",
                "--dem-cache", self.dem_cache,
                "--bvmap-cache", self.bvmap_cache, *extra_args]
        with mock.patch.object(gen, "DATA_B", self.data_b), \
                mock.patch.object(gen, "DATA_V3", self.data_v3), \
                mock.patch.object(gen, "build_elevation", build_elevation), \
                mock.patch.object(gen, "make_classifier", lambda elev: None), \
                mock.patch.object(gen, "reproduction_on_v3",
                                  lambda v3, classify: (
                                      {".": {"total": 1, "match": 1}}, overall)), \
                mock.patch.object(gen, "generate_base_rows",
                                  lambda v3, classify: rows), \
                mock.patch.object(gen, "apply_water", apply_water), \
                mock.patch.object(sys, "argv", argv):
            return gen.main()

    def test_verify_ok_with_filled_caches(self):
        self.fill_caches()
        self.assertEqual(self.run_main(), 0)

    def test_manifest_checked_after_fetch_fills_cache(self):
        # Finding 1: caches start empty; the (stubbed) fetch fills them
        # during generation, so verify must judge the fetched tiles,
        # not report them missing.
        self.assertEqual(
            self.run_main(extra_args=("--fetch",), fetch_fills_cache=True), 0)

    def test_verify_detects_river_tiles_raw_mismatch(self):
        # Finding 3.
        self.fill_caches()
        self.assertEqual(self.run_main(river_raw=999), 1)

    def test_write_refuses_on_manifest_mismatch(self):
        # Finding 2: tampered cache tile -> no write, exit 1.
        self.fill_caches()
        with open(os.path.join(self.dem_cache, "10_903_395.png"), "wb") as fh:
            fh.write(b"tampered-upstream-tile")
        before = self.read_b()
        self.assertEqual(self.run_main(extra_args=("--write",)), 1)
        self.assertEqual(self.read_b(), before)

    def test_write_refuses_on_reproduction_mismatch(self):
        self.fill_caches()
        before = self.read_b()
        self.assertEqual(
            self.run_main(extra_args=("--write",), overall=0.5), 1)
        self.assertEqual(self.read_b(), before)

    def test_write_succeeds_when_sources_match(self):
        self.fill_caches()
        self.b["water"]["riverTilesRaw"] = 0  # stale; write refreshes it
        self.write_b()
        self.assertEqual(self.run_main(extra_args=("--write",)), 0)
        self.assertEqual(self.read_b()["water"]["riverTilesRaw"], 3)


if __name__ == "__main__":
    unittest.main()
