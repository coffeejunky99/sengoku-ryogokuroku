import { describe, expect, it } from "vitest";

import {
  REQUIRED_SYMBOL_LEGEND_IDS,
  SYMBOL_LEGEND_ENTRIES,
  symbolLegendEntry,
  symbolLegendSections,
  validateSymbolLegend,
} from "./symbol-legend";

describe("symbol legend", () => {
  it("validates cleanly and covers every required symbol", () => {
    expect(validateSymbolLegend()).toEqual([]);
    expect(SYMBOL_LEGEND_ENTRIES.map((e) => e.id).sort()).toEqual(
      [...REQUIRED_SYMBOL_LEGEND_IDS].sort(),
    );
  });

  // CJ 2026-12-27 05:15 leftover: explain when a symbol is NOT shown, so a
  // suppressed march marker never reads as "no army".
  it("explains the suppressed march marker instead of implying no army", () => {
    const entry = symbolLegendEntry("march-position-unavailable");
    expect(entry).not.toBeNull();
    expect(entry?.description).toContain("行軍中");
    expect(entry?.description).toContain("推測せず");
    expect(entry?.description).toContain("いない意味ではありません");
  });

  it("groups entries into non-empty sections in display order", () => {
    const sections = symbolLegendSections();
    expect(sections.map((s) => s.section)).toEqual([
      "castle",
      "march",
      "battle",
      "territory",
    ]);
    for (const s of sections) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.entries.length).toBeGreaterThan(0);
      for (const e of s.entries) expect(e.section).toBe(s.section);
    }
    expect(sections.flatMap((s) => s.entries)).toHaveLength(
      SYMBOL_LEGEND_ENTRIES.length,
    );
  });

  it("keeps clan identification off colour alone and wording display-only", () => {
    // AGENTS.md UI rule: colour must not be the only clan identifier.
    expect(symbolLegendEntry("castle-flag")?.description).toContain("家紋");
    // The strength bar must not promise an outcome CJ's rules decide.
    expect(symbolLegendEntry("strength-bar")?.description).toContain(
      "勝敗そのものは示しません",
    );
    for (const e of SYMBOL_LEGEND_ENTRIES) {
      expect(e.label.trim().length, e.id).toBeGreaterThan(0);
      expect(e.description.trim().length, e.id).toBeGreaterThan(0);
      expect(e.sourceModule, e.id).toMatch(/\.ts$/);
    }
  });

  it("reports duplicates, blanks and missing required entries", () => {
    const [first, second] = SYMBOL_LEGEND_ENTRIES;
    if (!first || !second) throw new Error("legend entries missing");
    const broken = [
      ...SYMBOL_LEGEND_ENTRIES.slice(1),
      { ...second, label: " ", description: "" },
    ];
    const problems = validateSymbolLegend(broken);
    expect(problems).toContain(`duplicate id: ${second.id}`);
    expect(problems).toContain(`blank label: ${second.id}`);
    expect(problems).toContain(`missing required entry: ${first.id}`);
  });

  it("returns null for an unknown id", () => {
    expect(symbolLegendEntry("no-such-symbol")).toBeNull();
  });
});
