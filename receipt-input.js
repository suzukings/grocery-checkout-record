(function (root, factory) {
  'use strict';

  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ReceiptInput = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';

  const labels = [
    ['subtotalBefore', /^(?:割引前|値引(?:き)?前)(?:商品)?(?:小計|合計|金額|総額)$/u],
    ['subtotal', /^(?:商品)?小計(?:額)?(?:\((?:税抜|税込)\))?$/u],
    ['printedTotal', /^(?:(?:税込|取引|お買上(?:げ)?|お買い上げ|お会計|お支払(?:い)?)?(?:総合計|合計)(?:額|金額)?|ご請求額)$/u],
    ['externalTax', /^(?:外税(?:計|額)?|税抜(?:商品)?消費税(?:計|額)?)(?:\(?[0-9]+%\)?)?$/u],
    ['includedTax', /^(?:内消費税(?:額|等)?|内税(?:計|額)?|うち(?:消費税(?:額|等)?|税))(?:(?:\(|\[)?[0-9]+%(?:\)|\])?)?$/u],
    ['unratedTax', /^(?:消費税(?:額|等)?|税額)(?:\(?[0-9]+%\)?)?$/u],
    ['cashPrinted', /^現金(?:お)?(?:預(?:り|かり)?|受取)(?:額|金額)?$/u],
    ['deposit', /^(?:お)?(?:預(?:り|かり)?|受取)(?:額|金額)?$/u],
    ['cashPayment', /^現金(?:払(?:い)?|支払(?:い)?|決済|充当)?(?:額|金額)?$/u],
    ['changePrinted', /^(?:お)?(?:釣(?:り|銭)?|つり|つり銭)(?:額|金額)?$/u],
    ['voucherApplied', /^(?:商品券|金券|ギフトカード|ギフト券|金券類)(?:(?:ご)?利用|支払(?:い)?|充当)?(?:額|金額)?$/u],
    ['otherApplied', /^(?:クレジット(?:カード)?|電子マネー|QR(?:コード)?(?:決済)?|交通系IC|キャッシュレス|ポイント(?:利用|支払(?:い)?|充当)|その他決済)(?:払(?:い)?|利用|決済|支払(?:い)?|充当)?(?:額|金額)?$/iu],
    ['discountSum', /^(?:値引(?:き)?|割引(?:き)?)(?:計|合計|総計|合算|総額)(?:[（(](?:内訳|参考)[）)])?$/u],
    ['discountSum', /^(?:合計|総)(?:値引(?:き)?|割引(?:き)?)(?:額)?$/u],
    ['subtotalBefore', /^(?:(?:pre[-–]?discount|before[-–]?discounts?)(?:sub)?total|(?:sub)?total(?:before|prior[-–]?to)discounts?)$/iu],
    ['subtotal', /^(?:items?|merchandise)?sub[-–]?total(?:amount|\((?:excl\.?|before|incl\.?|including)tax\))?$/iu],
    ['printedTotal', /^(?:(?:grand|transaction|receipt)?total(?:due|amount)?|amountdue|(?:tax[-–]?inclusive|incl\.?tax|includingtax)total|total\(?(?:incl\.?tax|includingtax|taxincluded)\)?)$/iu],
    ['externalTax', /^(?:(?:added|external|excl\.?|excluded|\+)(?:(?:sales|consumption)?tax|vat)|(?:(?:sales|consumption)?tax|vat)(?:added|extra|excluded))(?:amount|total)?(?:\(?[0-9]+%\)?)?$/iu],
    ['includedTax', /^(?:(?:(?:sales|consumption)?tax|vat)(?:\(?(?:included|inclusive|incl\.?)\)?)|(?:included|incl\.?)(?:(?:sales|consumption)?tax|vat))(?:amount|total)?(?:\(?[0-9]+%\)?)?$/iu],
    ['unratedTax', /^(?:(?:sales|consumption)?tax|vat)(?:amount|total)?(?:\(?[0-9]+%\)?)?$/iu],
    ['cashPrinted', /^cash(?:tendered|received|deposit|deposited|given|tender)(?:amount)?$/iu],
    ['deposit', /^(?:tendered|tender|amounttendered|amountreceived|deposit)$/iu],
    ['cashPayment', /^cash(?:paid|payment|applied|amount)?$/iu],
    ['changePrinted', /^(?:cash)?change(?:due|given|returned|amount)?$/iu],
    ['voucherApplied', /^(?:gift(?:voucher|card|certificate)|voucher)(?:applied|redeemed|redemption|payment|paid|used|amount)?$/iu],
    ['otherApplied', /^(?:creditcard|debitcard|card|qr(?:code)?|e[-–]?money|electronicmoney|contactless|cashless|points(?:used|applied|redeemed)|otherpayment)(?:payment|paid|applied|amount)?$/iu],
    ['discountSum', /^(?:totaldiscounts?|discounts?total|totalsavings|savings?total)$/iu],
  ];

  const messages = {
    duplicateAmount: ['同じ項目に異なる金額があります。レシートで確認してください。', 'An entry has conflicting amounts. Check the receipt.'],
    ambiguousCoupon: ['クーポンの金額が値引きか支払いへの充当かを確認してください。', 'Check whether the coupon reduced the price or was applied as payment.'],
    duplicateDiscount: ['値引き合計の表示が複数あります。二重集計を避けるため、内訳を確認してください。', 'There are conflicting discount totals. Check the breakdown to avoid counting discounts twice.'],
    discountMismatch: ['値引き合計と明細の内訳が一致していません。印字された合計を表示しています。', 'The discount lines differ from the printed discount total. Showing the printed total.'],
    duplicateTax: ['同じ税率に複数の外税額があります。税額を確認してください。', 'There are conflicting tax amounts for the same rate. Check the tax amounts.'],
    unknownTax: ['税額が内税か外税か読み取れません。レシートに合わせて確認してください。', 'Check whether the tax was included in prices or added at checkout.'],
    unknownTender: ['お預かりの内訳が分かりません。現金だけの金額と商品券の充当額を確認してください。', 'Check the amount tendered in cash and the amount applied from vouchers separately.'],
    duplicateTender: ['同じ支払い方法の行が複数あります。支払内訳を確認してください。', 'There are multiple lines for the same payment method. Check the payment breakdown.'],
    inferredSubtotal: ['小計は商品明細から計算しました。読み取った商品と金額をご確認ください。', 'The subtotal was calculated from the item lines. Check the items and amounts.'],
    inferredTax: ['商品明細から税込合計を照合しました。読み取った商品と金額をご確認ください。', 'The tax-inclusive total was checked against the item lines. Check the items and amounts.'],
    unknownTotal: ['合計金額の行を確認してください。', 'Check the line with the checkout total.'],
    unknownSubtotal: ['値引き前の小計が特定できません。小計の意味を確認してください。', 'Check the subtotal before discounts.'],
    foreignCurrency: ['日本円（JPY）のレシートを取り込めます。外貨の金額が見つかりました。', 'This demo imports receipts in Japanese yen (JPY). Another currency was detected.'],
    ocrUnavailable: ['このブラウザーは写真からの文字読取に対応していません。文字の貼り付けか手入力を使ってください。', 'Photo text recognition is unavailable in this browser. Paste the text or enter the amounts manually.'],
    ocrImageType: ['画像ファイルを選んでください。', 'Choose an image file.'],
    ocrImageSize: ['20MB以内の画像を選んでください。', 'Choose an image no larger than 20 MB.'],
    ocrFailed: ['この端末では写真を読み取れませんでした。文字の貼り付けか手入力を使ってください。', 'The photo could not be read on this device. Paste the text or enter the amounts manually.'],
    ocrEmpty: ['文字を見つけられませんでした。明るい場所で撮影するか、文字を貼り付けてください。', 'No text was found. Use brighter lighting or paste the receipt text.'],
  };

  const discountLabel = /値引|割引|クーポン|値下げ|見切り|\b(?:discounts?|coupons?|markdowns?|savings|price\s*reductions?)\b/iu;
  const metaDiscount = /次回|獲得|発行|\b(?:next\s+(?:visit|purchase|order)|future\s+(?:purchase|use)|issued|earned)\b/iu;
  const explicitDiscount = /値引|割引|値下げ|\b(?:discounts?|markdowns?|savings|price\s*reductions?)\b/iu;
  const groupDiscount = /まとめ|よりどり|セット|[0-9]+点|[0-9]+個|\b(?:multi[-\s]?buy|mix\s*(?:and|&)\s*match|bundle|buy\s+\d+|group)\b/iu;
  const itemDiscount = /単品|商品|見切り|\b(?:item|product|unit|markdowns?)\b/iu;

  function t(key, locale) {
    return messages[key][/^en(?:-|$)/iu.test(locale ?? '') ? 1 : 0];
  }

  function hasForeignCurrency(text) {
    const symbols = [...text.matchAll(/\p{Sc}/gu)].some(([symbol]) => symbol !== '¥');
    const codes = '(?:USD|EUR|GBP|AUD|CAD|NZD|HKD|SGD|TWD|CNY|RMB|KRW|THB|VND|IDR|INR|PHP|MYR|CHF|SEK|NOK|DKK|AED|SAR|BRL|MXN|ZAR|PEN|PLN|RUB|TRY|ILS)';
    return symbols || new RegExp(`\\b${codes}\\s*[+−-]?\\s*\\d|\\d\\s*${codes}\\b|\\bcurrency\\s*[:=]?\\s*${codes}\\b|\\b(?:CN|CNY)\\s*¥`, 'iu').test(text);
  }

  function readLine(text, index) {
    const line = text.normalize('NFKC').trim();
    const match = /([+−-]\s*(?:JP\s*¥|¥|\bJPY\s*)?|(?:JP\s*¥|¥|\bJPY\s*)\s*[+−-]?)?\s*(\d[\d,]*)\s*(?:円|JPY\b|yen\b)?$/iu.exec(line);
    if (!match || !/^\d+(?:,\d{3})*$/u.test(match[2])) return null;

    const signed = /[−-]/u.test(match[1] || '');
    const amount = Number(match[2].replaceAll(',', '')) * (signed ? -1 : 1);
    if (!Number.isSafeInteger(amount)) return null;

    const prefix = line.slice(0, match.index);
    const label = prefix.trim().replace(/[:：]\s*$/u, '').trim();
    const compact = label.replace(/\s/gu, '').replace(/^\(([^()]+)\)$/u, '$1');
    const field = labels.find(([, pattern]) => pattern.test(compact))?.[0];
    if (!field && !match[1] && !/^\s/u.test(match[0]) && !/[:：]$/u.test(prefix)) return null;
    if (!label) return null;
    return { label, compact, field, amount, index };
  }

  function readField(records, field, warnings) {
    const values = new Set(records.filter(record => record.field === field).map(record => record.amount));
    if (values.size > 1) warnings.add('duplicateAmount');
    const [value] = values;
    return values.size === 1 && value >= 0 ? value : null;
  }

  function readAdjustments(records, warnings) {
    const detail = [];
    const parent = records.filter(record => record.field === 'discountSum');
    for (const record of records) {
      if (record.field || metaDiscount.test(record.label) || !discountLabel.test(record.label)) continue;
      const kind = groupDiscount.test(record.label) ? 'group' : itemDiscount.test(record.label) ? 'item' : 'basket';
      if (record.amount >= 0 && !explicitDiscount.test(record.label)) {
        warnings.add('ambiguousCoupon');
        continue;
      }
      detail.push({ label: record.label, kind, amount: Math.abs(record.amount), via: 'printed' });
    }
    const sumValues = new Set(parent.map(record => Math.abs(record.amount)));
    const sum = [...sumValues][0];
    if (sumValues.size > 1) {
      warnings.add('duplicateDiscount');
    } else if (sumValues.size === 1 && sum !== detail.reduce((total, row) => total + row.amount, 0)) {
      if (detail.length) warnings.add('discountMismatch');
      return [{ label: parent[0].label, kind: 'basket', amount: sum, via: 'printed' }];
    }
    return detail;
  }

  function readExternalTax(records, warnings) {
    const rows = records.filter(record => record.field === 'externalTax');
    const netTotal = rows.filter(record => !record.compact.includes('%'));
    if (netTotal.length) return readField(netTotal, 'externalTax', warnings);
    if (rows.length) {
      const rates = new Map();
      for (const row of rows) {
        const rate = row.compact.match(/\d+(?=%)/u)?.[0];
        if (row.amount < 0 || (rates.has(rate) && rates.get(rate) !== row.amount)) {
          warnings.add('duplicateTax');
          return null;
        }
        rates.set(rate, row.amount);
      }
      return [...rates.values()].reduce((total, amount) => total + amount, 0);
    }
    if (records.some(record => record.field === 'unratedTax')) {
      warnings.add('unknownTax');
      return null;
    }
    return records.some(record => record.field === 'includedTax') ? 0 : null;
  }

  function readItems(records, lastItemIndex) {
    const items = [];
    for (const record of records) {
      if (record.index >= lastItemIndex || record.field || record.amount <= 0) continue;
      if (discountLabel.test(record.label) || /ポイント|軽減税率|対象額|税率|非課税|^日付|^時刻|^レジ|^取引|^伝票|^領収|^TEL|^No\b|^店番号|^(?:date|time|register|transaction|receipt|telephone|phone|store(?:\s*(?:number|no\.?|id))?|cashier|points|tax|count|item\s+count)\b/iu.test(record.label)) continue;
      const item = /^(?:\[(食品|日用品|food|grocery|household|non[- ]?food|other)\]\s*)?(.+?)(?:\s*[×xX*]\s*([0-9]+)\s*(?:点|個|本|枚|袋|パック|pcs?\.?|pack)?)?$/iu.exec(record.label);
      const qty = Number(item?.[3] || 1);
      if (!item || !Number.isSafeInteger(qty) || qty < 1 || !/\p{L}/u.test(item[2])) continue;
      const category = /^(?:食品|food|grocery)$/iu.test(item[1] || '') ? 'food' : item[1] ? 'other' : 'unknown';
      items.push({ name: item[2].trim(), qty, amount: record.amount, category, atHome: null });
    }
    return items;
  }

  function readTender(records, totalIndex, warnings) {
    const paymentArea = records.filter(record => record.index > totalIndex);
    // A gift card line in the merchandise section can be a product, not a tender.
    const hasNonCash = paymentArea.some(record => ['voucherApplied', 'otherApplied'].includes(record.field)
      || /商品券|ギフト(?:券|カード)|電子マネー|カード|併用|合算|充当|\b(?:vouchers?|gift\s*cards?|cashless|credit|debit|combined|mixed|split)\b/iu.test(record.label));
    let voucherApplied = readField(paymentArea, 'voucherApplied', warnings);
    const changePrinted = readField(records, 'changePrinted', warnings);
    let cashPrinted = readField(records, 'cashPrinted', warnings);
    if (cashPrinted === null && !hasNonCash && changePrinted !== null) {
      cashPrinted = readField(records, 'deposit', warnings);
    }
    if (hasNonCash && records.some(record => record.field === 'deposit') && cashPrinted === null) {
      warnings.add('unknownTender');
    }
    const otherRows = paymentArea.filter(record => record.field === 'otherApplied');
    const distinctOther = new Set(otherRows.map(record => record.compact));
    let otherApplied = null;
    if (otherRows.length && otherRows.length === distinctOther.size && otherRows.every(record => record.amount >= 0)) {
      otherApplied = otherRows.reduce((total, row) => total + row.amount, 0);
    } else if (!hasNonCash && cashPrinted !== null && changePrinted !== null) {
      otherApplied = 0;
      voucherApplied = 0;
    } else if (otherRows.length) {
      warnings.add('duplicateTender');
    }
    return { cashPrinted, changePrinted, voucherApplied, otherApplied };
  }

  function parseText(text, locale = 'ja') {
    const warnings = new Set();
    const input = String(text ?? '').normalize('NFKC');
    const foreignCurrency = hasForeignCurrency(input);
    const records = foreignCurrency ? [] : input.split(/\r?\n/u).map(readLine).filter(Boolean);
    if (foreignCurrency) warnings.add('foreignCurrency');
    const printedTotal = readField(records, 'printedTotal', warnings);
    const explicitlyBefore = readField(records, 'subtotalBefore', warnings);
    const subtotalRow = records.find(record => record.field === 'subtotal');
    const totalIndex = records.find(record => record.field === 'printedTotal')?.index ?? Infinity;
    const subtotalBeforeIndex = records.find(record => record.field === 'subtotalBefore')?.index ?? Infinity;
    const discounts = readAdjustments(records, warnings);
    const precedingDiscount = records.some(record => record.index < (subtotalRow?.index ?? Infinity)
      && (record.field === 'discountSum' || !record.field && !metaDiscount.test(record.label) && discountLabel.test(record.label)));
    let subtotal = explicitlyBefore ?? (subtotalRow && !precedingDiscount ? readField(records, 'subtotal', warnings) : null);
    let externalTax = readExternalTax(records, warnings);
    const items = readItems(records, Math.min(subtotalRow?.index ?? Infinity, subtotalBeforeIndex, totalIndex));
    const itemTotal = items.reduce((total, row) => total + row.amount, 0);
    const discountTotal = discounts.reduce((total, row) => total + row.amount, 0);
    if (subtotal === null && !subtotalRow && items.length && externalTax !== null &&
        itemTotal - discountTotal + externalTax === printedTotal) {
      subtotal = itemTotal;
      warnings.add('inferredSubtotal');
    }
    if (externalTax === null && items.length && !records.some(record => record.field === 'unratedTax' || record.field === 'externalTax') &&
        records.some(record => record.field === 'printedTotal' && /税込|taxinclusive|taxincluded|incl\.?tax|includingtax/iu.test(record.compact)) &&
        itemTotal - discountTotal === printedTotal && (subtotal === null || subtotal === itemTotal)) {
      externalTax = 0;
      if (!subtotalRow && subtotal === null) subtotal = itemTotal;
      warnings.add('inferredTax');
    }
    if (!foreignCurrency && printedTotal === null) warnings.add('unknownTotal');
    if (subtotal === null && discounts.length) warnings.add('unknownSubtotal');
    return {
      subtotal,
      printedTotal,
      externalTax,
      ...readTender(records, totalIndex, warnings),
      discounts,
      items,
      warnings: [...warnings].map(key => t(key, locale)),
    };
  }

  function imageTextAvailable() {
    return typeof globalThis.TextDetector === 'function' && typeof document !== 'undefined';
  }

  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
      } catch {
        // Some browsers support additional formats through the image element.
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const photo = document.createElement('img');
      photo.src = url;
      await photo.decode();
      return { source: photo, width: photo.naturalWidth, height: photo.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  function arrangeImageText(results) {
    const blocks = results.filter(result => result.rawValue?.trim());
    if (blocks.some(result => !result.boundingBox || result.rawValue.includes('\n'))) {
      return blocks.map(result => result.rawValue.trim()).join('\n');
    }
    const rows = [];
    const sorted = blocks.map(({ rawValue, boundingBox }) => ({
      rawValue,
      x: boundingBox.x,
      middle: boundingBox.y + boundingBox.height / 2,
      height: boundingBox.height,
    })).sort((a, b) => a.middle - b.middle);
    for (const block of sorted) {
      const previous = rows[rows.length - 1];
      if (previous && Math.abs(previous.middle - block.middle) < Math.min(previous.height, block.height) * 0.6) {
        previous.blocks.push(block);
      } else {
        rows.push({ middle: block.middle, height: block.height, blocks: [block] });
      }
    }
    return rows.map(row => row.blocks.sort((a, b) => a.x - b.x).map(block => block.rawValue.trim()).join(' ')).join('\n');
  }

  async function extractImage(file, locale = 'ja') {
    if (!imageTextAvailable()) throw new Error(t('ocrUnavailable', locale));
    if (!file || !file.type?.startsWith('image/')) throw new Error(t('ocrImageType', locale));
    if (file.size > 20 * 1024 * 1024) throw new Error(t('ocrImageSize', locale));

    let decoded;
    try {
      decoded = await decodeImage(file);
      const scale = Math.min(1, 2600 / Math.max(decoded.width, decoded.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      canvas.getContext('2d').drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
      const result = arrangeImageText(await new globalThis.TextDetector().detect(canvas));
      if (result) return result;
    } catch {
      throw new Error(t('ocrFailed', locale));
    } finally {
      decoded?.close();
    }
    throw new Error(t('ocrEmpty', locale));
  }

  return { parseText, extractImage, imageTextAvailable };
});
