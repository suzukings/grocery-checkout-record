# 買い物レコード

買う側がレシート・値引き・商品券・釣銭を照合し、確認した会計を在庫と食費に記録するスマホ向けWebデモです。日本語と英語を切り替えられます。

**English.** Shopping Record checks receipt totals, discounts, vouchers and cash change, then records purchases and food spending. Use the language menu to switch between English and 日本語. Amounts are in Japanese yen.

[GitHub Pagesでデモを開く](https://suzukings.github.io/grocery-checkout-record/)

## デモで試せること

- 単品値引きの内訳、クーポンの適用漏れ、実際のお釣りとの差、商品券と現金の併用、券種不明の5つのサンプル。
- 有人、セミセルフ、現金対応とキャッシュレス専用のフルセルフ、スマホ・カート、カメラ認識、退店時の自動決済、RFIDの8方式を日本語と英語で練習できます。練習で作ったレシートは検算画面に引き継げます。
- レシートのテキストから明細を読み取り、値引き・合計・お釣りを計算。写真を選んで端末の文字認識から貼り付ける方法と手入力にも対応。画像からの自動OCRは対応ブラウザで利用できます。
- 実際に渡した現金・商品券、受け取った釣銭、購入数量と印字明細を照合。
- 確認した取引をこのブラウザに記録。サンプルと実際の買い物を別に扱い、食品在庫や月間・年間の予算に反映。

## ソース

`index.html` はデモのエントリーポイントです。JavaScriptとCSSは個別に確認できます。

| ファイル | 内容 |
|---|---|
| [app.js](app.js) | 画面、明細の修正、照合結果、記録 |
| [checkout.js](checkout.js) | 値引き・支払内訳・釣銭・予算の計算 |
| [receipt-input.js](receipt-input.js) | 日本語のレシートテキスト解析、対応ブラウザの画像OCR |
| [scenarios.js](scenarios.js) | 架空の店名とレシートを使った5つのケース |
| [styles.css](styles.css) | 画面のスタイル |
| [i18n.js](i18n.js) と [scenarios-en.js](scenarios-en.js) | 日英切替と英語のサンプル |
| [register-modes.js](register-modes.js) と [register-simulator.js](register-simulator.js) | レジ方式と練習フロー |

リポジトリを保存すると、ローカルのHTTPサーバーやGitHub Pagesでそのまま動作します。外部サービスやAPIキーは不要です。

画像は送信しません。価格やキャンペーンの適用条件、実際の現金受渡しは、利用者が確認できる情報で照合します。練習画面では架空の取引を使います。決済を実行する機能はありません。
