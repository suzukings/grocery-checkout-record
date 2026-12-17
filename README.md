# 買い物レコード / Shopping Record v0.4.1

[操作動画を再生（51秒）](https://suzukings.github.io/grocery-checkout-record/?lang=ja&v=041a#cash-demo) · [紙幣を数える](https://suzukings.github.io/grocery-checkout-record/?lang=ja&v=041a#animal-notes) · [レシートを検算](https://suzukings.github.io/grocery-checkout-record/?lang=ja&market=jp#receipt-lab) · [English demo](https://suzukings.github.io/grocery-checkout-record/?lang=en&v=041a#cash-demo) · [US receipts](https://suzukings.github.io/grocery-checkout-record/?lang=en&market=us#receipt-lab)

スーパーで支払いを済ませたら、まずレシートと手元のお釣りを比べます。差が出たら、数量、値引き、現金と商品券の内訳を順に確認してください。撮影した値札や客側画面から読み取った内容は、原本を見ながら直せます。

**試し方**　釣り皿の動画で2,070円を読み取り、10円玉を1枚除外します。確認して照合すると「10円不足」と出ます。紙幣の見本はピッピの1万円札、ミニチュアダックスの「りんご」の5千円札、文鳥の「ピースケ」の千円札です。「3種類を読み取る」で16,000円、「5枚で試す」で18,000円。手元の紙幣は広げてから数えてください。

**Try it in English** · Play the change tray example and exclude one ¥10 coin. The result should be ¥2,060 against ¥2,070 due. Look for a ¥10 shortfall. The notes feature Pippi the cat, Ringo the miniature dachshund and Piisuke the Java sparrow. The three-note and five-note demos use the same local image reader as the camera. The recording shows a Japanese session with chapter guidance in both languages.

| 実証計画 / Pilot | 説明 / Guide | 編集できる管理表 / Editable plan |
|---|---|---|
| 日本語 | [計画・検証手順](docs/ja/README.md) | [日本語版を開く](https://suzukings.github.io/grocery-checkout-record/docs/ja/) |
| English | [Project plan and tests](docs/en/README.md) | [Open the English workbook page](https://suzukings.github.io/grocery-checkout-record/docs/en/) |

## レシートの読み直し / Receipt review

- 日本のスーパーと百貨店に加え、Walmart形式、米国スーパー、ABC Storesを想定したハワイのコンビニの見本を用意しました。社名は形式の参考を示しています。取引は架空で、ABC Storesの実際の印字様式は未確認です。
- 原文を残し、見直す行を示し、修正を戻せます。印字された税額、クーポン、商品券、現金、お釣りを別々にチェックします。合計値だけでは、実際の受け渡しや値引きの適用条件を確定できません。
- The receipt review supports yen and US dollars. It uses printed tax, keeps the original reading and flags lines to review. The five samples are illustrative. The ABC Stores layout has not been verified. This section exports CSV and stores only confirmed currency-specific summary data. It keeps US dollars separate from the household budget in yen.
- 4形式の出力は円建ての買い物集計で使えます。日米レシートの再検算欄はCSVに対応します。サンプルは実際の家計や在庫に加算しません。

## 釣り皿・精算機のお釣り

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

「カメラ体験を開く」を押し、棚の値札・セルフレジ・有人レジ・レシート・お釣りから場面を選びます。「この画面を読み取る」を押すと映像を止め、枠内の画素を端末内で処理します。レジ画面とレシートを読み取ると、両方で読めた金額を比較します。OCRの原文と明細候補を確認・修正できます。

動画はAIで生成した写真調の素材に日本円の明細を組み込み、買い物客のスマホ視点を再現しています。お釣りでは画像上の紙幣・硬貨候補を表示します。金種の確認と合算は上部の「お釣りの紙幣と硬貨」から行います。OCRモデルは初回に読み込みます。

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

## このリポジトリの使い方 / Run from GitHub

`index.html` と同じ階層の JavaScript、CSS、動画データが配信版のソースです。ファイルをまとめて取得し、次のコマンドで起動します。カメラの使用時はHTTPSか同じ端末のlocalhostで開いてください。

```sh
python3 -m http.server 8080
```

Open [localhost](http://localhost:8080/) for local testing. Use HTTPS for the phone camera. The media scripts contain embedded MP4 and WebP data. The recording loads on demand. Filenames with `pov-camera-` are legacy fragments. The current page reads `pov-checkout-media.js`.

- `animal-practice.js` で紙幣を描きます。`cash-vision.js` と `cash-check.js` は画像から輪郭と数字を読み、再確認と照合を行います。操作録画の章にある金額を認識結果に使いません。
- `review-desk.js` と `review-desk.css` は原文、再計算、修正、重複防止と案内を担当します。`mobile-ocr.js` が画像の文字を読み取ります。
- `node --test *.test.cjs` で公開版に含まれるテストを実行します。

## 映像の再生成 / Rebuild footage

Python 3、Pillow、NumPy、Noto Sans CJK、FFmpeg、ffprobe、Node.jsを使います。以下のコマンドで写真調の背景からレジの動画と28秒の案内を再生成します。フォントの既定の場所は `/usr/share/fonts/opentype/noto` です。

```sh
python3 make-pov.py
python3 make-story.py
node video-credits.cjs --check pov-checkout.mp4 shop-tour.mp4
```

The sample videos carry the project handle **suzukings** and the repository URL. Camera inputs are processed locally. The first OCR run downloads a recognition model. The phone views were checked in Chromium and WebKit using recreated scenes. Real-store accuracy, physical cameras and AirDrop delivery still require device tests.

## 見本を設計したときの参照先 / Receipt references

[ヤオコー](https://www.yaoko-net.com/service/card/howtoread-receipt.html)の明細と税・ポイント欄、[三越伊勢丹](https://www.isetan.mistore.jp/common/service/usage_purchasehistory.html)の支払い情報、[大丸札幌店](https://www.daimaru.co.jp/sapporo/topics/campaign-178968.html)の番号例、[NECのセルフレジ](https://jpn.nec.com/nsi/ss/retail/products/neosarf-pos/function/self/)を参照しています。同一チェーンでも機種や店舗によって表示が変わります。

The US samples draw on a [Walmart receipt example](https://truthinadvertising.org/wp-content/uploads/2024/11/Kahn-v-Walmart-Oct-2024-amended-complaint.pdf#page=6) and a [supermarket receipt example](https://core-docs.s3.amazonaws.com/documents/asset/uploaded_file/3494/CCS/2667046/Bills_Payable_CO_3.pdf#page=27). [ABC Stores](https://abcstores.com/gold-card/) describes receipt retention. Its exact receipt layout remains unconfirmed.
