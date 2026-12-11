# OCHA NORMA Phase 2 再構築

状態: **再収集・登録予定データ再構築済み、制限付き。Phase 2.3の詳細調査前。** 正本登録は未実施。

完了: 最新main・PR134〜136・CI/Deploy・公開応答・本番公開条件確認、隔離FN-002（186候補）、第1チェックポイント保存復元、公式14商品詳細と指定5告知確認、35 Work/37 Songと14表の登録予定整理、既存正本照合、個人歌唱クレジット10関係の確認。
未完了: 全10名の所属開始日の歴史的根拠、追加配信3収録位置、ニュース全履歴とfeed外音源の網羅性、34 Songの個人参加者詳細。これらを確認済みと表示しない。

使用可能な成果物:
* song-candidates.json: FN-002 schema1の公式観測（未変更）。候補確定ではない。
* registration-plan.json: ocha:暫定キー、new/reuse/hold、candidate_decisions、別工程4件、除外内訳。正本CSV・FN-003/004への入力ではない。fieldsは調査用、referencesは暫定キー、existing_idのみ既存正式ID。正式IDと登録時刻はPhase 3で設定。
* performer-research.json: 個人参加証拠A/B/Cと完全性。CSVはJSONの閲覧用派生物。
* research.md / user-confirmations.md: 判断・出典・制限・引継ぎ確認。
* metadata.json / counts.json / validation.json / source-manifest.jsonl / SHA256SUMS.json: 基準、実測、出典、再読込・整合性・復元用ハッシュ。

標準12ファイルを保存。HTML全文・画像・取得キャッシュ・会話全文・一時検証scriptは保存しない。

## 別Codexタスクからの再開

1. YutoSuga/helloproject-song-data の research/ochanorma を新規cloneまたはfetch。最終報告の完全commit SHAをcheckoutする（commit自身への自己参照はここへ埋めない）。
2. docs/history/research/ochanorma/SHA256SUMS.jsonを読み、同ディレクトリ相対pathの全対象のSHA256とbytesを確認。JSON/JSONLを再読込し、CSVを既存parserで読んでJSONの対応列と照合する。
3. metadataの開始main・実行SHA・最終検証mainと最新mainを比較。正式仕様と既存ID再利用を再確認し、共有researchはforce pushせず履歴を保持して同期。
4. research.mdの残件をPhase 2.3で調査。参加者未確認だけを理由に楽曲登録を止めない。所属と参加を混同しない。
5. 今回はここで終了。work作成・正式ID採番・CSV反映・FN-003/004・main向けPR・公開は実施しない。

## Phase 2.3途中更新

第1チェックポイント: 復元・所属10件・収録位置3件・2019〜2026ニュースフィード追加調査済み。上記Phase2の残件記載は前工程の状態。所属・位置の保留は解消。37Songの詳細参加者調査は次に行う。追加3JSONを参照。
