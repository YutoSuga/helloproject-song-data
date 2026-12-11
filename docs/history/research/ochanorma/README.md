# OCHA NORMA Phase 2.3 調査成果物

状態: **追加調査・登録予定更新済み、PASS WITH LIMITATIONS**。正本登録・Phase3は未実施。

完了: GitHub採用commit25ef2e9fd321a4452e780d24901d219873b868faを新規cloneで復元、11ハッシュと全形式/549キー/186判断を検証。所属10期間・配信3位置を確認。2019〜2026公式ニュース8年度を検索。全37Songを商品/関連ニュースの範囲で調査し、3Songの10歌唱関係を再検証。34Songは調査後もunknown。

使用可能な成果物: 元FN-002観測song-candidates.jsonはバイト不変。registration-plan.jsonは調査用ocha:暫定キーと参照、新規/reuse/hold等の状態、既存ID参照を保持。正式CSVでもFN-003/004入力でもない。performer-research.jsonが個人根拠・full/partial/unknownの正、CSVは派生表示。affiliation-research.json、track-position-research.json、distribution-coverage.jsonに追加調査詳細。research.mdは工程順の履歴、末尾Phase2.3節が現在の判断。source-manifest.jsonl、metadata、counts、validation、SHA256SUMSを併用。

未確認: 34Songの肯定的な個人歌唱参加証拠、録音時期、全セッション映像・インタビュー・ブログ履歴、公式フィードから削除/未索引された音源。これらを未調査のまま全員参加へ変換しない。歌唱未確認だけでWork/Song登録を止めない。

## 次工程・別Codexタスクからの再開

1. YutoSuga/helloproject-song-dataのresearch/ochanormaをfetchし、最終報告の完全SHAをcheckout。SHA256SUMS.jsonの相対path全対象のSHA256/bytesを検証しJSON/JSONL/CSVを再読込。
2. metadataの基準main82e06137a2c77a6755fd94ff6f862b47d56d0cbdと最新mainを比較。正式仕様・全14表・ID台帳・既存ID再利用を再照合。共有researchをforce pushしない。
3. Phase3は別の明示的指示で開始。最新mainからworkを作る前に採用範囲を確認。正式ID・created_at/updated_atは今回未設定であり、予定データを正本へそのままコピーしない。元12ファイル+追加調査3JSONを保存し、HTML/画像/取得キャッシュ/一時scriptは保存しない。
4. 登録可能範囲: 35Work、37Song、creator新規10/再利用22、119credit、46Release、212収録、artist1、member10、所属10、song_artists37、証拠Aの歌唱10関係。歌唱unknown34Songの未確認関係は追加しない。

第1チェックポイント: fd4325d905edf570a9839d4d0d507dece02050bb（push/別clone fetch/全14ハッシュ一致済み）。最終commit自身のSHAは自己参照を避け最終報告から取得する。FN-002再実行、FN-003/004、正式ID採番、work作成、main向けPR、公開は今回実施しない。
