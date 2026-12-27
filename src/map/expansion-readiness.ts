// Stage-1 expansion readiness (AK map lead, 2026-12-27).
//
// CJ's 2026-12-27 12:15 note: expand the map safely starting from the
// 26-castle candidates whose era and lord have been verified, without
// guessing unconfirmed kamon and without fixing formal factions/values.
// This module joins three AK-side checks for the 16 new stage-1
// candidates from expansion.ts:
//   1. era/lord verification against the 1550s-1570s scenario window
//      (data/stage1-era-verification.md, sources per castle),
//   2. kamon confirmation for the era lord's house
//      (data/kamon-stage1.md; unconfirmed stays unconfirmed),
//   3. tile-placement issues from the expansion plan itself.
// The result is a readiness tier per castle so CJ can pick the next
// castles to integrate. It decides no faction, stat or game rule, and
// nothing in the runtime imports it yet; frozen v16 is untouched.
import type { ExpansionCandidate, ExpansionIssue } from "./expansion";

export type EraVerdict =
  | "fits" // castle existed and its lord's house is identified for 1550s-1570s
  | "needs-decision" // only fits under a renamed/relocated predecessor site
  | "era-incompatible"; // built after the scenario window

export type ReadinessTier =
  | "ready" // era fits, kamon confirmed, no placement issue
  | "ready-with-notes" // era fits, but kamon/placement/name caveats remain
  | "needs-decision" // CJ must decide rename/relocation first
  | "excluded"; // era-incompatible; do not add for this scenario

export interface EraVerification {
  castleId: string;
  name: string;
  verdict: EraVerdict;
  /** Lord's house in the 1550s-1570s, or null when the castle did not exist. */
  eraLordHouse: string | null;
  /** Name the castle carried in the scenario window, when it differs. */
  eraName: string | null;
  /** Kamon for the era lord's house; null = unconfirmed, never guessed. */
  eraKamon: string | null;
  /** Why the tier is not plain "ready", in Japanese for CJ review. */
  notes: readonly string[];
  /** Source for the era/lord claim (see stage1-era-verification.md). */
  sourceUrl: string;
}

export const STAGE1_ERA_VERIFICATIONS: readonly EraVerification[] = [
  {
    castleId: "aizu-wakamatsu-jo",
    name: "会津若松城",
    verdict: "fits",
    eraLordHouse: "蘆名氏",
    eraName: "黒川城",
    eraKamon: null,
    notes: ["当時名は黒川城（若松改称は1590年代）", "蘆名氏の家紋未確認（データ上の三つ葉葵は会津松平期）"],
    sourceUrl: "https://www.city.aizuwakamatsu.fukushima.jp/docs/2023042400018/file_contents/05ni1.pdf",
  },
  {
    castleId: "edo-jo",
    name: "江戸城",
    verdict: "fits",
    eraLordHouse: "後北条氏",
    eraName: null,
    eraKamon: "三つ鱗",
    notes: ["川タイル上に投影（近傍陸地タイルへの寄せが必要）", "在城者は時期により太田氏"],
    sourceUrl: "https://ja.wikipedia.org/wiki/%E6%B1%9F%E6%88%B8%E5%9F%8E",
  },
  {
    castleId: "kawagoe-jo",
    name: "川越城",
    verdict: "fits",
    eraLordHouse: "後北条氏",
    eraName: "河越城",
    eraKamon: "三つ鱗",
    notes: [],
    sourceUrl: "http://ja.wikipedia.org/wiki/川越城",
  },
  {
    castleId: "sakura-jo",
    name: "佐倉城",
    verdict: "needs-decision",
    eraLordHouse: "千葉氏",
    eraName: "本佐倉城",
    eraKamon: "月星紋",
    notes: ["近世佐倉城は1610年築城。戦国期に置くなら本佐倉城として別地点"],
    sourceUrl: "https://ja.wikipedia.org/wiki/%E4%BD%90%E5%80%89%E5%9F%8E",
  },
  {
    castleId: "utsunomiya-jo",
    name: "宇都宮城",
    verdict: "fits",
    eraLordHouse: "宇都宮氏",
    eraName: null,
    eraKamon: "左三つ巴",
    notes: [],
    sourceUrl: "https://www.city.utsunomiya.lg.jp/citypromotion/kanko/meisho/jyiousi/1007284.html",
  },
  {
    castleId: "karasawayama-jo",
    name: "唐沢山城",
    verdict: "fits",
    eraLordHouse: "佐野氏",
    eraName: null,
    eraKamon: null,
    notes: ["佐野氏の家紋未確認（推測で埋めない）"],
    sourceUrl: "http://ja.wikipedia.org/wiki/唐沢山城",
  },
  {
    castleId: "yuki-jo",
    name: "結城城",
    verdict: "fits",
    eraLordHouse: "結城氏",
    eraName: null,
    eraKamon: "右三つ巴",
    notes: [],
    sourceUrl: "https://www.city.yuki.lg.jp/kosodate-kyouiku/shougaigakushuu/bunkazai/bunkazai/shishitei/page003220.html",
  },
  {
    castleId: "tsuchiura-jo",
    name: "土浦城",
    verdict: "fits",
    eraLordHouse: "菅谷氏",
    eraName: null,
    eraKamon: null,
    notes: ["城主家は常陸小田氏直轄でなく家臣の菅谷氏", "菅谷氏の家紋未確認", "東端近く（領地・街道が切れる）"],
    sourceUrl: "http://ja.wikipedia.org/wiki/土浦城",
  },
  {
    castleId: "oshi-jo",
    name: "忍城",
    verdict: "fits",
    eraLordHouse: "成田氏",
    eraName: null,
    eraKamon: "月に三つ引両",
    notes: [],
    sourceUrl: "https://ja.wikipedia.org/wiki/%E5%BF%8D%E5%9F%8E",
  },
  {
    castleId: "iwatsuki-jo",
    name: "岩槻城",
    verdict: "fits",
    eraLordHouse: "太田氏→後北条氏",
    eraName: null,
    eraKamon: "桔梗紋",
    notes: ["1567年以降は後北条直轄（桔梗紋は太田氏、採用勢力はCJ判断）"],
    sourceUrl: "https://zh.wikipedia.org/wiki/%E5%B2%A9%E6%A7%BB%E5%9F%8E",
  },
  {
    castleId: "kofu-jo",
    name: "甲府城",
    verdict: "era-incompatible",
    eraLordHouse: null,
    eraName: null,
    eraKamon: null,
    notes: ["1591年築城開始。当時の甲府の拠点は躑躅ヶ崎館（既存城）"],
    sourceUrl: "https://www.pref.yamanashi.jp/maizou-bnk/ko-fu_zyou/koufu_jo_new/nenpyou.html",
  },
  {
    castleId: "takato-jo",
    name: "高遠城",
    verdict: "fits",
    eraLordHouse: "武田氏",
    eraName: null,
    eraKamon: "武田菱",
    notes: ["川タイル上に投影（近傍陸地タイルへの寄せが必要）", "諏訪氏でなく1550年代時点で武田氏"],
    sourceUrl: "https://www.inacity.jp/shisei/kakushuplanshiryo/rekishibunka/takatojo_keikaku.files/takatojyoseki_hozonkatuyoukeikaku_03.pdf",
  },
  {
    castleId: "ueda-jo",
    name: "上田城",
    verdict: "era-incompatible",
    eraLordHouse: null,
    eraName: null,
    eraKamon: null,
    notes: ["1583年築城開始（想定年代の直後）"],
    sourceUrl: "https://www.city.ueda.nagano.jp/uploaded/attachment/50626.pdf",
  },
  {
    castleId: "komoro-jo",
    name: "小諸城",
    verdict: "fits",
    eraLordHouse: "武田氏",
    eraName: null,
    eraKamon: "武田菱",
    notes: [],
    sourceUrl: "https://www.city.komoro.lg.jp/material/files/group/3/_Part3_01654717.pdf",
  },
  {
    castleId: "sunpu-jo",
    name: "駿府城",
    verdict: "needs-decision",
    eraLordHouse: "今川氏",
    eraName: "今川館",
    eraKamon: null,
    notes: ["近世駿府城は1585年築城。戦国期に置くなら今川館（正確な位置不明）", "南端近く（領地・街道が切れる）"],
    sourceUrl: "https://ja.wikipedia.org/wiki/%E9%A7%BF%E5%BA%9C%E5%9F%8E",
  },
  {
    castleId: "takashima-jo-suwa",
    name: "高島城",
    verdict: "era-incompatible",
    eraLordHouse: null,
    eraName: null,
    eraKamon: null,
    notes: ["1592年着工。当時の諏訪の拠点は上原城等", "諏訪湖タイル上に投影"],
    sourceUrl: "https://ja.wikipedia.org/wiki/%E9%AB%98%E5%B3%B6%E5%9F%8E",
  },
];

/** Placement issues that keep an era-fitting castle out of plain "ready".
 *  Kamon/faction dataset issues are superseded by the era verification
 *  above (the dataset faction is often an Edo-period lord), so only
 *  geometric issues count here. */
const PLACEMENT_ISSUES: ReadonlySet<ExpansionIssue> = new Set([
  "on-water",
  "on-river",
  "near-edge",
  "close-to-existing",
  "duplicate-tile",
]);

export interface CastleReadiness {
  verification: EraVerification;
  tier: ReadinessTier;
  placementIssues: readonly ExpansionIssue[];
}

export function readinessFor(
  verification: EraVerification,
  candidate: ExpansionCandidate | undefined,
): CastleReadiness {
  const placementIssues = (candidate?.issues ?? []).filter((i) => PLACEMENT_ISSUES.has(i));
  let tier: ReadinessTier;
  if (verification.verdict === "era-incompatible") {
    tier = "excluded";
  } else if (verification.verdict === "needs-decision") {
    tier = "needs-decision";
  } else if (
    verification.eraKamon !== null &&
    verification.notes.length === 0 &&
    placementIssues.length === 0
  ) {
    tier = "ready";
  } else {
    tier = "ready-with-notes";
  }
  return { verification, tier, placementIssues };
}

/** Join era verifications with the stage-1 expansion plan by castle id. */
export function stage1Readiness(plan: readonly ExpansionCandidate[]): CastleReadiness[] {
  const byId = new Map(plan.map((c) => [c.castleId, c]));
  return STAGE1_ERA_VERIFICATIONS.map((v) => readinessFor(v, byId.get(v.castleId)));
}

export function readinessByTier(
  readiness: readonly CastleReadiness[],
): Record<ReadinessTier, string[]> {
  const out: Record<ReadinessTier, string[]> = {
    ready: [],
    "ready-with-notes": [],
    "needs-decision": [],
    excluded: [],
  };
  for (const r of readiness) out[r.tier].push(r.verification.name);
  return out;
}
