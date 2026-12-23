# 全国城・武将・家系 参考データ（CJ UI表示用）

ユーザー指示（2026-12-23）で準備した参考データ。**12/27試遊版（vertical slice）の範囲外**であり、ゲームルール・既存10城データは変更していない。本番採用はGDD改訂とCJ承認が前提（AGENTS.md §21）。

## ファイル
- `castles-japan.json` — 全国108城（既存試遊10城含む）。型・検証は `../castles.ts`、テスト `../castles.test.ts`
- `warlords-japan.json` — 武将・家系。型・検証は `../warlords.ts`。武将の `homeCastleIds` は城idを参照し、城の城主名から武将を辿れる

## 選定基準
戦国期に勢力拠点・合戦・政治の中心となった主要城を、地方バランスよく独自選定。ポケット戦国の城リスト・文章は使用していない。将来300城規模へ拡張できるよう、idは安定したケバブケース（例 `sendai-jo`）。ゲーム側ID体系（`castle_kofu` 形式）へ移す場合はCJ側で対応表を作る。

## スキーマ（城）
id / name / reading / aliases / oldProvince（旧国名）/ prefecture / municipality / lat・lon（史実所在地）/ builtYear（不詳はnull、注記はbuiltYearNote）/ builder / lords（城主・勢力変遷）/ faction（代表勢力）/ kamon（未確認はnull）/ castleType / summary（UI短文120〜200字）/ detail（200〜400字）/ battles / currentStatus / sources（出典URL）/ checkedAt / confidence / note

## 出典方針・未確認
- 公式・自治体・文化財・博物館を優先。得られない城は事典・解説サイトを出典とし confidence を下げた
- 歴史概要は出典を要約した独自文章（転載なし）
- 家紋は出典で確認できたもののみ記入（未確認62城はnull）。家紋アイコン表示には追加調査が必要
- 築城年は着工/完成/伝承が城により異なるため builtYearNote と併せて読む。不詳22城はnull
- 座標は史跡代表点（山城は主郭付近）。測量精度ではない
- faction は「代表的な城主家」で統一したが、戦国期基準か江戸期基準かはCJ判断事項

## 武将・家系
- traits は出典に基づく特徴（性格・戦術・内政・外交）。逸話は「伝承」と明記。ゲーム用パラメータは含めていない（史実評価と混同しないため。数値化はCJ/GDD側で案として分離）
- 家系は familyId / fatherId / memberIds で系図を辿れる形。収録外の父は fatherName のみ
