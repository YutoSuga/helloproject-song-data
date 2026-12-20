# P2 詳細描画の共通化・実装報告

## A Git・設計境界

最新main: `cfef5e7540953b9ae33b65152ade1c5b09079f63`。
P2実装完了HEAD: `341befb5a9defd91654a62de7417caf4584059e1`（本文実装・検証報告のコミット）。以後はSHA記録のみの文書コミット。CI対象の最終head・検証用merge・実行URLはPR本文に記録する。

P1最終レビューHEAD / P2開始HEAD: `a87adbf7323160b30ea02408a95ddbd58c817089`。
GitHubを外部ネットワーク許可でfetchし、PR #140のOPEN / Draft、head branch `feature/public-site-reconstruction`、base main、MERGEABLEを確認。P1から想定外変更なし、開始時clean。main更新・取り込み・競合なし。同名リモートブランチのローカル追跡用checkoutを使用し、新規リモートブランチ・PRは作成しない。

正本は基本設計UI106〜114・Q01〜03、最終更新影響整理。AGENTS.md、開発・PR運用、通常CI、モックREADME、SCR004/006/010、FN001/005、P1報告と実測を参照。UI112のPC/SP共通本文、UI113の既存取得・簡潔な失敗表示の前提を整理。最終表示やP3以降は実装しない。P1の過去報告・実測は変更しない。

## B 実装結果

|詳細|変更前の課題|共通化した本文と維持した表示|
|---|---|---|
|作家|document全体の検索、固定ID、URL更新・title設定と描画の混在、SPメディアリスナーが解放されない|creator-detail-body.jsへ既存getCreatorDetail・年別表/グラフ・5担当順位・TOP3・提供曲と役割/日付/カバー/リンク・SP開閉を移動。root内検索に限定|
|共同制作|ページロードで固定ダイアログにイベント登録、取得とページ履歴の混在|collaboration-detail-body.jsへ既存collaborationIndex・roleBreakdown・音源別担当・日付・カバー・自己組・内訳ダイアログを移動。P1の全担当自己組と内訳重複排除を維持|
|楽曲|ページ固定DOMへのappend、再描画時に重複、取得時の世代管理なし|song-detail-body.jsへWork、音源ごとの担当・名義・版・日付と日本語表示を移動。毎回内容を置換し、世代チェックを追加。既存JSONに収録商品データはなく、従来と同じ情報を表示|

各 *-detail.js は独立ページのsetupDetail、URLからのstate/生パラメータ取得、共通ナビ、title、restorePosition、URL更新、アーティスト選択・popstateを担当。HTMLの本文はdetail-bodyコンテナに一本化し、本文マークアップも各bodyモジュールだけが所有。独立ページは同じmount APIを呼ぶ。

## C API・P3接続

- `mountCreatorDetail(container, options)` / `mountCollaborationDetail(...)` / `mountSongDetail(...)` は `{ render, destroy }` を返す。初期化だけでは取得せず、`await render(values, params = new URLSearchParams(values))` で取得・描画する。
- valuesは既存stateと同じキー。artist_idとcreator_id、共同制作はpartner_id、楽曲はwork_id。作家のroleは既存のall/lyrics/composition/arrangement/other。独立ページは不正・重複ID検出を維持するためURLの生paramsも渡す。
- options: `onTitle(title)`、`onRendered()`、`onChange(patch, settings)`、`onNavigate(anchor, event)`。省略時はページtitle・履歴・スクロールを変更しない。onNavigateがtrueを返すと通常遷移を抑止。修飾キー操作は既存リンクへ任せる。common.jsはpreventDefault済みのリンクの履歴保存を行わない。
- `preserveIds: true` は既存独立ページだけで使用し、既存アンカーとページ共通処理との接続を維持。P3では指定せず、各mountでIDとARIA参照を名前空間化。音源IDもコンテナ固有IDとし、P3側は既存リンクのURL/hashから対象を扱う。
- detail-root.jsはコンテナ単位の所有権のみを管理。同じコンテナへの別mountで旧インスタンスを自動破棄し、旧取得の世代を無効化。destroyも同じ処理で冪等。通信キャンセル・新規キャッシュは導入しない。
- renderは旧本文を隠してloadingにし、世代一致時だけ表示。既存の失敗・再試行・未知ID・正常0件を維持。楽曲は従来どおり失敗文言のみ。
- DOMイベントはroot内、AbortSignalとonclick解放で破棄。detail-sectionsはcleanupを返し、再描画前・破棄時にメディア監視を解除してラップを戻す。detail-yearlyはrootを受け取り、同じrootの年別だけ置換する。
- P3は右ペインのコンテナにmountし、選択変更でrender、閉じる際にdestroy。onNavigateで既存URLを読んでペインを切り替え、onChangeでホストの条件を同期する。履歴・戻る・閉じる・スクロール復元・PCレイアウトはP3で実装する。

## D テスト・ブラウザ

通常テスト: 283成功 / 0失敗 / skip 0。既存テスト削除なし。public-site/ochanorma-publicの静的検査は本文移動先も読んで同じ見出し・公開アーティスト・表示契約を検査するよう更新。

追加 `test/browser/p2-details.cjs`: 既存Playwright + `/usr/bin/chromium`、ローカル4173で390/1280pxとも成功。独立直接URL、作家の表/グラフ、SP開閉、アーティスト切替の正常0件、自己組ダイアログ/Escape、詳細間リンク、音源別クレジットを操作。共通本文を複数コンテナへ描画し、ID一意、本文外不変、再描画、異種詳細への切替、古い取得の上書き防止、イベント1回、旧イベント無効化、破棄後空DOM、複数音源・再描画重複なしを実ブラウザDOMでassert。作曲＋編曲自己組はC00002（微炭酸等）の内訳を確認。不正な重複ID直接URLも検査。

実行: `NODE_PATH=/opt/codex/cua_node/lib/node_modules node test/browser/p2-details.cjs`。Playwrightは既存環境のものを利用しpackage依存は追加していない。これは通常suiteと別のブラウザDOM・操作検証であり、独立したDOMエミュレーター単体テストは追加していない。目視による全画面・全端末の網羅確認、ブラウザ履歴総合検証、失敗通信のブラウザ操作は未実施。P1の5,560条件の再実測は今回対象外。既存集計テストと主要値を再確認。

全期間・カバー除外・自己組ON（異作家/自己/合計/作詞×作曲）: G00001=140/33/173/74、G00004=25/7/32/13、G00005=42/13/55/26。mainデータ更新なし。集計モデル・global_rank=nullを含むRV-P1-001修正を変更していない。

## E 通常検証・変更範囲

canonical全14表成功。最新main完全SHA基準ids:validateは追加・削除・identity_reviewすべて空。全3公開アーティストのrankings:validate / songs:validate、site:build、site:check-generated成功。diff --check成功。初回sandboxのnpm testはsocket/spawn制限、previewはlisten EPERM、生成物検証はspawnSync git EPERM。同じコマンドを許可された外部実行で再実行し成功。ブラウザ起動も外部実行を使用。Render Previewなし。

変更ファイル: site/{creator,collaboration,song}-detail.js、新規同名*-detail-body.js、detail-root.js、detail-yearly.js、detail-sections.js、common.js、creators/detail/index.html、analysis/detail/index.html、songs/detail/index.html、test/public-site.test.js、test/ochanorma-public.test.js、test/browser/p2-details.cjs、本報告。

canonical・ID台帳・公開JSON・生成物・HTMLモック・CI/デプロイ・Render設定は変更なし。P3〜P7未着手。

## F・G 引き継ぎ

独立レビュー対象はP2開始HEADから実装完了HEADまで（完全SHA・最終CI head/merge/runはPR #140に記録）。重点: root外アクセス、ARIAと動的音源ID、再描画・destroy・自動置換の世代無効化、旧イベントとメディア監視、直接URL生params、既存表示の欠落、独立ページの位置復元。

判定: PASS WITH LIMITATIONS。P2実装・通常検証・代表ブラウザ確認完了。独立レビュー待ち。制約は上記の非網羅的ブラウザ確認。P3で履歴・ペイン開閉・スクロール・SP独立詳細の接続を完成させる。P5で最終順位・カバー・年別表示、P6で比較を実装する。独立レビュー・Draft解除・マージ・本番公開は行わない。
