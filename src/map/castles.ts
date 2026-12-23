// Nationwide castle (spot) reference data for CJ's UI. Independent of game
// rules/state and of the 12/27 playtest map: adding entries here must not
// change the existing 10-castle game data. See data/castles-README.md.
export type CastleConfidence = "high" | "medium" | "low";

export interface CastleInfo {
  /** Stable kebab-case id, e.g. "sendai-jo". Never reuse for another castle. */
  id: string;
  name: string;
  /** Hiragana reading. */
  reading: string;
  aliases: string[];
  /** Old province (旧国名), e.g. "陸奥". */
  oldProvince: string;
  prefecture: string;
  municipality: string;
  /** Historical site coordinates (WGS84). */
  lat: number;
  lon: number;
  /** Year construction began; null when unknown. See builtYearNote. */
  builtYear: number | null;
  builtYearNote: string | null;
  builder: string | null;
  /** Principal lords / controlling factions over time. */
  lords: string[];
  /** Representative faction for map flag / UI grouping. */
  faction: string | null;
  /** Kamon name of the representative faction; null when not confirmed. */
  kamon: string | null;
  /** 山城 / 平山城 / 平城 / 水城 / 海城 / 館 etc. */
  castleType: string;
  /** UI short history, original wording, ~120-200 chars. */
  summary: string;
  /** UI detail history, original wording, ~200-400 chars. */
  detail: string;
  /** Major battles / events. */
  battles: string[];
  /** 現存天守 / 復元天守 / 城跡 etc. */
  currentStatus: string;
  /** Source URLs (official / municipality / cultural-property preferred). */
  sources: string[];
  /** Date the entry was last checked, YYYY-MM-DD. */
  checkedAt: string;
  confidence: CastleConfidence;
  note: string | null;
}

export interface CastleDataset {
  schemaVersion: 1;
  status: string;
  generatedAt: string;
  selectionCriteria: string;
  castles: CastleInfo[];
}

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Japan bounding box (incl. Okinawa / Hokkaido), generous margin.
const LAT_MIN = 24, LAT_MAX = 46, LON_MIN = 122, LON_MAX = 146;

export function validateCastles(d: CastleDataset): string[] {
  const e: string[] = [];
  const ids = new Set<string>();
  for (const c of d.castles) {
    if (!ID_RE.test(c.id)) e.push(`${c.id}: bad id`);
    if (ids.has(c.id)) e.push(`${c.id}: duplicate id`);
    ids.add(c.id);
    for (const k of ["name", "reading", "oldProvince", "prefecture", "municipality", "castleType", "summary", "detail", "currentStatus", "checkedAt"] as const) {
      if (!c[k] || typeof c[k] !== "string") e.push(`${c.id}: missing ${k}`);
    }
    if (typeof c.lat !== "number" || c.lat < LAT_MIN || c.lat > LAT_MAX) e.push(`${c.id}: lat out of range`);
    if (typeof c.lon !== "number" || c.lon < LON_MIN || c.lon > LON_MAX) e.push(`${c.id}: lon out of range`);
    if (c.builtYear !== null && (!Number.isInteger(c.builtYear) || c.builtYear < 500 || c.builtYear > 1900))
      e.push(`${c.id}: builtYear out of range`);
    if (!Array.isArray(c.sources) || c.sources.length === 0) e.push(`${c.id}: no sources`);
    else for (const s of c.sources) if (!/^https?:\/\//.test(s)) e.push(`${c.id}: bad source url`);
    if (!["high", "medium", "low"].includes(c.confidence)) e.push(`${c.id}: bad confidence`);
    if (c.summary.length < 40) e.push(`${c.id}: summary too short`);
  }
  return e;
}
