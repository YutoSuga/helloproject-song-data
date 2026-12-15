# 第6回 UI-104〜105 検証
開始main: 536f804570532640a056240b133f64aeb6ebc09c
開始branch: 588b5a5f8fb8b1b211f0d625f77969cb47fdf589。PR #131 Draft、開始時競合なし。

UI-104: 4見出しのサイズ・太さ・色・余白一致、年別下線なしをPC/SPで測定。セクション境界は維持。SP開閉・表／グラフ操作確認。
UI-105: PC/SPの6メニュー順と直接遷移・選択表示、初回作家モーダル／閉じる／再表示、上部タブ非表示を確認。PCアイコン7個（開閉含む）は展開・折りたたみ全て中心X=33.5px。
320pxは均等幅約52.5px・高さ48px以上。ラベル幅がタブ内に収まり、6機能をクリックして選択表示を確認。menu.json参照。

Chromium: 320/390/430/640/641/1024/1199/1200/1280/1440/1920。
全6画面・詳細の横あふれ0、JS例外0（widths.json）。
既存第5回操作スクリプトを流用：ランキング比較、五十音、検索、選択入替・解除、モーダル、ベン図、右ペイン、共同制作、独立詳細、戻りスクロール復元を確認。
ホーム描画・集計モデルは無変更。3アーティスト5,004条件・全担当556条件の旧集計比較を既存verify.mjsで再実行し成功。

通常 npm test: 273 pass / 0 fail。
canonical:validate（14表）、ids:validate（最新main完全SHA）、site:build、songs:validate、rankings:validate、site:check-generated 成功。
生成物はHEADと一致。変更はdocsのみ。本番ソース、CSV、ID、公開JSON、集計、デプロイ設定は差分なし。
初回sandbox内のテスト・生成一致チェックは子プロセス制限で失敗したため、外側で再実行して成功。

再実行: リポジトリルートをport 3000でHTTP配信し、モックディレクトリで
python review-ui104-105/browser.py
python review-ui104-105/menu.py
（Python Playwright・chromiumが必要）。

Safari / Firefox / 実端末 / スクリーンリーダー未検証。
UI-51、方向付き補助指標、×・Escape、正式URL・履歴、取得中／失敗、UI-68〜70は保留を維持。
PASS WITH LIMITATIONS: HTMLモック操作確認へ進める判定。本番実装・マージ承認ではない。
