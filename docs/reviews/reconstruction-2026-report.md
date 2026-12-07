# 第1弾 調査・検証報告

## A. 開始時Git

main/origin/main: 7cb8e93e08db2eeda9655485812f19abf5348a1d。
PR #130: MERGED、2026-12-04T16:30:55Z、mergeCommitは同SHA。
開始時未コミット変更なし。main以降の想定外変更なし。
作業ブランチ: docs/public-site-reconstruction-comparison。

## B/C. 調査と基本設計

[基本設計](../design/screens/public/公開サイト再構築・作家比較基本設計-2026.md)に現行構成、再利用箇所、Work/Song・初回年・カバー、URL、技術課題、確定／仮案を記載。既存文書を上書きしていない。

## D. モック

[起動手順と操作・制限](../design/screens/mockups/reconstruction-2026/README.md)。PCランキング一覧／詳細／選択／比較、分析3タブ、検索2タブ、詳細内遷移、狭いPC/SPを1つのHTMLで操作。実JSONと仮ヒストグラムを区別。未接続機能をREADMEで明示しており、全操作の正式仕様実装ではない。

## E. スクリーンショット

保存先 docs/design/screens/mockups/reconstruction-2026/screenshots/。
ranking-detail.png、compare-1440.png、analysis-pair.png、analysis-compare-tab.png、search-song.png、collapsed.png、compare-1024.png、compare-390.png、sp-venn.png、detail-song-transition.png。

SP画像は4セクションを含む全体画像。PC画像は独立スクロール領域の表示位置の画像。

## F. 比較

固定名A/B、5担当順位、共通軸年別、共同制作TOP3と全候補の共通第三者、Work集合ベン図と3一覧。4開始導線・独立条件。共同制作期間反映と一部既存詳細操作は未接続。共通Workを同一Song共同制作と混同しない。正式集計エンジンは未追加。

## G. 表示検証

Chromium headless（Linux /usr/bin/chromium）を使用。viewport-results.jsonに11幅の結果。320/390/430/640/641/1024/1199/1200/1280/1440/1920で比較4セクション、ページ横あふれなし、JSエラーなし。PC一覧→詳細→曲→戻る、ナビ開閉、分析共同制作、比較タブ、検索詳細を操作して画像保存。

追加操作検証：一覧100px・詳細300pxの独立スクロール、詳細固定ヘッダーtop=0、ドラッグ後詳細幅720px、閉じた後一覧100px維持を確認。

Safari、Firefox、実iOS/Android端末は未検証。実タッチの操作感・スクリーンリーダー・ブラウザ進む／再読み込みの復元は未検証またはモック対象外。全状態×全幅の総当たりではない。

## H. 既存影響

npm test: 244 pass / 0 fail。
canonical:validate: 14テーブル正常。
rankings:validate / songs:validate: 両公開アーティスト正常。
site:build成功、site:check-generatedでHEADと一致。
ID検証はコミット後に指定base=7cb8e93で再実行し成功。追加・削除・identity reviewはすべて空。

sandbox内では子プロセス制限で一部テストが失敗したため通常権限で再実行して上記を確認。検証サーバーの全リポジトリ外部配信は自動承認レビューに拒否されたため、必要公開ファイルのみの検証用コピーをlocalhost配信して確認した。

canonical CSV・ID・公開JSON・site本番ソースは変更なし。通常ビルドの生成結果も一致。

## I/J. ユーザー確認・次PR

基本設計の「確定と未確定の区別」「後続PR分割」を参照。幅・境界、比較条件配置、共通年軸、ベン図連動、詳細独自絞り込み、比較URL・履歴方式は未承認。現時点の制限を許容せず追加モック検討する場合も、本番実装とは分離する。

## K. GitHub

新規Draft PR。Ready化・マージ・本番デプロイを行わない。URL・HEAD・Actionsの最終結果はPRおよび作業完了コメントに記載。

## 第一次独立レビュー対応

最新の限定修正結果は [RV131対応報告](rv131-first-review-fixes.md) を参照。従来のviewport結果は今回の修正前後・ナビ開閉実測に更新。
