# 買い物レコード

買う側がレシート・値引き・商品券・釣銭を照合し、確認した会計を在庫と食費に記録するスマホ向けWebデモです。日本語と英語を切り替えられます。

**English.** Shopping Record checks receipt totals, discounts, vouchers and cash change, then records purchases and food spending. Use the language menu to switch between English and 日本語. Amounts are in Japanese yen.

[GitHub Pagesでデモを開く](https://suzukings.github.io/grocery-checkout-record/)

## デモで試せること

- 単品値引きの内訳、クーポンの適用漏れ、実際のお釣りとの差、商品券と現金の併用、券種不明の5つのサンプル。
- レシートのテキストから明細を読み取り、値引き・合計・お釣りを計算。写真を選んで端末の文字認識から貼り付ける方法と手入力にも対応。画像からの自動OCRは対応ブラウザで利用できます。
- 実際に渡した現金・商品券、受け取った釣銭、購入数量と印字明細を照合。
- 確認した取引をこのブラウザに記録。サンプルと実際の買い物を別に扱い、食品在庫や月間・年間の予算に反映。

## ソース

`index.html` は単体で開けるデモです。同じJavaScriptとCSSを個別にも読めます。

| ファイル | 内容 |
|---|---|
| [app.js](app.js) | 画面、明細の修正、照合結果、記録 |
| [checkout.js](checkout.js) | 値引き・支払内訳・釣銭・予算の計算 |
| [receipt-input.js](receipt-input.js) | 日本語のレシートテキスト解析、対応ブラウザの画像OCR |
| [scenarios.js](scenarios.js) | 架空の店名とレシートを使った5つのケース |
| [styles.css](styles.css) | 画面のスタイル |
| [Grocery_Checkout_Source_v0.1.zip](Grocery_Checkout_Source_v0.1.zip) | 元のプロジェクト構成、ビルド、計算・解析テスト、Gitバンドル |

ZIPに含むプロジェクトは、ルートで `node --test tests/*.test.cjs` と `node scripts/build.cjs` を実行できます。外部サービスやAPIキーは不要です。

画像は送信しません。価格やキャンペーンの適用条件、実際の現金受渡しは、利用者が確認できる情報で照合します。医療・栄養の推定やストア配布向けネイティブアプリ、店舗POSとの直接連携はこの版には含まれません。
