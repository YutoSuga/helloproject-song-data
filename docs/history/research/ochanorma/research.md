# OCHA NORMA Phase 2 再構築調査

基準・実行コード: 82e06137a2c77a6755fd94ff6f862b47d56d0cbd。2026-12-11 UTC実施。元ZIP不使用。

## 事前条件

PR #134 a83372e3c97dd7263c38e367bdbe4cd202751d83、#135 86a2406cb97dcb84d756d0abaca6e74bb8e56ba0、#136（基準SHA）をマージ済み、main祖先で確認。
Actions run 48783895638 の Test and build / Deploy と全step成功。https://github.com/YutoSuga/helloproject-song-data/actions/runs/48783895638
公開URLは旧Pages URLから https://hellosongdb.com/ へ転送されHTTP200。HTMLのcanonicalも一致。
GitHub API: repository public、Pages build_type workflow / public true、github-pages Environment custom branch policy mainのみ。既存リモート調査ブランチなし。未マージPRは#131のみ。既存branchはmain、docs/fn003-song-reviews-local-note、docs/public-site-reconstruction-comparison、docs-sample、feat/ga4-phase1。
既存checkoutはwork branch、開始時clean。fetch以外のcheckout変更なし。別worktreeでresearch作業、archiveによる隔離rootでFN-002。GitHub接続は通常sandboxのproxy到達失敗後、許可された外部ネットワークで実施。TLS検証有効、アクセス制限回避なし。

## 観測・網羅性

FN-002 schema 1、14 release / 14成功 / 278音声観測 / instrumental92除外 / video159除外 / 候補186 / 関連アーティスト候補0 / エラー0。前回参考値と同じ。候補は収録位置であり新規音源数ではない。
公式全年度feedを使う最新FN-002と公式release一覧、14商品詳細、指定5ニュース、最新ニュース一覧を確認。最新一覧のニュースは2026-12-10まで。ニュース一覧の動的な全履歴を独立に走査していないため、feed外配信の完全網羅は保証しない。関連4ユニットは明示的に別工程として保持、今回追加調査・正本登録なし。

* news/16880/: 2024-01-10 CHAnnel #1配信。公式にリンクされたApple商品1722052046の公開lookupで23曲、disc/track順をCDと補助照合。ストアを一次情報と表示しない。moraページは動的で本文から全曲リストを確認できず、不採用。
* news/19142/: 告知2025-07-11、配信2025-07-12。学校では教えてくれないことのフルとアニメサイズ。アニメサイズは正式配信の別Song（other）、同一Work。配信商品内の位置は告知にないため2収録関係をhold。
* news/20453/: 告知2026-05-15、ライアーライナー配信2026-05-16。CDは2026-07-08。新規音源は増やさず初出日を補正。配信商品のトラック番号1を推測せず1収録関係hold。
* news/20538/: 告知2026-06-03、ダントツで愛して先行配信2026-06-04。
* news/20625/: 告知2026-06-20、また、あなたに恋焦がれているんだ先行配信2026-06-26。

後二者とrelease/7665/・7682/の配信リンクは同じA00218879。先行配信を追加ReleaseとせずSpecial Editionの収録へ結び、availability_dateで先行日を記録。Releaseの商品発売日とSong初出日を分離する。

## Work / Songと作家

35 Work、37 Song。ラーメンの2音源と学校のアニメサイズがWork数との差分。Additional Trackは別Versionの表示ではなく商品付記。オチャノマ マホロバの空白・波線差は同一公式収録作品・同じクレジットの字体差。公式別Version、別録音を示すクレジット変更なし。無印アルバム再収録は正式仕様の再利用基準を適用する。
カバー4作品は既存Work未登録。原曲側Song・artistを追加せず共有可能なWorkのみ予定する。ラーメンはユーザー確認済み2音源。Hello! 生まれた意味がきっとある、ミステイク、cha cha SINGはOCHA NORMA Ver.の公式商品表記とクレジット、引継ぎ済みカバー判断を記録。原曲側を登録する際はこのWorkのクレジット・出典を照合し再利用する。

全14CSVをRFC4180 parserで読み、ID台帳も確認。既存4 artist・109 Work・138 Song・26 memberには今回の活動主体／作品／音源／人物の再利用対象なし。既存Release165にも該当商品なし。既存creator96中22を再利用、新規10。タイトルだけで自動再利用していない。既存IDはplanのexisting_idにのみ保持。
credits.namesは未確定の観測値として保持し、全roleのraw集合と公式詳細を再確認。YUZURU KUSUGO/柴山慧、炭竃智弘/星部ショウ、Shusui/ha-j、Shusui/Josef Melin、Karrinator/Suhyun Kimは共同担当表記を個別に確認して分割。通常role混在による未分離表記は今回のraw集合では観測なし。早川響介/早川響介はNFKCで同値の字体差。ha-jのハイフンやMook Ake Chongmankhongの内部空白は分割しない。新規の読みは未確認のため空欄（R-01）。

## OCHA-01〜06と参加者

OCHA-01: cha cha SINGのlyricsはMook Ake Chongmankhong、japanese_lyricsはつんく。作曲Sudsan Wongsamut、編曲大久保薫。日本語詞をlyricsへ入れない。役割別集計は正式仕様に従う。
OCHA-02: 2022-01旧8人体制音源 / 2022-07 Single Ver.の1 Work・2 Song。2024CD全3盤とデジタルはSingle Ver.へ。ユーザー音源確認の証拠と公式クレジットを区別し、8人の人物名を推定しない。
OCHA-03: 4曲はplan.separate_process。永久除外ではない。
OCHA-04/05: 10 memberを公式アルバム個人歌唱クレジットで識別。所属履歴10行は開始日根拠の未確定でhold。現在のプロフィールや研修生加入・名称発表・デビューの日付から過去の所属を補完しない。特に石栗奏美・田代すみれを含む全10名の所属開始／終了、結成・改名との関係はPhase 2.3へ。歴史的告知は今回特定未了。確認した無関係なニュースを根拠として保存しない。
OCHA-06: イージーイージー3名、1/2 3名、Peek a Boo 4名はrelease/7113/の個人歌唱表記でA、全員確認済み。計10関係を今回実測。残り34 Songは未調査・C、参加者不在の意味ではない。全Songの詳細参加者調査には進んでいない。参加者未確認だけでWork/Songを保留していない。

## 件数差と残件

前回参考値35/37、新規creator10・再利用22、credit119、Release46、収録212、artist1、member10、affiliation10、song_artists37、performers10と総数は一致。ただし今回affiliation10はhold、収録212中3は位置未確定hold、209が登録予定。数字の一致は内容の同一性や前回未確認の解消を意味しない。訳詞roleの1関係を正式仕様に従い分離。旧暫定IDは復元せず新しいocha:キーを使用。

登録予定JSONは正本形式でも凍結機能入力でもない。正式ID・登録日時はPhase 3まで未設定。Phase 2.3では所属履歴、全Song参加者、配信3位置、ニュース全履歴・feed外配信を確認し、最新mainと再照合する。配信商品の境界は新資料があれば再評価。全件を正本転記可能とする完了宣言はしない。


# Phase 2.3 第1チェックポイント

前工程以降main差分なし。GitHub新規cloneの11ハッシュ、全形式再読込、549キー・186判断を復元確認。所属開始は全員2021-12-12。公式プロフィールの明示的な歴史的結成日と当時の告知・ブログを併用し、前身ユニットの発表日には遡及しない。石栗2025-03-21、田代2025-03-11卒業。休止を所属終了にしない。収録位置3件は公式リンク先ストアで解消。2019〜2026公式年別ニュース公開フィードを調査し、追加の新規Song候補は未検出。全Song参加者調査はこのチェックポイント時点では未実施。構造化詳細はaffiliation-research.json、track-position-research.json、distribution-coverage.json。

# Phase 2.3 最終結果（上記Phase2の残件記載を更新）

全37Songについて音源単位の所属候補・初出・収録先・録音時期不明・個人根拠を記録。14商品を今回再取得し、既存186音声位置のperformer rawが一致。アルバムの3Songは3盤9位置の個人名クレジットを再確認し10関係A/fullを維持。残る34Songは公式商品と関連告知の調査を行ったが個人参加を確定できずC/unknown。新たなA/B関係は0。調査済みと参加確認済みを分離する。各Songの詳細はperformer-research.json。録音セッション動画・全インタビュー/ブログ履歴は網羅しておらず、この限界を残す。

19021/20318等の公式発売告知は衣装カードの人数を記載するが、それを具体的音源への参加証明としない。2024休止直前の4th、2025卒業後発売の5th、2026先行配信も録音時期を推測しない。短縮版へフルの参加者を転記しない。

所属開始の証拠: 現行8名の公式プロフィールは単なる現所属名簿ではなく歴史的出来事として2021-12-12 OCHA NORMA結成日と明記。2021-03-07/07-06は年内結成予定の新グループ参加発表と研修生ユニット活動。石栗は3月告知の初期4名、7月告知の8人体制、2021-12-28本人公式ブログのOCHA NORMA10人編成を照合して結成時から所属と判断。田代は2021-12-28本人公式ブログで加入17日目という結成時に整合する記述、筒井の歴史的加入日、同月10人体制を照合。日数計算単独で日付を採用していない。卒業告知に別の将来効力日指定なし、各告知日を終了として採用。前身グループへの遡及なし。

件数差はaffiliation10行とtrack位置3行のhold解消のみ、その他総数・キー維持。全549キーを維持し、候補JSONのバイト列は不変。正式CSV登録に進める資料範囲は全35Work/37Song/46Release/212収録/119credit/10所属/確認済み歌唱10関係。正式ID・登録日時・最新main照合・CSV全項目への転記検証はPhase3で別途必要。unknown34Songは歌唱関係だけ後日補完可。
