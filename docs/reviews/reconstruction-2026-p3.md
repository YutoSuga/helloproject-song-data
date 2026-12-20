# P3 共通画面基盤 実装報告

## Git・境界

- 最新main: `cfef5e7540953b9ae33b65152ade1c5b09079f63`
- P2最終レビュー / P3開始HEAD: `df58c996de07dcb83429a6e01baf42c98ff4095f`
- GitHubへ明示的な外部アクセスでfetch。PR #140 OPEN・Draft、feature/public-site-reconstruction → main、競合なし。P2後の変更なし、開始時clean。main更新・取り込みなし。
- 実装完了・最終HEAD、通常CI head/merge/run、Preview結果はPR本文に完全SHAで追記する（自身のSHAを同一コミットに埋め込まない）。

基本設計UI94・99〜101・105・112〜114、最終更新影響整理、モックREADME、既存SCR/FN・P1/P2報告・CI運用を参照。モック本体、P1/P2の過去報告は変更しない。

## 共通ホスト・責務

screen-shell.jsを各現行公開ページのentry前に接続。6メニューは同一階層。作家一覧・比較は既存作家検索、共同制作ランキングは既存analysisへ接続する。比較は未実装。既存の作家指定分析も条件内の既存切替から利用可能。ホーム本文は変更しない。

PCはサイドバー（240px、コンパクト176px、縮小68px）、条件・一覧・詳細。タイトルは条件・一覧の上、詳細タイトルと戻る・閉じるは独立。アイコン中心Xを開閉で維持、titleツールチップ、aria-expanded、選択色、キーボードフォーカス。1200px以上の条件は232px、641〜1199pxは条件・一覧を上下に配置。狭いコンパクトでは詳細幅を利用可能幅の半分までに制限し、表は本文内でスクロールする。

既存DOMを移動し、一覧ロジック・集計・イベントを再利用する。条件と一覧はdetailsとしてSP初期展開・独立開閉。PCは常時表示・独立スクロール。詳細未選択は右ペインなし。詳細選択でも一覧DOMを破棄しない。境界はPointer Captureでドラッグ、矢印キーでも調整。永続保存なし。

## URL・履歴・P2接続

既存一覧URLへdetailパラメータで既存詳細の相対URLを保持。独立詳細URLは維持。URLが選択対象の正本で、history.stateは詳細内depth・一覧/条件/詳細位置・操作元の補助状態のみ。再読込時もURLからmountする。新しい一覧選択はdepth=0、同一選択は現在位置を維持。内部リンクはpushState、戻るはhistory.backで二重履歴を作らない。閉じるは現在entryからdetailを除去しdestroy、一覧を拡張して操作元へフォーカスを戻す。

P2のmountCreatorDetail / mountCollaborationDetail / mountSongDetailを使用。preserveIdsは指定せず、生paramsを渡す。onNavigateは処理時true。onChangeはURLを同期し、本文自身の再描画に任せる。旧mountは切替・閉鎖・popstate時にdestroyし、ホスト側も世代を検査する。独立本文の二重実装なし。

SPは既存独立詳細へ通常遷移。common.jsのfrom・history・位置/フォーカス復元を流用する。PCからSPへ跨いだ際は選択中の詳細URLへ移り、元一覧URLをfromに保存。独立詳細はPCへ広げても引き続き利用できる。不正な詳細URL・存在しない対象は関連一覧へ戻す。通信失敗は既存エラー・既存再試行、正常0件は維持。

## RV-P2

RV-P2-001: detail-rootが本文にdetail-body、各旧IDへdetail-<旧ID>クラスを付与。本文のID依存CSSをこのroot配下の安定クラスへ置換。ID/ARIAの名前空間化と独立preserveIdsの両方で適用。artist-detail直下h1/fieldの余白もラッパー内を対象に追加。モック・外部コンテナへ波及させない。

RV-P2-002: P3ブラウザスクリプトで詳細間遷移・戻る・一覧/詳細位置・閉鎖と別対象・再読込・通信失敗から既存再試行を確認。P2ブラウザスクリプトの複数コンテナ、ID一意、イベント破棄・旧取得無効化も維持。全経路の競合、フォーカス、実機タッチ、全条件との組合せはP7で総合確認する。

## 検証

- 通常テスト285成功・0失敗・skip 0（既存283＋接続/スタイル契約2件）。削除・緩和なし。
- canonical全14表成功、最新main完全SHA基準ID差分は追加・削除・identity_reviewなし。
- 全3公開アーティストのランキング・楽曲JSON validator、site:build、site:check-generated成功。生成物差分なし。
- P1集計・RV-P1-001・global_rank=null処理に変更なし。P1モデルの通常回帰テスト維持。全条件5,560件の独立再集計は再実施していない。
- P2 Chromium/Playwright: 390/1280px成功。無効な重複IDの期待動作だけ、エラー画面滞留から関連一覧への帰着へ更新。
- P3 Chromium/Playwright: 320/390/640/641/1024/1199/1200/1280/1440pxの一覧横あふれなし、6メニュー、1280pxサイドバーX位置、詳細3種、戻る、位置、閉じる、履歴起点初期化、キーボード幅調整、再読込、390px独立詳細/一覧復帰、通信失敗/再試行、JS例外なし。
- スクリプト: `NODE_PATH=/opt/codex/cua_node/lib/node_modules node test/browser/p3-shell.cjs`。同p2-details.cjsも再利用。
- スクリーンショットは実行環境 `/workspace/p3-screenshots/` にpc-list/pc-collapsed/pc-detail/pc-resized/sp-list/sp-detail.png。モックディレクトリ変更なし。代表PCキャプチャを目視、全スクリーンショット・全幅の目視網羅や実機確認とは区別する。
- sandboxのlisten/socket/spawn制限は同じコマンドを許可された外部実行で再実行。

## 後続・制約

P4: 既存一覧DOM移動の暫定接続を利用し、一覧固有の条件・ランキング横棒・作家検索/索引/選択・共同制作統合・楽曲検索・導線を完成する。P5: 新しい詳細順位/カバー/年別。P6: 比較状態・比較UI・SP選択モーダル。これらは未実装。

P7: 全幅で詳細選択中の操作領域/最小幅、全ブラウザ履歴分岐、ポインタドラッグ・タッチ、全詳細間リンク・フォーカス、通信競合の総合確認。今回の自動操作は代表例であり総当たり・実機保証ではない。

Render: 既存設定・analytics.jsの本番ドメイン限定条件は変更なし。通常CI成功後に既存Draft PRタイトルへ[render preview]を付加し、専用URL・SHA・実ヘッダー・GA通信の確認結果はPRへ記録する。親URLを専用URLとして扱わない。認証で確認不能な値は推測しない。

変更範囲: 共通screen-shell、各公開HTMLのentry接続、common、3独立detail entry、detail-root、styles、通常/ブラウザテスト、本報告。canonical・ID・公開JSON形式・生成物・モック・CI/デプロイ設定変更なし。

## push後の確認

- 初回P3実装完了HEAD: `b1b27260824f7aa9ca4c374076910bae5bc173ef`。
- 同HEADの通常CI成功: https://github.com/YutoSuga/helloproject-song-data/actions/runs/50071848188 。検証用merge `a96b1e4baaa60a81f5184f6a55ff086ec233f058`、必須step全成功、Pages upload/DeployはPR仕様どおりskip。
- この記録とSPのURL検証順序・ブラウザ検証追加を含む最終HEAD/CIはPR本文で区別する。
- タイトル `feat: 公開サイト再構築・作家比較機能追加 [render preview]` に更新済み。OPEN・Draft維持。
- Render dashboardは実ブラウザで `/login-next` に遷移しSign inを表示。認証済みRenderセッション/API権限なし。確認時点でGitHubチェック/コメント/deploymentsにPR専用Preview通知なし。生成失敗・Draft制約とは断定しない。
- PR専用URL、Preview対象SHA、ビルド/デプロイ、最新画面/直接URL/JSON、実X-Robots-Tag、GA実通信は未確認。analytics.jsの本番hostname/protocol限定条件はソース上維持。ユーザー側でRender親サービスのPR Preview生成状態を確認し、専用URL・対象SHAを共有する必要がある。設定変更・Draft解除は行わない。
- 判定: PASS WITH LIMITATIONS。P3通常検証・CIは成功。独立レビューとユーザー画面確認へ進める。Render認証制約と代表例中心のブラウザ検証を明示する。

## P3独立レビュー必須修正（RV-P3-001〜003）

独立レビュー結果はBLOCKED（修正前HEAD `44ba1504fc7cfd469fb92c41c3b59a36206353ec`）。この判定を過去の判定として保持し、今回の修正をもって承認済みとはしない。レビュー原本 `/workspace/p3-independent-review.md` と画像 `/workspace/p3-641.png` は今回の環境に存在せず、依頼文の指摘・ソース・再現操作を使用。

最新main `cfef5e7540953b9ae33b65152ade1c5b09079f63`、リモートPR HEADは報告値と一致。対象ブランチcheckout後clean。main更新なし、PRはMERGEABLE / CLEAN、OPEN・Draft・[render preview]維持。既存実装ブランチのみ使用。

|指摘|原因・修正|修正前後の実測|
|---|---|---|
|RV-P3-001|旧1023px以下のSP sidebar/mobile/header CSSと641px以上のPCペインCSSが競合。creator-labの641px以上でPC sidebar表示・mobile/header非表示・SP上下余白解除を統一|修正前641px画像取得。修正後320/390/640/641/768/1024/1199/1200/1280/1440でnav可視性、PC開閉と左端位置、一覧/選択時document横あふれ、閉鎖操作を実Chromiumで検証。641px前後画像は実行環境 /workspace/p3-641-before.png /workspace/p3-641-after.png|
|RV-P3-002|common.updateがdetailを保持し、setupArtistにホスト終了通知がなかった。一覧専用list-artist-change通知でURL除去・履歴終了・mount destroy・世代無効化。本文内pickerには適用しない|修正前一覧G00004変更後も詳細URL G00001残存を再現。ランキング/共同制作/楽曲検索で変更・戻る/進む/再読込後旧詳細なし。複数詳細遷移後・連続変更・取得遅延中も空本文維持。本文内artist変更は一覧G00001のまま詳細G00004へ更新を維持|
|RV-P3-003|詳細内遷移をpushStateで積み、閉鎖は現在entryだけreplaceしていた。詳細内はhistory.state.shell.trailへURLと位置を保存しreplaceState、最初のopenのみpush。fresh選択はtrailを破棄、閉鎖でshellとURLを除去|修正前A→B→閉鎖→ブラウザ戻るでA復活を再現。修正後A→複数遷移→閉鎖→戻る/進むで非復活。詳細内戻る→別詳細で分岐、一覧から新規選択、閉鎖後新規選択、再読込を検証。ブラウザ戻るの無効化・強制反復なし|

詳細内履歴は一つの開いたペインの責務とし、ブラウザ戻るは一覧へ戻る通常動作。trailは現在entryだけの平坦配列で永続ストレージ追加なし。直接URLと再読込はURLから描画。本文内戻るはtrailから位置とURLを復元。SP独立詳細は従来commonの通常遷移。UI87の選択保持/除外はP4/P6接続点として残し、今回は作家比較・一律選択リセットを追加しない。

追加テスト: test/browser/p3-review-fixes.cjs（P3_BASEで既存Previewにも実行可能）。既存p2-details.cjs / p3-shell.cjsは削除・緩和なし。P2コンテナID/ARIA・イベント破棄・非同期競合、P3位置/幅/独立詳細/取得失敗再試行を再検証。P1集計・RV-P1-001・global_rank=nullは変更なし、通常回帰維持。

通常検証: npm test 285成功・0失敗・skip 0。canonical全14表成功、最新main完全SHA基準ID差分は追加/削除/identity_reviewなし。全3公開artistランキング・楽曲JSON成功。site:build / site:check-generated成功、生成物差分なし、git diff --check成功。listen EPERMは同一site:previewを許可されたsandbox外で再実行。ブラウザも許可された外部実行で実Chromiumを使用。

変更ファイル: site/common.js、site/screen-shell.js、site/styles.css、test/browser/p3-review-fixes.cjs、本報告。canonical/ID/公開JSON形式/モック/CI/Render設定変更なし。修正後HEAD・最終HEAD・通常CI対象head/merge/URL・Preview実測は後続追記およびPR本文で固定する。

進捗: P1承認済み、P2承認済み、P3必須3件対応・独立再レビュー待ち、P4〜P7未着手。全経路・全端末・実機タッチの網羅、RV-P2-002の全組合せはP7へ。独立再レビュー・Draft解除・マージ・本番公開は実施しない。

### 修正push後の証跡

- 修正後HEAD: `944b582d8da455c5f9842d2a024c1070adebb37f`。通常CI https://github.com/YutoSuga/helloproject-song-data/actions/runs/50106800716 成功。対象head同SHA、merge `6d4c7625965163be4eef748634a109a08f6da804`。必須step全成功、Pages upload/DeployはPR仕様どおりskip。
- ローカル最終ソースで追加ブラウザ・既存P3・P2（390/1280）すべて成功。修正前002/003は元HEADのソースを一時配信して実ブラウザ再現後、修正ソースへ復元し再検証。641px前後画像も目視確認。
- 既存Preview https://helloproject-song-preview-pr-140.onrender.com は同PRへのpushで更新。GitHub deployment `8639178779` は上記修正HEAD、status success。Render log URL: https://dashboard.render.com/static/srv-dchuqa7lk1mc7393t020/deploys/dep-dci17be7bikc739ejk7g 。dashboardの内部ビルドログは認証して閲覧していない。
- 配信screen-shell.js / common.js / styles.cssのバイト列は修正HEADと一致。SHA256は順に `98eb2dafe5b56da2d7fdb40f009e21248539c19faa63627d12e2ad058d557d31` / `6c70b5c858e91372e85bfb932c796b78dbb46951cda3951c6c151b5142fec932` / `e3e15005ae772749181f8f5710bfe477cfbfcc076b58cfa7a185cb6a984b6434`。
- Previewに対する追加ブラウザ検証も成功（10幅・artist変更・閉鎖履歴分岐等）。HTTPヘッダーおよびブラウザのrankingレスポンスでX-Robots-Tag: noindex。新規Chromiumコンテキストでranking→詳細、待機を含む実リクエスト監視でGA/gtagリクエスト0件。全操作・将来の通信を保証する意味ではない。
- 本追記は文書のみの後続commit。最終HEADとそのCI/merge/deployment確認はPR本文に記録し、自己参照SHA追記のためのcommitを繰り返さない。
- 判定: PASS WITH LIMITATIONS。必須修正3件・通常検証完了、独立再レビューへ進める。制約はレビュー原本不在、Render内部ログ未閲覧、代表操作中心で全端末/全経路の網羅はP7。P3は承認済みではない。
