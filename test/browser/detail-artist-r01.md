# 詳細画面 R-01 ブラウザ回帰

必要環境はNode.js、`require('playwright')`で解決できるPlaywright、Chromium。通常の`npm test`とは別に、リポジトリのルートから実行する。依存パッケージやブラウザの導入は検証環境側で行い、公開サイトの依存関係は追加しない。

ターミナル1：

```sh
PORT=4175 npm run site:preview
```

ターミナル2：

```sh
BASE_URL=http://localhost:4175 CHROMIUM_PATH=/usr/bin/chromium node test/browser/detail-artist-r01.cjs
```

BASE_URLの既定値はhttp://localhost:4173、CHROMIUM_PATHの既定値は/usr/bin/chromium。

作家詳細・共同制作詳細 × PC（1440×1000）・SP（390×844）の4テスト。各テストで、遅延中のselect表示・有効状態、実際のキーボード選択とselectOptionによる再切り替え、503後の別アーティストへの復旧、同一アーティストの「再試行」、フォーカス維持、A→B→A後の古い成功・失敗応答の抑止、取得中の履歴移動・再読み込み・直接遷移を検証する。最終URL・select・曲数・対象ID・関連リンクを確認する。合成changeイベントは使用しない。

旧HEAD `9da48bee57a2b344ccf180f4686fb6e61930bd36` のプレビューにBASE_URLを向けると、4件とも遅延中のselect表示アサーションで失敗し、R-01を再現できる。

既存の `node test/browser/detail-artist.cjs` も別途実行する（こちらはlocalhost:4173固定）。既存テストは変更しない。
