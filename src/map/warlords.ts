// Warlord / family reference data for CJ's UI. Independent of game rules and
// the 12/27 playtest slice (see AGENTS.md §21: nationwide scope is excluded
// from the vertical slice; adopting this data needs GDD/CJ approval).
// Traits are source-based historical notes; no game parameters are included,
// so historical evaluation is never mixed with balance values.
export interface StatEvidence {
  strength: "strong" | "moderate" | "weak" | "unknown";
  evidence: string[];
}

export interface WarlordInfo {
  id: string;
  name: string;
  reading: string;
  aliases: string[];
  birthYear: number | null;
  deathYear: number | null;
  familyId: string;
  familyNote: string | null;
  /** Warlord id of father when included in this dataset, else null. */
  fatherId: string | null;
  fatherName: string | null;
  motherName: string | null;
  spouses: string[];
  children: string[];
  lordsServed: string[];
  /** Castle ids referencing castles-japan.json. */
  homeCastleIds: string[];
  homeCastleNames: string[];
  kamon: string | null;
  /** Character / tactics / administration / diplomacy, original wording.
   *  Anecdotes must be marked as 伝承 (tradition). */
  traits: string;
  achievements: string[];
  deathCause: string | null;
  /** Evidence for CJ to decide game stats. `strength` is the strength of
   *  historical evidence (strong/moderate/weak/unknown), NOT a stat value.
   *  AK does not set numeric stats; CJ/GDD decides them. */
  statusEvidence: {
    leadership: StatEvidence; valor: StatEvidence; strategy: StatEvidence;
    politics: StatEvidence; diplomacy: StatEvidence; charisma: StatEvidence;
    loyalty: StatEvidence; health: StatEvidence;
    specialSkills: string[];
    weaknesses: string[];
    forcesNote: string | null;
    troopTypes: string[];
    retainers: string[];
    alliances: string[];
  };
  sources: string[];
  checkedAt: string;
  confidence: "high" | "medium" | "low";
}

export interface FamilyInfo {
  id: string;
  name: string;
  reading: string;
  origin: string;
  kamon: string | null;
  summary: string;
  memberIds: string[];
  sources: string[];
}

export interface WarlordDataset {
  schemaVersion: 1;
  status: string;
  generatedAt: string;
  warlords: WarlordInfo[];
  families: FamilyInfo[];
}

export function validateWarlords(d: WarlordDataset, castleIds: ReadonlySet<string>): string[] {
  const e: string[] = [];
  const wids = new Set<string>(), fids = new Set<string>();
  for (const f of d.families) {
    if (fids.has(f.id)) e.push(`${f.id}: duplicate family id`);
    fids.add(f.id);
    if (f.sources.length === 0) e.push(`${f.id}: no sources`);
  }
  for (const w of d.warlords) {
    if (wids.has(w.id)) e.push(`${w.id}: duplicate warlord id`);
    wids.add(w.id);
    if (!fids.has(w.familyId)) e.push(`${w.id}: unknown familyId ${w.familyId}`);
    if (w.fatherId && w.fatherId === w.id) e.push(`${w.id}: father is self`);
    for (const cid of w.homeCastleIds) if (!castleIds.has(cid)) e.push(`${w.id}: unknown castle ${cid}`);
    if (w.sources.length === 0) e.push(`${w.id}: no sources`);
    if (!w.traits || w.traits.length < 40) e.push(`${w.id}: traits too short`);
    if (w.birthYear && w.deathYear && w.deathYear < w.birthYear) e.push(`${w.id}: death before birth`);
  }
  for (const w of d.warlords) if (w.fatherId && !wids.has(w.fatherId)) e.push(`${w.id}: unknown fatherId ${w.fatherId}`);
  for (const f of d.families) for (const m of f.memberIds) if (!wids.has(m)) e.push(`${f.id}: unknown member ${m}`);
  return e;
}
