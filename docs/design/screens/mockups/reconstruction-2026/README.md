# 公開サイト再構築・作家比較 操作モック

最新 main の公開サイトを参照した基本設計レビュー用モックです。初期画面はホームです。

## Windowsで開く（Node.js）

リポジトリのルートで PowerShell を起動します。

```powershell
git fetch origin
git switch docs/public-site-reconstruction-comparison
git pull --ff-only origin docs/public-site-reconstruction-comparison
npx --yes http-server . -a 127.0.0.1 -p 3000 -c-1
```

[モックを開く](http://127.0.0.1:3000/docs/design/screens/mockups/reconstruction-2026/)。終了は Ctrl+C。リポジトリ全体を取得し、HTTPで開きます。直接アクセスは URL 末尾に `?view=ranking`、`?view=search`、`?view=analysis` を付けます。

## 第5回 操作確認（UI-94〜103）

- PCでは左上の開閉、ランキングの担当5種、2名のチェック、右ペイン境界のドラッグ・矢印キー、詳細内リンクと戻るを確認します。
- 640px以下では条件・結果を個別に閉じてください。ランキング・楽曲検索・共同制作分析の一覧から詳細を開き、画面内の←で元の閲覧位置へ戻ります。比較は分析に集約しました。
- 作家一覧・比較は `?view=analysis&tab=compare`。SPはモーダルが開きます。索引はスクロール、検索は絞り込みです。ロージークロニクルで「ありぼぼ」「山崎あおい」を選び、共通0曲を含む3領域から一覧へ移動します。3人目は2人目を置換。×やEscapeでも選択を反映します（暫定）。
- 共同制作分析は `?view=analysis&mode=all`。Juice=Juice、全期間、カバー除外で板垣祐介を指定し、全体19位が3行残ることを確認します。作詞×作曲の自己組・担当条件も切り替えてください。
- 比較条件は初回全期間・カバー込みで一覧から独立します。共同制作TOP3は全期間でカバー条件のみ反映。収録商品情報は従来通り未接続。正式URLとブラウザ履歴は未確定です。

[基本設計](../../public/公開サイト再構築・作家比較基本設計-2026.md) · [検証報告・対応管理表](../../../../reviews/reconstruction-2026-report.md) · [第5回の画像と検証手順](review-ui94-103/)
