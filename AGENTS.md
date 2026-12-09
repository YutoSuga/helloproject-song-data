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
