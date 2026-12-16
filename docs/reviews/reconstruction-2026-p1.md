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
