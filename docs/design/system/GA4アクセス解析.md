# GA4アクセス解析（第一弾）

## 目的と構成

ページ閲覧・ユーザー・セッション・ページ別閲覧・流入経路・デバイスの基本把握を目的とする。GitHub Pagesの公開方式・生成データは変更しない。
`site/common.js`から副作用module `site/analytics.js`を読み込む。測定ID `G-LM2MVTM00Q`・ドメイン・画面名は同moduleに集約。GTMコンテナは使わずGoogleタグを直接非同期ロードする（配信ホスト名はgoogletagmanager.com）。

## 有効条件・障害

`location.protocol === 'https:'`かつ`location.hostname === 'hellosongdb.com'`の完全一致、かつ許可した本番画面のみ。localhost・127.0.0.1・file・github.io・preview・www・HTTPではdataLayerの作成も外部scriptの挿入も行わない。ローカルpreviewで本番計測を有効にするスイッチはない。
window上の初期化済みflagとmodule cacheで多重初期化を防ぐ。非同期scriptの完了を画面が待たず、初期化例外を捕捉する。通信失敗・遮断では再試行やUI表示を行わない。

## ページ閲覧とプライバシー

現行は複数HTMLの通常遷移。JavaScriptの詳細リンクもHTML遷移。同一文書のpushState/replaceState/popstateは検索語・条件・タブ・アーティスト・スクロール復元で、ページ閲覧に含めない。初回と通常遷移・再読み込みは各文書1回、戻る・進むでBFCache復元時はpersisted pageshowで1回。文書を再取得する戻る・進むは通常初期化で1回。旧 `/creators/`・`/songs/` はlegacy.jsが置換遷移し計測せず、移動先のみ計測する。

`send_page_view:false`でconfigの自動初回送信を止め、手動page_viewだけを送る。**公開前にGA管理画面の当該Webストリームの拡張計測をすべてOFFにする。特にブラウザ履歴に基づくページビューとサイト内検索を無効にする。** 管理画面設定はリポジトリから検証・変更できない。設定未確認のまま公開しない。将来SPAに変える場合はこの契約を再設計する。

configとeventにクエリ・ハッシュを除いた固定URL、固定画面名、クエリ・パスを除いた流入元オリジンを設定する。詳細IDも送らないためページ別分析は詳細画面種別まで。検索語・from・動的タイトルを送らない。Google signalsと広告パーソナライズを無効にする。Cookie等による識別・端末情報や通信に伴う情報はGoogle側で取り扱われる。イベントの独自追加・User ID・広告機能は使用しない。ポリシーは `/more/#privacy-policy` に掲載。

## テストと公開前後の確認

`npm test`に初期化・許可ドメイン・非本番の無通信・重複防止・機密入力除外・例外耐性のNodeテストを含める。ブラウザの本番模擬試験では全通信をインターセプトし、Googleには送らない。既存回帰・canonical/ID・ランキング/楽曲検証・buildと生成物一致を通常CIで確認。

運営者は公開前に拡張計測OFF、データ保持期間、タイムゾーン、Google側のデータ共有・広告連携設定を確認する。利用者の地域に応じた同意取得の要否・プライバシー記載の法的適合性は運営者が確認する。本実装に同意バナーは含めない。

マージ後はmainのActionsとPages公開成功を確認し、本番DevToolsでGoogleタグが1個、測定IDが一致、初回page_viewが1回であることを確認する。ランキング・検索・分析・詳細へ遷移、戻る・進む、BFCache、条件・タブ切替を確認する。送信payloadに検索語・from・実タイトルがないこと、Realtime/DebugViewと翌日以降のレポートに流入・デバイス・各ページが反映されることを確認。広告遮断時にも閲覧・操作できることを確認する。実GA受信・レポート・管理画面設定・実端末は公開前未確認として扱う。

## 今回の対象外

運営者アクセス除外・内部IP除外、アーティスト/ランキング種別/検索/共同制作の詳細計測、Search Console、GTM、広告、解析結果のサイト表示。

## 調査基点と依存

開始時はwork、HEAD `429f2d7d429654f68b48240c971a56cca8499558`、未コミット変更なし。fetch後main `7cb8e93e08db2eeda9655485812f19abf5348a1d`を基点とする。既存Googleタグ・アクセス解析・プライバシーポリシーはなし。Draft PR #131（head bebc515）は設計と別ディレクトリのモックのみ。本番実装との直接競合なし。モックへGAは導入しない。再構築の将来のURL方式は未承認のため、本番遷移方式変更時に本設計を再確認する。

### 実施記録

- 通常suite：257 pass / 0 fail。sandbox内では子プロセス起動EPERMのため、権限付きで再実施して成功。
- canonical 14表、ランキング、楽曲JSON検証、site:build、生成物一致：成功。CSV・生成JSONの差分なし。
- `scripts/check-ga4-browser.cjs`：Playwrightを別途利用できる環境で `PLAYWRIGHT_MODULE=<module path> CHROMIUM_PATH=<browser path> node scripts/check-ga4-browser.cjs`。リポジトリの依存追加は不要。全外部通信を模擬または遮断する。
- Chromium headless：1440/390px × タグ模擬成功/遮断の4条件、主要8画面と検索入力で各文書1 view、検索語非送信、JS例外なし、横あふれなし。外観のピクセル比較、実端末、Safari/Firefox、全操作網羅は未実施。GA本体の自動イベント抑止は管理画面設定と公開後のpayload検証が必要。
