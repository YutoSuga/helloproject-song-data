# P1 集計モデル実装・引き継ぎ

開始main/P1開始: `cfef5e7540953b9ae33b65152ade1c5b09079f63`（PR #131マージ済み）。実装ブランチ: `feature/public-site-reconstruction`。最新mainは調査時と同一。作業開始時のローカルworkは429f2d7でclean、上書きせず最新origin/mainから専用ブランチを作成。同名リモートブランチ・既存PRなし。

## B・E 実装と変更範囲

|項目|実装・検証|
|---|---|
|自己組|collaborators.js: Songごとの異なる担当集合から成立、Work重複排除、成立Song ID保持。異なる作家の既存実績維持|
|全体・作家内順位／非表示|creator-comparison-model.js: 共通期間・カバー適用後の全体順位と対象・方向条件適用後の競技順位を分離。自己組非表示は順位確定後|
|提供数・作家数|creatorCollaborations: categoriesによる独立提供数、partner_ids重複排除、組数・延べ曲数を別々に返す|
|カバー差分|coverDifference、creatorDetailMetrics: excluded/includedの順位・曲数・Work根拠、差分。既存cover_scopeでWork全体を除外|
|年別|yearlyCreator: 既存periodEntriesで初回担当年、5区分、両条件・合計。共通年軸、期間外null、期間内0|
|詳細順位|collaborationDetailMetrics: all(A)、directed(B)、creators(C)を別々に保持。自己組のB/Cは各1件|
|TOP3|topThree: 比較は先頭3件、詳細は競技順位3位以内。ホームは既存topThree、カバー除外・自己組を含む|
|共通共同制作作家|compareCreators: 全候補partner_idsの積集合。本人も実際に両集合に含まれる時だけ掲載|
|共通・単独Work|compareCreators: 初回担当年で絞った提供Workの差集合・積集合、Work証跡保持。共同制作Workは別返却|
|比較モデル|compareCreators: 条件を明示的に受け取り一覧の状態には依存しない。DOM依存なし|

既存接続の最小変更: analysis.jsの組一覧を共通モデルへ接続、自己組非表示前の順位を維持。catalog.jsの方向付きホームにも自己組を含む。collaboration-detail.jsの自己組を全担当証跡へ接続。collaboration-credits.jsの自己組3役を3つの担当ペアへ展開し逆方向を重複させない。pair-analysis.jsも表示抽出前に順位確定。site-state.jsは自己組OFFの明示値0を許容。既存URLとAPIは維持。

新規: site/creator-comparison-model.js、test/creator-comparison-model.test.js、本報告・metrics JSON。既存テスト更新: collaboration.test.js、creator-lab-model.test.js、public-site.test.js。削除なし。新規ライブラリなし。公開JSON形式・生成物・canonical CSV・ID管理・CI/デプロイ設定変更なし。

## C 全公開アーティストの比較

カバー除外・全期間。詳細な順位・根拠Work/Song・自己組非表示後の順位・カバー差分・代表2名比較は[実測JSON](reconstruction-2026-p1-metrics.json)参照。新旧の全担当差は自己組追加のみ。作詞×作曲の元データは変更なし。

|アーティスト|全担当組数 旧→新|自己組|方向付き組数（除外／含む）|方向付き自己組（除外）|ホーム全担当TOP（曲数）|
|---|---:|---:|---:|---:|---|
|Juice=Juice|140→173|33|74／78|14|19、11、5|
|ロージークロニクル|25→32|7|13／13|5|3、3、2、2、2、2、2、2、2|
|OCHA NORMA|42→55|13|26／30|8|7、3、3、3、3|

旧全担当組は新結果から自己組を除いたもの。独立Song直積oracleで全公開アーティストの組集合・Work集合を照合。元データ生成validatorは変更していない。

## D 検証

開始時通常テスト273成功・0失敗。sandboxではsocket/spawn制限で失敗したため、許可済み外部環境で同じnpm testを再実行。追加後281成功・0失敗（最終接続変更後はPRの実測CIを確認）。canonical全14表、ランキング、楽曲JSON、全3公開アーティストbuild・生成一致成功。開始HEADとbaseが同一のID差分検証はvalidatorが拒否するため、実装commit後に最新main完全SHAをbaseとして再実施する。検証省略やvalidator緩和はなし。

独立期待値: 自己組の異なる役割／同一役割重複／別Song／3役／複数Song、初回年と再録、非表示順位欠番、独立提供数、逆方向相手ID重複排除、TOP3外の共通相手、本人条件付き積集合、別Songの共通Work、期間内0／期間外、カバーのみ／0差分、A/B/C独立を検証。実データ3アーティストについて独立oracleと詳細・一覧の順位を照合。

既存期待値の更新理由: 全担当自己組追加で総組数が増える。自己組3役は内訳3件になるためSong集合は重複排除して比較する。非表示後の順位は[1,2,3,3]から[2,3,4,4]へ変更。UI105までの静的モックは自己組なしの旧結果と照合し、モック自体は改修しない。

## F・G 引き継ぎ

入力: 同一アーティストのrankings JSONとsongs catalog、conditionのyear_from/year_to/include_cover。比較は異なる2 creator ID。aggregationModelがcategories/all/directedを返し、creatorCollaborationsはentriesのglobal_rank/creator_rank/partner_idと独立assignedを返す。各Workはsong_idsの根拠を保持する。比較のworks.first_only/common/second_onlyは提供Work、collaborationは同一Song共同制作である。

作家詳細はcreatorDetailMetrics、共同制作詳細はcollaborationDetailMetrics、比較はcompareCreatorsを利用する。詳細のカバー差分は全期間固定。年別はincluded/excludedの双方を返し、表示条件に応じて選ぶ。TOP3の比較先頭3件と詳細の同率3位以内を混同しない。

P2〜P7未着手。レイアウト、共通描画、最終カバー併記、年別表示、比較画面・ベン図、3ペイン、SPモーダルは未実装。既存UIの最終的な2順位併記・担当別カード・全担当モードの自己組操作配置は後続画面移行で完成する。本Phaseではモデルと最小接続まで。ブラウザ実機による視覚・履歴操作の総合確認は未実施でP7に引き継ぐ。Render Preview・本番公開・マージ・Draft解除なし。

独立レビュー重点: 初回成立Songを期間前後で合成しない、cover_scopeをSong除外にしない、全体／作家内順位の母集団、方向付きAND、自己組非表示後再採番禁止、提供Workと共同制作Workの区別、カバーのみnull順位、同率TOP3件数、自己組3役内訳とWork数の違い。開始SHAからPR head完全SHAまでを対象とする。独立レビューは未実施。

## RV-P1-001 修正追記（独立再レビュー待ち）

独立レビュー結果はBLOCKED。今回その判定を変更せず、分類A・高のRV-P1-001のみ修正した。最新main: `cfef5e7540953b9ae33b65152ade1c5b09079f63`、修正前HEAD: `e63ec872e4a9045dfcf66e7b5845199af3999f4a`。GitHubから取得したPR HEADはレビュー対象と一致、競合なし。修正後完全SHA・通常CIのhead/merge SHA・URLはPR #140本文に記録する（自己参照SHAをcommit本文には埋め込まない）。P2〜P7未着手。

原因: creatorCollaborationsの全担当分岐がcategoryをassignedのみに使用し、ペアの対象作家IDだけで抽出していた。

修正: aggregationModelにカバー除外後・期間適用前の共同制作証跡と既存category証跡・日付・期間条件を保持。creatorCollaborationsでは既存categoryの対象作家Song ID集合で共同制作Work内のsong_idsを絞る。既存categoryの同一Song ANDを再利用し、新たな担当分類は追加しない。Workの証跡が空なら除外、複数成立SongもWork1曲。全期間の条件付き証跡の最小年に既存periodEntriesを適用する。提供数で共同制作を打ち切らない。

全体順位は従来の期間・カバー条件のmodel.allをキーで参照し固定する。条件付き初回年のみ期間内となり元の全体母集団に組が存在しない場合はglobal_rank=null（順位なし）、作家内順位を代入しない。設計の「全体順位は対象・担当で抽出する前」を維持した境界表現であり、再レビュー重点対象とする。作家内順位は条件適用後の競技順位、自己組非表示はその後。partner_ids・pair_count・total_work_countは表示行から算出する既存処理を維持。

### 再現実測（Juice=Juice・全期間・カバー除外・自己組ON・C00009）

|category|提供数 前→後|組数 前→後|延べ曲数 前→後|作家数 前→後|
|---|---:|---:|---:|---:|
|all|17→17|7→7|20→20|7→7|
|lyrics|0→0|7→0|20→0|7→0|
|composition|0→0|7→0|20→0|7→0|
|lyrics_composition|0→0|7→0|20→0|7→0|
|arrangement|17→17|7→7|20→20|7→7|

代表行C00028（つんく）はall/arrangementで11曲・全体2位・作家内1位を維持。lyrics/composition/lyrics_compositionでは消える。根拠例W00028「私が言う前に抱きしめなきゃね」J00036/J00040/J00094はC00009の編曲証跡であり、作詞・作曲証跡ではない。

独立期待値の合成fixtureではW00001の1999年作詞共同制作Song pと2010/2011年作曲共同制作Song q/rを区別。2010年以降の作曲ではq/rのみでWork1曲、初回の条件なし共同制作は期間前なので全体順位なし。W00002は初回作曲担当1999年・初回共同制作2010年で、提供数0でも共同制作1曲が成立。W00003は期間前共同制作の再録を除外。W00004の別Song作詞/作曲をAND合成せず、W00005の同一Song zのみAND成立。W00006の単独編曲Song hと作詞共同制作Song iを混同しない。

### テスト・通常検証

追加2テスト（既存8テスト削除・緩和なし）で5つの全category、C00009、別Song、複数Song/Work重複排除、初回年境界、提供0と共同制作の独立性、全体順位保持・母集団外null、作家内同率、自己組非表示、作家ID数、Work全体カバー除外を検証。既存APIのcategoryはall/lyrics/composition/lyrics_composition/arrangementの5つ。

通常テスト283成功・0失敗。sandboxでは子プロセスの詳細取得に制限があるため、同じコマンドを許可された外部実行で実施。canonical全14表成功。最新main完全SHA基準ID検証は追加・削除・identity_reviewすべて空。全3公開アーティストのランキング・楽曲JSON検証、site:build、site:check-generated、git diff --check成功。生成物差分なし。

担当なし回帰（カバー除外の異作家/自己/全担当/方向付き、カバー込みの全担当/方向付き）: Juice=Juice 140/33/173/74・190/78、ロージークロニクル25/7/32/13・32/13、OCHA NORMA42/13/55/26・67/30。最新mainのデータ更新なし。過去の実測JSONには担当条件付き結果がなく、更新不要。

ブラウザ: 既存Chromiumのheadless DOM取得を20秒上限で試行したがtimeout（終了124、DOM取得未完了）。自己組詳細・作曲＋編曲詳細・条件変更・正常0件のブラウザ操作は未確認。モデルと既存詳細処理の通常回帰は成功。大規模環境構築・画面変更・Render Previewは行っていない。

変更はモデル、モデルテスト、本報告の3ファイルのみ。canonical/台帳/公開JSON/生成物/CI/デプロイ/HTMLモック/Renderに変更なし。独立再レビューは別タスク。判定: PASS WITH LIMITATIONS（ブラウザ未確認、期間内の全体母集団外null境界を重点引継ぎ）。
