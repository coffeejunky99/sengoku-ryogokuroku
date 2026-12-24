# AK map module (feat/ak-map-module)

AK（マップ開発責任者）の独立モジュール。ゲームルール・状態は持たず、CJがDTOで統合する。

## 内容
- `tile-map.ts` — 型・検証・領地試作割当・LOD・城下町/宿場装飾・日本全体オーバービューDTO
- `TileMapRenderer.ts` — Phaser描画（地形・街道・領地色面・家紋旗・城stage・LOD・城タップ）
- `data/tile-map.v3.json` — 実地形タイル（96×116、10城・4勢力・13街道）。城は史実所在地の緯度経度から配置
- `data/japan-overview.v9.json` / `data/routes-historical.v8.json` — 最広域オーバービュー／街道史実注記
- `assets/castle_stage_1..5.svg` — 独自素材
- `demo.ts` + ルート `map-demo.html` — 単体試遊デモ（横画面基本・縦画面は回転案内、ドラッグ移動、ホイール/ピンチ/ボタン拡大縮小、城タップ情報、左上「凡例」開閉（地形6色＋勢力4色・家紋名、描画パレットと同期、出典明記）。城SVGは `?url&no-inline` 必須：インライン化されるとPhaserのatobで起動不能になる）

## 出典
- 海岸線・利根川：Natural Earth 10m（パブリックドメイン）
- 標高分類：国土地理院 標高タイル（基盤地図情報数値標高モデル DEM10B）。出典「国土地理院（地理院タイル）」明記＋編集・加工。公開時の出典表示位置はCJ統合時に決定
- 河川（利根川以外）・湖：概略配置。国土数値情報W05は非商用許諾のため埋め込んでいない
- 城座標・生成由来・分類基準・未確認事項：`data/castles-real-coords.md`（2026-12-24収録。単体デモ凡例にも出典リンク）

## 試遊（12/27）
1. `npm ci && npm run dev` → `http://localhost:5173/map-demo.html`（待受は127.0.0.1のみ。LAN公開になる `--host` 単独は使わない）
2. または `npm run build && npm run preview` → `/map-demo.html`
3. ゲーム本体は `/`（CJ統合ビルド）

## 未確認・CJ判断事項
- Phaser実描画の目視・実機タッチ/ピンチ（AK環境では未実施。CJ独立レビューでChromium実描画確認済み、再現不具合2件はAK修正済み。回帰は `e2e/specs/map-demo.spec.ts`）
- v1実座標の採用可否、国人勢力の家紋、領地の正式仕様、城stage割当、全国拡張の要否
- mainマージ・公開・デプロイはCJ検証まで行わない
