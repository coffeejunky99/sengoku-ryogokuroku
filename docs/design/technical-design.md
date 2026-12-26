**戦国領国録**

**技術設計書 v0.1**

| **項目** | **内容**                                                 |
|----------|----------------------------------------------------------|
| 文書種別 | ソフトウェア技術設計仕様書                               |
| 対象     | 縦切り試作                                               |
| 基準仕様 | 戦国領国録 GDD v0.1                                      |
| 参照設計 | 戦国領国録 データ設計書 v0.1                             |
| 対象技術 | Phaser / React / TypeScript / Zustand / Vite / Capacitor |
| 作成日   | 2026年7月13日                                            |

**本書は実装方法を定義する。ゲーム仕様の追加・変更はGDDでのみ行う。**

# 目次

1\. 目的と適用範囲

2\. 技術目標

3\. 全体アーキテクチャ

4\. レイヤー構成

5\. ディレクトリ構成

6\. モジュール責務

7\. 状態管理

8\. Phaser・React連携

9\. ゲームループと時間進行

10\. 全国マップ

11\. 内政・武将・外交

12\. 軍団・行軍・攻城

13\. 合戦

14\. AIアーキテクチャ

15\. イベントシステム

16\. 永続化

17\. IndexedDB・SQLite抽象化

18\. エラー処理

19\. パフォーマンス

20\. UIアーキテクチャ

21\. モバイル対応

22\. テスト戦略

23\. ビルド・CI

24\. ログ・デバッグ

25\. セキュリティ

26\. アクセシビリティ

27\. バージョニング

28\. 実装フェーズ

29\. 今後の検討事項

30\. 完了条件

# 1. 目的と適用範囲

本書は『戦国領国録』縦切り試作のソフトウェア構造、責務分離、データフロー、テスト、永続化、モバイル展開を定義する。対象規模はGDDで定義された10城、30武将、4勢力である。

Git管理上の正本は本Markdown版である。DOCX版は人間向けの配布・レビュー用スナップショットとし、差異がある場合はMarkdown版を優先する。

- GDDを唯一のゲーム仕様書として扱う。

- データ設計書をデータ構造の基準として扱う。

- UI、ゲームロジック、描画、永続化を分離する。

- Codexが機能単位で安全に変更できる構造を優先する。

# 2. 技術目標

| **優先度** | **目標**       | **判定基準**                             |
|------------|----------------|------------------------------------------|
| 1          | 保守性         | 責務ごとに分割され、変更範囲が限定される |
| 2          | 可読性         | strict型、明確な命名、循環依存なし       |
| 3          | 拡張性         | 全国規模・複数シナリオへ拡張可能         |
| 4          | テスト容易性   | ドメインロジックがPhaser・Reactから独立  |
| 5          | パフォーマンス | 通常時60FPS、最低30FPS                   |

- TypeScript strictを必須とし、anyは禁止する。

- ゲームロジックをReactコンポーネントやPhaser Sceneへ直接書かない。

- 副作用は境界層へ閉じ込める。

- 同一入力に対して同一結果を返す純粋関数を優先する。

# 3. 全体アーキテクチャ

> Presentation  
> ├─ React UI  
> └─ Phaser Rendering  
> │  
> Application  
> ├─ Use Cases  
> ├─ Commands  
> └─ Queries / Selectors  
> │  
> Domain  
> ├─ Entities / Value Objects  
> ├─ Rules / Calculators  
> ├─ AI  
> └─ Events  
> │  
> Infrastructure  
> ├─ Data Loader  
> ├─ IndexedDB  
> ├─ SQLite  
> ├─ Asset Loader  
> └─ Logging

依存方向はPresentation → Application → Domainとする。InfrastructureはApplicationまたはDomainで定義したinterfaceを実装する。DomainからReact、Phaser、Capacitorへ依存してはならない。

# 4. レイヤー構成

| **レイヤー**   | **責務**                               | **禁止事項**           |
|----------------|----------------------------------------|------------------------|
| Presentation   | 画面表示、入力受付、描画               | ゲームルールの直接実装 |
| Application    | ユースケース実行、トランザクション境界 | UI固有処理             |
| Domain         | ルール、計算、状態遷移、AI判断         | 外部API・DBアクセス    |
| Infrastructure | 保存、読込、ログ、端末機能             | ゲーム仕様の判断       |

ドメインロジックはフレームワーク非依存とし、Vitestだけで検証可能にする。

# 5. ディレクトリ構成

> src/  
> app/  
> App.tsx  
> providers/  
> routes/  
> presentation/  
> react/  
> components/  
> screens/  
> hooks/  
> phaser/  
> scenes/  
> objects/  
> systems/  
> bridge/  
> application/  
> commands/  
> queries/  
> use-cases/  
> ports/  
> domain/  
> entities/  
> value-objects/  
> services/  
> rules/  
> ai/  
> events/  
> types/  
> state/  
> game-store.ts  
> ui-store.ts  
> selectors/  
> data/  
> master/  
> scenarios/  
> schemas/  
> infrastructure/  
> persistence/  
> indexeddb/  
> sqlite/  
> migrations/  
> logging/  
> assets/  
> tests/  
> fixtures/  
> helpers/  
> e2e/  
> specs/  
> docs/  
> GDD/  
> design/  
> codex/

# 6. モジュール責務

| **モジュール** | **主責務**                              |
|----------------|-----------------------------------------|
| time           | 0/1/2/4倍速、日付更新、自動停止          |
| map            | 城、街道、軍団位置、選択、カメラ        |
| domestic       | 内政命令、進捗、完了効果                |
| general        | 武将状態、移動、登用、俸禄              |
| diplomacy      | 外交関係、同盟、停戦、臣従              |
| army           | 軍団編成、行軍、補給                    |
| siege          | 包囲、強攻、降伏勧告                    |
| battle         | 部隊命令、戦闘解決、地形補正            |
| ai             | 内政、外交、軍事、合戦判断              |
| event          | 条件評価、選択肢、効果適用              |
| save           | 保存、読込、検証、移行                  |

モジュール間の変更は公開されたinterfaceまたはApplication Use Caseを通す。内部実装への直接参照は禁止する。

# 7. 状態管理

## 7.1 Zustandの分割

| **Store**     | **内容**                       |
|---------------|--------------------------------|
| gameStore     | GameState、ゲーム内状態        |
| uiStore       | 選択対象、開閉パネル、モーダル |
| settingsStore | 音量、自動停止、表示設定       |

- gameStoreは正規化されたRecord形式を保持する。

- 派生値はselectorで算出し、重複保存しない。

- Reactは必要なselectorだけ購読する。

- Phaserはstore全体を購読せず、Bridgeから差分イベントを受け取る。

> const selectOwnedCastles = (state: GameStore, clanId: ClanId) =\>  
> Object.values(state.game.castles).filter(  
> (castle) =\> castle.ownerClanId === clanId,  
> );

# 8. Phaser・React連携

PhaserとReactは直接互いの内部状態を操作せず、型付きBridgeを介して通信する。

> type GameBridgeEvent =  
> \| { type: "castle-selected"; castleId: CastleId }  
> \| { type: "army-selected"; armyId: ArmyId }  
> \| { type: "open-battle"; battleId: BattleId }  
> \| { type: "map-state-updated"; payload: MapRenderDto };  
>   
> interface GameBridge {  
> emit(event: GameBridgeEvent): void;  
> subscribe\<T extends GameBridgeEvent\["type"\]\>(  
> type: T,  
> listener: (event: Extract\<GameBridgeEvent, { type: T }\>) =\> void,  
> ): () =\> void;  
> }

- Bridgeイベントは判別可能unionで定義する。

- unsubscribe関数を必須とし、React StrictModeの二重購読を防ぐ。

- Phaser Sceneの再生成時に購読を破棄する。

- DOMイベントや任意文字列イベントを直接使用しない。

- MapSceneやPhaser Bridgeへ毎frameのdeltaまたはsimulation tickを送信しない。

# 9. ゲームループと時間進行

描画フレームとゲームシミュレーション更新を分離する。

## 9.1 正式な時間定数

```ts
const SIMULATION_STEP_MS = 250;
const SIMULATION_TICKS_PER_GAME_DAY = 4;
const MAX_SIMULATION_TICKS_PER_FRAME = 8;

type TimeScale = 0 | 1 | 2 | 4;

interface SimulationClock {
  timeScale: TimeScale;
  accumulatorMs: number;
}
```

4 simulation tickでゲーム内時間が1日進む。1倍速では実時間1秒でゲーム内1日、2倍速では2日、4倍速では4日進む。0倍速ではsimulation tickを生成しない。

縦切り試作の初期GameDateは1561-09-01、初期timeScaleは`0`とする。全国マップUIでは日付を`YYYY/MM/DD`形式で表示する。

## 9.2 更新ループの所有者

| **処理** | **所有者・方式** |
|----------|------------------|
| ブラウザ描画通知 | React側の専用hookがrequestAnimationFrameを所有 |
| 固定step変換 | Application層のfixed-step runner |
| 日付検証・加算 | Domainの純粋関数 |
| 全国マップ描画 | Phaserの描画ループ |

- requestAnimationFrameのdeltaをApplication層のfixed-step runnerへ渡す。
- Domainへ渡す値は非負整数のsimulation tick数だけとする。
- 実時間deltaをDomainの権威的入力にしない。
- Phaser `update()`を権威的シミュレーションの起点にしない。Phaser Sceneの生成・停止・再生成とゲーム状態の進行を分離するためである。
- `setInterval`および再帰的`setTimeout`は使用しない。
- MapSceneやPhaser Bridgeへ毎frameのdeltaまたはsimulation tickを送信しない。

## 9.3 fixed-step runner

- `accumulatorMs`と前回frame timestampはrunner内部のruntime状態とする。
- 受け取ったrAF deltaへ現在のtimeScaleを適用し、固定stepへ変換する。
- `timeScale`が`0`の場合はaccumulatorへdeltaを追加しない。
- 通常の手動速度変更ではaccumulatorを維持する。
- 速度変更操作だけではsimulation tickを即時生成せず、ゲーム内日付を進めない。
- 1frameで処理するsimulation tickは最大8とする。
- 実行時にも正式な速度4種を検証し、積算時間が有限かつJavaScript数値の安全な範囲を超えない場合だけ更新する。不正な入力は積算時間を変更せず拒否する。通常の積み残しtick、速度、日付ルールは変更しない。
- フォアグラウンド中に8tickを超えた未処理分はaccumulatorへ保持し、後続frameで処理する。
- `accumulatorMs`、requestAnimationFrame ID、前回frame timestamp、未処理の描画deltaはGameStateへ保存しない。

## 9.4 一時停止と停止要求

```ts
type AutoPauseReason =
  | "declaration_of_war"
  | "enemy_entry"
  | "battle_start"
  | "siege_start"
  | "important_death"
  | "historical_event"
  | "low_treasury";
```

- `timeScale`はgameStoreで管理する。
- 0倍速ではsimulation tickだけを停止し、React UIとPhaser描画を継続する。
- 停止中も全国マップのパン、ズーム、城選択を操作可能とする。
- 重要通知による自動停止はAutoPauseReasonとsettingsStoreの設定をApplication層で照合する。
- 自動停止設定7条件の初期値はすべて`true`とする。
- 有効な停止理由では`timeScale`を`0`へ変更し、無効な理由では変更しない。
- プレイヤーの意思決定による停止はAutoPauseReasonとは別の共通停止要求契約 `requestDecisionPause` として扱う。通知設定に依存せず、未処理のフレーム時間だけを破棄し、処理済みtickとゲーム内日付は保持する。
- React画面はgameStoreの時間状態を直接変更せず、Application層の共通停止処理を呼び出す。
- 自動停止または意思決定画面の終了後に以前の速度へ自動復帰しない。

## 9.5 background lifecycleとcleanup

- documentが非表示になった時点で`timeScale`を`0`へ変更する。
- background移行時はaccumulator、未処理tick、前回frame timestampを破棄する。
- background滞在時間はゲーム内時間へ加算しない。
- foreground復帰後も0倍速を維持し、自動再開しない。
- background停止は設定で無効化できない。
- 履歴のページ退避（`pagehide`）も同じバックグラウンド停止として処理する。`pageshow` と document の表示が両方成立した後だけ描画時刻の基準を再取得し、停止速度は維持する。2種類の通知が重なっても停止を重複要求しない。
- React hookのcleanupではrequestAnimationFrameをキャンセルし、`visibilitychange`・`pagehide`・`pageshow` listenerを解除する。
- React StrictModeのeffect再実行時もrequestAnimationFrame loopを二重起動しない。

## 9.6 決定性

同じ初期GameState、同じ速度変更列、同じsimulation tick列を与えた場合、描画FPS、端末性能、requestAnimationFrameの呼び出し分割にかかわらず同じ結果を生成することを決定性の正式な定義とする。

- simulation結果は固定stepとDomainへ渡されたtick列だけで決定する。
- Phase03ではRNGを使用せず、決定性テストは時間状態だけを対象とする。
- Phase03ではRngStateの具体型、RNGアルゴリズム、乱数生成処理を定義しない。
- RNGを最初に使用するPhaseでGDDおよび設計書を更新してから正式導入する。

# 10. 全国マップ

| **要素** | **Phaser実装**             |
|----------|----------------------------|
| 城       | 再利用可能なGameObject     |
| 街道     | Graphicsまたは静的レイヤー |
| 軍団     | オブジェクトプール対象     |
| 勢力範囲 | 低頻度更新レイヤー         |
| 選択表示 | 専用オーバーレイ           |
| カメラ   | パン、ズーム、境界制限     |

- 城や軍団の表示オブジェクトへゲーム状態を直接保持しない。

- 描画用DTOから表示を同期する。

- 将来の城外観は、正式仕様で決まった段階を描画側へ渡す。PhaserやReactが農業値・防御値から独自に段階を決めない。Phase02の地図マーカーと勢力表示はそのままとする。

- 画面外のラベル・エフェクトは非表示にする。

- 城名ラベルは描画DTOの名称をマーカー下に表示する。既存の勢力色・識別記号と選択範囲を変えず、城ごとに表示オブジェクトを再利用する。

- 10城規模でも全国版への拡張を想定し、全件再生成を避ける。

- GDD §7.3 の将来方針では、地形タイル、街道、城・勢力、UIを描画責務別に分ける。広域と拡大で情報密度を変えても、正式マスターと選択・移動のゲーム状態は共有する。描画タイルからゲームルールを導出せず、未承認の地形配置・閾値は非公開の描画試作用に隔離する。

# 11. 内政・武将・外交

各操作はCommandとしてApplication層へ渡し、Domain検証後に状態を更新する。

> interface StartDomesticTaskCommand {  
> readonly castleId: CastleId;  
> readonly generalId: GeneralId;  
> readonly taskType: DomesticTaskType;  
> }  
>   
> type CommandResult\<T\> =  
> \| { ok: true; value: T }  
> \| { ok: false; error: DomainError };

- UIは成功率・費用・所要時間の予測をQueryで取得する。

- 実行時に再検証し、表示後に状態が変化した場合の不正操作を防ぐ。

- 外交結果はAI判断ログと理由コードを生成する。

Phase06準備：勢力IDの順序を正規化したペアキーと8つの排他的関係状態を検証し、臣従の所属・条約期限・履歴・日付を整合させる。更新は外部の承認済みルールが明示した解決済み条件と直前状態を受け、古い結果や履歴の巻き戻しを拒否する。条約期限の到達判定はゲーム日付で行う。宣戦条件、成功率、資金、期限後の状態、AI判断、時計・UIへの接続は共通ドメインでは未確定・未実装。

- ゲームルール上のエラーは例外ではなくDomainErrorとして返す。

海津城の開発確認用経路では、発注時に再検証して費用を一度だけ引き、完了日に効果を上限内で適用する。月初と完了が同日なら、完了前の値で先に入金し、同じ月の入金を重ねない。試作のメモリ内復元は通常セーブ・端末保存から隔離する。具体値は[GDD第8章](../GDD/GDD.md#8-城と内政)を参照する。

# 12. 軍団・行軍・攻城

| **機能** | **実装方針**                     |
|----------|----------------------------------|
| 軍団編成 | 不変条件検証後に一括更新         |
| 経路探索 | 街道グラフ上の最短所要時間       |
| 行軍     | 開始時に経路を確定、tickで進捗   |
| 補給     | 定期tickで軍団資金を減算         |
| 攻城     | 状態機械で包囲・強攻・降伏を管理 |

> type SiegeState =  
> \| { type: "none" }  
> \| { type: "encirclement"; startedAt: GameDate; progress: number }  
> \| { type: "assault"; phase: "preparing" \| "fighting" \| "resolved" }  
> \| { type: "negotiation"; requestedAt: GameDate };

行軍中の軍団を城所属と同時に扱わない。位置状態は一意に表現する。

Phase07準備：経路探索は承認済み街道グラフに対し、ルールサービスが明示した各辺の所要シミュレーションtick・通行可否を入力とする。未設定の速度・時間・外交条件・補給量を地図の距離や描画から補完しない。経路決定は最短時間、同値の場合は安定ID順で再現可能とし、移動位置は経過tickから排他的に算出する。現在は純粋関数のみで、軍団編成・外交上の通行条件・補給・ゲーム時計・描画への接続は未実装。

# 13. 合戦

合戦は全国マップとは別のPhaser Sceneで実装し、DomainのBattleStateを描画する。

| **構成**           | **責務**                           |
|--------------------|------------------------------------|
| BattleDomain       | 命中、損害、士気、疲労、地形補正   |
| BattleScene        | 部隊表示、入力、カメラ、エフェクト |
| BattleAI           | 命令候補評価                       |
| BattleResultMapper | 全国状態へ結果反映                 |

- 命令入力中の一時停止を可能にする。

- 最大5対5部隊を前提とする。

- 衝突判定・射程計算と演出を分離する。

- パーティクルはオブジェクトプールを利用する。

- 戦闘結果の乱数は保存可能なRNGから取得する。

# 14. AIアーキテクチャ

> Observe -\> Generate Candidates -\> Score -\> Select -\> Execute -\> Log Reasons

| **AI** | **評価対象**                           |
|--------|----------------------------------------|
| 内政AI | 収入不足、民忠、治安、防御、訓練       |
| 外交AI | 距離、隣接、戦力差、友好、共通敵、性格 |
| 軍事AI | 目標価値、到達時間、防衛余力、補給     |
| 合戦AI | 地形、兵科、士気、側背面、撤退条件     |
| 従属AI | 宗主方針、自勢力防衛、指定目標         |

- AIはルールベースとし、機械学習モデルを使用しない。

- 候補ごとのスコア内訳を保存できる構造にする。

- 乱数だけで行動を選択しない。

- 重要判断はUIで理由を表示可能にする。

# 15. イベントシステム

イベント条件・選択肢・効果は構造化データとして読み込み、登録済み評価器・効果適用器で処理する。

> interface EventConditionEvaluator {  
> supports(type: EventConditionType): boolean;  
> evaluate(condition: EventCondition, state: GameState): boolean;  
> }  
>   
> interface EventEffectApplier {  
> supports(type: EventEffectType): boolean;  
> apply(effect: EventEffect, state: GameState): GameState;  
> }

- eval、Functionコンストラクタ、任意スクリプト実行は禁止する。

- イベント発火はtick終了後の安全なタイミングで処理する。

- oncePerGameイベントは履歴で重複発火を防ぐ。

# 16. 永続化

Application層は保存先を意識せず、SaveRepository interfaceへ依存する。

> interface SaveRepository {  
> list(): Promise\<readonly SaveMetadata\[\]\>;  
> load(saveId: string): Promise\<SaveEnvelope\>;  
> save(envelope: SaveEnvelope): Promise\<void\>;  
> delete(saveId: string): Promise\<void\>;  
> }

1.  GameStateをスナップショット化する。

2.  スキーマ検証と整合性検証を行う。

3.  checksumを計算する。

4.  一時領域へ書き込む。

5.  読込確認後に正式スロットへ置換する。

6.  失敗時は既存セーブを維持する。

# 17. IndexedDB・SQLite抽象化

| **環境**      | **実装**                |
|---------------|-------------------------|
| Web           | IndexedDbSaveRepository |
| iOS / Android | SqliteSaveRepository    |
| テスト        | InMemorySaveRepository  |

- Repository契約テストを3実装へ共通適用する。

- Capacitor判定をDomainやUIへ散在させない。

- Webとモバイルで保存形式SaveEnvelopeを共通化する。

- SQLiteテーブルはセーブ単位のメタデータとpayloadを分離できる構造にする。

# 18. エラー処理

| **分類**            | **例**                   | **処理**                       |
|---------------------|--------------------------|--------------------------------|
| DomainError         | 資金不足、不正な軍団編成 | UIへ理由表示                   |
| ValidationError     | JSON不正、参照欠落       | 起動・ロード中断               |
| PersistenceError    | 保存失敗、容量不足       | 既存データ維持、再試行案内     |
| InfrastructureError | 素材読込失敗             | フォールバックまたはエラー画面 |
| UnexpectedError     | 未想定例外               | ログ記録、致命画面             |

- 例外を握り潰さない。

- ユーザー向け文言と開発者向け詳細を分離する。

- Promise rejectionを未処理で残さない。

- Error BoundaryをReact画面境界へ配置する。

# 19. パフォーマンス

| **対象** | **方針**                                       |
|----------|------------------------------------------------|
| React    | selector最小化、memo、安定した参照             |
| Phaser   | プール、カリング、差分更新                     |
| AI       | 更新頻度を分散、全勢力同一tick評価を避ける     |
| セーブ   | 必要時のみシリアライズ、UIスレッド占有を抑える |
| データ   | 正規化Record、ID直接参照                       |

- 通常時60FPS、最低30FPSを目標とする。

- 不要なオブジェクト生成を避ける。

- プロファイル結果なしに早計な最適化を行わない。

- 性能劣化には再現シナリオと計測値を残す。

# 20. UIアーキテクチャ

| **UI種別**         | **実装**                      |
|--------------------|-------------------------------|
| 画面・パネル       | React                         |
| 全国マップ         | Phaser                        |
| 合戦フィールド     | Phaser                        |
| モーダル・イベント | React                         |
| HUD                | Reactを基本、必要時のみPhaser |

- 全端末の横画面を基準とし、幅と高さの少ないスマートフォン横画面を優先して検証する。地図を主領域、操作・詳細を必要に応じて横の領域または重ねるパネルとして配置する。

- 主要操作は画面下部へ配置する。

- 長押しを必須操作にしない。

- 重要命令は予測値と確認を表示する。

- UIはドメイン状態を直接変更せずCommandを発行する。

# 21. モバイル対応

| **項目**         | **方針**                       |
|------------------|--------------------------------|
| アプリ化         | Capacitor                      |
| 画面方向         | 全端末・全画面で横画面基本 |
| 安全領域         | CSS env(safe-area-inset-\*)    |
| 入力             | Pointer Eventsで統一           |
| バックグラウンド | 強制停止、経過時間と未処理tickを破棄 |
| 端末回転         | 状態を維持し再レイアウト       |

縦画面では横画面への案内を行い、回転時は状態を維持して再レイアウトする。ブラウザの強制回転やネイティブの方向固定の方法は別途実機検証し、OSの制約を回避しない。

documentの`visibilitychange`をWeb版のbackground lifecycle境界として使用する。foreground復帰後も0倍速を維持し、プレイヤーが速度を再選択するまで再開しない。

# 22. テスト戦略

| **層**      | **ツール**               | **対象**                         |
|-------------|--------------------------|----------------------------------|
| Unit        | Vitest                   | 計算、状態遷移、AIスコア         |
| Integration | Vitest                   | Use Case、Repository契約、Bridge |
| Component   | Vitest + Testing Library | React UI                         |
| E2E         | Playwright               | 新規開始、内政、出兵、保存・読込 |
| Visual      | Playwright screenshot    | 主要画面のレイアウト             |

- ロジック追加時は正常系・境界値・不正入力をテストする。

- バグ修正時は再発防止テストを追加する。

- 乱数利用テストは固定seedを使用する。

- セーブ・ロード後の状態一致を検証する。

- 主要操作をスマートフォン横画面（狭い高さ）でもE2E検証する。幅の模擬、実ブラウザ、実機テストは分けて記録し、幅の模擬をiOS・Androidの実機確認に数えない。

時間進行では次を追加検証する。

- Unit: 250ミリ秒固定step、4tick/日、0/1/2/4倍速、最大8tick/frame、GameDate検証・加算、決定性。
- Integration: gameStoreとsettingsStore、重要通知停止、意思決定停止、background停止、Phaser描画継続。
- Component: YYYY/MM/DD表示、速度操作、React StrictModeでの単一loop、cleanup。
- E2E: 停止中のパン・ズーム・城選択、background滞在時間の非加算、復帰後0倍速、端末FPSに依存しない結果。

# 23. ビルド・CI

> Required checks:  
> 1. npm run lint  
> 2. npm run typecheck  
> 3. npm run test  
> 4. npm run build  
> 5. npm run test:e2e (対象変更時)

- ViteでWebビルドを行う。

- GDD第31章の無料Web公開方針に従い、静的ビルドをブラウザで利用できる配信構成を優先する。既存の端末内保存を維持し、有料の常設バックエンド・独自ドメインを前提にしない。GitHub Pagesなどの無料候補は公開前に現行の条件・サブパス・再読み込み・Web実機を検証し、所有者の承認後に公開する。

- CIはGitHub Actionsを使用する。

- mainへの統合前に必須チェックを通す。文書のみの変更でも差分と参照先を確認し、ゲーム本体の未検証差分を混ぜない。mainへの統合は配布・ストア提出・実機検証の代わりにはならない。

- 依存更新と機能実装を同一コミットへ混在させない。

- Conventional Commitsを使用する。

# 24. ログ・デバッグ

| **ログ**    | **内容**                 |
|-------------|--------------------------|
| domain      | 重要な状態遷移と失敗理由 |
| ai          | 候補スコア、選択理由     |
| save        | 保存・読込・移行結果     |
| performance | 長時間tick、描画遅延     |
| error       | 例外、スタック、文脈     |

- 本番では詳細ログを抑制する。

- console.logを残さずLogger interfaceを使用する。

- 個人情報は記録しない。

- AI判断ログはデバッグUIから確認可能な設計にする。

# 25. セキュリティ

- 外部データはunknownとして検証する。

- イベントやセーブデータから任意コードを実行しない。

- HTML文字列を直接描画しない。

- 依存ライブラリの脆弱性を定期確認する。

- 縦切り試作ではオンライン通信・アカウント・個人情報を扱わない。

# 26. アクセシビリティ

- 勢力識別を色だけに依存しない。

- タッチ対象を十分な大きさにする。

- テキストサイズ設定を用意する。

- モーション低減設定を用意する。

- React UIには適切なラベルとフォーカス順を設定する。

- キーボード・マウス・タッチ入力を可能な範囲で共通化する。

# 27. バージョニング

| **対象**       | **方式**                      |
|----------------|-------------------------------|
| アプリ         | Semantic Versioning           |
| セーブスキーマ | 独立したschemaVersion         |
| マスターデータ | データ版をシナリオへ記録      |
| 移行処理       | fromVersion → toVersionの連鎖 |

公開後のID変更は原則禁止する。変更が必要な場合はデータ移行表とセーブ移行を同時に実装する。

# 28. 実装フェーズ

| **Phase** | **内容** | **主要成果** |
|---|---|---|
| 01 | プロジェクト初期構築 | Vite、React、Phaser、TypeScript、Zustand、テスト、CI |
| 02 | 全国マップ | 城、街道、勢力識別、カメラ、選択、表示基盤 |
| 03 | 時間進行 | 250ms固定step、4tick/日、0/1/2/4倍速、自動停止 |
| 04 | 城と内政 | 城詳細、内政命令、進捗、完了効果 |
| 05 | 武将 | 武将状態、移動、登用、俸禄 |
| 06 | 外交 | 友好、同盟、停戦、宣戦、臣従 |
| 07 | 軍団と行軍 | 軍団編成、経路探索、移動、補給 |
| 08 | 攻城戦 | 包囲、強攻、降伏勧告、落城処理 |
| 09 | 合戦 | 部隊、地形、兵科、士気、疲労 |
| 10 | AI | 内政・外交・軍事・合戦AI、理由ログ |
| 11 | イベント | 歴史イベント、条件、選択肢、効果 |
| 12 | セーブ・ロード | IndexedDB、SQLite、移行、破損復旧 |
| 13 | モバイル対応 | Capacitor、iOS、Android、タッチ最適化 |
| 14 | リリース準備 | 総合テスト、性能確認、公開準備 |

Phase02は全国マップだけを対象とし、時間進行はPhase03で実装する。

# 29. 今後の検討事項

以下はGDDで具体仕様が定義されておらず、本書では実装仕様として固定しない。

Phase03の時間定数、開始日、初期速度、暦、停止・復帰動作はすべて確定済みであり、本節の検討対象外とする。

- 具体的なゲーム数値・計算式

- ネイティブアプリの画面方向固定の方式と実機動作

- 戦場マップの具体的な座標・サイズ

- AI評価重みの具体値

- 自動保存の正確なタイミング競合処理

- 正式版の全国規模におけるLOD閾値

- App Store・Google Play向け課金実装

必要時は仕様変更提案を作成し、承認後にGDDを更新してから実装する。

# 30. 完了条件

- レイヤー間の依存方向が守られている。

- DomainがReact・Phaser・Capacitorに依存していない。

- PhaserとReactが型付きBridgeで連携する。

- ゲームロジックがVitestで単体テスト可能である。

- Webとモバイルの保存先がRepositoryで抽象化される。

- AI判断理由を記録・表示できる。

- lint、typecheck、test、buildが成功する。

- スマートフォン横画面viewportで主要操作が成立する。

- GDDにない仕様を独断で実装していない。

# 付録A. 依存ルール

> Allowed:  
> presentation -\> application  
> presentation -\> state  
> application -\> domain  
> infrastructure -\> application ports  
> infrastructure -\> domain types  
>   
> Forbidden:  
> domain -\> react  
> domain -\> phaser  
> domain -\> capacitor  
> domain -\> infrastructure  
> react component -\> persistence implementation  
> phaser scene -\> zustand internal mutation

# 付録B. 代表的なユースケース

> User taps "農業開発"  
> -\> React requests preview query  
> -\> UI displays cost / duration / expected effect  
> -\> User confirms  
> -\> StartDomesticTaskUseCase executes  
> -\> Domain validates general, castle, treasury  
> -\> GameStore commits state  
> -\> Bridge emits castle-state-updated  
> -\> Phaser updates only the affected castle  
> -\> UI notification is displayed

# 付録C. 変更履歴

| **版** | **日付**   | **内容**                                    |
|--------|------------|---------------------------------------------|
| v0.1   | 2026-07-13 | GDD v0.1およびデータ設計書 v0.1に基づく初版 |


## Phase04 海津城試作の農業開発処理

開始時は見積もりを再計算してから、成功時のみ費用を一度引き、進行中の命令と完了日を返す。完了判定はゲーム内の日付を使い、命令が有効で完了日以降の場合に限り、開始時の見込み上昇を城の現在の上限内で反映し、命令を完了状態にする。この処理に画面表示・保存・人口回復・月次収入の更新は含めない。

開発用の海津城状態は明示的な初期化でのみ有効化する。ゲーム時計の処理で日付が変わった場合は、経過した各日を順に処理し、月初入金を当日完了に先立って行う。日付、計上年月、資金、完了結果は同じストア更新で反映する。時計リセット時には試作状態を破棄する。通常の起動、セーブ、画面および他の城には接続しない。

海津城の試作表示向けの読み取りモデルは、選択中の城と試作対象が一致する場合のみ、現在の能力値・資金・見積もり・命令状態・残日数を返す。計算や参照だけでは命令を開始せず、状態を変更しない。

海津城試作の商業振興も農業開発と同じ命令枠・時計を使う。市場や港に対する補正経路はまだないため、この固定試作条件から外れる場合は開始不可とする。読み取りモデルの残り日数は命令ごとの完了日から取る。

明示的な海津城試作の初期化とチェックポイント復元では同じ試作マスターの商業上限を要求し、出力できない初期状態を作らない。初期化時に所有勢力・城主（未任命なら null）・施設のID形式も復元と同じ条件で検査する。施設の有無による商業命令の可否は別に判定する。

海津城の試作チェックポイントは専用の読み書き契約とし、日付、積み残しtick、資金、最新の月初計上年月、城・上限、命令を含む。通常のセーブ、端末への書き込み、復元ボタンとは接続しない。試作外の形式、日付と状態の不一致、異なる城、二重命令、未来の計上年月は受け付けない。 JSONの同名プロパティ（エスケープ表記で同じ名前になる場合、同じ値の重複も含む）は読み取り時に拒否する。後勝ちで月初計上・資金・命令データを解釈せず、既存の有効な試作状態を維持する。

海津城試作の明示的なメモリ内復元では、契約の検証と時計の構築を先に済ませてから、日付・積み残しtick・試作状態を一括で置き換える。復元直後の時計は0倍速とし、未処理のフレーム時間は引き継がない。失敗時は現在の時計と状態を維持する。通常セーブの読み書き、ブラウザ保管、画面からは呼ばない。

海津城試作専用の保管契約はメモリ内でのみ、入力検証→一時枠→完全一致の読み戻し→置き換えを行う。欠損、読戻し差分、置き換え失敗のときは前の値を保持する。一時枠は片付ける。枠を作り直すとデータは残らず、端末保管・通常セーブ・画面との接続はない。

海津城試作の復元データに計上年月がある場合、チェックポイント日付の年月と一致しなければならない（稼働中は毎月初を順に通過するため）。起動月は計上前の null を許容し、月初に試作を明示開始しても同日の収入は遡って加えない。

海津城で商業振興が進行中の間は、別命令で商業値や上限は変わらない。復元時は進行中の見込み上昇が開始見積もりと一致する場合だけ受け付ける。完了済みの見込み値は完了後の能力値から再計算しない。

進行中の農業開発は、承認済みの政治範囲と現在の上限から得られる見込み上昇だけを復元する。開始時の武将の政治値は試作保存に含まれないため、個々の武将の政治値と一致する証明ではない。上限までの残りが基礎上昇より小さい場合は、その残りに一致する値を有効とする。完了済み命令は現在値から再計算しない。ただし海津城の試作中に対応する能力値が下がる処理はないため、現在値が記録した増加分を下回る完了済み記録は復元しない（農業・商業共通）。

海津城試作の農業開発と商業振興は、城状態または上限の検証に失敗した場合、見積もり・命令開始のどちらでも `invalid_input` を返し、資金や命令を変更しない。想定外の例外は隠さない。

農業・商業の完了日、実行可否、復元時の予定日照合、残日数表示はDomainの共通暦日比較・日数加算を使用する。既存の暦と期間は変えず、端末時刻には依存しない。

海津城試作の命令開始では、復元時と同じ形式検査を命令ID・担当武将IDに行う。形式違反なら資金を引かず命令を作らない。武将マスターでの実在・配属はこの検査には含めない。

試作初期化では参照配列の長さ取得・複製より先に共通の城状態検証を行う。不正な配列は初期化を拒否し、既存の時計と状態を保持する。復元時は単一命令を一時的な正規化Recordに投影し、城から命令への共通の順方向参照検証も行う。試作の単一命令制約・既存の復元形式・通常セーブの隔離は変えず、本番の正規化ストアを接続するものではない。

海津城試作の復元・日付演算では、JavaScriptで整数を正確に表せる範囲の正の年のみを受け付ける。精度を失った年を復元して既存の時計・城状態を置き換えない。これはデータ形式の検証であり、ゲーム内の新たな年代上限や進行ルールではない。

農業・商業の開始命令は、見積もりの再検証に続き、共通の開始日・完了日生成処理で入力日と予定日を検証する。存在しない日付、欠落・不正な日付項目、または予定日の年が正確な整数範囲を超える場合は `invalid_input` を返し、資金・城・命令を変更しない。既存の期間、効果、暦の規則は変更しない。

暦のtick消費では進行先の日付と余りtickを確定できることを先に検証し、日付加算が失敗した場合は進行途中の日付や余りtickを内部時計に残さない。正確な年の範囲を超える入力は拒否し、元の試作状態から有効な入力を再実行できるようにする。通常の月・年・閏日の進行規則は変更しない。

暦の読み取り補助 `nextMonthBoundary` は指定日より後の次の月初と、その日までの残日数を返す。暦の正確な整数範囲外となる次の月は算出不可とする。入金処理・時間進行・本番の画面やセーブには接続せず、既存の暦規則を変更しない。

参照作品：[ポケット戦国の開発者提供スクリーンショットおよび説明](https://apps.apple.com/jp/app/id1114284578)（確認日 2026-12-23）。地図を広く使用し、日付・資金等の要約と操作を端に配置、詳細・命令は必要時に開く操作性、地形の形と明瞭な道路・城の識別を参考にする。素材、配色や具体的UIの複製、数値・ルールの転用はしない。全体地図・拡大・縮小へのアクセスを画面内に用意し、狭い横画面・回転後の利用を検証する。

暦の日数加算は400年周期の正確な商・余りに分解する。大きな日数でも1日ごとの反復を行わず、年の安全整数上限を超える結果は拒否する。暦・月初・命令の期間や効果は変更しない。

海津城試作の月初入金・命令完了・暦進行を評価する際は、フレームの積算時間と日付・余りtickを独立した候補として保持し、全処理が成功してからストアと内部時計へ反映する。既存の検証で入金等が拒否された場合、以前の有効な日付・余りtick・積算時間・資金・命令を保つ。既存ルール・数値・通常セーブは変更しない。

海津城試作の複数日進行では、月初と進行中命令の完了日だけを時系列で処理し、状態変化のない日を反復しない。月初ごとの入金計算・順序・計上年月を維持し、完了と月初が同日なら入金を先に行う。候補状態の原子的な反映と既存の検証は維持し、時間速度・収入額・命令費用・期間・効果・通常セーブの規則は変更しない。
