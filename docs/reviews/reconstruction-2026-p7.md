# P7 総合確認・公開準備

P1〜P6はユーザー承認済みとして継続。最終独立レビューとユーザー最終画面確認は別工程。本報告のpush後CI・Preview・最終SHAはPR #140のP7節に確定記録する（自己参照SHAを文書コミットへ埋め込まない）。

## A. Git・PR

- main：`cfef5e7540953b9ae33b65152ade1c5b09079f63`。
- P7開始：`d0a71a65bf6c2a1071d7607f0b178a45e5fad08f`。
- 既存feature/public-site-reconstruction → main、PR #140 OPEN・Draft、タイトルの[render preview]維持。GitHub取得でP6最終報告のhead/baseと一致・mergeable。main追加変更なし、取り込み不要。
- 初期checkoutは旧main相当のworkブランチ・clean。remote対象refを取得し、指定実装ブランチへ切替。想定外の作業変更なし。rebase・force pushなし。

## B. 構成・変更範囲

共通本文collaboration-detail-body / creator-compare-body、creator-list / creator-selection、styles、既存detail-help / p5-details / p6-lifecycle、追加p7-release / p7-async-help、基本設計・最終更新影響整理・SCR-010・本報告。

createDetailRootのonNavigate、screen-shell内部trail、共通独立詳細URLと履歴、既存データ読み込み・期間UIを再利用。集計モデル・canonical・ID台帳・公開JSON・CI/Render設定・外部依存・モックは変更なし。mainからの累積差分でもdata / site/data / .githubに差分なし。

## C. UI125

説明文とかなを同じsticky領域に配置。文言・文字サイズ・色を維持。SP本文単一スクロール、ネイティブモーダルの背景固定と下部ボタンを維持。かなジャンプは固定領域の実高さを引いて移動する。再描画時に説明文を退避し、旧イベントを破棄する。

320/390/430/640の初期・中間スクロールとかな移動をP7追加ブラウザで検証。P6回帰で検索・選択・解除・再表示・境界を確認。320画像の目視で上端余白から背景名が見える問題を発見し、sticky背景の上端を補正して再取得・目視確認した。

## D. UI126

異作家共同制作見出しに「作家比較」、比較見出しに「共同制作」を追加。アーティストと作家IDをURLへ渡す。新規比較は期間なし・include_cover=1、共同制作へは期間・カバー条件を渡さない。自己組は比較リンクを非表示。0曲でも有効な異作家はリンク可能。

既存共同制作URLはID順へ正規化されるため、比較へのリンクは見出しに描画した作家順からIDを取得する。鈴木俊介C00035×つんくC00028でこの差を検出し、修正した。モデル契約・共同制作の正規化自体は変更しない。

PCは同じ右ペイン内の内部履歴、SP・直接アクセスは既存独立URL遷移。P7では12幅の直接共同制作→比較→共同制作→戻るで2020年とカバー除外を復元、PCランキングからの右ペイン往復でも年を復元。比較表示状態は既存presentationパラメータを利用し、独自履歴やキャッシュは追加していない。

## E. UI127

作家名をh1、種別を小さい補足、右側に相互リンク、その下にアーティスト欄。共同制作作家リンクを維持し重複見出しを削除。比較名は既存ワイン・ブルーを維持。flexの折返し・min-width:0・overflow-wrapで狭幅対応。作家変更ホスト、グラフ・表・TOP3等の名前は維持。

## F. 旧ⓘテスト10件

対象：`test/browser/detail-help.cjs`。実行：`BASE_URL=http://localhost:4173 node test/browser/detail-help.cjs`。通常suiteには含まない。

旧版を固定P5 `2b1a4e77174033ad6db3468b856c80de68b8e317`と固定P6（P7開始と同一）へ配信し、各10失敗・skip0を再現。P7初回も10失敗。

|旧ケース|原因・対応|整備後|
|---|---|---|
|help 320|artist変更後の自動スクロール前snapshot。操作対象を表示・フォーカスして保存。その他の説明文は対象セクションへ限定|成功|
|help 390|同上|成功|
|help 430|同上|成功|
|help 1440|同上|成功|
|scroll 390×650 wheel|固定30pxでⓘが見えるという旧前提。実対象へスクロール後に位置・レイアウト保存|成功|
|scroll 390×650 touch|同上|成功|
|scroll 390×350 wheel|固定110px前提を同様に更新|成功|
|scroll 390×350 touch|同上|成功|
|scroll 1440×600 wheel|固定30px前提を同様に更新|成功|
|scroll 390×350 touch/0曲|固定110px前提を同様に更新|成功|

10成功・失敗0・skip0。初期閉鎖、本文、サイズ、フォーカス、Tab、閉じる、Escape、再表示、背景クリック、境界ドラッグ、通信増加なし、0曲、artist変更、楽曲遷移、背景・内部スクロールと位置復元の旧検証を維持。原因は旧画面・操作位置前提とスコープ不整合であり、本番仕様をテストの都合で変更していない。ランキングⓘは追加p7-async-helpでPC/SP開閉・見出し・本文・フォーカスを検証。実タッチとは区別する。

## G. lifecycle

旧p6-lifecycleは遅延import解除後350msで判定していた。requestfinished/requestfailedと同じmoduleのimport完了を明示的に待つ形に変更。SPモーダルcloseイベント後の本文状態変化も待って判定する。既存の閉鎖・置換・履歴・再表示・640/641テストは維持し成功。

追加p7-async-helpでは比較／共同制作のsongs JSON応答をPromiseで制御し、取得開始を確認→destroy→成功／失敗解放→実render Promise完了を待つ。置換DOMが変化しないこととJS例外0を検証。全競合順列の総当たりではない。

## H. P5ブラウザ補強

既存p5-detailsは既に312作家の5担当順位・曲数、年別各セル・合計、TOP3数値、全共同制作組・自己組・0曲の順位と楽曲数をモデル照合している。これを維持し、本人ラベル、実際の表/グラフ切替hidden状態、各担当棒のオリジナル／カバーの描画比率を追加。既存のdataset内訳・数値ラベル照合も維持。補強後312作家成功・JS例外0。

## I. 過去レビュー

|項目|状況・今回の根拠|
|---|---|
|RV-P1-001|対応済み。通常モデル回帰・独立CSV期待値照合を再実行。global_rank=null契約を変更していない|
|RV-P2-001|対応済み。名前空間CSS・ID/ARIA・コンテナ検証をP2回帰で確認|
|RV-P2-002|対応済み。P2/P3の履歴・破棄・位置・通信回帰を再実行。全順列・実機は未確認|
|RV-P3-001〜003|対応済み。専用p3-review-fixes再実行成功|
|P4グローバルID依存|P6対応済み。複数コンテナ・かなARIA・旧イベント破棄をlifecycleで確認|
|P5ブラウザ改善|今回補強、上記H|
|旧ⓘ10件|今回対応、上記F|
|P6待機不足|今回対応、上記G|
|CI checkoutログ原本|P6 job156017800944原本取得。881b001620850b630cb6ac8cafe659bc23e62304 checkout、d0a71a6をcfef5e7へmergeしたログを確認|
|実機|ユーザー最終確認待ち。P6ユーザー実機良好という承認と、今回の自動検証を区別|
|本番レスポンス|本番公開後確認|

P5 `/workspace/p5-independent/REVIEW.md` とP6 `/workspace/p6-review/REVIEW.md`は存在せず参照不能。その他独立レビュー原本も未取得。過去ID内容はリポジトリ内実装報告に記載されたものだけを使用。

## J. P1〜P7総合回帰

通常288件、P2詳細390/1280、P3 shell、P3 review fixes、P4一覧70条件・12幅、P4 lazy、P5詳細312作家、P6 comparison・lifecycle、旧ⓘ10件、P7 release・async/helpを別々に実行。

P1モデル・同一Song/Work・期間/カバー/自己組/順位、P2共有mount/destroy、P3履歴/幅/artist変更/閉鎖非復活、P4一覧検索/ランキング/条件、P5詳細数値/表/グラフ、P6選択/4セクション/集合/直接URL、P7見出し/相互リンク/固定説明を重点確認。UI118必要時読み込みと旧結果無効化を維持。全画面全操作の総当たりではない。

## K. 集計・データ

P6独立Python CSV oracle40条件を再生成し、PC/SP80 DOMケースを照合して不一致なし。Juice=Juice・ロージークロニクル・OCHA NORMA、全期間／期間／単年0件、cover込み／除外、自己組・同一Song・Work集合・TOP3を含む。UI124の山崎あおいは本人5・鈴木俊介3・KOUGA2・Erik Lidbom2の4名を維持。P5モデル対DOM312作家も一致。過去metricsは書換えず、同じcanonicalに基づくP1/P4/P5/P6資料を参照。データ・集計ソースに差分なし、値変更なし。

## L. 通常検証・CI

最終ローカル：通常288成功・失敗0・skip0。ブラウザは別実行、旧ⓘ10件を混算しない。テスト実行構成変更なし。
canonical14表、最新main完全SHA基準ID差分（追加・削除・identity_review空）、全公開3artistランキングJSON・楽曲JSON各3件、site:build、site:check-generated、git diff --check成功。sandbox内ではsocket/子プロセス制約で通常suiteが失敗し、同じコマンドを許可付き実行で成功した。CIはPR本文に最終head/merge/run記録。

workflowはDraftを含むmain宛PRで通常検証し、PRではPages upload/deployしない。main成功後のみ既存公開経路を使う。設定変更も本番デプロイ実行も行わない。

## M. ブラウザ・Preview

Chromium自動検証、320/390/430/640/641/768/1024/1199/1200/1280/1440/1920。代表画像は実行環境 `/workspace/p7-screenshots/`、既存回帰画像は `/workspace/p5-screenshots/`・`/workspace/p6-screenshots/`。代表320モーダルスクロール・比較画像をツールで目視。全画像の人手目視とは区別する。

Previewは既存PR140専用URL。最終deployment・配信照合・noindex・実通信・JS例外・直接URLの実測はpush後PR本文に記録。Render内部ログは認証が必要なら未確認とし、認証回避しない。

実iPhone Safari、実Windows PC、実タッチ・ソフトウェアキーボードは未使用。Chromiumのtouch emulationは実機確認ではない。

## N. 文書・PR

基本設計・最終更新影響整理・SCR-010へUI125〜127を正式追記。過去P1〜P6報告、metrics、HTMLモックは維持。PR本文は過去Phaseを残してP7節を追加。

## O. 最終独立レビュー・公開手順

最終レビュー重点：表示順とID順、相互リンクの新規条件／戻る復元、SP親比較からの独立遷移、PC trailとスクロール、0曲・自己組・長い名、sticky境界と検索再描画、遅延成功／失敗の完了待機、旧ⓘ10件の対応表。

公開前：P7実装・通常検証・最終HEAD CI・Preview確認→別タスクの最終独立レビュー→必須修正0・必要修正と再レビュー→ユーザーSP/PC最終確認→ユーザーP7承認→最新main/head/競合再確認→レビュー対象とマージ対象HEAD一致→Draft解除→ユーザー手動マージ。レビュー後のソース・データ・テスト変更は影響範囲の再確認が必要。

公開後：既存workflow成功・本番反映HEAD、ホーム・6メニュー・ランキング・比較・共同制作・検索・その他・代表詳細・UI125〜127・代表集計値・GA実通信・Preview用noindex混入なし・JS例外を確認。https://hellosongdb.com/ の従来との体感差と必要な通信確認を行い、Previewとのキャッシュ差を考慮する。PR Preview停止／削除と実装ブランチ整理はマージ後に確認する。

## P. 判定条件・制約

最終CIとPreviewの成功が確定してから最終判定する。実機・別環境レビュー原本・全競合順列は確認制約として残す。重大な失敗を制約扱いで完了にしない。大規模機能・独自キャッシュ等の将来改善は追加していない。

最終独立レビュー、Draft解除、mainマージ、本番公開、Render設定変更、PR Preview削除、実装ブランチ削除は実施していない。

## push後の確定検証記録

実装完了HEAD：`79fda4d24808a3fd32a42578f318614c30da9071`（初回bc893d2に表示順修正を追加）。この節以降の更新は報告文書のみ。最終文書HEAD・その通常CI・deploymentはPR本文に記録する。

- 通常CI success：https://github.com/YutoSuga/helloproject-song-data/actions/runs/50599957047 。headは実装完了HEAD、検証merge `bcc0302ccb2f2a6f7344466b1737efe1d2654fbe`。checkoutログ原本で一致、288成功・失敗0・skip0。PRではDeploy skip。
- Render deployment `8701251667` success、対象は実装完了HEAD。https://dashboard.render.com/static/srv-dchuqa7lk1mc7393t020/deploys/dep-dcjop98473hc73d7i3f0 。内部ログ未取得。
- 配信31ファイル：HTML9、CSS1、JS15、公開JSON6（全3artist×rankings/songs）。全てローカル最終ソースとバイト一致、HTTP200、X-Robots-Tag:noindex。HTMLはhome/ranking/search/analysis/analysis-detail/compare/creator-detail/song-detail/more、JSはscreen-shell/creator-selection/creator-list/creator-compare-body/collaboration-detail-body/creator-detail-body/song-detail-body/creator-comparison-model/detail-root/info-dialog/detail-yearly/site-state/common/public-data/analytics。
- 同Previewでp7-release（SPモーダル4幅・相互遷移12幅・PC右ペイン復元）、p7-async-help（PC/SPランキングⓘ・遅延データ成功/失敗後destroy）、detail-help（10成功・失敗0・skip0）、p6-lifecycle（遅延import成功/失敗・閉鎖・履歴・640/641）、p6-comparison（独立80DOM・12幅）成功。実request監視GA/GTM0、JS例外0、ホームで比較本文先行取得なし。
- 最終代表画像はPreviewから取得。P7画像13件以上（PC home/ranking比較/共同制作、SPモーダル初期/途中、SP比較/共同制作）。PC作家一覧比較・表/グラフ/Venn等は同Previewのp6-screenshotsにも取得。
- 判定：**PASS WITH LIMITATIONS**。実機と独立レビュー原本・Render内部ログ・全競合順列の確認制約を残し、最終独立レビューへ進める。最終独立レビュー・ユーザー最終確認・公開承認が完了したという意味ではない。
