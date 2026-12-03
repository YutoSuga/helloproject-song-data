# 公開サイト 最終レイアウト改善 第一弾

## A. 実装結果

|画面|変更前|変更後|
|---|---|---|
|作家詳細|年別のみdetails、担当区分select|4独立セクションのSP開閉、同階層H2、グラフ担当区分ボタン|
|年別表|400px最小幅・左寄せ|SP固定6列・中央揃え・罫線・合計背景・0を控えめに表示|
|楽曲一覧|タイトルと役割が混在|タイトルとカバー／日付と役割の2段、長文折り返し|
|共同制作|文章による担当表示|作家名を含む色付き役割ラベル、音源別対応を維持|
|検索|並び順select・大きい間隔|件数右側に既存3条件のボタン、SP入力全幅と間隔縮小|
|ランキング・分析|既存期間条件エリア|SP条件エリアの上下間隔を10pxへ調整|

作家検索にはもともと並び替え選択肢がなく、既存の作家名順を維持した。楽曲検索はnew（初期）／old／titleを維持。ホームのCSS・構造は変更しない。

## B. 対応項目

UI-01〜UI-15およびランキング・分析の余白調整：対応済み。
UI-13/14の作家検索は既存の並び替えUIがないため追加対象外。
UI-16・UI-17（期間ヒストグラム／スライダー）は第二弾対象で未実装。

- 開閉は640px以下のみ。初期展開、独立操作、buttonとaria-expanded/controls、非表示内容のDOMを維持する。641px以上は常時表示。
- PC統合表・固定列・グラフの縦棒／SP横棒を維持。
- SP年別表のみ「詞＆曲」と省略し、全6列を保持。
- 役割色は指定の5組を使用。意味と文字を維持し、配色の微調整なし。

## C. レビュー持ち越し

|項目|原因と修正|確認|
|---|---|---|
|R-01|updateのURL正規化replaceでrememberが初期位置を保存し直す。replace時はhistory.stateを保持|期間・カバー指定ランキングからブラウザ戻るで3566pxを復元。既存詳細回帰も成功|
|R-02|axis bottom:40pxと棒の基準（年ラベル30px＋境界1px）が不一致。31pxへ統一|PCグラフ画像および既存年別表示テスト|
|R-03|説明追記だけの旧モックを、実装から取得した描画済みHTML本体に置換|作家・共同制作・検索・ランキング・分析の5ファイル|
|R-04|空rankingと通常songsのfixture不一致|rankingテストのみsongs.worksも空にし、失敗・再試行・0件テスト5件成功|

## D. データ・集計

CSV、ID管理、公開JSON、生成処理、集計モデルに変更なし。生成後もdata/site/dataの差分なし。Juice=Juice・ロージークロニクル、期間、カバー、担当区分、年別、共同制作の既存モデルテスト成功。

## E. 対象外画面

ホームは同じ条件で6幅すべての変更前後PNGがバイト一致。ホームHTML・キャッチコピー・カード・リンク・余白は変更なし。楽曲詳細・その他のHTMLは変更なし。共通履歴処理のみ影響するため既存テストで確認。実機確認は未実施。

## F. 検証

- `npm test`：243成功／0失敗（sandbox内では子プロセスEPERMが生じたため、許可された環境で再実行）。
- `npm run canonical:validate`：14テーブル正常。
- `npm run rankings:validate`、`npm run songs:validate`、`npm run site:build`、`npm run site:check-generated`：成功。
- `node --test test/browser/cover-filter.cjs`：5成功／0失敗。
- `node --test test/browser/detail-artist.cjs test/browser/detail-artist-r01.cjs test/browser/detail-help.cjs`：15成功／0失敗。
- `node test/browser/final-layout.cjs`：320/390/430/640/641/1280すべて成功。全体横溢れ、初期開閉、独立開閉、PC幅への復帰、表・グラフと担当区分を検証。
- `node test/browser/detail-yearly.cjs`：6幅成功。
- 代表作家：つんく、両アーティストの星部ショウ、共同制作、作家検索をChromiumで確認。
- Safari/WebKit/iPhone実機：未確認。全作家の手動確認は未実施。

## G. スクリーンショット

[保存先](screenshots/final-layout/)：before/afterと画面・幅で命名。

- [SP変更前](screenshots/final-layout/before-creator-390.png) → [変更後](screenshots/final-layout/after-creator-390.png)
- [320px表](screenshots/final-layout/after-table-320.png)
- [年別のみ閉じる](screenshots/final-layout/after-year-collapsed-390.png)／[全閉じる](screenshots/final-layout/after-all-collapsed-390.png)
- [PC表](screenshots/final-layout/after-table-1280.png)／[PCグラフ軸](screenshots/final-layout/after-axis-1280.png)／[SP担当タブ](screenshots/final-layout/after-graph-390.png)
- [検索変更前](screenshots/final-layout/before-search-390.png) → [変更後](screenshots/final-layout/after-search-390.png)
- [共同制作](screenshots/final-layout/after-pair-390.png)
- [ホーム変更前](screenshots/final-layout/before-home-390.png) → [変更後](screenshots/final-layout/after-home-390.png)

- `node test/browser/final-navigation.cjs`：ランキングのブラウザ戻る／画面内リンク戻る、検索3並び順の復元、PC軸目盛り座標の一致に成功。
- ID検証：追加・削除・identity reviewすべて空、成功。

## H. GitHub情報

[Draft PR #128](https://github.com/YutoSuga/helloproject-song-data/pull/128)。ブランチ：feat/final-layout-polish。Base：5735a55d3050b3a39c23add327f64c6d27e60499（PR #122〜#127マージ済み）。Head・最終CIはPR画面で確認。マージは実施しない。

## I. 総合判定

PASS WITH LIMITATIONS：実機・Safari/WebKit未確認。モックは描画済みHTMLによる表示見本。動的データ読込・詳細な操作は公開実装で確認する。第二弾の期間UI刷新は対象外。

## 独立レビュー後の訂正

RV128-01〜04は[修正報告](rv128-fixes-report.md)を参照。SP順位表はブランド薄背景ではなくBaseグラフ時の透明背景へ修正。検索行間・年別見出し余白も再調整し、欠落していた作家検索の静的モックを追加した。上記の初回実装結果より修正報告を優先する。
