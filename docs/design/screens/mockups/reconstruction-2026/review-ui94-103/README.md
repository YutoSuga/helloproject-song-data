# 第5回 操作確認記録

モックの[起動手順](../README.md)でポート3000に配信し、reconstruction-2026 ディレクトリから実行する。ブラウザ検証はPython版PlaywrightとChromiumがある環境向け。検証ツールはモック本体の依存に含めない。

```sh
node review-ui94-103/verify.mjs
python review-ui94-103/browser.py
```

- [counts.json](counts.json) はNode出力。checksは作家・条件別テスト数、legacyは全担当で旧作家指定分析と照合した数。emptyは担当あり・該当組なし、gapsは抽出後に順位の欠番を含むテスト数。tiesとselfは全体順位の同順位後続行・自己組の延べ行数。期間指定は各アーティストの最終年、カバーは両設定。方向付きは自己組ON/OFFと担当チェック4通り。
- [widths.json](widths.json) は幅別の横超過px。detailは詳細表示時のページ、innerは詳細要素内。open/closedは上部ボタン、ホーム、ランキング、楽曲検索、分析、その他の順にSVG中心X座標（CSS px）。Chromiumで11幅×6画面と各4種の詳細・比較を確認。JS例外なし。
- 390pxの画面内「戻る」前後のscrollYはランキング1332、作家詳細→楽曲詳細1201、検索931、共同制作分析2395、ホームの作家113・組619。全て差0px。320×420でも索引移動と確定を確認。フォントや環境で絶対位置は変わる。
- 画像は [PCランキング](ranking-1440.png)・[SPランキング](ranking-390.png)・[PC作家一覧](picker-1440.png)・[SPモーダル](picker-390.png)・[PC比較](venn-1440.png)・[SP比較](venn-390.png)・[SP作家詳細](creator-sp.png)・[PC共同制作](pairs-1440.png)・[SP共同制作](pairs-390.png)。
- Safari・Firefox・実端末・スクリーンリーダーは未検証。ブラウザ操作は代表例で、全条件の組み合わせをブラウザで実行したものではない。
