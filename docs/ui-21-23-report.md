# PR #129 本番反映後 UI 修正報告

## A. 作業概要

Base: `4b516c72298d034693e7dfb9725a0b9ada801ce0`（最新main、PR #129マージコミット）。専用ブランチ `fix/ui-21-23-post-release` でUI-21〜23のみ対応。

## B. 修正結果と設計

### UI-21

最終年の選択は可能であり、分類は **B: 表示位置の不具合**。ポインターの値計算は共通スライダー領域の全幅で行われており、変更不要だった。

共通の `max-width:100%` がrangeの `width:calc(100% + 24px)` を制限し、右端のつまみ中心が棒の中心より24px左に表示された。`min-height:44px` は36pxの操作領域を超え、中心を4px下にずらした。390px画面では棒中心の両端が28/362pxなのにrange外形はx=16、幅334、高さ44pxだった。

rangeだけmax-widthとmin-heightを上書きする。つまみ外寸を両エンジンで24pxに揃え、ネイティブトラックの高さとChromium/WebKit用つまみ位置を明示する。修正後のrange外形はx=16、幅358、高さ36px。24pxのつまみの移動中心は28/362px、縦中心は338.203125pxで共通トラック中心と一致する。途中の年も同じ線形座標を使う。座標JSONのthumb項目はChromiumが返す疑似要素の参考値であり、実寸測定には使用していない。

重なり時の方向判定・4pxしきい値・確定までのプレビュー・URL更新仕様は変更しない。

### UI-22

ポインター処理内でrangeを強制focusすると、ブラウザのfocus-visible判定により全幅の太枠が表示された。ポインターの値更新に不要なfocus呼び出しを除去。Tab操作はそのまま残し、focus-visibleの表示を操作対象のつまみ周囲に限定した。サイト全体のフォーカスCSSには変更なし。既存のキーボードフォーカスを強制解除する処理や入力方式の状態管理は追加していない。

### UI-23

閉じるボタンのautofocusが原因。見出しにtabindex=-1とautofocusを指定し、説明内容から読み始められるようにした。Tabで後続の閉じるボタンへ移動し、Shift+Tabで×にも到達できる。HTMLモックも同じ初期フォーカス仕様に更新。ネイティブdialog、閉じる処理、Escape、呼び出し元への復帰、スクロール制御は維持。

## C. UI-20対応見送り

対象年数による分岐は追加していない。ロージークロニクル（2025〜2026）も従来と同じヒストグラム・直接指定・スライダー・クリアを使用する。共通時間軸や次フェーズの再構築は対象外。

## D. 変更ファイル

- `site/styles.css`: range寸法・ネイティブトラック・つまみフォーカス
- `site/period-controls.js`: ポインターからの不要なfocus除去
- `site/analysis/detail/index.html`: 初期フォーカス先
- `docs/design/screens/mockups/collaboration-detail.html`: 同仕様のモック
- `test/browser/detail-help.cjs`: 初期フォーカス期待値
- `test/browser/post-release-ui.cjs`: 7幅・2アーティストの表示/最大年/フォーカス回帰
- 本報告と `docs/screenshots/ui-21-23/`: 修正前後画像・座標

## E. 既存仕様への影響

期間・ヒストグラム集計、CSV、ID、公開JSON、ホーム画面は変更なし。全ホーム画像は前後で比較。独立CSV oracleは24条件一致。

## F. テスト

検証結果は最終PR本文にも記載。通常テスト244件成功。canonical検証、公開データ生成、楽曲・ランキング検証、期間独立検証成功。sandbox内のgit/子プロセス制約による失敗は環境外で再実行。

## G. エビデンス

`docs/screenshots/ui-21-23/` のbefore/after画像とJSON。390/1280pxで両アーティストの全期間、390pxでタッチ・キーボード・ダイアログ、7幅でホームを記録。DOM座標計測と最大年の実値選択も自動確認。

## H. 制約

Chromiumのタッチエミュレーションであり、iPhone/Safari実機確認ではない。WebKitはダウンロード後、libgtk-4等のシステム依存不足で実行不可。Firefox実機も未確認。ネイティブrangeのブラウザ差は残るため実機での最終確認を推奨。

## I. Draft PR

実際の採番・Head SHA・Actions結果はPRと作業完了報告を参照。自動マージ・本番反映・独立レビューは実施しない。


## RV130-01 独立レビュー指摘対応

対象は既存Draft PR #130。修正前Head `7dd66d7693238d88852761c1e104a635f6dd8ec0`、Baseは上記のまま。

原因：Escapeで閉じて入力方式を切り替えると、再表示時の静的見出しがブラウザの `:focus-visible` に一致し、UAの `outline:auto` が表示された。初回のフォーカス先だけを検査する既存テストでは検出できなかった。

修正：`#breakdown-dialog-title:focus { outline: none; }` を共通CSSに追加。静的見出しだけに限定し、autofocus・tabindex・aria-labelledby・aria-describedby・操作ボタンのCSSやJavaScriptは変更しない。HTMLモックは既に同CSSを参照するため追加のHTML変更は不要。モックREADMEに方針を追記した。

回帰検証：`dialog-reopen.cjs` を追加し、既存 `post-release-ui.cjs` からも呼び出す。390/1280px × マウス/Chromiumタッチで、初回、Escape後、閉じるボタン後、繰り返し、キーボード表示の20条件を検査。見出しのactiveElement・focus-visible・outlineStyle/Widthを計測する。Tab/Shift+Tab、両閉じるボタンのキーボード枠、背景へのフォーカス漏れ防止、終了後の起点への復帰、背景スクロール抑止、開閉時の幅・スクロール位置も検証。

修正前は20条件中12条件で見出し枠チェックが不一致（再現モードで記録）。Escape後の再表示は4条件すべて `focus-visible=true / auto / 1px`。修正後は20条件すべて成功し、同じ再表示で `focus-visible=true / none` となった。フォーカスそのものは維持している。

エビデンス：`docs/screenshots/ui-21-23/rv130-01/{before,after}.json` および同ディレクトリの390/1280px・マウス/タッチの再表示／キーボード画像。初期フォーカスと操作要素のアクセシビリティを維持し、静的見出しの枠だけを抑制した。

UI-20〜22のコード、CSV・ID・公開JSON・集計ロジック・ホーム・無関係なレイアウトに変更なし。旧Pythonブラウザ4スクリプトは既知のBase/Head共通不整合として今回変更・再実行しない。

WebKitは対応リビジョンのバイナリがなく、既存の別リビジョンも `libharfbuzz-icu.so.0` 不足で起動不可。Safari・iPhone実機・Firefoxは未確認。タッチ確認はChromiumエミュレーションである。

今回の最終検証：通常テスト244件、現行CJSブラウザ14スクリプト（period-overlap / post-release-ui / dialog-reopenを含む）、canonical検証、ID検証、site:build、songs/rankings検証、生成物一致検証、独立CSV oracle 24条件がすべて成功。テストが再生成した無関係な既存スクリーンショットは差分から除外した。
