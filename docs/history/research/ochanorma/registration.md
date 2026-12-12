# OCHA NORMA Phase 3 正本登録記録

状態: **正本登録・個別生成・独立集計済み。通常ビルド/CIはPhase4の設定依存でBLOCKED。main反映不可。**

採用元: YutoSuga/helloproject-song-data、research/ochanorma、6c7407abb9a5c56e8402afb55ecbff493fa05850、docs/history/research/ochanorma/。元ファイルSHA-256はregistration-record.jsonのsource_filesに保持。GitHubから別cloneへfetchし全14ハッシュ・全形式・186候補・549キーを検証。基準mainは82e06137a2c77a6755fd94ff6f862b47d56d0cbd、PR134〜136反映、CI/Deploy run48783895638成功、競合workなし。main前工程差分なし。ローカルのworkという別branchを保持するため、新規cloneでwork/ochanormaを作成。

## 正式IDと登録

W00110〜W00144:35作品、O00001〜O00037:37音源、C00099〜C00108:10作家、G00005:OCHA NORMA、P00027〜P00036:10メンバー、L00166〜L00211:46商品。既存creator22件のID再利用。台帳と正本を同一commitで更新。IDは発売順ではない。work上の採番済みIDは未マージのため、今後変更する場合も外部参照の有無を確認し、mapping全体と検証を更新する。

新規527行。全14表の追加/変更/削除実測、登録日時、全暫定キー→正式PK、複数出典はregistration-record.json、registration-map.json。既存正本行はバイトprefixを含め不変、変更/削除0。元researchの全量取込/merge、candidateや一時作業ファイルの追加は行わない。正式履歴に必要な対応表・判断・結果だけを選択保存。

判断: cha cha SINGの日本語詞をjapanese_lyricsへ分離。ラーメンは1Work2Song、旧8人音源とSingle Ver.。2024全CD3盤とデジタルはSingle Ver.へ。カバー4作品は原曲と共通に使えるWorkを作るが原曲Song/artistを作らない。正式アニメサイズは同Workの別Song。所属は全10名2021-12-12開始、石栗2025-03-21/田代2025-03-11終了。活動休止を終了としない。個人歌唱はAのイージーイージー/1/2/Peek a Booの10関係のみ。残る34音源は未確認、行の不在は不参加ではない。関連4ユニットは別工程。

source_urlは行の公式根拠を優先し、初出日を配信告知で補った音源は当該告知、配信位置は公式告知とリンク先ストアの組合せを対応表で追跡。盤名はreleases.notesへ、先行配信日はrelease_tracks.notesへ保持。調査用metadataのextra fieldを正本列へ追加しない。任意の新規読みは空欄。個人歌唱順は公式クレジット掲載順。

## 集計・生成・既存への影響

現行generatorをID指定してG00005のランキングJSONと楽曲JSONを生成。公開対象設定はG00001/G00004のまま。35Work/37Song/32作家。Python csv/setによる独立実装で5カテゴリ全順位・全根拠、作詞×作曲30組、全担当共同制作53組を照合。同Workの別Songは二重加算しない。TOP10は競技順位rank<=10の同順位を全員含め、aggregation-verification.jsonに保存。日本語詞はallと全担当共同制作に寄与、通常の作詞/作曲/作詞&作曲/編曲や作詞者×作曲者の成立要件には混ぜない。カバー4Workを判定。既存2公開artistのランキング・楽曲JSONはバイト不変。全体正本の増加はOCHA登録分のみ。

## 検証とPhase4への依存

canonical全14表、OCHA個別songs/rankings、既存公開artistのsongs/rankings、計数・対応表・参照・独立集計は検証済み。正式コマンドの実測はregistration-validation.json。

通常site:buildはcoverage.jsonの名前だけの未登録OCHA NORMA項目が、新規canonical artistと重複して停止する。通常npm testは267/268成功、同じbuild-about-dataを呼ぶ1件が失敗。sandboxでの子プロセスEPERM等は外側の同じ通常suiteで切り分け済み。既存テスト・validatorを緩和しない。

ユーザーが正式公開設定変更をPhase4へ限定しているため、実workのcoverage.jsonは変更しない。隔離コピーだけで当該行をG00005/unlisted/null日付へ置き換えたところsite:buildと通常268/268件が成功。OCHA2JSONは実work出力と一致。隔離buildのabout/artists.jsonはG00005/37を含むが、実workでは元ファイルを保持。これは正式build成功の代用ではない。Draft PRの通常CIもこの依存で失敗する見込みを明記する。

Phase4: 公開対象の追加方針、coverageの正式状態・期間・更新日、aboutマスター再生成、選択UI・各詳細画面/分析/未公開IDの扱い・直接JSON取得経路、UI表示と34音源の参加者未確認を確認。追加したOCHA JSONは将来site artifactに入るため公開前に扱いをレビューする。CSVだけの先行マージはしない。最新main/ID再照合・全通常CI・独立レビュー後にユーザーが手動マージする。

## 再開

最終報告のwork/ochanorma完全SHAをfetchしregistration-map/record/validationとdata/、site/data/*/G00005.jsonを確認。researchは元完全SHAから必要な根拠だけ読む。正式記録のregistration-SHA256SUMS.jsonで正本/台帳/生成物と記録を復元検証できる。main・本番・researchへの更新なし。Phase4には今回進まない。
