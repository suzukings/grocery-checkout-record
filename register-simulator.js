(() => {
  'use strict';

  const dialog = document.getElementById('simulator-dialog');
  const body = document.getElementById('simulator-body');
  const title = document.getElementById('simulator-title');
  const opener = document.getElementById('open-simulator');
  if (!dialog || !body || !title || !opener) return;

  const i18n = window.I18n;
  const t = (ja, en) => i18n.t(ja, en);
  const money = amount => new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'JPY' }).format(amount);
  const products = [
    { name: ['トマト', 'Tomatoes'], price: 230, available: 1 },
    { name: ['ヨーグルト', 'Yogurt'], price: 160, available: 2 },
    { name: ['卵', 'Eggs'], price: 330, available: 1 },
  ];
  const discount = { name: ['ヨーグルト2個で50円引き', '¥50 off two yogurts'], amount: 50 };
  const voucherAmount = 500;
  const payments = {
    cash: ['現金', 'Cash'],
    card: ['キャッシュレス', 'Card / digital payment'],
    voucher: [`商品券${voucherAmount}円＋残額は現金`, `¥${voucherAmount} voucher + cash balance`],
    auto: ['事前登録した決済方法', 'Saved payment method'],
  };
  let sequence = 0;
  let state = null;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(label, action, { key, primary = false, disabled = false } = {}) {
    const element = node('button', `btn ${primary ? 'btn-primary' : 'btn-secondary'}`, label);
    element.type = 'button';
    element.disabled = disabled;
    if (key) element.dataset.simKey = key;
    element.addEventListener('click', action);
    return element;
  }

  function modeText(pair) {
    return t(...pair);
  }

  function begin(mode) {
    state = {
      mode,
      quantities: products.map(() => 0),
      step: 'register',
      coupon: false,
      method: mode.payMethods[0],
      cash: '1000',
      calledStaff: false,
      result: null,
    };
    render('stage');
  }

  function subtotal() {
    return state.quantities.reduce((sum, quantity, index) => sum + quantity * products[index].price, 0);
  }

  const eligible = () => state.quantities[1] >= 2;
  const discountAmount = () => state.coupon && eligible() ? discount.amount : 0;
  const total = () => subtotal() - discountAmount();

  function summaryRow(container, label, value) {
    const row = node('div', 'sim-line');
    row.append(node('span', '', label), node('strong', '', value));
    container.append(row);
  }

  function renderModes() {
    const content = node('div', 'sim-stage');
    const heading = node('h3', '', t('会計方式を選ぶ', 'Choose a checkout type'));
    heading.tabIndex = -1;
    heading.dataset.simKey = 'modes';
    content.append(heading);
    const modes = node('div', 'sim-modes');
    for (const mode of window.RegisterModes || []) {
      const element = button(modeText(mode.name), () => begin(mode));
      element.classList.add('sim-card');
      element.append(node('span', 'field-note', modeText(mode.description)));
      modes.append(element);
    }
    content.append(modes);
    return content;
  }

  function renderProgress() {
    const steps = node('ol', 'sim-steps');
    const names = [
      ['register', ['商品登録', 'Register items']],
      ['pay', ['精算', 'Payment']],
      ['complete', ['明細', 'Receipt']],
    ];
    for (const [key, name] of names) {
      const step = node('li', '', modeText(name));
      if (key === state.step) step.setAttribute('aria-current', 'step');
      steps.append(step);
    }
    return steps;
  }

  function renderRegistration(content) {
    content.append(node('p', 'field-note', modeText(state.mode.register)));
    const manual = state.mode.style === 'each';
    const staff = state.mode.style === 'staff';
    const remaining = products.findIndex((product, index) => state.quantities[index] < product.available);
    products.forEach((product, index) => {
      const row = node('div', 'sim-line');
      const itemName = modeText(product.name);
      const detail = `${money(product.price)} × ${state.quantities[index]} / ${product.available}`;
      const info = node('div');
      info.append(node('strong', '', itemName), node('div', 'field-note', detail));
      row.append(info);
      if (manual) {
        const actions = node('div', 'sim-controls');
        const scan = button(t('スキャン', 'Scan'), () => {
          state.quantities[index] += 1;
          render(state.quantities[index] <= product.available ? `scan-${index}` : `remove-${index}`);
        }, { key: `scan-${index}`, disabled: state.quantities[index] > product.available });
        scan.setAttribute('aria-label', t(`${itemName}をスキャン`, `Scan ${itemName}`));
        const remove = button(t('−1', '−1'), () => {
          state.quantities[index] -= 1;
          render(state.quantities[index] > 0 ? `remove-${index}` : `scan-${index}`);
        }, { key: `remove-${index}`, disabled: state.quantities[index] === 0 });
        remove.setAttribute('aria-label', t(`${itemName}を1点取り消す`, `Remove one ${itemName}`));
        actions.append(scan, remove);
        row.append(actions);
      }
      content.append(row);
    });
    summaryRow(content, t('登録済みの商品合計', 'Registered total'), money(subtotal()));
    const controls = node('div', 'sim-controls actions');
    if (staff) {
      controls.append(button(t('店員が次の商品を登録', 'Cashier scans the next item'), () => {
        state.quantities[remaining] += 1;
        const more = products.some((product, index) => state.quantities[index] < product.available);
        render(more ? 'register' : 'next');
      }, { key: 'register', disabled: remaining === -1 }));
    }
    if (!manual && !staff) {
      controls.append(button(modeText(state.mode.register), () => {
        state.quantities = products.map(product => product.available);
        render('next');
      }, { key: 'register', disabled: remaining === -1 }));
    }
    const next = state.mode.id === 'phone-cart' ? modeText(state.mode.close) : t('精算へ', 'Continue to payment');
    controls.append(button(next, () => {
      state.step = 'pay';
      render('stage');
    }, { key: 'next', primary: true, disabled: subtotal() === 0 }));
    content.append(controls);
  }

  function usesCash() {
    return state.method === 'cash' || state.method === 'voucher' && total() > voucherAmount;
  }

  function renderPayment(content) {
    const closing = modeText(state.mode.close);
    content.append(node('p', 'field-note', closing));
    const couponLabel = node('label', 'sim-line');
    const coupon = node('input');
    coupon.type = 'checkbox';
    coupon.checked = state.coupon;
    coupon.dataset.simKey = 'coupon';
    coupon.addEventListener('change', () => {
      state.coupon = coupon.checked;
      render('coupon');
    });
    couponLabel.append(node('span', '', modeText(discount.name)), coupon);
    content.append(couponLabel);
    if (state.coupon) {
      content.append(node('p', 'field-note', eligible()
        ? t('数量の条件を満たしています。', 'The quantity requirement is met.')
        : t('ヨーグルトを2個登録すると適用されます。', 'Register two yogurts to apply this coupon.')));
    }
    summaryRow(content, t('精算額', 'Amount due'), money(total()));

    const method = node('select');
    method.id = 'sim-method';
    method.dataset.simKey = 'method';
    const available = state.mode.payMethods.filter(value => value !== 'voucher' || total() >= voucherAmount);
    if (!available.includes(state.method)) state.method = available[0];
    for (const value of available) {
      const option = node('option', '', modeText(payments[value]));
      option.value = value;
      method.append(option);
    }
    method.value = state.method;
    method.addEventListener('change', () => {
      state.method = method.value;
      render('method');
    });
    const methodLabel = node('label', 'field', t('支払い方法', 'Payment method'));
    methodLabel.append(method);
    content.append(methodLabel);
    if (state.mode.payMethods.includes('voucher') && total() < voucherAmount) {
      content.append(node('p', 'field-note', t('額面500円以上の会計で商品券を選べます。', 'The ¥500 voucher is available for purchases of ¥500 or more.')));
    }
    if (state.method === 'voucher' && state.mode.voucherStaff && !state.calledStaff) {
      const staffAction = state.mode.id === 'full-cash'
        ? t('商品券を処理する店員を呼ぶ', 'Call an attendant to accept the voucher')
        : t('店員に商品券を渡す', 'Hand the voucher to the attendant');
      content.append(button(staffAction, () => {
        state.calledStaff = true;
        render('purchase');
      }, { key: 'staff' }));
    }

    const cashDue = usesCash() ? total() - (state.method === 'voucher' ? voucherAmount : 0) : 0;
    const cashInput = node('input');
    const cashNote = node('p', 'field-note');
    cashNote.setAttribute('role', 'status');
    if (usesCash()) {
      cashInput.type = 'number';
      cashInput.inputMode = 'numeric';
      cashInput.min = String(cashDue);
      cashInput.max = '999999';
      cashInput.step = '1';
      cashInput.value = state.cash;
      cashInput.dataset.simKey = 'cash';
      cashInput.setAttribute('aria-describedby', 'sim-cash-note');
      const cashLabel = node('label', 'field', t('渡す・投入する現金（円）', 'Cash to hand over or insert (¥)'));
      cashLabel.append(cashInput);
      cashNote.id = 'sim-cash-note';
      content.append(cashLabel, cashNote);
    }

    const controls = node('div', 'sim-controls actions');
    const ready = () => {
      const allowed = state.method !== 'voucher' || !state.mode.voucherStaff || state.calledStaff;
      const sufficient = !usesCash() || cashInput.value !== '' && cashInput.validity.valid;
      return allowed && sufficient;
    };
    const confirmation = state.method === 'auto'
      ? modeText(state.mode.close) : t('模擬会計を確定', 'Complete simulated checkout');
    const purchase = button(confirmation, () => {
      if (!ready()) return;
      state.result = generate();
      state.step = 'complete';
      render('stage');
    }, { key: 'purchase', primary: true });
    const refreshCash = () => {
      purchase.disabled = !ready();
      if (!usesCash()) return;
      const enough = cashInput.value !== '' && cashInput.validity.valid;
      cashNote.textContent = enough
        ? t(`お釣り ${money(cashInput.valueAsNumber - cashDue)}`, `Change ${money(cashInput.valueAsNumber - cashDue)}`)
        : t(`必要な現金 ${money(cashDue)}`, `Cash required ${money(cashDue)}`);
    };
    cashInput.addEventListener('input', () => {
      state.cash = cashInput.value;
      refreshCash();
    });
    refreshCash();
    controls.append(button(t('商品登録に戻る', 'Back to item registration'), () => {
      state.step = 'register';
      render('stage');
    }), purchase);
    content.append(controls);
  }

  function generate() {
    const mode = state.mode;
    const checkoutTotal = total();
    const reduction = discountAmount();
    const voucher = state.method === 'voucher' ? voucherAmount : 0;
    const cash = usesCash() ? Number(state.cash) : 0;
    const other = state.method === 'auto' || state.method === 'card' ? checkoutTotal : 0;
    const change = cash + voucher + other - checkoutTotal;
    const store = ['シミュレーター売店', 'Simulator store'];
    const description = ['模擬レジで確定した取引です。', 'A transaction completed in the checkout simulator.'];
    const items = products.flatMap((product, index) => {
      const qty = state.quantities[index];
      return qty ? [{ name: product.name[0], qty, amount: qty * product.price, category: 'food', atHome: null }] : [];
    });
    const receipt = [store[0], mode.name[0], ...items.map(item => `${item.name} ×${item.qty} ¥${item.amount}`), `小計 ¥${subtotal()}`];
    if (reduction) receipt.push(`${discount.name[0]} -¥${reduction}`);
    receipt.push(`税込合計 ¥${checkoutTotal}`);
    if (voucher) receipt.push(`商品券充当 ¥${voucher}`);
    if (other) receipt.push(`キャッシュレス ¥${other}`);
    if (state.method === 'cash' || voucher) receipt.push(`現金お預り ¥${cash}`, `お釣り ¥${change}`);
    const english = Object.fromEntries([store, description, mode.name, discount.name, ...products.map(product => product.name)]);

    return {
      id: `sim-${mode.id}-${Date.now()}-${++sequence}`,
      title: mode.name[0], titleEn: mode.name[1],
      description: description[0], descriptionEn: description[1], store: store[0], storeEn: store[1],
      lane: mode.name[0], laneEn: mode.name[1], english,
      items, receiptText: receipt.join('\n'),
      auditInput: {
        subtotal: subtotal(), printedTotal: checkoutTotal, externalTax: 0,
        discounts: reduction ? [{ label: discount.name[0], kind: 'group', amount: reduction, via: 'printed', target: products[1].name[0] }] : [],
        expected: state.coupon && eligible()
          ? [{ label: discount.name[0], amount: discount.amount, appliedAmount: reduction, evidence: true }] : [],
        tender: {
          cashPrinted: cash, changePrinted: change, cashActual: null, changeActual: null,
          voucherFace: voucher, voucherApplied: voucher, voucherPolicy: voucher ? 'no-change' : 'unknown', otherApplied: other,
        },
        budget: { monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: checkoutTotal },
      },
    };
  }

  function closeDialog() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function renderResult(content) {
    const { items, auditInput } = state.result;
    const discount = auditInput.discounts[0];
    for (const item of items) {
      summaryRow(content, `${modeText(products.find(product => product.name[0] === item.name).name)} ×${item.qty}`, money(item.amount));
    }
    if (discount) summaryRow(content, t(discount.label, state.result.english[discount.label]), `−${money(discount.amount)}`);
    summaryRow(content, t('税込合計', 'Total including tax'), money(auditInput.printedTotal));
    summaryRow(content, t('支払い方法', 'Payment method'), modeText(payments[state.method]));
    if (auditInput.tender.voucherApplied) summaryRow(content, t('商品券充当', 'Voucher applied'), money(auditInput.tender.voucherApplied));
    if (state.method === 'cash' || state.method === 'voucher') {
      summaryRow(content, t('現金お預かり', 'Cash tendered'), money(auditInput.tender.cashPrinted));
      summaryRow(content, t('お釣り', 'Change'), money(auditInput.tender.changePrinted));
    }
    const controls = node('div', 'sim-controls actions');
    controls.append(button(t('この明細で会計チェック', 'Check this receipt'), () => {
      closeDialog();
      window.dispatchEvent(new CustomEvent('checkout:simulated', { detail: state.result }));
    }, { key: 'transfer', primary: true }));
    content.append(controls);
  }

  function render(focusKey) {
    title.textContent = t('レジシミュレーター', 'Checkout simulator');
    body.replaceChildren(node('p', 'field-note', t('デモの取引です。実際の支払いは行われません。', 'Simulated transactions only. No payment is processed.')));
    if (!state) {
      body.append(renderModes());
    } else {
      const content = node('section', 'sim-stage');
      const heading = node('h3', '', modeText(state.mode.name));
      heading.tabIndex = -1;
      heading.dataset.simKey = 'stage';
      const reset = button(t('会計方式を選び直す', 'Choose another checkout type'), () => {
        state = null;
        render('modes');
      });
      content.append(heading, renderProgress());
      if (state.step === 'register') renderRegistration(content);
      else if (state.step === 'pay') renderPayment(content);
      else renderResult(content);
      body.append(content, reset);
    }
    if (focusKey) body.querySelector(`[data-sim-key="${focusKey}"]:not(:disabled)`)?.focus();
  }

  opener.addEventListener('click', () => {
    render();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
})();
