// Map symbol legend entries (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 05:15 integration note listed two map-side leftovers:
// a legend for the display symbols, and an explanation for when a symbol
// is not shown. Terrain/clan swatches already exist in tile-map.ts
// (terrainLegendEntries / clanLegendEntries); this module covers the
// *symbols* layered on top of the terrain by the march, siege and
// territory display foundations, as pure data CJ can render in the
// legend panel without re-deriving wording per screen.
//
// Each entry states what the symbol means, when it appears, and — for
// the suppressed march marker — why it may be absent, so "no marker"
// never reads as "no army". Wording describes display only: march
// duration, passability, combat outcomes, ownership and diplomacy stay
// with CJ's rules, and no entry promises a formal game value. Nothing
// in the runtime imports this yet and the frozen v16 build is untouched.

export type SymbolLegendSection = "castle" | "march" | "battle" | "territory";

/** How a renderer should draw the swatch next to the label. Colour is a
 *  role, not a value: clan-coloured symbols take the owning clan's DTO
 *  colour at render time so the legend can never drift from the map. */
export type SymbolSwatch =
  | "flag"
  | "ring"
  | "dashed-ring"
  | "marker"
  | "badge"
  | "bar"
  | "tint"
  | "border";

export type SymbolColorRole = "clan" | "selection" | "warning" | "neutral";

export interface SymbolLegendEntry {
  id: string;
  section: SymbolLegendSection;
  /** Short Japanese label for the legend list. */
  label: string;
  /** One-sentence Japanese explanation: meaning + when it is shown
   *  (or, for suppressed symbols, why it may not be shown). */
  description: string;
  swatch: SymbolSwatch;
  colorRole: SymbolColorRole;
  /** Module that computes the geometry this symbol draws. */
  sourceModule: string;
}

export const SYMBOL_LEGEND_SECTION_LABELS: Record<SymbolLegendSection, string> = {
  castle: "城",
  march: "行軍",
  battle: "戦闘",
  territory: "領地",
};

export const SYMBOL_LEGEND_ENTRIES: readonly SymbolLegendEntry[] = [
  {
    id: "castle-flag",
    section: "castle",
    label: "城の旗・家紋",
    description: "城を支配する勢力を旗の色と家紋で示します。占領されると新しい支配勢力の旗に変わります。",
    swatch: "flag",
    colorRole: "clan",
    sourceModule: "TileMapRenderer.ts",
  },
  {
    id: "castle-selection-ring",
    section: "castle",
    label: "選択中の城",
    description: "タップして選択中の城を囲む輪です。包囲の輪より内側に表示されます。",
    swatch: "ring",
    colorRole: "selection",
    sourceModule: "tile-map.ts",
  },
  {
    id: "march-marker",
    section: "march",
    label: "行軍中の軍団",
    description: "街道の上を移動する軍団の現在位置です。色は軍団の勢力を示し、到着・帰還・解散で消えます。",
    swatch: "marker",
    colorRole: "clan",
    sourceModule: "march-path.ts",
  },
  {
    id: "march-position-unavailable",
    section: "march",
    label: "位置表示未対応",
    description: "軍団は行軍中でも、表示経路が検証を通らない区間では位置を推測せずこの表示になります。軍団がいない意味ではありません。",
    swatch: "badge",
    colorRole: "warning",
    sourceModule: "route-segment.ts",
  },
  {
    id: "siege-ring",
    section: "battle",
    label: "包囲の輪",
    description: "攻撃を受けている城を囲む破線の輪です。輪が閉じていくほど包囲が進んでいることを示します。",
    swatch: "dashed-ring",
    colorRole: "warning",
    sourceModule: "siege-display.ts",
  },
  {
    id: "battle-markers",
    section: "battle",
    label: "攻城側・守城側",
    description: "包囲の輪の外側（攻めてきた方向）が攻城側、城の上が守城側の印です。",
    swatch: "marker",
    colorRole: "clan",
    sourceModule: "siege-display.ts",
  },
  {
    id: "strength-bar",
    section: "battle",
    label: "兵力の割合",
    description: "攻城側と守城側の兵力の割合を区切りの数で比べる表示です。勝敗そのものは示しません。",
    swatch: "bar",
    colorRole: "neutral",
    sourceModule: "siege-display.ts",
  },
  {
    id: "territory-tint",
    section: "territory",
    label: "領地の色面",
    description: "各勢力の支配範囲を薄い色面で示します。城が落ちると落城した城を中心に色が広がって変わります。",
    swatch: "tint",
    colorRole: "clan",
    sourceModule: "territory-change.ts",
  },
  {
    id: "war-border",
    section: "territory",
    label: "交戦中の境界",
    description: "宣戦中の勢力同士が接する境界だけを強調します。停戦すると強調は消えます。",
    swatch: "border",
    colorRole: "warning",
    sourceModule: "territory-change.ts",
  },
];

/** Ids the legend must always cover: one per display foundation AK has
 *  handed to CJ, so a new symbol cannot ship without its explanation. */
export const REQUIRED_SYMBOL_LEGEND_IDS: readonly string[] = [
  "castle-flag",
  "castle-selection-ring",
  "march-marker",
  "march-position-unavailable",
  "siege-ring",
  "battle-markers",
  "strength-bar",
  "territory-tint",
  "war-border",
];

export function symbolLegendEntry(id: string): SymbolLegendEntry | null {
  return SYMBOL_LEGEND_ENTRIES.find((e) => e.id === id) ?? null;
}

/** Entries grouped by section, in legend display order. Empty sections
 *  are omitted so the panel never shows a bare heading. */
export function symbolLegendSections(): {
  section: SymbolLegendSection;
  label: string;
  entries: SymbolLegendEntry[];
}[] {
  const order: SymbolLegendSection[] = ["castle", "march", "battle", "territory"];
  return order
    .map((section) => ({
      section,
      label: SYMBOL_LEGEND_SECTION_LABELS[section],
      entries: SYMBOL_LEGEND_ENTRIES.filter((e) => e.section === section),
    }))
    .filter((s) => s.entries.length > 0);
}

/** Structural checks for CI / CJ integration: unique ids, required
 *  coverage, and no blank label or description. Returns problem strings;
 *  an empty array means the legend is complete. */
export function validateSymbolLegend(
  entries: readonly SymbolLegendEntry[] = SYMBOL_LEGEND_ENTRIES,
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (seen.has(e.id)) problems.push(`duplicate id: ${e.id}`);
    seen.add(e.id);
    if (!e.label.trim()) problems.push(`blank label: ${e.id}`);
    if (!e.description.trim()) problems.push(`blank description: ${e.id}`);
    if (!e.sourceModule.trim()) problems.push(`blank sourceModule: ${e.id}`);
  }
  for (const id of REQUIRED_SYMBOL_LEGEND_IDS) {
    if (!seen.has(id)) problems.push(`missing required entry: ${id}`);
  }
  return problems;
}
