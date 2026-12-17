(function () {
  'use strict';

  const dialog = document.getElementById('evidence-dialog');
  const body = document.getElementById('evidence-body');
  const opener = document.getElementById('open-evidence');
  if (!dialog || !body || !opener) return;

  const core = window.RetailEvidence;
  const locale = () => window.I18n?.locale ?? document.documentElement.lang;
  const tr = (ja, en) => locale() === 'en' ? en : ja;
  const money = value => Number.isInteger(value) ? tr(
    new Intl.NumberFormat('ja-JP').format(value) + '円',
    '¥' + new Intl.NumberFormat('en-US').format(value)
  ) : '—';
  const signed = value => value === 0 ? money(value) : (value < 0 ? '−' : '+') + money(Math.abs(value));
  const amount = input => {
    const value = input.valueAsNumber;
    return Number.isSafeInteger(value) && value >= Number(input.min) && value <= Number(input.max) ? value : null;
  };
  const kinds = {
    tag: ['値札', 'Shelf label'],
    staffed: ['有人レジの客側画面', 'Staffed checkout display'],
    self: ['セルフレジ画面', 'Self-checkout screen']
  };
  const warnings = {
    tax_basis_unknown: ['税込価格を確認してください。', 'Check the tax-inclusive price.'],
    conditional_price: ['会員・まとめ買いなどの適用条件を確認してください。', 'Verify eligibility for membership, multibuy or other offers.'],
    requires_weight: ['量り売りは計量後の商品合計を入力してください。', 'For goods sold by weight, enter the line total after weighing.'],
    missing_item_name: ['商品名を確認して入力してください。', 'Check and enter the item name.'],
    no_items: ['商品明細を読み取れませんでした。写真を撮り直すか、手入力してください。', 'No item lines were found. Retake the photo or enter them manually.'],
    display_adjustments: ['値引き・税などの調整が写っています。商品別の金額もレシートで確認してください。', 'The display includes adjustments. Check item-level prices on the receipt.'],
    display_void: ['取消・訂正が写っています。確定した商品と個数を確認してください。', 'A void or correction is visible. Verify the final items and quantities.'],
    display_repeated_rows: ['同じ商品行が写っています。実際の購入点数を確かめてください。', 'Repeated item lines are visible. Check how many units were purchased.'],
    display_total_uncertain: ['表示合計は途中経過の可能性があります。確定した支払額を確認してください。', 'The displayed total may be a running total. Check the final amount due.'],
    display_ambiguous_amount: ['単価・商品合計・支払額の区別を確認してください。', 'Check which amounts are unit prices, line totals and the final amount due.'],
    currency_unsupported: ['デモは日本円に対応しています。', 'This demo supports Japanese yen.'],
    input_limit: ['文字数の上限に達したため、残りの文字を省略しました。', 'Text beyond the character limit was omitted.'],
    clip_incomplete: ['動画から複数の場面を抜き出しました。見逃した行があれば追加してください。', 'The app sampled several frames. Add any item lines it missed.'],
    clip_repeat: ['複数の場面に写った同じ行を一つにまとめました。個数を確認してください。', 'Repeated lines across frames were combined. Check the quantities.']
  };

  const empty = () => ({text: '', items: [], total: null, final: false, warnings: [], busy: false, message: null});
  const drafts = {tag: empty(), staffed: empty(), self: empty()};
  let kind = 'tag';
  let request;
  let comparison;
  let updateResult = () => {};

  function el(type, className, content) {
    const element = document.createElement(type);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function button(label, action, primary = false) {
    const element = el('button', 'btn ' + (primary ? 'btn-primary' : 'btn-secondary'), label);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  }

  function section(title) {
    const element = el('section', 'evidence-panel');
    element.append(el('h3', '', title));
    return element;
  }

  function field(label, input, className = '') {
    const element = el('label', 'evidence-field ' + className);
    element.append(el('span', '', label), input);
    return element;
  }

  function numeric(value, min, max) {
    const input = el('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = value ?? '';
    return input;
  }

  function labeledCheck(text, checked, handler) {
    const label = el('label', 'evidence-check');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => handler(input.checked));
    label.append(input, el('span', '', text));
    return label;
  }

  function shopSample() {
    if (kind === 'tag') return tr(
      ['皿', '税込 330円'].join('\n'),
      ['Plate', 'Tax included ¥330'].join('\n')
    );
    return tr(
      ['皿 × 2 660円', 'ヨーグルト × 2 320円', '小計 980円', 'クーポン -50円', 'お支払い金額 930円'].join('\n'),
      ['Plate × 2 ¥660', 'Yogurt × 2 ¥320', 'Subtotal ¥980', 'Coupon -¥50', 'Amount due ¥930'].join('\n')
    );
  }

  function parseTexts(texts, clip, appendTag = false, confirmedSample = false) {
    const draft = drafts[kind];
    const parsed = texts.map(text => core.parse(text, kind === 'tag' ? 'tag' : 'display'));
    const warnings = new Set(parsed.flatMap(result => result.warnings));
    if (clip) {
      const byLine = new Map();
      for (const result of parsed) {
        for (const item of result.items) {
          const name = item.name.normalize('NFKC').replace(/\s+/gu, '').toLowerCase();
          const key = item.unitPrice !== null ? [name, item.unitPrice].join('|') : [name, item.amount, item.quantity].join('|');
          if (byLine.has(key)) warnings.add('clip_repeat');
          byLine.set(key, {...item, qualified: false, reviewed: false});
        }
      }
      draft.items = [...byLine.values()];
      warnings.add('clip_incomplete');
    } else {
      draft.items = appendTag ? [...draft.items, ...parsed[0].items] : parsed[0].items;
    }
    const observed = [...parsed].reverse().find(result => result.total !== null);
    const final = [...parsed].reverse().find(result => result.totalKind === 'final');
    draft.total = (final || observed)?.total ?? null;
    draft.final = confirmedSample && final?.total !== undefined;
    if (draft.items.length) warnings.delete('no_items');
    draft.warnings = [...warnings];
    draft.text = texts.join('\n\n');
    draft.message = null;
  }

  function stop() {
    if (request) {
      request.controller.abort();
      request.draft.busy = false;
      request = null;
    }
  }

  async function recognize(media, {clip = false, sample = false} = {}) {
    stop();
    const draft = drafts[kind];
    const controller = new AbortController();
    const current = {controller, draft};
    request = current;
    draft.busy = true;
    draft.message = [tr('文字認識を準備しています…', 'Preparing text recognition…'), ''];
    render();
    try {
      const options = {
        language: locale(),
        signal: controller.signal,
        onProgress({phase, progress, frame, frames}) {
          if (request !== current) return;
          const percentage = Math.round(progress * 100) + '%';
          const title = phase === 'loading' ? tr('文字認識を準備中', 'Loading text recognition')
            : tr('画像を読み取り中', 'Reading text');
          const step = frame && frames ? ' ' + frame + '/' + frames : '';
          draft.message = [title + step + ' ' + percentage, ''];
          setMessage(draft);
        }
      };
      const result = clip
        ? await window.MobileOCR.readClip(media, options)
        : [await window.MobileOCR.readImage(media, options)];
      if (request !== current) return;
      const texts = result.filter(text => text.trim());
      if (texts.length) {
        if (sample) window.CheckoutEvidenceLoadSample?.();
        parseTexts(texts, clip, kind === 'tag' && !sample);
        draft.message = [tr(
          '読み取りが完了しました。商品名・個数・金額を確認してください。',
          'Scan complete. Review the item names, quantities and prices.'
        ), ''];
      } else {
        draft.message = [tr('文字を認識できませんでした。明るい場所で撮り直すか、文字を貼り付けてください。', 'No text was recognized. Retake it in better light or paste the text.'), 'warning'];
      }
    } catch (error) {
      if (request !== current) return;
      draft.message = [tr('読み取りに失敗しました。', 'Recognition failed.') + ' ' + (error?.message || tr('文字を貼り付けて続けられます。', 'Paste text to continue.')), 'warning'];
    } finally {
      if (request === current) {
        request = null;
        draft.busy = false;
        render();
      }
    }
  }

  function setMessage(draft) {
    const status = body.querySelector('.evidence-live');
    if (!status) return;
    status.textContent = draft.message?.[0] ?? '';
    status.className = 'notice evidence-live ' + (draft.message?.[1] ?? '');
  }

  function sampleImage() {
    const lines = shopSample().split('\n');
    const canvas = el('canvas');
    canvas.width = 940;
    canvas.height = 50 + lines.length * 75;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#171717';
    context.font = '48px sans-serif';
    lines.forEach((line, index) => context.fillText(line, 35, 70 + index * 75));
    recognize(canvas, {sample: true});
  }

  function loadSample() {
    stop();
    window.CheckoutEvidenceLoadSample?.();
    parseTexts([shopSample()], false, false, true);
  }

  function fileButton(label, accept, camera, clip = false) {
    const input = el('input', 'evidence-file');
    input.type = 'file';
    input.accept = accept;
    if (camera) input.setAttribute('capture', 'environment');
    input.hidden = true;
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (file) recognize(file, {clip});
    });
    const trigger = button(label, () => input.click());
    trigger.disabled = drafts[kind].busy;
    const container = el('span', 'evidence-file-action');
    container.append(trigger, input);
    return container;
  }

  function renderCapture(draft) {
    const panel = section(tr('写真・動画から読み取る', 'Read from a photo or video'));
    panel.append(el('p', 'evidence-help', tr(
      '店舗の撮影ルールに従い、店員・他のお客様・決済情報が写らないようにしてください。写真・動画はブラウザ内で処理します。',
      'Follow the store’s photo policy. Keep staff, other shoppers and payment details out of frame. Media is processed in your browser.'
    )));
    const actions = el('div', 'evidence-actions');
    actions.append(
      fileButton(tr('写真を撮る', 'Take a photo'), 'image/*', true),
      fileButton(tr('写真を選ぶ', 'Choose a photo'), 'image/*', false)
    );
    if (kind !== 'tag') {
      actions.append(
        fileButton(tr('動画を撮る', 'Record a clip'), 'video/*', true, true),
        fileButton(tr('動画を選ぶ', 'Choose a clip'), 'video/*', false, true)
      );
      panel.append(el('p', 'evidence-help', tr(
        '行が流れる画面は、15秒以内の動画から複数の場面を読み取れます。',
        'For a scrolling screen, use a clip up to 15 seconds long. The app reads several frames.'
      )));
    }
    const sample = button(tr('サンプルを入力', 'Use a sample'), () => {
      loadSample();
      render();
    });
    const scan = button(tr('サンプル画像をOCR', 'Scan a sample image'), sampleImage);
    sample.disabled = draft.busy;
    scan.disabled = draft.busy;
    actions.append(sample, scan);
    if (draft.busy) actions.append(button(tr('処理を中止', 'Cancel scan'), () => {
      stop();
      draft.message = null;
      render();
    }));
    const live = el('div', 'notice evidence-live');
    live.setAttribute('role', 'status');
    panel.append(actions, live);
    return panel;
  }

  function renderText(draft) {
    const details = el('details', 'evidence-text');
    details.open = Boolean(draft.text) && !draft.items.length;
    details.append(el('summary', '', tr('読み取った文字・テキスト入力', 'Recognized text and manual paste')));
    const text = el('textarea');
    text.rows = 4;
    text.maxLength = 12000;
    text.value = draft.text;
    text.placeholder = tr('商品名と金額を行ごとに入力', 'Enter an item name and price on each line');
    text.addEventListener('input', () => { draft.text = text.value; });
    const parse = button(tr('文字から読み取り', 'Read from text'), () => {
      parseTexts([text.value], false);
      render();
    });
    parse.disabled = draft.busy;
    details.append(field(tr('読み取り文字', 'Text to read'), text), parse);
    return details;
  }

  function renderRow(item, draft, index) {
    const row = el('article', 'evidence-row');
    const name = el('input');
    name.type = 'text';
    name.maxLength = 120;
    name.value = item.name ?? '';
    name.addEventListener('input', () => {
      item.name = name.value;
      updateResult();
    });
    const count = numeric(item.quantity, 1, 9999);
    count.setAttribute('aria-label', tr('購入個数', 'Quantity') + ' ' + (index + 1));
    const step = delta => {
      count.value = Math.min(9999, Math.max(1, (item.quantity ?? 1) + delta));
      count.dispatchEvent(new Event('input'));
    };
    count.addEventListener('input', () => {
      item.quantity = amount(count);
      updateResult();
    });
    const down = button('−', () => step(-1));
    down.setAttribute('aria-label', tr('個数を減らす', 'Decrease quantity') + ' ' + (index + 1));
    const up = button('+', () => step(1));
    up.setAttribute('aria-label', tr('個数を増やす', 'Increase quantity') + ' ' + (index + 1));
    const counter = el('div', 'evidence-counter');
    counter.append(down, count, up);
    const quantity = el('div', 'evidence-field');
    quantity.append(el('span', '', tr('個数', 'Quantity')), counter);

    const basis = el('select');
    for (const [value, ja, en] of [
      ['unit', '単価', 'Unit price'], ['line', '商品行の合計', 'Line total'], ['per100g', '100gあたり', 'Per 100 g']
    ]) {
      const option = el('option', '', tr(ja, en));
      option.value = value;
      basis.append(option);
    }
    basis.value = item.priceMode;
    const price = numeric(item.priceMode === 'line' ? item.amount : item.unitPrice, 0, 999999999);
    basis.addEventListener('change', () => {
      item.priceMode = basis.value;
      price.value = (item.priceMode === 'line' ? item.amount : item.unitPrice) ?? '';
      updateResult();
    });
    price.addEventListener('input', () => {
      if (item.priceMode === 'line') item.amount = amount(price);
      else item.unitPrice = amount(price);
      updateResult();
    });
    const remove = button(tr('削除', 'Remove'), () => {
      draft.items.splice(index, 1);
      render();
    });
    remove.setAttribute('aria-label', tr('商品行を削除', 'Remove item line') + ' ' + (index + 1));
    row.append(field(tr('商品名', 'Item name'), name, 'evidence-name'), quantity,
      field(tr('金額の種類', 'Price type'), basis), field(tr('金額（円）', 'Price (JPY)'), price));
    const footer = el('div', 'evidence-row-footer');
    footer.append(labeledCheck(tr('個数・税込額・適用条件を確認済み', 'Quantity, tax-inclusive price and offer eligibility verified'), item.qualified && item.reviewed !== false, checked => {
      item.qualified = checked;
      item.reviewed = checked;
      updateResult();
    }), remove);
    row.append(footer);
    return row;
  }

  function renderEdits(draft) {
    const panel = section(tr('商品と個数を調整する', 'Review items and quantities'));
    if (kind === 'tag') {
      panel.append(el('p', 'evidence-help', tr(
        '値札は1商品ずつ撮影すると読み取りやすくなります。写真を追加すると商品行が増えます。',
        'Photograph one shelf label at a time. Each new photo adds an item line.'
      )));
    }
    draft.items.forEach((item, index) => panel.append(renderRow(item, draft, index)));
    panel.append(button(tr('商品行を追加', 'Add an item line'), () => {
      draft.items.push({name: '', quantity: 1, unitPrice: null, amount: null, priceMode: 'unit', qualified: false, reviewed: false});
      render();
      body.querySelector('.evidence-row:last-of-type input')?.focus();
    }));
    if (kind !== 'tag') {
      const grid = el('div', 'evidence-total-entry');
      const total = numeric(draft.total, 0, 999999999);
      total.addEventListener('input', () => {
        draft.total = amount(total);
        updateResult();
      });
      grid.append(field(tr('画面の合計（円）', 'Displayed total (JPY)'), total),
        labeledCheck(tr('支払い直前の確定額を確認済み', 'Verified as the final amount due'), draft.final, checked => {
          draft.final = checked;
          updateResult();
        }));
      panel.append(grid);
    }
    if (draft.warnings.length) {
      const notes = el('ul', 'evidence-notes notice warning');
      for (const warning of draft.warnings) {
        if (warnings[warning]) notes.append(el('li', '', tr(...warnings[warning])));
      }
      if (notes.children.length) panel.append(notes);
    }
    return panel;
  }

  const statuses = {
    match: ['一致', 'Match'],
    difference: ['差あり・要確認', 'Difference to check'],
    unmatched: ['対応する商品名を要確認', 'Check for a corresponding item'],
    unverified: ['未確認', 'Unverified']
  };

  function renderComparison(target, draft, announce = false) {
    const receipt = window.CheckoutEvidenceContext?.() || {};
    const display = kind !== 'tag';
    const evidence = {
      kind: display ? 'display' : 'tag',
      items: draft.items,
      total: draft.total,
      totalKind: display && draft.total !== null ? (draft.final ? 'final' : 'display') : null,
      warnings: draft.warnings,
      confirmedQuantities: draft.items.length > 0 && draft.items.every(item => item.reviewed === true)
    };
    comparison = core.compare(evidence, receipt);
    const {estimate, evidenceTotal, receiptTotal, difference, observedDifference, estimateDifference, totalStatus, rows} = comparison;
    const hasEvidence = draft.items.length || draft.total !== null;
    const status = el('div', 'status-banner');
    if (!hasEvidence) {
      status.textContent = tr('値札・画面の明細を入力すると、選択中のレシートと照合できます。', 'Enter a shelf label or display reading to compare it with the selected receipt.');
    } else if (receiptTotal == null) {
      status.textContent = tr('照合するレシートを選ぶか、取り込んでください。', 'Select or import a receipt to compare.');
      status.dataset.tone = 'unknown';
    } else if (totalStatus === 'match') {
      status.textContent = tr('画面の確定額とレシート合計が一致しています。', 'The final screen total matches the receipt.');
      status.dataset.tone = 'matched';
    } else if (totalStatus === 'difference') {
      const delta = signed(difference);
      status.textContent = tr('画面の確定額に対するレシートとの差 ' + delta, 'Receipt vs. final screen total ' + delta);
      status.dataset.tone = 'difference';
    } else if (totalStatus === 'provisional') {
      const delta = observedDifference ?? estimateDifference;
      status.textContent = tr('暫定比較。税込・値引き・購入範囲を確認してください。', 'Provisional comparison. Check tax, discounts and which items were captured.');
      if (delta !== null) status.textContent += ' ' + tr('レシートとの差 ', 'Receipt difference ') + signed(delta);
      status.dataset.tone = 'unknown';
    } else {
      status.textContent = tr('金額を確定できませんでした。商品行ごとの表示を確認してください。', 'The amount is unconfirmed. Review the item lines.');
      status.dataset.tone = 'unknown';
    }

    const summary = el('dl', 'evidence-sums');
    for (const [label, value] of [
      [tr('入力明細の小計', 'Entered item subtotal'), estimate],
      [tr('画面の合計', 'Displayed total'), evidenceTotal],
      [tr('レシート合計', 'Receipt total'), receiptTotal]
    ]) {
      if (value == null) continue;
      const pair = el('div');
      pair.append(el('dt', '', label), el('dd', '', money(value)));
      summary.append(pair);
    }
    target.replaceChildren(status, summary);
    if (receipt.store) target.append(el('p', 'evidence-help', tr('照合先　', 'Receipt from ') + receipt.store));
    if (kind === 'tag' && hasEvidence) {
      target.append(el('p', 'evidence-help', tr(
        '値札を確認した商品とレシートの明細を見比べてください。レシートには、まだ値札を入力していない商品も表示されます。',
        'Compare each captured shelf label with its receipt line. The receipt may include items whose shelf labels you have yet to enter.'
      )));
    }
    if (hasEvidence && rows.length) {
      const list = el('ul', 'evidence-results');
      for (const item of rows) {
        const row = el('li', 'evidence-result');
        row.dataset.status = item.status;
        const itemTotal = (quantity, value) => quantity === null ? '—' : tr(quantity + '点', quantity + ' units') + ' / ' + money(value);
        const measured = itemTotal(item.quantity, item.amount);
        const recorded = itemTotal(item.receiptQuantity, item.receiptAmount);
        row.append(el('strong', '', item.name), el('span', 'evidence-pill', tr(...statuses[item.status])),
          el('span', 'evidence-help', tr('入力　', 'Entered ') + measured),
          el('span', 'evidence-help', tr('レシート　', 'Receipt ') + recorded));
        list.append(row);
      }
      target.append(list);
    }

    if (announce) {
      const result = comparison;
      window.dispatchEvent(new CustomEvent('checkout:evidence-compared', {
        detail: {kind, receiptId: receipt.id, totalStatus, difference, observedDifference, estimateDifference, comparison: result}
      }));
    }
  }

  function render() {
    if (!core) return;
    const draft = drafts[kind];
    const tabs = el('div', 'input-tabs evidence-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', tr('撮影対象', 'Evidence source'));
    for (const [value, labels] of Object.entries(kinds)) {
      const tab = button(tr(...labels), () => {
        if (kind === value) return;
        stop();
        kind = value;
        render();
        tabsFocus();
      });
      tab.setAttribute('aria-pressed', String(kind === value));
      tabs.append(tab);
    }
    const summary = section(tr('レシートと照合', 'Compare with the receipt'));
    const result = el('div', 'evidence-comparison');
    const compare = button(tr('照合結果を確認', 'Check comparison'), () => {
      renderComparison(result, draft, true);
      result.focus();
    }, true);
    result.tabIndex = -1;
    summary.append(compare, result);

    body.replaceChildren(tabs, renderCapture(draft), renderText(draft), renderEdits(draft), summary);
    setMessage(draft);
    updateResult = () => renderComparison(result, draft);
    updateResult();
  }

  function tabsFocus() {
    body.querySelector('.evidence-tabs [aria-pressed="true"]')?.focus();
  }

  function open(source, sample = false) {
    const normalized = source === 'display' ? 'staffed' : source;
    if (Object.hasOwn(kinds, normalized)) {
      stop();
      kind = normalized;
    }
    if (sample) loadSample();
    render();
    if (!dialog.open) dialog.showModal();
    tabsFocus();
  }

  function openReading(source, text) {
    if (!Object.hasOwn(kinds, source) || typeof text !== 'string' || !text.trim()) return;
    stop();
    kind = source;
    parseTexts([text], false);
    open(source);
  }

  opener.addEventListener('click', () => open());
  dialog.addEventListener('close', stop);
  document.getElementById('language')?.addEventListener('change', () => {
    if (dialog.open) render();
  });
  window.CheckoutEvidence = Object.freeze({open, openReading, get comparison() { return comparison; }});
})();
