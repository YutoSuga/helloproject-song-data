# OCHA NORMA Phase 4 公開サイト対応

Phase3の正本527行・正式ID・集計JSONを維持し、work/ochanorma上で公開サイトへの接続を実装した。mainへの反映・本番公開は行っていない。

基準main:82e06137a2c77a6755fd94ff6f862b47d56d0cbd。Phase3最終:b4385430f5e7e8649031f7df208d7dbe17350de6。採用research:6c7407abb9a5c56e8402afb55ecbff493fa05850。開始時PR137 Draft/MERGEABLE、想定外のwork後続commit・main差分・他登録workなし。PR134〜136反映、main CI/Deploy run48783895638成功。PR131の設計・モックは取り込まない。Phase3の全27ハッシュ・登録内容を確認した。

## Phase3 BLOCKEDの解消

coverage.jsonの名前だけの未登録OCHA項目を、G00005/listed、収録範囲2022-01-08〜2026-07-08、データ反映日2026-12-11、確認済み商品範囲の注記へ置き換えた。これはテスト用unlisted設定ではなく正式な収録状況。既存generatorでabout/artists.jsonにOCHA NORMA/37音源が追加される。以前のregistration.md/registration-validation.jsonのBLOCKEDはPhase3時点の履歴であり、現在の検証結果は本書とpublication-validation.jsonを参照する。

## 公開設定・画面

既存publishedArtistsへG00005を追加し、Juice=Juice→OCHA NORMA→ロージークロニクルの順。各HTMLの候補順も既存のグループ順（BEYOOOOONDSとロージークロニクルの間）を維持して6画面のoptionを有効化した。新しい選択UIやアーティスト個別色は追加しない。専用色マスターは既存実装になく、他公開アーティストと同じ共通配色を使う。

通常の生成・検証対象にG00005が入る。ランキング/楽曲JSONの全順位・根拠はPhase3からバイト不変。正本14表・台帳も不変。共通マスターはOCHA1件増加のみ、既存2アーティスト別JSONは不変。公開対象一覧の正式記述を実装に合わせた。

ユーザー確認済み: ホームは既存正式仕様のカバー除外固定を維持する。OCHAのホームは31作品/32音源/28作家。カバー込みの35作品/37音源/32作家は検索・詳細、include_cover=1のランキング等で確認する。ホームを登録総数へ変更しない。

## 検証

Chromium headlessをPython Playwrightから操作し、PC1440/SP390で各11主要画面（計22枚）を撮影。ホーム・5ランキング・検索/戻り・ラーメン2音源・学校フルとアニメサイズ・カバー・日本語詞・作家詳細/その他role・アーティスト変更と提供0曲・作詞作曲30組/自己除外21組・全担当共同制作53組・共同制作詳細と説明ダイアログ・作家指定分析・aboutを確認した。

URL優先/保存値/初期値、OCHA直接URL、詳細直接URL、旧songs/creators転送、再読込、既存G00001/G00004の検索と分析、JSON直接200を確認。両幅で横方向overflowなし、JS例外0、意図しないJSON HTTPエラー0。別シナリオで検索sortとスクロール（PC1700px/SP1580px）、通信中表示、取得失敗→再試行と条件維持を確認。スクリーンショットはリポジトリ外で提示し、本番artifactには含めない。

全5カテゴリと全根拠はPhase3 JSONのSHA一致および追加テストで検証。共同制作2定義の差、カバー有無、自己pair切替を区別する。日本語詞を通常lyricsへ混入させない。273テストと通常site:buildが成功し、隔離環境の成功を代用していない。正式コマンド・CI・保存状況はpublication-validation.jsonとPR137/最終報告を参照。

## 引き継ぎ

Phase5の独立レビューへは対象HEADの通常CI成功、commit後ID/生成物検証、別clone復元を確認して引き渡す。Draftを維持し、ここで独立レビュー・mainマージ・本番公開は行わない。実機Safari/Firefox/iOSは未検証。既存の歌唱参加者未確認34音源の状態は変更しない。新しい歌唱収集方針も追加しない。

実装commit 1e5ba48f7e111d990cc17deb545f8dab2210169cの通常CI run48840395204は全build step成功、Pages artifact/Deployはskip。commit後のids:validate/site:check-generated成功。最終記録commit後も対象HEADの通常CIと別clone復元を確認し、完全SHAをPR137と最終報告で固定する。恒久テストは今後の正当なデータ追加を全CSV固定で禁止する形を避け、OCHA公開接続・版の対応・日本語詞・提供0曲・収録状況を検証する。
