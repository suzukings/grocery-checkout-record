# かごピコ / KagoPico

[はじめての方へ](https://suzukings.github.io/grocery-checkout-record/) · [使い方と動画ガイド](https://suzukings.github.io/grocery-checkout-record/#help) · [English](https://suzukings.github.io/grocery-checkout-record/?lang=en)

**2026-12-18 · v0.5.6 · suzukings**

買ったもの、値引き、おつりを自分で確かめる、お買い物の練習用デモです。最初の写真を押すと28秒の動画が始まります。6つの場面から選べます。「動画の説明を読む」を押すと、音を出さずに手順を確認できます。

1. 「動画のサンプルで検算」で、皿とヨーグルトの購入数を確認します。
2. 合計980円から50円引いて930円。1,000円を渡したときのおつりは70円です。
3. 違いがあれば、まず個数、値引き、渡した金額を見直します。気になる箇所をお店の方と一緒に確認できます。

日本のレジ練習と家計簿は日本円、米国のレシート検算は米ドルです。言語の切り替えで通貨は変わりません。カロリーは商品の栄養表示と個数を使った目安です。食品の記録から、実際に家に残っている量や鮮度を確定することはできません。

## 画面の色と紹介動画 / Colors and short film

画面上部の言語選択の左にあるパレットを押すと、画面の色を7色から選べます。色を押して「閉じる」で買い物に戻ります。選んだ色をこのブラウザに保存します。金額や記録、注意を示す色は変わりません。

「紹介動画 0:48」の16秒付近は、2人がスマホをのぞき込む場面です。28秒付近の検算と34秒以降の前回比、カロリー、家計簿には、体験版を操作したときの画面を使っています。横向きでも動画の縦横比を保ちます。

Tap the palette next to the language picker, choose one of seven colors, then select Close. Your browser remembers your choice when storage is available. Amounts, saved transactions and warning colors stay the same.

In Our story, see the shopper and cashier check the phone together at 16 seconds. The receipt result at 28 seconds and the three summaries from 34 seconds use the demo’s own screens, shown straight on. Rotate your device to watch in landscape with the same 4∶5 picture.

## 追加した見本

[食品1%と日用品10%](https://suzukings.github.io/grocery-checkout-record/?case=food1#receipt-lab) · [減税前の同じ買い物](https://suzukings.github.io/grocery-checkout-record/?case=food8#receipt-lab)

レシート画面で税込・税抜の内訳、購入日、1%・8%・10%を確認できます。対象額がなければ税額の再計算はできません。税率を品名だけで判定する機能はありません。読み取った品名と印字額を原本と照らし合わせてください。

## English

Tap the photo under Start here for a 28-second tour. Choose one of six scenes or read the steps. Check the sample receipt to review prices, quantities, the ¥50 discount and ¥70 change. Review spending and nutrition in the sample basket. Japanese checkout practice and the ledger use yen. US receipt review uses dollars. Changing the display language keeps the selected currency.

Choose Our story for the revised 48-second film. In Receipt check compare the Japanese food tax samples. Printed tax and dates are preserved. Checking a tax amount requires its base. Review product names and tax eligibility yourself.

## 端末内の処理 / Privacy

公開ページを開くときは通信します。写真の解析と計算は端末内で実行します。ファイルの保存・共有は自分で操作してください。見本の画像と映像は再現です。表示された候補を目で確認してください。個人制作の体験版で、実際の決済機能はありません。特定の店舗やメーカーとの提携はありません。

Loading this page requires a connection. OCR and arithmetic run on the device. Check all suggested amounts by eye. This independent demo uses simulated footage, makes no payments and is unaffiliated with retailers and equipment makers.

## ソースと検証 / Source and verification

[開発用ソース / Development files](./KagoPico_Dev_v0.5.6.zip) · [実行用 / Standalone HTML](./index.html)

index.html は動画、ロゴ、OCRを含む単一の配布ファイルです。開発用ZIPに編集用ソース、回帰テスト、日英の操作説明、検証結果とライセンスをまとめました。両方を同じ場所に保存して次の手順を実行します。配布ファイルのデータを再利用し、同じ動画やOCRを二重に保存しません。

Place both files together. Node.js 24 can rebuild the demo with no downloads. The ZIP includes editable code, tests and documentation in docs/ja and docs/en. Run from a fresh working directory. The asset recovery script checks local file hashes before writing.

~~~sh
unzip KagoPico_Dev_v0.5.6.zip
cd app
node scripts/restore-assets.cjs ../index.html
node scripts/build-site.cjs
cmp ../index.html dist/site/index.html
node --test tests/*.test.cjs
~~~

The source README and QA.md describe the browser tests and limits. Tesseract.js and OCR data notices are included in the app and vendor/ocr. The name KagoPico is provisional.

## 独自開発とライセンス / Code and licenses

現金払いのレシートは「レシート」→「現金の3つの金額だけ読む」を選びます。合計・預り・釣銭の欄は独自の画像処理で読み取ります。明細や複数の支払い方法は「写真」から。練習用・他通貨の疑いがある現金は集計から外します。真贋判定はできません。カメラや画像によって誤読があります。

独自コードは [MIT License](./LICENSE) で無償公開します。自由な品名の読取などに使う Tesseract.js と学習データは Apache-2.0 で、付属部品には各ライセンスが適用されます。ロゴ、名称、映像や写真を含む素材は別扱いです。詳細は開発用ZIPの NOTICE.md とアプリ末尾の表示をご覧ください。

Original code is free under the MIT License. The independent reader can run on its own. Run node scripts/build-amounts.cjs for dist/amounts.html. The full app includes general OCR and data under Apache-2.0 and additional upstream notices. Names, logos, photos and media are separate from the original code grant. See NOTICE.md.
