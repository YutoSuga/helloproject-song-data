# 第三弾 検証成果物

Base: d0e9db4b657ab39c3769187185939b68931ac381（PR #126反映後）。

- `1280-table.png` / `1280-graph.png`: PCの年別表・縦棒グラフ。
- `390-table.png` / `390-graph.png` / `390-collapsed.png`: SPの年別表・横棒グラフ・折りたたみ。
- `1280-works.png` / `390-works.png`: 発売日・カバーを含む提供曲一覧。
- `1280-collaboration.png` / `390-collaboration.png`: 発売日・カバーを含む共同制作一覧。
- 320 / 430 / 640 / 641pxの画像も保存。年別はつんく（2013〜2024年、途中0年あり）、共同制作はつんく×平田祥一郎。

再現：`npm run site:preview`を起動し、Playwright・`/usr/bin/chromium`のある環境で `node test/browser/detail-yearly.cjs` と `node test/browser/detail-yearly-lists.cjs` を実行。

## 検証結果

- npm test: 243成功、0失敗。
- canonical:validate（全14表）、ids:validate -- --base <上記Base>、site:build、rankings:validate、songs:validate、site:check-generated、git diff --check: 成功。
- 独立CSV期待値: 両公開アーティストの全作家・全5区分で年別件数、合計、表示年範囲、提供曲初回日を照合。共同制作はCSVの同一Songのクレジットから根拠集合・初回日を照合し、自己ペアの同一Song作詞作曲も検証。日付欠落0件。
- 上記全件検証にはつんく、平田祥一郎、山崎あおい、星部ショウ、上杉洋史、炭竃智弘、鈴木桃子、カバーのみの作家、実績0件の作家、および微炭酸・続いていくSTORY・Wonderful World・Magic of Love・DOWN TOWNを含む。
- Chromium: 320/390/430/640/641/1280pxで初期表示、表・グラフ切り替え、全0曲担当、SP折りたたみ、画面全体の横はみ出しなしを確認。
- 既存detail-artist: PC/SP成功。detail-artist-r01: 4成功。detail-help: 10成功。通信中・失敗・再試行・フォーカス・連続変更・履歴・0件・説明ダイアログを確認。
- 既存cover-filter: 4成功、1失敗。再試行の空ランキングfixtureで期待件数0/0/0に対し91/118/0。通常songsが残っており、期間集計はそれを使用する。隔離した未変更main（上記Base、別ポート4174）でも同じ失敗を確認したため今回修正しない。
- Safari/WebKit未確認。全画面の最終レイアウト調整は別タスク。

GitHub ActionsはPRに紐づく最新HeadのRunで確認する。初回実装Run: https://github.com/YutoSuga/helloproject-song-data/actions/runs/47116917393 （成功）。本番デプロイなし。
