(function (root, factory) {
  'use strict';

  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RetailEvidence = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';

  const maxTextLength = 12000;
  const maxAmount = 999999999;
  const maxQuantity = 9999;
  const inclusive = /税込|内税|tax[ -]?(?:incl(?:uded|usive)?\.?|in)|(?:incl(?:uding|usive)?\.?|inc\.?)\s*(?:of\s*)?tax/iu;
  const exclusive = /税抜|外税|本体(?:価格)?|税別|tax[ -]?(?:excl(?:uded|usive)?\.?|out)|(?:excl(?:uding|usive)?\.?|before)\s*(?:of\s*)?tax/iu;
  const conditional = /会員|限定|クーポン|まとめ買|よりどり|(?:\d+\s*(?:点|個|本)\s*(?:で|以上))|\b(?:members?|loyalty|coupon|bundle|multibuy|buy\s+[0-9]+)\b/iu;
  const per100g = /100\s*(?:g|グラム)\s*(?:あたり|当たり|につき|単価)|(?:\/|当たり|につき)\s*100\s*g|\bper\s*100\s*g\b/iu;
  const reference = /参考(?:価格)?|希望小売価格|旧価格|\b(?:reference price|suggested price|regular price|original price|was)\b/iu;
  const finalLabel = /^(?:お?支払(?:い)?(?:合計|金額|額)?|ご請求(?:合計|金額|額)|お買上(?:げ)?合計|お買い上げ合計|お会計(?:金額|合計)|会計合計|精算合計|決済(?:金額|合計)|ご精算額|請求額|amount\s*due|payment\s*due|grand\s*total|total\s*due|checkout\s*total|final\s*total)(?=$|[\s:（(−–-]|\d|¥)/iu;
  const displayTotalLabel = /^(?:税込合計|合計(?:額|金額)?|総合計|total(?:\s*amount)?|cart\s*total|running\s*total)(?=$|[\s:（(]|\d|¥)/iu;
  const subtotalLabel = /^(?:小計(?:額)?|税抜合計|商品合計|税抜小計|(?:item\s*)?sub\s*total)(?=$|[\s:（(]|\d|¥)/iu;
  const voidLabel = /^(?:取消|訂正|返品|返金|キャンセル|削除|\b(?:void(?:ed)?|cancel(?:led|ed)?|return|refund|item\s*removed)\b)/iu;
  const adjustLabel = /^(?:(?:単品|商品|会員|一括|まとめ|合計|総)?(?:値引き?|割引き?)|値下げ|クーポン|消費税|内消費税|(?:外|内)税|ポイント|\b(?:discounts?|coupons?|savings?|tax|vat|points?)\b)/iu;
  const discountAmount = /(?:\d\s*円|%)\s*引き?|(?:¥[\d,]+|\d+\s*(?:JPY|yen|%))\s+off\b/iu;
  const tenderLabel = /^(?:お?預(?:り|かり)|(?:現金|カード|クレジット)(?:支払(?:い)?|決済|預り)?(?=$|[\s:¥\d])|(?:商品券|ギフト券|電子マネー)(?:支払(?:い)?|ご?利用)?(?=$|[\s:¥\d])|お?(?:釣り|釣銭|つり銭|つり)|受取|\b(?:tender(?:ed)?|cash(?:\s+(?:tendered|received|paid))?|change(?:\s+due)?|payment\s+method|(?:card|voucher)\s+payment|gift\s+(?:card|voucher)(?:\s+(?:used|applied))?)\b)/iu;
  const metaLabel = /^(?:商品名|単価|販売価格|価格|円|税込(?:価格)?|税抜(?:価格)?|本体(?:価格)?|値札|棚札|レシート|JAN\b|[a-z]*SKU\b|取引|日時|時刻|レジ|個数|点数|\b(?:item\s+name|unit\s+price|price|qty|quantity|count|register|date|time)\b)\s*[: ]*$/iu;
  const foreignCode = /\b(?:USD|EUR|GBP|CNY|RMB|CAD|AUD|KRW|TWD|HKD|SGD|NZD|INR|CHF)\b/iu;

  function yen(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= maxAmount ? value : null;
  }

  function quantity(value) {
    return Number.isSafeInteger(value) && value >= 1 && value <= maxQuantity ? value : null;
  }

  function number(text) {
    return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/u.test(text) ? yen(Number(text.replaceAll(',', ''))) : null;
  }

  function monetaryTokens(line) {
    const pattern = /(?<![\d.,])(?:((?:¥\s*|\bJPY\s+)\s*)(\d[\d,]*)|(?:(\d[\d,]*)\s*(?:円|JPY\b|yen\b)))(?![\d.,])/giu;
    const result = [];
    for (const match of line.matchAll(pattern)) {
      if (/[.\d,][−-]?$/u.test(line.slice(0, match.index)) && !match[1]) continue;
      const value = number(match[2] || match[3]);
      if (value !== null) result.push(token(line, value, match.index, match.index + match[0].length));
    }
    const plain = /(?:^|[\s:])([-−–]?\s*(?:\d+|\d{1,3}(?:,\d{3})+))$/u.exec(line);
    const plainStart = plain ? line.length - plain[1].length : null;
    if (plainStart === null || result.at(-1)?.end > plainStart) return result;
    const value = plain ? number(plain[1].replace(/^[-−–]\s*/u, '').trim()) : null;
    if (value !== null) result.push({...token(line, value, plainStart, line.length), plain: true});
    return result;
  }

  function token(line, value, start, end) {
    const before = line.slice(0, start);
    const after = line.slice(end);
    const signed = /[-−–▲△]\s*(?:¥\s*)?$/u.test(before) || /^\s*[-−–]/u.test(line.slice(start, end)) || /^\s*[-−–]\s*$/u.test(after);
    const parenthesized = /\(\s*$/u.test(before) && /^\s*\)/u.test(after);
    return {value, start, end, signed, parenthesized};
  }

  function taxBasis(prefix) {
    const matched = [...prefix.matchAll(new RegExp(inclusive.source + '|' + exclusive.source, 'giu'))].at(-1);
    return matched ? (inclusive.test(matched[0]) ? 'inclusive' : 'exclusive') : null;
  }

  function contextFor(line, prices, index) {
    const price = prices[index];
    const prefix = line.slice(prices[index - 1]?.end || 0, price.start);
    const suffix = line.slice(price.end, prices[index + 1]?.start ?? line.length);
    const postLabel = /^\s*\(([^)]*)\)/u.exec(suffix);
    const rightBasis = postLabel ? taxBasis(postLabel[1]) : prices[index + 1] ? null : taxBasis(suffix);
    return {...price, basis: rightBasis || taxBasis(prefix), reference: reference.test(prefix)};
  }

  function cleanName(value) {
    return value
      .replace(/^\s*(?:\[(?:食品|日用品|food|other)\]|(?:商品名|品名|item(?: name)?|product)\s*[:：])\s*/iu, '')
      .replace(/(?:税込(?:価格)?|税別|税抜(?:価格)?|本体(?:価格)?|販売価格|単価|\b(?:tax\s*incl(?:uded|usive)?|unit\s+price|price)\b)[\s:：()】]*$/iu, '')
      .replace(/[:：|、・*【(\s]+$/u, '')
      .trim().slice(0, 120);
  }

  function parseTag(lines, warnings) {
    const text = lines.join('\n');
    const conditionalTag = conditional.test(text);
    const gramTag = per100g.test(text);
    const priceCandidates = [];
    let name = '';
    for (const [lineIndex, line] of lines.entries()) {
      const prices = monetaryTokens(line);
      const candidate = cleanName(prices.length ? line.slice(0, prices[0].start) : line);
      if (!name && /\p{L}/u.test(candidate) && !metaLabel.test(candidate) && !conditional.test(candidate) && !reference.test(candidate)
          && !per100g.test(candidate) && !/^\s*(?:JAN|SKU|\d)/iu.test(candidate)) name = candidate;
      for (let index = 0; index < prices.length; index += 1) {
        const price = contextFor(line, prices, index);
        const identifiedLabel = /^(?:価格|販売価格|単価|\b(?:price|unit\s+price)\b)\s*[:： ]/iu.test(line);
        const amountOnly = price.start === 0 && price.end === line.length;
        if (amountOnly && !price.basis) {
          const previous = lines[lineIndex - 1] || '';
          if (metaLabel.test(cleanName(previous)) || /^\s*[[(【]?(?:税込|税抜|本体価格|税別|tax\s*(?:included|excluded))[\s\])】:]*$/iu.test(previous)) {
            price.basis = taxBasis(previous);
          }
          price.reference ||= reference.test(previous);
        }
        if (!price.signed && (!price.plain || price.basis || identifiedLabel || amountOnly || !name || line.startsWith(name))) priceCandidates.push(price);
      }
    }
    const retail = priceCandidates.filter(price => !price.reference);
    const inclusivePrices = retail.filter(price => price.basis === 'inclusive');
    const plausible = inclusivePrices.length ? inclusivePrices : retail.filter(price => price.basis !== 'exclusive');
    const values = [...new Set(plausible.map(price => price.value))];
    const ambiguous = values.length > 1;
    const unitPrice = values.length === 1 ? values[0] : null;
    if (!inclusivePrices.length) warnings.add('tax_basis_unknown');
    if (conditionalTag) warnings.add('conditional_price');
    if (gramTag) warnings.add('requires_weight');
    if (!name) warnings.add('missing_item_name');
    if (ambiguous || priceCandidates.length && unitPrice === null) warnings.add('display_ambiguous_amount');
    if (!name && !priceCandidates.length) return [];
    const qualified = Boolean(name && inclusivePrices.length && !ambiguous && unitPrice !== null && !conditionalTag && !gramTag);
    const note = gramTag ? 'requires_weight' : conditionalTag ? 'conditional_price'
      : ambiguous ? 'display_ambiguous_amount' : !inclusivePrices.length ? 'tax_basis_unknown' : undefined;
    return [{name, quantity: 1, unitPrice, amount: gramTag || conditionalTag ? null : unitPrice,
      priceMode: gramTag ? 'per100g' : conditionalTag ? 'line' : 'unit', qualified, note}];
  }

  function identifyQuantity(line) {
    const pattern = /(?:(?:数量|個数|\bqty\b|\bquantity\b)\s*[:=]?\s*(\d+)|[×x*]\s*(\d+)(?![\d.,]|\s*(?:円|JPY\b|yen\b))(?:\s*(?:点|個|本|枚|袋|\bpcs?\b))?|\s(\d+)\s*(?:点|個|本|枚|袋|\bpcs?\b)(?![\p{L}\p{N}]))/iu;
    const match = pattern.exec(line);
    if (!match) return {count: 1, start: Infinity};
    return {count: quantity(Number(match[1] || match[2] || match[3])), start: match.index, end: match.index + match[0].length};
  }

  function displayItem(line, warnings) {
    const count = identifyQuantity(line);
    const prices = monetaryTokens(line).filter(price => !price.plain || price.start < count.start || price.end > count.end);
    if (!prices.length || /^\s*(?:レジ(?:番号|No|\s|:)|店番号|取引番号|伝票番号|日時|JAN|tel\b)/iu.test(line)) return null;
    if (prices.some(price => price.signed || price.parenthesized)) {
      warnings.add('display_adjustments');
      return null;
    }
    const prefix = line.slice(0, Math.min(prices[0].start, count.start));
    const plainUnit = /\s+(\d[\d,]*)\s*$/u.exec(prefix);
    const precedingUnit = plainUnit && count.count !== 1 && prices.length === 1 && Number(plainUnit[1].replaceAll(',', '')) * count.count === prices[0].value;
    const name = cleanName(precedingUnit ? prefix.slice(0, plainUnit.index) : prefix);
    if (!name || metaLabel.test(name) || !/\p{L}/u.test(name)) return null;
    const gramItem = per100g.test(line);
    const conditionalItem = conditional.test(line);
    if (gramItem) warnings.add('requires_weight');
    if (conditionalItem) warnings.add('conditional_price');
    const basis = contextFor(line, prices, prices.length - 1).basis;
    const amount = prices.at(-1).value;
    const explicitUnit = /単価|\bunit\s*price\b|@\s*(?:¥|\d)/iu.test(line);
    const firstTimesQuantity = prices.length === 2 && count.count && prices[0].value * count.count === amount;
    const quantityAfterPrice = count.count !== 1 && count.start > prices.at(-1).end && count.start !== Infinity;
    const amountIsLine = prices.length === 1 && !explicitUnit && !quantityAfterPrice || firstTimesQuantity;
    const unitPrice = explicitUnit && prices.length === 1 ? amount : firstTimesQuantity ? prices[0].value
      : amountIsLine && count.count && amount % count.count === 0 ? amount / count.count : null;
    const ambiguous = !amountIsLine && !(explicitUnit && prices.length === 1) || !count.count;
    if (ambiguous) warnings.add('display_ambiguous_amount');
    if (basis === 'exclusive') warnings.add('tax_basis_unknown');
    return {name, quantity: count.count, unitPrice, amount: amountIsLine && !gramItem && !conditionalItem ? amount : null,
      priceMode: gramItem ? 'per100g' : conditionalItem || amountIsLine && unitPrice === null ? 'line' : 'unit',
      qualified: !gramItem && !conditionalItem && !ambiguous && basis !== 'exclusive',
      note: gramItem ? 'requires_weight' : conditionalItem ? 'conditional_price'
        : ambiguous ? 'display_ambiguous_amount' : basis === 'exclusive' ? 'tax_basis_unknown' : undefined};
  }

  function totalPrice(line, label, nextLine) {
    const rest = line.replace(label, '').replace(/^\s*:\s*/u, '').trim();
    const prices = monetaryTokens(rest || nextLine || '');
    if (prices.length !== 1) return null;
    const [price] = prices;
    if (price.signed || price.parenthesized || !rest && (price.start !== 0 || price.end !== nextLine.length)) return null;
    return price.value;
  }

  function parseDisplay(lines, warnings) {
    const items = [];
    const finalValues = new Set();
    const displayedValues = new Set();
    const subtotalValues = new Set();
    const seenRows = new Map();
    let invalidFinal = false;
    for (const [lineIndex, line] of lines.entries()) {
      const nextLine = lines[lineIndex + 1];
      if (finalLabel.test(line)) {
        const value = totalPrice(line, finalLabel, nextLine);
        if (value === null) {
          warnings.add('display_ambiguous_amount');
          invalidFinal = true;
        } else finalValues.add(value);
      } else if (displayTotalLabel.test(line)) {
        const value = totalPrice(line, displayTotalLabel, nextLine);
        if (value !== null) displayedValues.add(value);
        else warnings.add('display_ambiguous_amount');
      } else if (subtotalLabel.test(line)) {
        const value = totalPrice(line, subtotalLabel, nextLine);
        if (value !== null) subtotalValues.add(value);
        else warnings.add('display_ambiguous_amount');
      } else if (voidLabel.test(line) || /\s(?:取消|訂正|返品|返金|キャンセル|void(?:ed)?|cancel(?:led|ed)?)\s*$/iu.test(line)) {
        warnings.add('display_void');
      } else if (adjustLabel.test(line) || discountAmount.test(line)) {
        warnings.add('display_adjustments');
      } else if (!tenderLabel.test(line)) {
        const item = displayItem(line, warnings);
        if (item) {
          const key = line.toLowerCase().replace(/\s+/gu, ' ');
          if (seenRows.has(key)) {
            warnings.add('display_repeated_rows');
            seenRows.get(key).reviewed = false;
            item.reviewed = false;
          } else seenRows.set(key, item);
          items.push(item);
        }
      }
    }
    if (finalValues.size > 1 || displayedValues.size > 1 || subtotalValues.size > 1) warnings.add('display_ambiguous_amount');
    if (warnings.has('display_void')) items.forEach(item => { item.reviewed = false; });
    const final = finalValues.size === 1 && !invalidFinal && !warnings.has('input_limit') ? [...finalValues][0] : null;
    const display = displayedValues.size === 1 ? [...displayedValues][0] : null;
    if (final === null && (display !== null || displayedValues.size || finalValues.size || invalidFinal)) warnings.add('display_total_uncertain');
    return {items, total: final ?? display, totalKind: final !== null ? 'final' : display !== null ? 'display' : null,
      subtotal: subtotalValues.size === 1 ? [...subtotalValues][0] : null};
  }

  function parse(text, kind) {
    const source = String(text ?? '').normalize('NFKC');
    const warnings = new Set();
    if (source.length > maxTextLength) warnings.add('input_limit');
    const trimmed = source.slice(0, maxTextLength);
    const blank = {kind, items: [], total: null, totalKind: null, subtotal: null};
    if (foreignCode.test(trimmed) || [...trimmed.matchAll(/\p{Sc}/gu)].some(([symbol]) => symbol !== '¥')) {
      return {...blank, warnings: [...warnings, 'currency_unsupported']};
    }
    const lines = trimmed.split(/\r?\n/u).map(line => line.trim()).filter(Boolean);
    const values = kind === 'tag' ? {...blank, items: parseTag(lines, warnings)} : {...blank, ...parseDisplay(lines, warnings)};
    if (!values.items.length) warnings.add('no_items');
    return {...values, warnings: [...warnings]};
  }

  function lineAmount(item) {
    const count = quantity(item.quantity);
    if (count === null || item.priceMode === 'per100g') return null;
    if (item.priceMode === 'line') return yen(item.amount);
    const unitPrice = yen(item.unitPrice);
    return unitPrice === null ? null : yen(unitPrice * count);
  }

  function nameKey(name) {
    return String(name ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ')
      .replace(/([\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]) (?=[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}])/gu, '$1');
  }

  function aggregate(items, receipt) {
    const groups = new Map();
    for (const item of items) {
      const key = nameKey(item.name);
      if (!key) continue;
      const current = groups.get(key) || {name: item.name, count: 0, amount: 0, qualified: true,
        reviewed: true, quantityTrusted: true, aliases: new Set()};
      const count = quantity(receipt ? item.qty : item.quantity);
      const amount = receipt ? yen(item.amount) : lineAmount(item);
      current.count = current.count === null || count === null ? null : current.count + count;
      current.amount = current.amount === null || amount === null ? null : yen(current.amount + amount);
      current.qualified &&= receipt || item.qualified === true;
      current.reviewed &&= item.reviewed === true;
      current.quantityTrusted &&= item.reviewed !== false;
      if (receipt && Array.isArray(item.aliases)) item.aliases.map(nameKey).filter(Boolean).forEach(alias => current.aliases.add(alias));
      groups.set(key, current);
    }
    return groups;
  }

  function receiptKeysByName(receiptGroups) {
    const keysByName = new Map();
    for (const [key, group] of receiptGroups) {
      for (const name of [key, ...group.aliases]) {
        if (!keysByName.has(name)) keysByName.set(name, new Set());
        keysByName.get(name).add(key);
      }
    }
    return keysByName;
  }

  function compare(evidence, receipt = {}) {
    const items = Array.isArray(evidence.items) ? evidence.items : [];
    const receiptItems = Array.isArray(receipt.items) ? receipt.items : [];
    const itemAmounts = items.map(lineAmount);
    const estimate = items.length && itemAmounts.every(amount => amount !== null)
      ? yen(itemAmounts.reduce((total, amount) => total + amount, 0)) : null;
    const evidenceTotal = yen(evidence.total);
    const receiptTotal = yen(receipt.total);
    const difference = evidence.totalKind === 'final' && evidenceTotal !== null && receiptTotal !== null ? receiptTotal - evidenceTotal : null;
    const observedDifference = evidenceTotal !== null && receiptTotal !== null ? receiptTotal - evidenceTotal : null;
    const provisionalAmount = evidenceTotal ?? estimate;
    const estimateDifference = estimate !== null && receiptTotal !== null ? receiptTotal - estimate : null;
    const totalStatus = difference !== null ? (difference ? 'difference' : 'match')
      : provisionalAmount !== null ? 'provisional' : 'unavailable';
    const rows = [];
    const evidenceGroups = aggregate(items, false);
    const receiptGroups = aggregate(receiptItems, true);
    const warned = evidence.warnings || [];
    const quantityWarning = evidence.kind === 'display' && warned.some(warning => ['display_void', 'clip_repeat', 'clip_incomplete'].includes(warning));
    const adjustment = evidence.kind === 'display' && warned.includes('display_adjustments');
    const receiptKeys = receiptKeysByName(receiptGroups);
    const claims = new Map();
    for (const [key] of evidenceGroups) {
      for (const candidate of receiptKeys.get(key) || []) claims.set(candidate, (claims.get(candidate) || 0) + 1);
    }
    const matched = new Set();
    for (const [key, item] of evidenceGroups) {
      const candidates = receiptKeys.get(key);
      const receiptKey = candidates?.values().next().value;
      const ambiguous = candidates && (candidates.size > 1 || claims.get(receiptKey) > 1);
      const actual = ambiguous ? null : receiptGroups.get(receiptKey);
      if (actual) matched.add(receiptKey);
      const quantityUncertain = evidence.confirmedQuantities !== true && (!item.quantityTrusted || quantityWarning && !item.reviewed);
      const priceUncertain = quantityUncertain || adjustment && !item.reviewed;
      const quantityDifference = !quantityUncertain && actual && item.count !== null && actual.count !== null ? actual.count - item.count : null;
      const amountDifference = !priceUncertain && actual && item.qualified && item.amount !== null && actual.amount !== null ? actual.amount - item.amount : null;
      const status = ambiguous ? 'unverified' : !actual ? 'unmatched' : quantityDifference || amountDifference ? 'difference'
        : quantityDifference === null || amountDifference === null ? 'unverified' : 'match';
      rows.push({name: item.name, quantity: item.count, receiptQuantity: actual?.count ?? null, amount: item.amount,
        receiptAmount: actual?.amount ?? null, status, quantityDifference, amountDifference});
    }
    for (const [key, actual] of receiptGroups) {
      if (matched.has(key)) continue;
      rows.push({name: actual.name, quantity: null, receiptQuantity: actual.count, amount: null, receiptAmount: actual.amount,
        status: 'unmatched', quantityDifference: null, amountDifference: null});
    }
    return {estimate, evidenceTotal, receiptTotal, difference, observedDifference, estimateDifference, totalStatus, rows, warnings: warned};
  }

  return Object.freeze({parse, lineAmount, compare});
});
