# 買い物レコード

[カメラ体験 / Camera demo](https://suzukings.github.io/grocery-checkout-record/#pov-checkout)

レシートを買う側でも検算し、値引き・商品券・現金の受け渡し・商品点数を確認したうえで、在庫と食費に記録するスマホ向けWebデモです。日本語と英語を切り替えられます。

**English.** Shopping Record is a mobile web demo for comparing shelf labels and customer displays with receipts in Japanese yen. Try the first-person camera demo to scan frames from a recreated supermarket visit. Choose English or 日本語 in the header.

## 釣り皿・精算機のお釣り

[お釣りの検出を試す / Count cash](https://suzukings.github.io/grocery-checkout-record/#cash-counter)

「釣り皿の動画」「精算機の動画」でカメラを使わずに試せます。見本の取引は会計チェックで選択中の取引とは別です。映像の解析結果はフレームごとに更新され、同じ紙幣を連続加算しません。

| 見本 | 支払いと会計 | 目視で確認する内容 |
| --- | --- | --- |
| 釣り皿 | 3,000円 − 930円 | 千円札2枚、50円玉1枚、10円玉2枚で2,070円。10円玉を1枚除外すると10円不足 |
| 精算機 | 2,000円 − 1,000円 | 紙幣が出切ってから千円札1枚で1,000円 |

1. 自分の買い物は「レシートを取り込む」で印字内容を確認します。「自分のお釣りを数える」を開き、上部が対象のレシートであることを確認します。
2. HTTPSで「ライブカメラを開始」を押すか、写真を撮る・写真を選ぶ・動画を選ぶのいずれかを使います。写真は20MB、動画は100MBまでです。カメラは音声を取得しません。
3. 動画は「この画面で数える」で止めます。画像の番号と金種を確認し、必要なら修正・除外します。検出漏れは画像の該当箇所をタップするか手入力します。重なって隠れた紙幣は取り出して広げてください。
4. 目視で確認したら「この金額をレシートと照合」を押します。複数回に分けて受け取るときは「この分を確定して次を数える」を押し、数えた現金を片付けて次の分だけを撮影します。誤って合算した場合は「直前の分を外す」で取り消せます。

検出対象は輪郭が分かれた長方形・円形です。紙幣は1,000・2,000・5,000・10,000の読み取れた数字を候補にします。初回は文字認識モデルの通信が必要です。硬貨は色や穴で5・10・50円を推定できる場合があります。ほかの硬貨も金種の手動選択に対応します。重なり、排出途中、強い傾きや反射、模様のある背景、紙片や値札の混入で見落としや誤検出があり得ます。真贋や紙幣の束の厚みは判別しません。見本は生成画像を用いた再現動画で、実店舗の認識精度は未評価です。

**English** Select either practice video or import your receipt, then choose **Count my change**. Use a live camera over HTTPS, a photo or a saved video. Freeze the frame and verify amounts. Spread stacked bills apart. Keep a reviewed batch only if more cash will be collected separately. Cameras and sample videos share the same local detector. Banknote OCR and coin colors give suggestions only.

## カメラ体験

「カメラ体験を開く」を押し、棚の値札・セルフレジ・有人レジ・レシート・お釣りから場面を選びます。映像が止まったら「この画面を読み取る」を押すと、枠内の画素を端末内で処理します。レジ画面とレシートを読み取ると、両方で読めた金額を比較します。OCRの原文と明細候補を確認・修正できます。

動画はAIで生成した写真調の素材に日本円の明細を組み込み、買い物客のスマホ視点を再現しています。お釣りでは画像上の硬貨と紙幣の候補を表示します。別の支払例は「釣り皿の動画」「精算機の動画」で試せます。OCRモデルは初回に読み込みます。

## 試せること

- 単品値引きと合計、クーポンの適用漏れ、実際のお釣りとの差、商品券と現金の併用、商品券の内訳が不明なケース。
- 有人、セミセルフ、現金対応とキャッシュレス専用のフルセルフ、スマホ・カート、カメラ認識、退店時自動決済、RFIDの8方式を日英で練習。練習で作ったレシートを会計チェックに引き継げます。
- 値札や、有人レジの自分側に出る画面を撮影または選択し、候補の商品名・単価・個数を直してレシートと比較。短いレジ動画は数フレームから読み取り候補を出します。税込・税抜、重量単価、会員価格や複数点条件は、確認できた情報で計算します。
- スーパーへの入店、皿の値札、セルフレジ、有人レジ、レシートの検算を描いた、日英字幕付きのMP4動画。チャプターから見たい場面へ移動できます。
- レシートのテキストを貼り付けて品目・金額を解析し、元のレシートと照合して必要な項目を修正。手入力も可能。
- 写真・短い動画の認識はブラウザ内で処理します。初回の画像認識ではライブラリと日英モデルのダウンロードに通信が必要です。文字の貼り付け・手入力・収録サンプルも利用できます。
- レシートにある現金・商品券・釣銭と、利用者が入力した実際の受け渡しの照合。値札やクーポンの適用条件・金額は利用者が確認して入力。
- お釣りを撮影し、写真上の硬貨・札の候補の金種を目視で確認。枚数から受取額を集計し、レシートのお釣りと照合。写真を使わずに金種別の枚数を入れる方法も利用できます。
- レシートの数量と実際に買った数量を照合。同じレシートテキストの再取り込みを検出し、確認した取引に紐づけて品目・在庫・食費を端末に記録。サンプルと自分の買い物は別に保存。
- レシート下の「集計を保存・共有」で、商品名・数量・金額と小計・値引き・外税・レシート合計を Excel（.xlsx）、CSV、タブ区切りテキスト（.txt）、PDF に出力。端末がファイル共有に対応する形式は共有メニューから渡せます。その他の形式は保存し、ファイルアプリから AirDrop などで共有できます。
- 記録した食費を月・年の予算に加算し、残額や超過額を表示します。食品は同名の商品が購入済みなら過去の購入点数を表示します。消費・廃棄による在庫の減算とカロリー集計は未実装です。

## 開き方

iPhone の Safari または Android の Chrome で公開デモを開き、「カメラ体験を開く」を押します。日本語と英語は上部で切り替えられます。自分で撮影した値札・レジ画面は「値札・レジ画面を読み取る」から、レシートは「レシートを取り込む」から確認できます。

レシート下の「集計を保存・共有」で確認済みの明細を出力します。端末の共有メニューに AirDrop が表示されたら、共有先を選べます。直接共有できない形式はファイルに保存し、ファイルアプリから共有します。

ソースを取得し、リポジトリのルートで `python3 -m http.server 8080` を実行して `http://localhost:8080` を開くと、同じデモを確認できます。`node --test retail-evidence.test.cjs cash-vision.test.cjs` で照合処理を検証できます。

## データと検証範囲

サンプルの店名・商品名は架空です。デモでは会計を処理・変更せず、利用者が確認した金額や差を記録します。写真とレシートテキストは外部に送信せず、ブラウザに保存する会計データは商品・金額・支払い内訳など確認後の情報です。ブラウザが端末内保存を許可しない場合、記録は画面を開いている間だけ保持します。

レシート形式は店・レジ・支払い方法によって変わります。OCRや文字解析で確定できなかった値は未確認と表示します。レシートだけで当日の販促条件や現金の受渡しを知ることはできないため、値札・クーポンの条件と、渡した額・受け取った額を照合材料にします。税込食費の内訳が確定していない混合買い物では、確認した食費を入力してください。iOS・Androidのネイティブアプリ、POS連携、栄養の自動取得、家族同期は今後の検証範囲です。

## 再現映像と実際の検出範囲

実店舗での実写動画ではありません。写真調の生成素材を背景に、有人レジの明細を段階的に描画し、精算機の排出動作を再現しています。紙幣は「見本」と印字した練習用です。アプリが映像から切り出した画素を解析し、金種と枚数を候補として表示します。

The clips are simulations with generated photographic backgrounds, staged register updates and a moving practice banknote. Detection runs on actual frames in the browser. It has not been validated against real checkouts.

## ファイル

- `index.html` と `styles.css` が画面。
- `app.js` が操作・記録、`checkout.js` が整数円の検算、`receipt-input.js` が入力、`scenarios.js` がサンプル。
- `mobile-ocr.js` は端末内の画像・短い動画の文字認識、`retail-evidence.js` と `evidence-check.js` は値札／レジ表示とレシートの照合。
- `checkout-story.js` は字幕・チャプター・再生操作、`make-story.py` は動画を再生成するソース。
- `pov-checkout.js` と `pov-checkout.css` はスマホ視点での再生、映像フレームの取得と認識結果の表示。`make-pov.py` は写真調の素材からMP4を生成します。
- `checkout-export.js`、`checkout-export-pdf.js`、`checkout-export-ui.js` が集計のファイル生成と保存・共有。
- `pov-checkout-media.js` に一人称のMP4、`checkout-story-media.js` に買い物体験のMP4が含まれます。
- `cash-source.js` はライブカメラ・写真・動画の取得、`cash-vision.js` は画像解析、`cash-check.js` は目視確認と合算、`cash-media.js` は釣り皿と精算機のMP4です。

## 動画の作成者 / Video credits

作成者 **suzukings**　© 2026 suzukings

4本のデモ映像はMP4の作成者、著作権表示、公開リポジトリのURLを保持しています。撮影者の氏名、位置情報、端末名は含めていません。これらの情報は利用者が取り込んだ写真や動画には追加されません。

All four embedded MP4s credit **suzukings** and link to this repository. These fields describe the demo clips only. Your own photos and videos are never tagged.

各ファイルのSHA-256は、配信用のJavaScriptから復元したMP4本体を対象としています。

| 動画 / Video | SHA-256 |
| --- | --- |
| cash-slot.mp4 | `be6aad79a9011b326dd58a27148b5ef3cb7026ffaa32e0df8071bb84b2d00fcf` |
| cash-tray.mp4 | `9a7229dabf627a185b2324aa84742a5d2a94fdb06a720bed5c4d95d8ed5d781d` |
| pov-checkout.mp4 | `b6fc99a91f2a4e1ee2aacfeaf7ad35cafe3e499b14ee803d0f0cbad2ca2dabbb` |
| shop-tour.mp4 | `44e3a8461209dcb8b739b8b8b3ef2ab0348b2e6c31e06f5e52f2675a68f56af8` |
