(() => {
  'use strict';

  const storageKey = 'grocery-checkout-demo-language';
  const translations = new Map([
    ['買い物レコード｜会計チェック', 'Shopping Record | Checkout Check'],
    ['買った人がレシート・値引き・支払いを照合し、確認した買い物を記録するデモ。', 'A demo for checking receipts, discounts, and payments, then recording verified purchases.'],
    ['買い物レコード', 'Shopping Record'],
    ['＋ レシートを取り込む', '+ Import receipt'],
    ['買い物の記録と会計チェック', 'Shopping and checkout'],
    ['会計を、自分で確かめる。', 'Check what you paid.'],
    ['値引き・お釣り・商品登録を照合。確認した買い物を、在庫と食費に記録できます。', 'Check discounts, change, and items. Then record the verified purchase in your pantry and grocery budget.'],
    ['値札・レジ画面を読み取る', 'Scan shelf labels or checkout'],
    ['カメラ体験を開く', 'Try the camera demo'],
    ['会計手順の動画を見る', 'Watch the checkout walkthrough'],
    ['値札・レジ画面とレシートを照合', 'Compare shelf labels or checkout with the receipt'],
    ['サンプルで試す', 'Try an example'],
    ['レジ操作を練習する', 'Practice checkout'],
    ['レジ操作シミュレーター', 'Checkout simulator'],
    ['サンプル会計', 'Example checkout'],
    ['会計チェック', 'Checkout check'],
    ['照合結果', 'What was checked'],
    ['お釣りを撮影して数える', 'Photograph and count change'],
    ['お釣りの紙幣と硬貨', 'Banknotes and coins'],
    ['ライブカメラ・写真・保存した動画から、見えている枚数を数えます。', 'Count visible cash from a live camera, photo, or saved video.'],
    ['自分のお釣りを数える', 'Count my change'],
    ['釣り皿の動画', 'Change tray video'],
    ['精算機の動画', 'Cash dispenser video'],
    ['お釣りを数える', 'Count change'],
    ['現金・商品券・釣銭の受け渡しを照合', 'Check cash, vouchers, and change'],
    ['実際に渡した現金（円）', 'Cash handed over (¥)'],
    ['実際に受け取ったお釣り（円）', 'Change received (¥)'],
    ['渡した商品券の額面合計（円）', 'Face value of vouchers handed over (¥)'],
    ['実際に使えた商品券の金額（円）', 'Voucher amount accepted (¥)'],
    ['商品券の釣銭条件', 'Voucher change policy'],
    ['未入力', 'Not entered'],
    ['未確認', 'Unverified'],
    ['未設定', 'Not set'],
    ['商品券からの釣銭なし', 'No change on vouchers'],
    ['商品券からの釣銭あり', 'Change on vouchers'],
    ['残高に残る', 'Unused value stays on the balance'],
    ['現金を使わなかった場合は 0 を入力します。印字された支払内訳は右の明細から確認できます。', 'Enter 0 if you paid no cash. The receipt shows the printed payment breakdown.'],
    ['食費予算と在庫', 'Grocery budget and pantry'],
    ['予算・これまでの支出を設定', 'Set budget and previous spending'],
    ['今月の予算（円）', 'Monthly budget (¥)'],
    ['今月の既存支出（円）', 'Previous spending this month (¥)'],
    ['今年の予算（円）', 'Annual budget (¥)'],
    ['今年の既存支出（円）', 'Previous spending this year (¥)'],
    ['確認して記録する', 'Confirm and save'],
    ['この記録を取り消す', 'Undo this record'],
    ['登録した食品在庫', 'Saved pantry items'],
    ['会計の記録を見る', 'View checkout history'],
    ['読み取った明細', 'Captured item details'],
    ['レシート', 'Receipt'],
    ['明細を直す', 'Edit details'],
    ['集計を保存・共有', 'Save or share summary'],
    ['明細とレシート合計を確認すると出力できます。', 'Review the items and receipt total to export the summary.'],
    ['出力する商品一覧', 'Items in the export'],
    ['ファイル形式', 'File format'],
    ['タブ区切りテキスト (.txt)', 'Tab-delimited text (.txt)'],
    ['ファイルに保存', 'Save file'],
    ['共有する', 'Share file'],
    ['この形式は端末から直接共有できません。保存してから、端末のファイルアプリで共有できます。', 'Direct sharing is unavailable for this format. Save it and share it from your files app.'],
    ['実際に買った数量を照合', 'Check the quantities you bought'],
    ['商品を数えて入力します。明細の数量と違う商品が分かります。', 'Enter how many of each item you bought to spot differences from the receipt.'],
    ['値札・クーポンと照合', 'Check a price tag or coupon'],
    ['商品・割引名', 'Item or offer name'],
    ['例　ヨーグルト2個で50円引き', 'Example: ¥50 off two yogurts'],
    ['条件を満たした場合の値引き（円）', 'Expected discount if eligible (¥)'],
    ['明細で確認した値引き（円）', 'Discount confirmed on receipt (¥)'],
    ['未確認。確認した上で値引きなしは 0', 'Enter 0 if you verified no discount'],
    ['対象商品・数量・会員などの適用条件を確認した', 'I checked the item, quantity, and any membership requirements'],
    ['条件を追加', 'Add offer'],
    ['体験版｜取り込んだ画像はこのアプリから送信されません。記録はこのブラウザに保存されます。', 'Demo. Receipt images are processed locally. Saved records stay in this browser.'],
    ['レシートを取り込む', 'Import receipt'],
    ['閉じる', 'Close'],
    ['レシート写真を選ぶ／撮る', 'Choose or take a receipt photo'],
    ['選んだレシート画像', 'Selected receipt image'],
    ['レシートのテキスト', 'Receipt text'],
    ['金額付きの商品名、割引、小計、合計、お預り、お釣りなど', 'Items with prices, discounts, subtotal, total, cash received, and change'],
    ['読み取った内容を確認する', 'Review imported text'],
    ['手入力で続ける', 'Enter manually'],
    ['レシートの明細を確認・修正', 'Review and edit receipt details'],
    ['商品と数量', 'Items and quantities'],
    ['商品を追加', 'Add item'],
    ['値引き明細', 'Discount details'],
    ['値引きを追加', 'Add discount'],
    ['空欄は未確認です。不要な外税や支払い手段を確認できた場合は 0 を入力してください。', 'Leave unverified fields blank. Enter 0 when you confirm no additional tax or no payment by that method.'],
    ['確認した明細で検算する', 'Check the confirmed receipt'],
    ['会計の記録', 'Checkout history'],
    ['表示言語', 'Display language'],
    ['言語', 'Language'],
  ]);

  function readLocale() {
    try {
      return window.localStorage.getItem(storageKey) === 'en' ? 'en' : 'ja';
    } catch {
      return 'ja';
    }
  }

  let locale = readLocale();

  function t(ja, en) {
    return locale === 'en' ? en ?? translations.get(ja) ?? ja : ja;
  }

  // Capture the original static copy before app.js renders receipts and results.
  const originalTitle = document.title;
  const textEntries = [];
  const attributeEntries = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const original = node.nodeValue;
    const key = original.trim();
    if (translations.has(key)) {
      textEntries.push({ node, original, key });
    }
  }

  const attributes = ['placeholder', 'alt', 'aria-label', 'title'];
  for (const element of document.querySelectorAll('[placeholder], [alt], [aria-label], [title], meta[name="description"]')) {
    for (const attribute of element.matches('meta[name="description"]') ? ['content'] : attributes) {
      const original = element.getAttribute(attribute);
      if (translations.has(original)) {
        attributeEntries.push({ element, attribute, original });
      }
    }
  }

  function applyStatic() {
    document.documentElement.lang = locale;
    document.title = t(originalTitle);
    for (const { node, original, key } of textEntries) {
      node.nodeValue = original.replace(key, () => t(key));
    }
    for (const { element, attribute, original } of attributeEntries) {
      element.setAttribute(attribute, t(original));
    }
    const picker = document.getElementById('language');
    if (picker?.tagName === 'SELECT') {
      picker.value = locale;
    }
  }

  function setLocale(value) {
    locale = value === 'en' ? 'en' : 'ja';
    try {
      window.localStorage.setItem(storageKey, locale);
    } catch {
      // The current page can still switch languages in a private browser.
    }
    applyStatic();
  }

  window.I18n = { get locale() { return locale; }, t, setLocale, applyStatic };
  applyStatic();
})();
