# RV129-01 修正報告

対象：Draft PR #129 / feat/period-slider-final-layout。修正前Head c5ad24bbfb14330f01387edd2fdeaabefe2802c5。

## 再現・原因・修正

修正前：Juice=Juice 2019〜2019で重なった中心を押下し左右2年ドラッグ。320/390/1280px、実マウス・Chromium CDPタッチの6条件とも左は2017〜2019、右は2019〜2019のまま（期待2019〜2021）。[before.json](before.json) に実測値を保存。

原因：pointerdownで value <= a の場合に開始年側へ固定。修正：重複時だけ操作対象を未決定にし、押下位置から4px以上移動してから左右で選択。左は開始年、右は終了年。一度選択した側はpointerupまで固定。単なるクリック/タップではinput/changeを発火させない。非重複・キーボード・入力・集計処理は従来のまま。既存の交差制御とドラッグ中input/確定時changeを再利用。

変更：site/period-controls.js、test/browser/period-overlap.cjs、共通期間選択UI.md、本報告と最小JSON証跡のみ。レイアウト・データ変更なし。

## 検証

新規 `node test/browser/period-overlap.cjs`：320/390/1280 × mouse/touch。中心から左右、通常つまみ、同年へ縮小、最古/最新年から展開、方向反転時の選択固定、タップのみのURL/履歴不変、直接入力後の展開、矢印キー、期間クリア、URL、ランキング/両分析。端年のみヒット面の整数座標丸めを避けるため中心から2px内側を押下する。内部値変更や合成pointerイベントは使用しない。mouseはPlaywright mouse、touchはCDP Input.dispatchTouchEventを使用。[after.json](after.json)。

既存検証：npm test（244成功）、canonical:validate（14表）、ids:validate（最新mainのfull SHAをbase）、rankings:validate、songs:validate、site:build、site:check-generated、node scripts/check-periods.js（24条件）。

ブラウザ回帰：scripts/check-period-ui.cjs（12表示と期間操作）、period-histogram.cjs（4集計条件とキーボード）、period-layout.cjs（6幅×3作家）、cover-filter.cjs（5件）。既存テストが再出力した画像は差分から除去。

Safari/WebKitは実行ファイル未導入、iPhone実機は未確認。Chromiumタッチエミュレーションを実施。作家詳細・ホーム・その他対象外画面・CSV/ID/公開JSON/生成処理/集計定義は変更しない。

最新Head・追加コミット・CI URLは最終チャット報告参照。Draftを維持し、マージ・Draft解除・新規PR作成は行わない。
