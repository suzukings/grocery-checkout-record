(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const options = window.Scenarios;
  const i18n = window.I18n;
  const t = (ja, en) => i18n.t(ja, en);
  const numberFormats = {ja: new Intl.NumberFormat('ja-JP'), en: new Intl.NumberFormat('en-US')};
  const formatted = value => numberFormats[i18n.locale].format(value);
  const money = amount => Number.isSafeInteger(amount)
    ? t(`${formatted(amount)}円`, `${amount < 0 ? '−' : ''}¥${formatted(Math.abs(amount))}`) : t('未確認', 'Unverified');
  const copy = value => JSON.parse(JSON.stringify(value));
  const storageKey = 'shopping-record:v1';
  const blankBudget = {monthLimit: null, monthSpent: null, yearLimit: null, yearSpent: null, foodAmount: null};
  const state = readRecord();
  let current;
  let editing;
  let photoUrl;
  let imageVersion = 0;
  let persistent = true;
  let importNotice = null;
  let editNotice = null;

  const lanes = [
    ['方式未確認', '方式未確認', 'Checkout type unverified'],
    ['有人レジ', '有人レジ', 'Staffed checkout'],
    ['セミセルフレジ', 'セミセルフレジ', 'Semi-self checkout'],
    ['フルセルフレジ', 'フルセルフレジ', 'Self-checkout'],
    ['スマホ・レジカート', 'スマホ・レジカート', 'Phone or cart checkout'],
  ];

  function laneLabel(lane, english) {
    if (english) return t(lane, english);
    const entry = lanes.find(([value]) => value === lane);
    return entry ? t(entry[1], entry[2]) : lane;
  }

  function sampleText(value, sample = current.sample, english = current.english) {
    if (!sample || i18n.locale !== 'en' || !value) return value;
    return (english && Object.prototype.hasOwnProperty.call(english, value) ? english[value] : window.scenarioEnglish(value)) || value;
  }

  function storeLabel(value, sample, english) {
    if (value === '店舗名未確認') return t('店舗名未確認', 'Store name unverified');
    return sample && english ? t(value, english) : sampleText(value, sample, null);
  }

  function countItems(count) {
    return t(`${formatted(count)}点`, `${formatted(count)} ${count === 1 ? 'item' : 'items'}`);
  }

  function translation(element, ja, en) {
    element.dataset.dynamicJa = ja;
    element.dataset.dynamicEn = en;
    element.textContent = t(ja, en);
    return element;
  }

  function readRecord() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (stored && Array.isArray(stored.records)) return {records: stored.records, budget: stored.budget || copy(blankBudget)};
    } catch (_) {
      // Still allow the audit if storage is blocked or the saved data is unreadable.
    }
    return {records: [], budget: copy(blankBudget)};
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      persistent = true;
    } catch (_) {
      persistent = false;
    }
  }

  function node(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined && value !== null) element.textContent = value;
    return element;
  }

  function pair(container, className, label, value) {
    const line = node('div', className);
    line.append(node('span', '', label), node('strong', '', value));
    container.append(line);
    return line;
  }

  function positiveField(input) {
    const value = input.valueAsNumber;
    return Number.isSafeInteger(value) && value >= 0 && value <= 999999999 ? value : null;
  }

  function showValue(input, value) {
    input.value = value ?? '';
  }

  function localDate() {
    const date = new Date();
    const pad = number => String(number).padStart(2, '0');
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  }

  function receiptKey(text) {
    let hash = 2166136261;
    const compact = text.normalize('NFKC').replace(/\s/g, '');
    for (const character of compact) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    return 'import-' + (hash >>> 0).toString(16) + '-' + compact.length;
  }

  function currentRecords() {
    return state.records.filter(record => record.sample === current.sample);
  }

  function activeRecord() {
    return state.records.find(record => record.id === current.id);
  }

  function select(id) {
    const fixture = options.find(option => option.id === id);
    activateSample(fixture);
  }

  function activateSample(fixture, simulated = false) {
    current = {...copy(fixture), sample: true, confirmed: true, date: localDate(), physical: {}, warnings: []};
    current.simulated = simulated;
    const tender = fixture.auditInput.tender;
    current.voucherConfirmed = simulated ? fixture.voucherConfirmed ?? tender.voucherActualApplied ?? null : tender.voucherApplied;
    byId('payment-details').open = simulated || fixture.id === 'cash-handoff' || fixture.id.startsWith('voucher');
    byId('offer-details').open = fixture.id === 'coupon-missing';
    byId('basket-details').open = false;
    byId('budget-details').open = false;
    byId('offer-form').reset();
    syncInputs();
    render();
  }

  function syncInputs() {
    const tender = current.auditInput.tender;
    showValue(byId('cash-actual'), tender.cashActual);
    showValue(byId('change-actual'), tender.changeActual);
    showValue(byId('voucher-face'), tender.voucherFace);
    showValue(byId('voucher-confirmed'), current.voucherConfirmed);
    byId('voucher-policy').value = tender.voucherPolicy || 'unknown';
    const budget = current.auditInput.budget;
    showValue(byId('month-limit'), budget.monthLimit);
    showValue(byId('month-spent'), budget.monthSpent);
    showValue(byId('year-limit'), budget.yearLimit);
    showValue(byId('year-spent'), budget.yearSpent);
    renderPhysicalInputs();
  }

  function budgetWithRecords() {
    const budget = current.auditInput.budget;
    const records = currentRecords().filter(record => record.id !== current.id);
    const extra = prefix => records.filter(record => record.date.startsWith(prefix)).reduce((total, record) => total + (record.foodAmount ?? 0), 0);
    const saved = activeRecord();
    const confirmedFood = saved ? saved.foodAmount : budget.foodAmount;
    return {
      ...budget,
      monthSpent: budget.monthSpent === null ? null : budget.monthSpent + extra(current.date.slice(0, 7)),
      yearSpent: budget.yearSpent === null ? null : budget.yearSpent + extra(current.date.slice(0, 4)),
      foodAmount: confirmedFood,
    };
  }

  function compute() {
    return window.Checkout.audit({...current.auditInput, budget: budgetWithRecords()});
  }

  function statusLine(container, title, note, value, tone) {
    const line = node('div', 'check-row');
    if (tone) line.dataset.tone = tone;
    const content = node('div', 'check-copy');
    content.append(node('strong', 'check-title', title));
    if (note) content.append(node('p', 'check-note', note));
    line.append(content);
    if (value) line.append(node('span', 'check-amount', value));
    container.append(line);
  }

  function metric(container, label, value, note) {
    const box = node('div', 'metric');
    box.append(node('span', 'metric-label', label), node('strong', 'metric-value', value), node('span', 'metric-note', note));
    container.append(box);
  }

  function quantityDiffs() {
    return current.items.flatMap((item, index) => {
      const actual = current.physical[index];
      return actual === undefined || actual === null || actual === item.qty ? [] : [{item, actual}];
    });
  }

  function receiptItemDelta() {
    if (!current.items.length || current.auditInput.subtotal === null || current.items.some(item => item.amount === null)) return null;
    return current.items.reduce((sum, item) => sum + item.amount, 0) - current.auditInput.subtotal;
  }

  function canExportReceipt(result, itemDelta) {
    return current.confirmed && result.receiptDelta === 0 && itemDelta === 0
      && current.items.every(({name, qty, amount}) => typeof name === 'string' && name.trim()
        && Number.isSafeInteger(qty) && qty > 0 && Number.isSafeInteger(amount) && amount >= 0);
  }

  function voucherDiff() {
    const printed = current.auditInput.tender.voucherApplied;
    return current.voucherConfirmed === null || printed === null ? null : printed - current.voucherConfirmed;
  }

  function differenceLabel(delta) {
    return (delta < 0 ? '−' : '+') + money(Math.abs(delta));
  }

  function displayedDifference(delta) {
    return t('差 ', 'Difference ') + differenceLabel(delta);
  }

  function changeCountSummary(counts) {
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .sort(([left], [right]) => Number(right) - Number(left))
      .map(([denomination, count]) => money(Number(denomination)) + ' × ' + formatted(count))
      .join(t(' ／ ', ' / '));
  }

  function render({receipt = true} = {}) {
    const result = compute();
    const input = current.auditInput;
    const recorded = activeRecord();
    const quantities = quantityDiffs();
    const itemDelta = receiptItemDelta();
    const exportButton = byId('open-export');
    if (exportButton) {
      const available = canExportReceipt(result, itemDelta);
      exportButton.disabled = !available;
      byId('export-availability').hidden = available;
    }
    const voucherDelta = voucherDiff();
    const issue = Number.isSafeInteger(result.receiptDelta) && result.receiptDelta !== 0
      || Number.isSafeInteger(itemDelta) && itemDelta !== 0 || (voucherDelta ?? 0) !== 0
      || result.paymentStatus === 'difference' || result.expected.some(offer => offer.status === 'difference') || quantities.length > 0;
    const pending = !current.confirmed || result.receiptDelta === null || result.paymentStatus === 'unknown'
      || result.expected.some(offer => offer.status === 'unknown');
    for (const button of byId('scenarios').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.case === current.id));
    }
    byId('scenario-kind').textContent = current.sample
      ? t(current.lane + (current.simulated ? 'のシミュレーション' : 'のサンプル'), laneLabel(current.lane, current.laneEn) + (current.simulated ? ' simulation' : ' sample'))
      : t('取り込んだレシート', 'Imported receipt');
    byId('scenario-description').textContent = current.sample ? t(current.description, current.descriptionEn || sampleText(current.description))
      : t('取り込んだ値引き・支払いを検算し、必要なら実際の受け渡しと照合します。', 'Check the imported discounts and payments, and compare them with what you handed over and received.');
    const count = currentRecords().length;
    byId('record-count').textContent = current.sample
      ? t(`サンプルの記録 ${formatted(count)}件`, `${formatted(count)} sample ${count === 1 ? 'record' : 'records'}`)
      : t(`買い物の記録 ${formatted(count)}件`, `${formatted(count)} purchase ${count === 1 ? 'record' : 'records'}`);
    const metrics = byId('metrics');
    metrics.replaceChildren();
    metric(metrics, t('レシートの合計', 'Receipt total'), money(input.printedTotal), t('支払うべき金額', 'Amount due'));
    metric(metrics, t('値引き合計', 'Total discounts'), money(result.receiptDelta === null && !result.discounts.length ? null : result.discountTotal), t('読み取った値引き', 'Discounts on the receipt'));
    metric(metrics, t('計算したお釣り', 'Expected change'), money(result.calculatedChange), t('支払い内訳から計算', 'Calculated from the payment details'));

    const banner = byId('summary-status');
    banner.dataset.tone = issue ? 'warning' : (pending ? 'muted' : 'success');
    banner.textContent = issue ? t('差があります。該当の項目を確認してください。', 'A discrepancy was found. Check the highlighted details.')
      : pending ? t('確認できていない項目があります。', 'Some details still need to be verified.')
        : t('確認した範囲では、金額が一致しています。', 'The amounts checked so far match.');
    let next = byId('audit-next');
    if (!next) {
      next = node('div','rd-next');
      next.id='audit-next';
      banner.after(next);
    }
    next.replaceChildren();
    if(!recorded && (issue || pending)) {
      const wrongOffer = result.expected.find(offer=>offer.status==='difference');
      const editingNeeded = !current.confirmed || !!itemDelta || result.receiptDelta!==0;
      const title=editingNeeded ? t('元の明細で単価・数量・値引き・合計を確認','Compare each item, discount and total with the original')
        : quantities.length ? t('手元の個数を確認','Count the items in your bag')
        : wrongOffer ? t('対象商品と値引き条件を確認','Verify discount eligibility')
        : voucherDelta ? t('商品券の額面と充当額を照合','Check the applied voucher amount')
        : t('現金と受け取ったお釣りを確認','Recount cash and change');
      const action = node('button','btn btn-secondary',title);
      action.type='button';
      action.addEventListener('click',()=>{
        if(editingNeeded) return byId('edit-button').click();
        const dest = byId(quantities.length?'receipt':wrongOffer?'offer-details':'payment-details');
        if(dest.tagName==='DETAILS')dest.open=true;
        dest.scrollIntoView({block:'center'});
        if(!wrongOffer&&!quantities.length)byId(voucherDelta?'voucher-confirmed':result.cashTenderDelta?'cash-actual':'change-actual').focus({preventScroll:true});
      });
      next.append(node('strong','',t('次の確認','Next step')), action);
      if(issue)next.append(node('small','help',t('原本と手元の品物を見直し、差が残れば該当の明細を店員に提示してください。','Compare the original with your items. Show the cashier the affected line if the difference remains.')));
    }
    if(current.lastRevision) {
      const old=current.lastRevision;
      next.append(node('small','help',t('訂正前の合計 ','Previous total ')+money(old.total)+' → '+money(input.printedTotal)+t('　値引き ',' · Discount ')+money(old.discount)+' → '+money(result.discountTotal)));
    }
    const checks = byId('checks');
    checks.replaceChildren();
    statusLine(checks, t('レシートの計算', 'Receipt calculation'), result.receiptDelta === null
      ? t('小計、値引き、外税、合計を確認してください。', 'Check the subtotal, discounts, tax added and total.')
      : t('小計 − 値引き ＋ 外税 ＝ ', 'Subtotal − discounts + tax added = ') + money(result.calculatedTotal),
    result.receiptDelta === null ? t('未確認', 'Unverified') : (result.receiptDelta ? displayedDifference(result.receiptDelta) : t('一致', 'Matches')), result.receiptDelta ? 'warning' : '');
    if (itemDelta) statusLine(checks, t('品目の合計と小計', 'Item total and subtotal'), t('読み取った品目の合計と印字小計に差があります。', 'The item amounts differ from the printed subtotal.'), differenceLabel(itemDelta), 'warning');
    for (const offer of result.expected) {
      const label = offer.status === 'matched' ? t('適用を確認', 'Applied as expected')
        : offer.status === 'difference' ? displayedDifference(offer.delta) : t('条件・適用は未確認', 'Eligibility or application unverified');
      statusLine(checks, sampleText(offer.label, current.sample && !offer.custom),
        t(`予定 ${money(offer.amount)} ／ 明細で確認 ${money(offer.appliedAmount)}`, `Expected ${money(offer.amount)} / confirmed on receipt ${money(offer.appliedAmount)}`), label, offer.status === 'difference' ? 'warning' : '');
    }
    for (const {item, actual} of quantities) {
      const name = sampleText(item.name);
      statusLine(checks, t(name + 'の数量', name + ' quantity'), t(`レシート ${countItems(item.qty)} ／ 実際 ${countItems(actual)}`, `On receipt ${countItems(item.qty)} / actual ${countItems(actual)}`), t('差あり', 'Mismatch'), 'warning');
    }
    if (input.tender.voucherFace !== 0 || input.tender.voucherApplied !== 0) {
      statusLine(checks, t('商品券', 'Gift voucher'), t(`額面 ${money(input.tender.voucherFace)} ／ 印字の充当額 ${money(input.tender.voucherApplied)}`, `Face value ${money(input.tender.voucherFace)} / applied on receipt ${money(input.tender.voucherApplied)}`),
        voucherDelta ? displayedDifference(voucherDelta) : (voucherDelta === 0 ? t('充当額一致', 'Applied amount matches') : t('充当額の実績未確認', 'Amount used unverified')), voucherDelta ? 'warning' : '');
    }
    if (result.cashTenderDelta) statusLine(checks, t('現金のお預かり', 'Cash tendered'), t(`印字 ${money(input.tender.cashPrinted)} ／ 渡した額 ${money(input.tender.cashActual)}`, `Printed ${money(input.tender.cashPrinted)} / handed over ${money(input.tender.cashActual)}`), displayedDifference(result.cashTenderDelta), 'warning');
    if (result.printedChangeDelta) statusLine(checks, t('印字のお釣り', 'Printed change'), t(`レシート記載 ${money(input.tender.changePrinted)}。印字上の支払いと比較。`, `Printed change ${money(input.tender.changePrinted)}, checked against the printed payment details.`), displayedDifference(result.printedChangeDelta), 'warning');
    if (result.unpaidAmount > 0) statusLine(checks, t('支払額', 'Amount paid'), t('確認した現金と商品券等の合計がレシートの金額に届いていません。', 'The confirmed payment amounts fall short of the receipt total.'), t('不足 ', 'Short by ') + money(result.unpaidAmount), 'warning');
    const received = input.tender.changeActual;
    if (received !== null) {
      const printed = input.tender.changePrinted;
      const delta = result.receiptHandoffDelta;
      const breakdown = current.changeCounts ? changeCountSummary(current.changeCounts) : '';
      statusLine(checks, t('実際のお釣りとレシートの照合', 'Counted change vs. receipt'),
        t(`レシート ${money(printed)} ／ 受取 ${money(received)}`, `Printed ${money(printed)} / received ${money(received)}`)
          + (breakdown ? t('。内訳 ', '. Breakdown: ') + breakdown : ''),
        delta === null ? t('印字額を確認', 'Check printed amount')
          : delta < 0 ? t(`${money(-delta)}不足`, `Short by ${money(-delta)}`)
            : delta > 0 ? t(`${money(delta)}多い`, `${money(delta)} over`)
              : t('一致', 'Matches'), delta ? 'warning' : '');
    }
    if (received === null || result.handoffDelta !== result.receiptHandoffDelta) {
      statusLine(checks, t('支払いから計算したお釣り', 'Change calculated from payment'), t(`計算上 ${money(result.calculatedChange)} ／ 受取 ${money(received)}`, `Expected ${money(result.calculatedChange)} / received ${money(received)}`),
        result.handoffDelta === null ? t('受渡し未確認', 'Cash handoff unverified') : (result.handoffDelta ? displayedDifference(result.handoffDelta) : t('一致', 'Matches')), result.handoffDelta ? 'warning' : '');
    }

    const budget = byId('budget');
    budget.replaceChildren();
    const month = current.date.slice(0, 7);
    const year = current.date.slice(0, 4);
    const monthTarget = month === localDate().slice(0, 7) ? t('今月の残り', 'Remaining this month') : t(`${month} の残り`, `Remaining for ${month}`);
    const yearTarget = year === localDate().slice(0, 4) ? t('今年の残り', 'Remaining this year') : t(`${year}年の残り`, `Remaining for ${year}`);
    pair(budget, 'budget-item', monthTarget, money(result.budget.monthRemaining));
    pair(budget, 'budget-item', yearTarget, money(result.budget.yearRemaining));
    const unallocated = currentRecords().filter(record => record.foodAmount === null && record.date.startsWith(current.date.slice(0, 4))).length;
    const budgetNote = recorded ? t(`記録済みの食費 ${money(recorded.foodAmount)}`, `Recorded grocery spend: ${money(recorded.foodAmount)}`)
      : t(`今回の食費 ${money(input.budget.foodAmount)} を含む試算`, `Estimate includes ${money(input.budget.foodAmount)} in groceries from this purchase`);
    byId('budget-note').textContent = budgetNote + t('。', '.') + (unallocated
      ? t(`食費未確定の記録 ${formatted(unallocated)}件は未集計。`, ` Purchases with unverified grocery amounts excluded: ${formatted(unallocated)}.`) : '');
    const button = byId('record-button');
    button.textContent = recorded ? t('記録済み', 'Saved') : (issue ? t('差のある会計を記録する', 'Save with discrepancy') : t('確認して記録する', 'Confirm and save'));
    button.disabled = Boolean(recorded) || !current.confirmed || result.receiptDelta !== 0
      || (itemDelta ?? 0) !== 0 || current.items.some(item => item.amount === null);
    byId('edit-button').disabled = Boolean(recorded);
    const countChangeButton = byId('count-change');
    if (countChangeButton) countChangeButton.disabled = Boolean(recorded);
    byId('undo-button').hidden = !recorded;
    byId('record-feedback').textContent = !persistent ? t('端末に保存できなかったため、この画面を閉じるまでの記録です。', 'The device could not save this record. It remains available until you close this page.')
      : recorded ? t('この会計と食品在庫を記録しました。', 'Purchase and grocery inventory saved.')
        : !current.confirmed ? t('明細を確認すると記録できます。', 'Review the receipt details before saving.')
          : button.disabled ? t('合計と明細を確認してください。', 'Check the total and item details.') : '';
    renderInventory();
    if (receipt) renderReceipt(result);
  }

  function renderReceipt(result) {
    const paper = node('div', 'receipt');
    const top = node('div', 'receipt-top');
    top.append(node('strong', '', storeLabel(current.store, current.sample, current.storeEn)), node('p', 'paper-meta', laneLabel(current.lane, current.laneEn) + t('　', ' · ') + current.date));
    paper.append(top, node('div', 'receipt-rule'));
    const items = node('div', 'receipt-items');
    const stocks = new Map();
    for (const record of currentRecords().filter(record => record.id !== current.id)) {
      for (const item of record.stock) stocks.set(item.name, (stocks.get(item.name) || 0) + item.qty);
    }
    if (!current.items.length) items.append(node('p', 'help', t('商品名・金額は明細から追加できます。', 'Add item names and amounts in the receipt details.')));
    for (const item of current.items) {
      const line = pair(items, 'item-row', sampleText(item.name) + (item.qty > 1 ? ' × ' + formatted(item.qty) : ''), money(item.amount));
      if (item.atHome > 0) line.firstElementChild.append(node('small', 'check-note', t('家に ', 'At home: ') + countItems(item.atHome) + (item.expiry ? ' / ' + sampleText(item.expiry) : '')));
      if (stocks.has(item.name)) line.firstElementChild.append(node('small', 'check-note', t('以前の購入記録に ', 'Previously recorded: ') + countItems(stocks.get(item.name))));
      for (const discount of result.discounts.filter(row => row.target === item.name && current.items.filter(candidate => candidate.name === item.name).length === 1)) {
        const detail = pair(items, 'paper-line paper-discount', '↳ ' + sampleText(discount.label), '−' + money(discount.amount));
        detail.dataset.tone = 'success';
      }
    }
    paper.append(items, node('div', 'receipt-rule'));
    const input = current.auditInput;
    pair(paper, 'paper-line', t('値引き前の小計', 'Subtotal before discounts'), money(input.subtotal));
    for (const discount of result.discounts.filter(row => !row.target || current.items.filter(candidate => candidate.name === row.target).length !== 1)) {
      pair(paper, 'paper-line paper-discount', sampleText(discount.label) + (discount.kind === 'basket' ? t('（会計全体）', ' (whole purchase)') : ''), '−' + money(discount.amount));
    }
    pair(paper, 'paper-line', t('値引き合計', 'Total discounts'), '−' + money(result.discountTotal));
    if (input.externalTax !== 0) pair(paper, 'paper-line', t('外税', 'Tax added'), money(input.externalTax));
    pair(paper, 'paper-total', t('合計', 'Total'), money(input.printedTotal));
    if (input.tender.voucherApplied !== 0) pair(paper, 'paper-line', t('商品券の充当額', 'Voucher amount applied'), money(input.tender.voucherApplied));
    if (input.tender.otherApplied !== 0) pair(paper, 'paper-line', t('カード・電子決済など', 'Card or other digital payment'), money(input.tender.otherApplied));
    pair(paper, 'paper-line', t('現金のお預かり', 'Cash tendered'), money(input.tender.cashPrinted));
    pair(paper, 'paper-line', t('印字のお釣り', 'Printed change'), money(input.tender.changePrinted));
    paper.append(node('p', 'receipt-footer', current.simulated ? t('レジのシミュレーションから作成した明細です。', 'These details come from a simulated checkout.')
      : current.sample ? t('架空のレシートで操作を確認できます。', 'This sample receipt contains fictional purchase details.') : t('取り込んだ内容を確認・修正できます。', 'Review and edit the imported receipt details.')));
    byId('receipt').replaceChildren(paper);
  }

  function renderInventory() {
    const container = byId('inventory');
    container.replaceChildren();
    const inventory = new Map();
    for (const record of currentRecords()) {
      for (const item of record.stock) {
        const entry = inventory.get(item.name);
        inventory.set(item.name, {
          label: sampleText(item.name, record.sample, record.english || null), qty: (entry ? entry.qty : 0) + item.qty,
        });
      }
    }
    if (!inventory.size) container.append(node('p', 'help', t('食品として確認した商品を記録すると、ここに表示します。', 'Groceries appear here after you save a purchase.')));
    for (const {label, qty} of inventory.values()) pair(container, 'item-row', label, countItems(qty));
  }

  function renderPhysicalInputs() {
    const form = byId('basket-form');
    form.replaceChildren();
    for (const [index, item] of current.items.entries()) {
      const name = sampleText(item.name);
      const field = node('label', 'field physical-field', t(`${name}（明細 ${countItems(item.qty)}）`, `${name} (${countItems(item.qty)} on receipt)`));
      const input = node('input');
      input.type = 'number'; input.min = '0'; input.max = '9999'; input.step = '1'; input.inputMode = 'numeric';
      input.placeholder = t('実際の数量', 'Actual quantity'); input.dataset.index = String(index);
      showValue(input, current.physical[index]);
      field.append(input);
      form.append(field);
    }
    if (!current.items.length) form.append(node('p', 'help', t('明細に商品を追加すると入力できます。', 'Add items in the receipt details to enter quantities.')));
  }

  const paymentNoteLabels = {
    handoff: ['釣銭の受け渡し', 'Change received'],
    cash: ['預り現金', 'Cash tendered'],
    change: ['印字釣銭', 'Printed change'],
    voucher: ['商品券の充当額', 'Voucher amount applied'],
    shortage: ['支払額の不足', 'Payment shortfall'],
    receiptHandoff: ['レシートのお釣りとの差', 'Difference from printed change'],
  };

  function historyNote(note, sample, english) {
    // Old saved records used preformatted Japanese notes. Keep them readable.
    if (typeof note === 'string') {
      if (i18n.locale !== 'en') return note;
      for (const [ja, en] of Object.values(paymentNoteLabels)) {
        if (note.startsWith(ja + ' ')) return en + note.slice(ja.length).replace(/([−+])([\d,]+)円/g, '$1¥$2');
      }
      const quantity = /^(.+) (\d+)点 → 実際 (\d+)点$/.exec(note);
      if (quantity) return `${sampleText(quantity[1], sample)}: ${quantity[2]} on receipt → ${quantity[3]} actual`;
      const difference = /^(.+) ([−+])([\d,]+)円$/.exec(note);
      return difference ? `${sampleText(difference[1], sample)} ${difference[2]}¥${difference[3]}` : note;
    }
    if (note.type === 'quantity') {
      const name = sampleText(note.name, sample, english);
      return t(`${name} ${countItems(note.qty)} → 実際 ${countItems(note.actual)}`, `${name}: ${countItems(note.qty)} on receipt → ${countItems(note.actual)} actual`);
    }
    const label = note.type === 'offer' ? sampleText(note.label, sample && !note.custom, english) : t(...paymentNoteLabels[note.type]);
    return label + ' ' + differenceLabel(note.delta);
  }

  function recordCurrent() {
    const result = compute();
    if (byId('record-button').disabled || activeRecord()) return;
    const input = current.auditInput;
    const stock = current.items.flatMap((item, index) => {
      const qty = current.physical[index] ?? item.qty;
      return item.category === 'food' && qty > 0 ? [{name: item.name, qty}] : [];
    });
    state.records.push({
      id: current.id, sample: current.sample, store: current.store, storeEn: current.storeEn, date: current.date,
      english: current.english,
      total: input.printedTotal, discountTotal: result.discountTotal, foodAmount: input.budget.foodAmount, stock,
      items: current.items.map((item, index) => ({
        name: item.name, qty: item.qty, amount: item.amount, category: item.category,
        actualQty: current.physical[index] ?? null,
      })),
      discounts: copy(result.discounts),
      payment: {...input.tender, voucherConfirmed: current.voucherConfirmed},
      changeCounts: current.changeCounts,
      notes: [
        ...result.expected.filter(offer => offer.status === 'difference').map(({label, delta, custom}) => ({type: 'offer', label, delta, custom})),
        ...quantityDiffs().map(({item, actual}) => ({type: 'quantity', name: item.name, qty: item.qty, actual})),
        ...[
          {type: 'receiptHandoff', delta: result.receiptHandoffDelta},
          {type: 'handoff', delta: result.handoffDelta === result.receiptHandoffDelta ? null : result.handoffDelta},
          {type: 'cash', delta: result.cashTenderDelta},
          {type: 'change', delta: result.printedChangeDelta}, {type: 'voucher', delta: voucherDiff()},
          {type: 'shortage', delta: -result.unpaidAmount},
        ].filter(note => note.delta),
      ],
    });
    persist();
    render();
  }

  function renderHistory() {
    const body = byId('history');
    body.replaceChildren();
    const records = currentRecords().slice().reverse();
    if (!records.length) body.append(node('p', 'help', t('まだ会計の記録がありません。', 'No purchases have been recorded yet.')));
    for (const record of records) {
      const english = record.english || null;
      statusLine(body, storeLabel(record.store, record.sample, record.storeEn) + t('　', ' · ') + record.date,
        t(`食費 ${money(record.foodAmount)} ／ 値引き ${money(record.discountTotal)}`, `Groceries ${money(record.foodAmount)} / discounts ${money(record.discountTotal)}`), money(record.total));
      for (const note of record.notes) body.append(node('p', 'help', historyNote(note, record.sample, english)));
      if (record.changeCounts) {
        const count = changeCountSummary(record.changeCounts) || money(0);
        body.append(node('p', 'help', t('お釣りの金種別内訳 ', 'Change breakdown: ') + count));
      }
      if (record.items?.length || record.discounts?.length) {
        const detail = node('details', 'payment-editor');
        detail.append(node('summary', '', t('商品と値引きの明細', 'Items and discounts')));
        for (const item of record.items || []) pair(detail, 'item-row', sampleText(item.name, record.sample, english) + ' × ' + formatted(item.qty), money(item.amount));
        for (const discount of record.discounts || []) pair(detail, 'paper-line', (discount.target ? sampleText(discount.target, record.sample, english) + ' / ' : '') + sampleText(discount.label, record.sample, english), '−' + money(discount.amount));
        body.append(detail);
      }
    }
  }

  function showHistory() {
    renderHistory();
    byId('history-dialog').showModal();
  }

  function field(parent, [ja, en], key, value, type = 'number') {
    const wrapper = node('label', 'field');
    const input = node('input');
    input.type = type;
    input.dataset.field = key;
    showValue(input, value);
    if (type === 'number') {
      input.min = '0'; input.max = '999999999'; input.step = '1'; input.inputMode = 'numeric';
      input.placeholder = t('未確認', 'Unverified');
    } else {
      input.maxLength = 100;
      if (editing.sample && typeof value === 'string') {
        input.dataset.sampleOriginal = value;
        input.dataset.sampleDisplay = sampleText(value, true);
        input.value = input.dataset.sampleDisplay;
      }
    }
    wrapper.append(translation(node('span'), ja, en), input);
    parent.append(wrapper);
    return input;
  }

  function selectField(parent, [ja, en], key, value, choices) {
    const wrapper = node('label', 'field');
    const select = node('select');
    select.dataset.field = key;
    for (const [id, optionJa, optionEn] of choices) {
      const option = translation(node('option'), optionJa, optionEn);
      option.value = id;
      select.append(option);
    }
    select.value = value;
    wrapper.append(translation(node('span'), ja, en), select);
    parent.append(wrapper);
  }

  function appendEditItem(item = {name: '', qty: 1, amount: null, category: 'unknown'}) {
    const row = node('div', 'fields edit-row');
    row.dataset.row = 'item';
    field(row, ['商品名', 'Item name'], 'name', item.name, 'text');
    const qty = field(row, ['数量', 'Quantity'], 'qty', item.qty);
    qty.min = '1'; qty.max = '9999';
    field(row, ['明細の金額（円）', 'Line amount (¥)'], 'amount', item.amount);
    selectField(row, ['区分', 'Category'], 'category', item.category || 'unknown', [['unknown', '未確認', 'Unverified'], ['food', '食品', 'Groceries'], ['other', '食品以外', 'Non-grocery']]);
    removeRow(row);
    row.source = item;
    byId('edit-items').append(row);
  }

  function appendEditDiscount(discount = {label: '', kind: 'basket', amount: null, target: ''}) {
    const row = node('div', 'fields edit-row');
    row.dataset.row = 'discount';
    field(row, ['値引き名', 'Discount name'], 'label', discount.label, 'text');
    field(row, ['値引き額（円）', 'Discount amount (¥)'], 'amount', discount.amount);
    selectField(row, ['対象の種類', 'Discount scope'], 'kind', discount.kind, [['item', '単品', 'Single item'], ['group', 'まとめ買い', 'Multi-buy'], ['basket', '会計全体', 'Whole purchase']]);
    field(row, ['対象商品名（分かる場合）', 'Eligible item (if known)'], 'target', discount.target, 'text');
    removeRow(row);
    row.source = discount;
    byId('edit-discounts').append(row);
  }

  function removeRow(row) {
    const remove = translation(node('button', 'btn btn-secondary'), 'この行を削除', 'Remove this row');
    remove.type = 'button';
    remove.addEventListener('click', () => row.remove());
    row.append(remove);
  }

  function editReceipt(draft) {
    editing = copy(draft);
    editNotice = null;
    renderEditNotice();
    const fields = byId('edit-fields');
    fields.replaceChildren();
    byId('edit-items').replaceChildren();
    byId('edit-discounts').replaceChildren();
    const input = editing.auditInput;
    field(fields, ['店舗名', 'Store name'], 'store', editing.store === '店舗名未確認' ? '' : editing.store, 'text');
    field(fields, ['購入日', 'Purchase date'], 'date', editing.date, 'date').required = true;
    selectField(fields, ['レジ方式', 'Checkout type'], 'lane', editing.lane, lanes);
    field(fields, ['値引き前の小計（円）', 'Subtotal before discounts (¥)'], 'subtotal', input.subtotal);
    field(fields, ['レシートの合計（円）', 'Receipt total (¥)'], 'printedTotal', input.printedTotal);
    field(fields, ['外税（円）', 'Tax added (¥)'], 'externalTax', input.externalTax);
    field(fields, ['現金のお預かり（円）', 'Cash tendered (¥)'], 'cashPrinted', input.tender.cashPrinted);
    field(fields, ['印字のお釣り（円）', 'Printed change (¥)'], 'changePrinted', input.tender.changePrinted);
    field(fields, ['商品券の充当額（円）', 'Voucher amount applied (¥)'], 'voucherApplied', input.tender.voucherApplied);
    field(fields, ['カード・その他決済額（円）', 'Card or other payment amount (¥)'], 'otherApplied', input.tender.otherApplied);
    field(fields, ['今回の税込食費（円・任意）', 'Grocery amount including tax (¥, optional)'], 'foodAmount', input.budget.foodAmount);
    editing.items.forEach(appendEditItem);
    input.discounts.forEach(appendEditDiscount);
    byId('edit-dialog').showModal();
  }

  function rowValues(parent) {
    return Object.fromEntries(Array.from(parent.querySelectorAll('[data-field]'), input => [
      input.dataset.field, input.type === 'number' ? positiveField(input)
        : input.value === input.dataset.sampleDisplay ? input.dataset.sampleOriginal : input.value.trim(),
    ]));
  }

  function renderEditNotice() {
    const warnings = editing.rawReceipt
      ? window.ReceiptInput.parseText(editing.rawReceipt, i18n.locale).warnings : editing.warnings;
    let original=byId('edit-original');
    if(!original) {
      original=node('details','rd-history');original.id='edit-original';
      byId('edit-notice').after(original);
    }
    original.hidden=!editing.rawReceipt;
    original.replaceChildren();
    if(editing.rawReceipt)original.append(node('summary','',t('最初の読み取りと見比べる','Compare with the original reading')),node('pre','',editing.rawReceipt));
    byId('edit-notice').textContent = editNotice ? t(...editNotice) : warnings.join(' ') || t('元のレシートと数字・商品名を照合してください。', 'Compare the amounts and item names with the original receipt.');
  }

  function finishEdit(event) {
    event.preventDefault();
    const values = rowValues(byId('edit-fields'));
    const input = editing.auditInput;
    const rows = Array.from(byId('edit-items').children, row => ({...row.source, ...rowValues(row)})).filter(row => row.name);
    const discounts = Array.from(byId('edit-discounts').children, row => ({via: 'printed', ...row.source, ...rowValues(row)}));
    if (rows.some(row => row.qty === null) || discounts.some(row => !row.label || row.amount === null)) {
      editNotice = ['商品には数量、値引き行には値引き名と金額を入力してください。不要な行は削除できます。', 'Enter a quantity for each item and a name and amount for each discount. Remove any unused rows.'];
      renderEditNotice();
      return;
    }
    if (values.foodAmount !== null && values.printedTotal !== null && values.foodAmount > values.printedTotal) {
      editNotice = ['食費はレシート合計以下にしてください。', 'Grocery spending must be no more than the receipt total.'];
      renderEditNotice();
      return;
    }
    editing.lastRevision = {total:input.printedTotal,discount:input.discounts.reduce((sum,d)=>sum+(d.amount||0),0)};
    editing.store = values.store || '店舗名未確認';
    editing.date = values.date;
    editing.lane = values.lane;
    editing.items = rows;
    editing.physical = {};
    for (const key of ['subtotal', 'printedTotal', 'externalTax']) input[key] = values[key];
    for (const key of ['cashPrinted', 'changePrinted', 'voucherApplied', 'otherApplied']) input.tender[key] = values[key];
    input.discounts = discounts;
    input.budget.foodAmount = values.foodAmount ?? (rows.length && rows.every(row => row.category === 'food') ? input.printedTotal : null);
    editing.confirmed = true;
    current = editing;
    byId('edit-dialog').close();
    syncInputs();
    render();
  }

  function importText() {
    const raw = byId('receipt-input').value.trim();
    if (!raw) {
      setImportNotice('読み取った文字を貼り付けてください。金額を直接入力する場合は「手入力で続ける」を選べます。',
        'Paste the receipt text, or choose manual entry to type the amounts.');
      return;
    }
    openImportedDraft(raw);
  }

  function openImportedDraft(raw, sample = false) {
    const parsed = window.ReceiptInput.parseText(raw, i18n.locale);
    const id = raw ? receiptKey(raw) : 'manual-' + Date.now().toString(36);
    const draft = {
      id: sample ? 'camera-demo-' + id : id,
      sample, confirmed: false, physical: {}, items: parsed.items || [], warnings: parsed.warnings || [],
      store: sample ? 'カメラ体験サンプル' : '店舗名未確認',
      storeEn: sample ? 'Camera demo sample' : undefined,
      description: sample ? 'デモ映像のレシートから読み取った商品と合計を確認します。' : undefined,
      descriptionEn: sample ? 'Review the items and total read from the demo receipt.' : undefined,
      lane: '方式未確認', date: localDate(), voucherConfirmed: null, rawReceipt: raw,
      auditInput: {
        subtotal: parsed.subtotal ?? null, printedTotal: parsed.printedTotal ?? null, externalTax: parsed.externalTax ?? null,
        discounts: parsed.discounts || [], expected: [],
        tender: {cashPrinted: parsed.cashPrinted ?? null, changePrinted: parsed.changePrinted ?? null, voucherApplied: parsed.voucherApplied ?? null,
          otherApplied: parsed.otherApplied ?? null, cashActual: null, changeActual: null, voucherFace: parsed.voucherApplied === 0 ? 0 : null, voucherPolicy: 'unknown'},
        budget: sample ? copy(blankBudget) : {...state.budget, foodAmount: null},
      },
    };
    byId('import-dialog').close();
    if (state.records.some(record => record.id === draft.id)) {
      current = draft;
      syncInputs();
      render();
      showHistory();
      return;
    }
    editReceipt(draft);
  }

  function resetPhoto() {
    imageVersion += 1;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = undefined;
    byId('image-preview').removeAttribute('src');
    byId('image-preview').hidden = true;
    byId('image-input').value = '';
  }

  function setImportNotice(ja, en) {
    importNotice = [ja, en];
    byId('import-status').textContent = t(...importNotice);
  }

  function renderImportHints() {
    byId('ocr-note').textContent = window.MobileOCR || window.ReceiptInput.imageTextAvailable()
      ? t('写真を端末内で読み取ります。初回は認識データを読み込むため通信が必要な場合があります。', 'Photo recognition runs on your device. The first scan may need a connection to load the recognition data.')
      : t('写真を選んだあと、端末の写真アプリなどで文字をコピーするか、この画面で手入力できます。', 'After choosing a photo, copy its text from your device’s Photos app or enter the details manually.');
    byId('import-status').textContent = importNotice ? t(...importNotice) : '';
  }

  async function photoSelected() {
    const file = byId('image-input').files[0];
    resetPhoto();
    if (!file) return;
    const version = imageVersion;
    if (file.size > 20 * 1024 * 1024) {
      setImportNotice('20 MB以下のレシート写真を選んでください。', 'Choose a receipt photo of 20 MB or less.');
      return;
    }
    photoUrl = URL.createObjectURL(file);
    const preview = byId('image-preview');
    preview.src = photoUrl;
    preview.hidden = false;
    if (!window.MobileOCR && !window.ReceiptInput.imageTextAvailable()) {
      setImportNotice('写真を表示しました。写真の文字をコピーして貼り付けるか、金額を手入力できます。',
        'Photo ready. Paste the receipt text or enter the amounts manually.');
      return;
    }
    setImportNotice('画像の文字を読み取っています。', 'Reading the receipt photo…');
    try {
      const extracted = window.MobileOCR
        ? await window.MobileOCR.readImage(file, {language: i18n.locale})
        : await window.ReceiptInput.extractImage(file, i18n.locale);
      if (version !== imageVersion) return;
      if (!byId('receipt-input').value.trim()) byId('receipt-input').value = extracted;
      setImportNotice('読み取り結果を元のレシートと確認してください。', 'Check the extracted text against the original receipt.');
    } catch (error) {
      if (version === imageVersion) setImportNotice('画像の文字を読み取れませんでした。文字を貼り付けるか、金額を手入力してください。',
        'The receipt text could not be read. Paste the text or enter the amounts manually.');
    }
  }

  function renderScenarioLabels() {
    byId('scenarios').querySelectorAll('button').forEach((button, index) => {
      const scenario = options[index];
      const label = t(scenario.title.replace(/を確認$/, ''), sampleText(scenario.title, true, null));
      button.replaceChildren(node('span', '', label), node('small', '', laneLabel(scenario.lane)));
    });
  }

  function updateLanguage() {
    i18n.applyStatic();
    byId('language').value = i18n.locale;
    renderScenarioLabels();
    renderImportHints();
    renderPhysicalInputs();
    render();
    if (byId('history-dialog').open) renderHistory();
    const editor = byId('edit-dialog');
    if (editor.open) {
      editor.querySelectorAll('[data-dynamic-ja]').forEach(element => {
        element.textContent = t(element.dataset.dynamicJa, element.dataset.dynamicEn);
      });
      editor.querySelectorAll('[data-field]').forEach(input => {
        if (input.type === 'number') input.placeholder = t('未確認', 'Unverified');
        if (input.dataset.sampleOriginal !== undefined && input.value === input.dataset.sampleDisplay) {
          input.dataset.sampleDisplay = sampleText(input.dataset.sampleOriginal, true);
          input.value = input.dataset.sampleDisplay;
        }
      });
      renderEditNotice();
    }
  }

  const scenarios = byId('scenarios');
  for (const scenario of options) {
    const button = node('button', 'scenario-button');
    button.type = 'button';
    button.dataset.case = scenario.id;
    button.addEventListener('click', () => select(scenario.id));
    scenarios.append(button);
  }
  document.querySelectorAll('[data-import]').forEach(button => button.addEventListener('click', () => {
    byId('receipt-input').value = '';
    importNotice = null;
    renderImportHints();
    byId('import-dialog').showModal();
  }));
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => byId(button.dataset.close).close()));
  byId('import-dialog').addEventListener('close', resetPhoto);
  byId('image-input').addEventListener('change', photoSelected);
  byId('parse-button').addEventListener('click', importText);
  byId('manual-button').addEventListener('click', () => openImportedDraft(''));
  byId('edit-button').addEventListener('click', () => editReceipt(current));
  byId('add-item').addEventListener('click', () => appendEditItem());
  byId('add-discount').addEventListener('click', () => appendEditDiscount());
  byId('edit-form').addEventListener('submit', finishEdit);
  byId('payment-form').addEventListener('submit', event => event.preventDefault());
  byId('payment-form').addEventListener('input', event => {
    const tender = current.auditInput.tender;
    tender.cashActual = positiveField(byId('cash-actual'));
    tender.changeActual = positiveField(byId('change-actual'));
    if (event.target === byId('change-actual')) delete current.changeCounts;
    tender.voucherFace = positiveField(byId('voucher-face'));
    tender.voucherPolicy = byId('voucher-policy').value;
    current.voucherConfirmed = positiveField(byId('voucher-confirmed'));
    render({receipt: false});
  });
  byId('budget-form').addEventListener('submit', event => event.preventDefault());
  byId('budget-form').addEventListener('input', () => {
    const budget = current.auditInput.budget;
    budget.monthLimit = positiveField(byId('month-limit'));
    budget.monthSpent = positiveField(byId('month-spent'));
    budget.yearLimit = positiveField(byId('year-limit'));
    budget.yearSpent = positiveField(byId('year-spent'));
    if (!current.sample) {
      state.budget = {...budget, foodAmount: null};
      persist();
    }
    render({receipt: false});
  });
  byId('basket-form').addEventListener('submit', event => event.preventDefault());
  byId('basket-form').addEventListener('input', event => {
    const index = event.target.dataset.index;
    if (index === undefined) return;
    const value = positiveField(event.target);
    current.physical[index] = value !== null && value <= 9999 ? value : null;
    render({receipt: false});
  });
  byId('offer-form').addEventListener('submit', event => {
    event.preventDefault();
    const label = byId('offer-label').value.trim();
    const amount = positiveField(byId('offer-expected'));
    if (!label || !amount) return;
    current.auditInput.expected.push({label, amount, appliedAmount: positiveField(byId('offer-applied')), evidence: byId('offer-evidence').checked, custom: true});
    event.currentTarget.reset();
    render();
  });
  byId('record-button').addEventListener('click', recordCurrent);
  byId('undo-button').addEventListener('click', () => {
    state.records = state.records.filter(record => record.id !== current.id);
    persist();
    render();
  });
  byId('history-button').addEventListener('click', showHistory);
  byId('language').addEventListener('change', event => {
    i18n.setLocale(event.target.value);
    updateLanguage();
  });
  window.addEventListener('checkout:change-counted', event => {
    if (!current || activeRecord()) return;
    const {change, counts} = event.detail ?? {};
    const total = window.Checkout.countChange(counts);
    if (total === null || total !== change || total > 999999999) return;
    current.changeCounts = {...counts};
    current.auditInput.tender.changeActual = total;
    showValue(byId('change-actual'), total);
    render({receipt: false});
    requestAnimationFrame(() => {
      const heading = byId('checks-title');
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    });
  });
  window.addEventListener('checkout:simulated', event => {
    const fixture = event.detail;
    if (!fixture || typeof fixture.id !== 'string' || !fixture.auditInput || !Array.isArray(fixture.items)) return;
    activateSample(fixture, true);
    const summary = byId('summary-status');
    summary.setAttribute('tabindex', '-1');
    summary.focus();
  });

  window.CheckoutCashContext = () => ({
    id: current.id, sample: current.sample, saved: Boolean(activeRecord()),
    printed: current.auditInput.tender.changePrinted,
  });

  window.CheckoutEvidenceContext = () => ({
    id: current.id,
    store: storeLabel(current.store, current.sample, current.storeEn),
    total: current.auditInput.printedTotal,
    sample: current.sample,
    items: current.items.map(item => {
      const name = sampleText(item.name);
      return {name, aliases: name === item.name ? [] : [item.name], qty: item.qty, amount: item.amount};
    }),
  });

  window.CheckoutReceiptImportReview = text => {
    if (typeof text === 'string' && text.trim()) openImportedDraft(text.trim().slice(0, 12000), true);
  };

  window.CheckoutExportContext = () => {
    const result = compute();
    if (!canExportReceipt(result, receiptItemDelta())) return null;
    const {subtotal, externalTax, printedTotal} = current.auditInput;
    return {
      id: current.id,
      sample: current.sample,
      locale: i18n.locale,
      title: current.sample ? t('会計集計（サンプル）', 'Checkout summary (sample)') : t('会計集計', 'Checkout summary'),
      store: storeLabel(current.store, current.sample, current.storeEn),
      date: current.date,
      items: current.items.map(({name, qty, amount}) => ({name: sampleText(name), qty, amount})),
      subtotal,
      discountTotal: result.discountTotal,
      externalTax,
      total: printedTotal,
    };
  };

  window.CheckoutEvidenceLoadSample = () => {
    activateSample({
      id: 'store-video-demo',
      store: 'スーパーの買い物サンプル',
      storeEn: 'Supermarket demo',
      lane: '有人レジ',
      laneEn: 'Staffed checkout',
      description: '皿2枚とヨーグルト2個。値札と客側画面の見込みを、会計時に50円引かれたレシートと照合します。',
      descriptionEn: 'Two plates and two yogurts. Compare shelf prices and the customer display with the receipt after a ¥50 checkout discount.',
      english: {'皿': 'Plate', 'ヨーグルト': 'Yogurt', 'ヨーグルト2点で50円引き': '¥50 off two yogurts'},
      items: [
        {name: '皿', qty: 2, amount: 660, category: 'other', atHome: null},
        {name: 'ヨーグルト', qty: 2, amount: 320, category: 'food', atHome: null},
      ],
      auditInput: {
        subtotal: 980, printedTotal: 930, externalTax: 0,
        discounts: [{label: 'ヨーグルト2点で50円引き', kind: 'group', amount: 50, via: 'printed', target: 'ヨーグルト'}],
        expected: [],
        tender: {cashPrinted: 1000, changePrinted: 70, cashActual: null, changeActual: null,
          voucherFace: 0, voucherApplied: 0, otherApplied: 0, voucherPolicy: 'unknown'},
        budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 270},
      },
    }, true);
  };

  select(options[0].id);
  updateLanguage();
})();
