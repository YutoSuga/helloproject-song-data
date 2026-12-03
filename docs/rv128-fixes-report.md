# PR #128 独立レビュー修正 RV128-01〜04

レビュー対象Head：593b90a3284b9d7e2a119e2374e1093cfcfa5e4e。Base：5735a55d3050b3a39c23add327f64c6d27e60499。既存Draft PRへ修正を追加し、マージ・Draft解除は行わない。

## 対応結果

- RV128-01：SP順位表は透明セルへ戻し、表モードのスクロールコンテナ指定をPCだけに限定。背景色とマージン相殺条件を統一。PC統合表・固定列は維持。
- RV128-02：SP検索結果行のpaddingを上下4pxへ縮小。44pxのリンク高さを維持し、リンク内容を下寄せして日付との間隔を縮小。日付の追加marginは削除。文字サイズ・区切り線・自然な折り返し・PC表示を維持。
- RV128-03：[作家検索の静的見本](design/screens/mockups/creator-search.html)を追加。アーティスト・選択タブ・入力欄・件数・作家一覧を表示。楽曲検索見本との移動はタブボタンのページ遷移のみで対応。READMEも更新。
- RV128-04：SP年別H2の上下marginを10pxに統一。文字・開閉・罫線・PC表示は維持。

## 実測比較

Chromium、Juice=Juice、検索語なし、画面高900px、スクロール位置0。
「完全表示件数」は上部56px／下部64pxの固定領域を除いた範囲に行全体が収まる件数。初期ページの条件UIも含む。

|指標|Base|修正前Head|修正後|
|---|---:|---:|---:|
|楽曲の代表行高（320/390/430共通）|81.313px|83.313px|73.313px|
|作家の代表行高（同上）|60px|60px|52px|
|楽曲タイトル文字矩形下端〜日付行上端（同上）|11.797px|13.797px|2.594px|
|リンク矩形高（同上）|44px|44px|44px|
|楽曲完全表示件数 320px|3|3|3|
|楽曲完全表示件数 390px|3|3|4|
|楽曲完全表示件数 430px|3|4|5|
|作家完全表示件数 320/390/430px|6|6|7|

順位表セル：Baseグラフ時transparent／修正前Head #f8edf2／修正後は表・グラフともtransparent。見えるページ背景は#fffafc。
修正前Headの上端座標：グラフ349.984px／表357.984px。修正後：320/390/430pxすべて両モード349.984px。
4主要H2：390pxで上下すべて10px（年別の修正前18.26px）。320/430pxでも同じ結果。

[機械可読の検索実測値](screenshots/final-layout/review-fixes/metrics.json)

## 代表画像

[保存先](screenshots/final-layout/review-fixes/)

- [390px順位表・グラフ選択](screenshots/final-layout/review-fixes/ranks-390-graph.png)／[表選択](screenshots/final-layout/review-fixes/ranks-390-table.png)
- [320px楽曲検索](screenshots/final-layout/review-fixes/search-songs-320.png)
- [390px楽曲検索](screenshots/final-layout/review-fixes/search-songs-390.png)／[作家検索](screenshots/final-layout/review-fixes/search-creators-390.png)
- [作家検索モック](screenshots/final-layout/review-fixes/creator-search-mock.png)

[4主要見出しの全画面画像](screenshots/final-layout/review-fixes/headings-390.png)も保存。全画面の既存画像は第一弾の保存先に維持し、修正箇所の画像のみ追加した。

## 検証

- `npm test`：244成功／0失敗。
- `canonical:validate`、`ids:validate -- --base 5735a55d3050b3a39c23add327f64c6d27e60499`、`rankings:validate`、`songs:validate`、`site:build`、`site:check-generated`：成功。
- `node scripts/check-periods.js`：24条件一致。
- カバー／詳細ブラウザ：`node --test test/browser/cover-filter.cjs test/browser/detail-artist.cjs test/browser/detail-artist-r01.cjs test/browser/detail-help.cjs`：20成功。
- 年別／最終レイアウト／最終ナビゲーション：既存3スクリプト成功。画像出力を一時ディレクトリへ変更したコピーで実行。
- `node test/browser/review-fixes.cjs`：3幅で透明背景・モード間座標不変・行の縮小・44pxリンク・見出し余白・静的モックを検証。比較用にBaseを4174、修正前Headを4175、修正後を4173で配信して実行する。
- 320/390/430/640/641/1280pxのホーム画像が修正前Headと修正後でバイト一致。
- データ・ID・公開JSON・生成処理・集計ロジックに変更なし。生成後差分なし。
- Safari/WebKit/iPhone実機：未確認。残存する既知のRV128-01〜04問題なし。

判定：PASS WITH LIMITATIONS（Safari/WebKit/iPhone実機未確認）。最新HeadのCI結果・SHAはPRで確認する。
