# P6 作家比較機能・UI119〜124 実装報告

## A. 開始状態・範囲

- P6開始HEAD：`2b1a4e77174033ad6db3468b856c80de68b8e317`。
- 最新main：`cfef5e7540953b9ae33b65152ade1c5b09079f63`。再開時GitHub fetch、PR #140 OPEN/Draft・main←feature/public-site-reconstruction・mergeable true、cleanを再確認。mainは祖先、取り込み不要。
- 前回はTOP3仕様差の報告のみ、変更なし。今回UI124のユーザー承認により再開。P1〜P5は承認済み。P7・独立レビュー・Draft解除・マージ・本番公開は対象外で実施しない。
- AGENTS、PR/CIルール、基本設計、最終影響整理、モックREADME、P1〜P5報告・metrics、ソースと既存テスト、PR本文を参照。別環境の独立レビュー原本・画像・ログは取得していない。ユーザー提示結果と区別する。

## B. 構成・設計対応

- `mountCreatorComparison(container, options)` はcreateDetailRoot、render/destroy、onTitle/onChange/onNavigate/onRendered、世代照合を使用。比較本文はdynamic importで必要時のみ取得する。
- `compareCreators`、yearly、creatorCollaborations、競技順位・Work証跡・同一Song条件を使用。モデル変更はUI124の`topThree(entries,true)`呼び出しのみ。
- `creator-selection.js` はPCランキング／作家一覧とSP選択モーダルの0/1/2名・置換・繰上げを所有する。本文は既存mountCreatorDetailまたは新比較API。
- `creator-list.js` は明示コンテナ、固有グループID、コンテナ所有のかな索引／移動、AbortControllerによる旧イベント解除とdestroyを使用。グローバルIDによる移動先検索を廃止。単一resultsの既存索引IDは既存テスト・CSS接点として維持する。
- period-controlsを明示host/state/update/prefix対応へ拡張。既存呼出しは互換。ヒストグラムは全アーティストWork・指定カバー条件、比較対象や期間で母集団を狭めない。
- screen-shellへ比較パスと選択通知を追加。既存詳細API・独立スクロール・幅調整・履歴trail・閉鎖世代無効化を再利用。
- 対応：UI46〜53、80、84〜88、95〜102、105〜106、108、111〜113、118〜124、Q02。関連SCR005/006/009/010、FN001、基本設計・影響整理を更新。HTMLモック・P1過去報告は変更しない。
- canonical CSV、ID台帳、公開JSON形式／生成物、順位・成立条件、CI・Render設定、外部ライブラリは変更なし。

## C. PCランキング

チェックボックス／作家名で同じ選択を更新。0名で閉鎖、1名で詳細、2名で比較、3人目は2人目を置換、1人目解除時は繰上げ、重複なし。案内はPCのみ。SP名リンクは従来の独立詳細。5担当・動的見出し・3カード・横棒・条件は維持する。選択更新は新起点、本文内リンクの詳細遷移とは区別。

## D. PC作家一覧

既存の名前／読み／別名検索、かな分類を再利用。検索外の選択も維持。印・実名・枠なし×、グリッドの選択ボタンとワイン／青を対応。かなは絞込ではなく移動、空グループはdisabled。UI87は新アーティスト全期間カバー込みの作家集合で維持／解除／繰上げし、検索・一覧位置を初期化。他の一覧には適用しない。

## E. SP選択・UI119

初回未選択アクセスはnative dialogを自動表示。有効な選択／比較URLからの復元時は親本文を表示。「作家を選択・変更」で再表示。0/1/2名で閉じる／作家詳細を表示／比較結果を表示。×・下部・Escapeすべて現在選択を反映する。

一覧は2列、モーダル本文の単一スクロール。一覧のmax-height/overflowを解除し、背景固定。かなはstickyで移動先にscroll-margin。検索結果内のスワイプ・ソフトキーボード相当の入力とスクロールは自動Chromium範囲で確認。実iPhoneのキーボードでは未確認。

実装中に検出した検索欄のEscape消費、再表示時の検索フォーカスによる位置移動、640/641往復時の本文未再マウントを修正。旧イベント・非同期世代の無効化は維持。

## F. 比較条件・順位

新規比較は同一アーティスト・全期間・カバー込み。一覧の年／カバーを継承しない。同一セッションの2人目置換は条件を維持し、詳細への寄り道後もtrailから比較条件を取得する。比較終了後は初期化。既存期間操作の片側入力・同年・逆転補正・範囲補正・カバー別ヒストグラムを再利用。5担当の全体順位／曲数を横並びにし、0曲は順位「－」。比較には詳細の括弧付きカバー差分を適用しない。

## G. 年別比較

同じモデル・担当・年軸・整数共通数値軸で表示。PCは全活動年と期間外灰色／「－」、SPは期間内のみ、期間内0は0。PC初期表／縦並列棒、SP初期横並列棒。表／グラフ、担当タブ、合計、実名凡例、ワイン／青と数値ラベル。2作家を積み上げない。5担当の期間内年別合計を独立期待値・順位曲数と照合した。

## H. 共同制作・UI124

比較TOP3は指定条件で競技順位3位以内全件。P1の比較先頭3件は当時の承認済み契約であり、P6のユーザー判断UI124で変更した。作家詳細は従来の同率選出・全期間カバー除外のまま。両者の集計条件は統合しない。

Juice=Juice・山崎あおい・全期間カバー込み：本人1位5曲、鈴木俊介2位3曲、KOUGA3位2曲、Erik Lidbom3位2曲の4名。自己組も通常枠。比較モデルの返却とDOMで4名一致、PC横並び／SP縦並びで確認。

共通相手は両者の全相手集合の積集合。TOP3だけを交差しない。各相手に両比較作家との曲数・リンクを表示。2作家同士の共同制作は別表示。共通Work数と同一視しない。

## I. 提供Work比較

compareCreatorsのfirst_only/common/second_onlyをそのままVenn・一覧へ接続。実名・色・単独／共通・大きな件数・0件と操作領域、非面積比例説明。領域選択で楽曲名・日付・カバー・担当色・作家名・詳細リンクを表示。Work内のSong ID／日付と作家別担当を明示し、別Songへの参加を同一Song共同制作と誤認させない。条件更新で旧一覧を破棄する。

## J. URL・履歴・非同期

- 直接比較：`/compare/?artist_id=G00001&creator_id=C00001&partner_id=C00028&include_cover=1`。
- PCは既存一覧のdetailに比較URLを格納。selectedは順序付き最大2ID。比較条件はdetail内部に限定。presentationは表／担当／領域の同一セッション復元用で恒久保存ではない。
- 不正・欠落・同一・重複パラメータ・不存在IDは作家一覧へ帰着。
- 比較→楽曲→作家、詳細内戻る、比較→別詳細、新一覧選択で起点更新、閉鎖後ブラウザ戻る／進む非復活、SP独立楽曲詳細往復・選択モーダル復元、640/641往復を検証。
- dynamic import遅延成功／失敗中の閉鎖後に旧描画・旧エラーが残らないこと、明示コンテナの複数一覧・ARIA・destroy後旧イベントを検証。全ての非同期順列の総当たりは行っていない。

## K. UI119〜124

119：SP単一スクロール、PC独立ペイン維持。120：ID一致の本人ラベルを両TOP3へ。121：単一詳細TOP3の括弧説明。122：一覧の指定条件曲数だけの表示を維持。123：集計説明を動的見出しのⓘへ移設、通常本文から除去。既存「共同制作の内訳について」は別dialogのまま。124：比較TOP3も同率3位以内全件、モデルで選出。

ⓘはnative dialog・初期閉鎖・×・Escape・フォーカス復帰・背景固定・PC/SP再表示を検証。0件でも表示可能な見出し配置。

## L. 独立集計

`test/browser/p6-canonical-oracle.py` はPython標準csvでcanonicalを直接読む。製品reader／モデルを呼ばず、primary Song、役割集合、自己組、同一Songペア、Workの初回成立年、Workカバー全除外、競技順位を独立構築。元CSV5表のSHA256もmetricsに記録する。

3artist・8作家ペア×5条件＝40ケース。G00001つんく／山崎あおい／平田祥一郎／児玉雨子／鈴木俊介／カバーのみ実績の山下達郎、G00004星部ショウ／山崎あおい／鈴木俊介、G00005星部ショウ／平田祥一郎／児玉雨子／鈴木俊介。全期間・包含／除外・期間・片側・2026単年。範囲は各artistの活動年内に補正した有効条件。

5担当順位・曲数・Work・年別、各TOP3、全共通相手、直接共同制作、Venn3集合をモデルと照合。40×PC/SP＝80DOMケースで5担当・全期間内年セル・合計・TOP3 IDと件数・Venn件数／全Work IDを照合。不一致0。3集合の独立差集合／積集合期待値が一致し重複なし。別Song共通Work・自己組境界・初回年・global_rank=nullは既存P1 fixture回帰でも維持。

UI124の順位1/2/3/4、1/2/3/3、1/2/2/4、1/1/1/1、1/1/3/3、3件未満、0件、自己組を通常テストで確認。期待値更新は仕様変更に限り、テスト削除・skipなし。

## M. 通常検証・回帰

- 通常288成功・0失敗・skip0（P5の286＋P6の2）。
- canonical14表、最新main完全SHA基準ID差分（追加／削除／identity_review空）、全3artistランキング・楽曲JSON、site:build、site:check-generated、git diff --check成功。
- P2 details（390/1280）、P3 shell、P3 review fixes（RV-P3-001〜003）、P4 lists（70条件・12幅）、P4 lazy、P5 details（312作家＋共同制作実DOM）成功。
- P3のready対象に新比較本文を追加、P4のSP単一リンク／内部スクロール前提を新モーダルの選択・親詳細・モーダル本文位置復元へ更新。元の順位・件数・一覧・境界・履歴の検証は維持。
- 初回sandbox内通常テストは子プロセス制限、HTTP listenはEPERM。許可済みの制限外実行で正式suite／ブラウザ／サーバーを再実行して成功。失敗をskipで回避していない。
- 旧detail-helpはP6 PreviewとP5固定SHAでそれぞれ10件失敗・skip0を再現。4件はアーティスト変更後のsnapshot取得時点（scroll 0）とPlaywrightのボタン操作時自動スクロール後の位置を同一とする前提、6件は固定位置30/110pxでⓘがviewport内にある前提で失敗した。P5の詳細見出し配置に対する旧固定位置前提の不整合であり、P6導入による新規回帰とは区別する。テストを削除・緩和せず失敗を記録し、両ⓘの新しい実操作・再表示はP6ブラウザで成功。P7で既存ブラウザ資産全体の整理を引き継ぐ。

## N. ブラウザ・画像・外部検証

Cloudのheadless Chromiumで320/390/430/640/641/768/1024/1199/1200/1280/1440/1920px。比較12幅で文書横あふれ0、JS例外0、GA/GTM通信0。モーダルはSP4幅、PC一覧・ランキング・条件・詳細遷移を別テストで確認。

画像は実行環境 `/workspace/p6-screenshots/compare-{width}.png` と `picker-{320,390,430,640}.png`。320比較、1280比較、390モーダルを画像として確認。自動撮影・DOM検証とユーザー目視・実機確認は区別する。画像は環境内保存でGitに含めない。

コミット後のCI・Render・配信照合の確定結果は本報告追記とPR #140のP6最新節に記録する。ここでは未確認の外部結果を成功と扱わない。

## O. 制約・独立レビュー重点

実iPhone Safari、Windows PC、実ソフトキーボード・タッチ、全経路／全競合順列の総当たりは未実施。P7へ引継ぐ。別環境の独立レビュー原本は未確認。P5改善推奨の既存ブラウザ資産全体強化はP7。レスポンスの最終評価はユーザー方針どおり本番公開後。新キャッシュ・SPA・Service Worker・設定変更は追加しない。

独立レビュー重点：UI124のモデル返却と全同率、比較条件の一覧からの独立と寄り道後置換、期間外と0、自己組と全候補の積集合、別Song共通Work、狭い右ペイン、モーダルEscape／フォーカス／位置、境界再マウント、閉鎖セッション非復活・旧import無効化。P7には進まない。

## P. 判定

**PASS WITH LIMITATIONS**。実装・通常検証・実装HEADのCI／Render検証完了。以下の証跡と実機・旧テスト資産の制約を明示し、独立レビューへ引き渡す。独立レビューは実施していない。


## 実装HEADの外部検証完了記録

- 実装完了HEAD：`7baeb69076c33ffb42fdc058ff4d83402cd62952`。既存ブランチへ通常push成功。
- 通常CI：https://github.com/YutoSuga/helloproject-song-data/actions/runs/50562500645 、completed/success。対象HEADは上記、実checkout検証merge SHAは `23fb58593b96537ed29d8eb26157dfa66652462b`（checkoutログで確認）。Test and build全必須step成功、Pages upload/DeployはPR仕様でskip。
- Render deployment `8696681627`、対象SHAは実装HEAD、success。https://dashboard.render.com/static/srv-dchuqa7lk1mc7393t020/deploys/dep-dcjihis9v7es73ak9tn0
- Preview：https://helloproject-song-preview-pr-140.onrender.com
- 配信26ファイルを実装HEADのローカルとバイト一致・HTTP200・実X-Robots-Tag:noindexで確認。index/ranking/search/compare/creators-detail/analysisのHTML6、creator-compare-body/creator-compare/creator-selection/creator-list/creator-comparison-model/catalog/screen-shell/period-controls/site-state/common/creator-detail-body/analysis/info-dialogのJS13、styles.css、公開JSON（rankings/songs×G00001/G00004/G00005）6。
- Previewでp6-comparison／p6-lifecycle成功。PCランキング・作家一覧比較、SPモーダル・親比較、条件変更・表／並列グラフ、TOP3・共通相手・Venn楽曲、独立詳細往復・直接URL・不正URL・閉鎖・640/641・80独立DOMケース・12幅。実request監視GA/GTM0、JS例外0。
- 追加画像：ranking-pane-1280、creator-list-pane-1280、graph-1280、parent-320/390/430/640。画像は環境内保存。Render内部ログは認証が必要なため未閲覧、GitHub deploymentのSHAと成功状態を根拠とする。
- 旧detail-helpはPreview10失敗、P5固定SHAを別ディレクトリ・4174番で配信して同じ10失敗を再現。今回追加した両ⓘの操作検証とは別記録。通常288成功・0失敗・skip0の件数には旧ブラウザ10件を含めない。
- 最終main確認でも `cfef5e7540953b9ae33b65152ade1c5b09079f63` のまま。競合なし、実装commit後clean。

文書追記後のPreview画像で、ランキング選択行の白文字へ既存淡色横棒が重なることを確認し、選択行の横棒を濃いワイン／ブルーへ限定して修正した。曲数・棒の幅・未選択行は維持。P6ブラウザへ選択行の棒配色の検証を追加した。最終HEADにはこのCSS修正を含む。最終HEAD・最終CI・最終deploymentの確定値はPR #140の最新P6節およびタスク最終報告を参照する。最終commitでも通常CIとRender対象SHAを再確認し、26配信資産の一致を再照合する。Draft・[render preview]は維持し、本番への操作はしない。
