# Codex PR / CI operation

- Start a dedicated branch from latest main. Never push directly to main or merge automatically.
- CSV direct editing is the normal operation. See [CSV guide](docs/management/CSV直接編集ガイド.md). Preserve whole-canonical validation and update new IDs and data/id-high-water.json together.
- Run npm test (ordinary suite), canonical:validate, ids:validate against latest main, site:build, songs:validate, rankings:validate and site:check-generated. Review existing identity changes and cite sources.
- Normal CI is unified; do not use ci:light to skip tests. See [.github/CI.md](.github/CI.md).
- FN-004 is a completed archived asset. Do not apply it to new-operation canonical. Its manual workflow pins saved code/data and origin/main.
- Owner confirmed 2026-11-25: no rulesets, classic branch protection or required checks. Do not add protection settings without authorization. Human verifies final CI and merges sequentially after checking latest main.

## 楽曲収集・登録・レビューの参照義務

- 作業開始時、楽曲収集・CSV転記・レビューの前に、[データ仕様](docs/design/data/データ仕様.md)（登録判断の正式ルール）と[CSV直接編集ガイド](docs/management/CSV直接編集ガイド.md)（運用手順）を必ず読む。
- FN-002を使う場合は、実行前に[基本設計](docs/design/functions/FN-002-楽曲候補収集.md)と[詳細仕様](docs/design/functions/FN-002-楽曲候補収集仕様.md)も必ず読む。現行の過去楽曲登録運用ではFN-003・FN-004を凍結し、再稼働しない。
- 既存の正式ルールを優先する。過去の個別PRは判断実績・補足根拠として参照し、そのPRだけを根拠に一般ルールを変更しない。
- 不明情報を推測で登録しない。ユーザー確認はデータ仕様の確認条件に従って必要な項目に限定し、根拠と既存ルールで判断できる作業は進める。
- ルールの追加・変更が必要なら、ユーザーと合意してから正式仕様へ反映する。個別の調査・判断履歴と一般ルールを区別し、ここに登録ルール本文を重複管理しない。

## 過去楽曲案件のブランチ・永続保存

- 過去楽曲収集・登録では `research/<artist-slug>` → 最新mainから作る`work/<artist-slug>` → main の3段階を使う。researchでは正本CSV・ID台帳を変更せず、正式IDを採番しない。一般機能・共通仕様・文書改修は従来の専用branch/PR運用を続ける。
- 開始・再開時に[開発・PR運用ルール](docs/management/開発・PR運用ルール.md)と[CI運用](.github/CI.md)も必ず読む。成果物契約・同期・検証はCSVガイド、選択取込・保持・公開制約はPR運用ルールを正とする。
- 調査の節目、ユーザー確認待ち、タスク終了前には、CSVガイドの「永続保存完了条件」に従って保存可能な成果物をcommit/pushし、別clone/fetchで復元・ハッシュ一致を確認する。未完了なら未保存範囲を明示し、永続保存完了と報告しない。
- 過去曲はPR運用ルールの標準4工程に従う。通常調査で得た個人歌唱者を登録基準に沿って漏れなく扱い、参加者特定だけの追加調査は原則行わない。音源同一性・対象判断に関わる不明点はR-03に従う。
- 登録計画の承認前はresearchで止める。正本登録と公開対応を同一タスクで完成させ、Draft PRの通常CI成功後は別タスクの独立レビューへ引き渡す。マージはユーザーが手動で行う。
