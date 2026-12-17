'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, compare, lineAmount} = require('./retail-evidence.js');

test('prefers the visible tax-inclusive shelf price over base and reference prices', () => {
  const tag = parse('【税抜】３００円（税込３３０円）\n皿\n参考価格 ¥490', 'tag');
  assert.deepEqual(tag.items.map(({name, unitPrice, qualified}) => [name, unitPrice, qualified]), [['皿', 330, true]]);
  assert.equal(tag.total, null);
  const split = parse('Plate\nPrice excluding tax JPY 300\nTax included\n330', 'tag');
  assert.equal(split.items[0].unitPrice, 330);
  assert.equal(split.items[0].qualified, true);
});

test('leaves conditional, tax-exclusive, and per-weight shelf prices open for verification', () => {
  const bundle = parse('ヨーグルト\n2点で税込320円', 'tag');
  const groundBeef = parse('国産牛\n100gあたり税込 ¥198', 'tag');
  const plate = parse('皿\n本体価格300円', 'tag');
  assert.ok(bundle.warnings.includes('conditional_price'));
  assert.equal(lineAmount(bundle.items[0]), null);
  assert.equal(groundBeef.items[0].unitPrice, 198);
  assert.equal(lineAmount(groundBeef.items[0]), null);
  assert.ok(groundBeef.warnings.includes('requires_weight'));
  assert.equal(lineAmount(plate.items[0]), null);
  assert.equal(plate.items[0].qualified, false);
});

test('reads actual Japanese display rows while classifying discount, voucher, cash, and change labels', () => {
  const display = parse(`皿 330 ×2 660
ヨーグルト × 2 320円
小計 980円
ヨーグルト 2点で50円引き
商品券 ¥500
お預かり ¥1,000
おつり 70円
お支払い金額
930円`, 'display');
  assert.deepEqual(display.items.map(({name, quantity, unitPrice, amount}) => [name, quantity, unitPrice, amount]), [
    ['皿', 2, 330, 660], ['ヨーグルト', 2, 160, 320]
  ]);
  assert.equal(display.subtotal, 980);
  assert.equal(display.total, 930);
  assert.equal(display.totalKind, 'final');
  assert.ok(display.warnings.includes('display_adjustments'));
  const comparison = compare(display, {items: [{name: '皿', qty: 2, amount: 660}], total: 930});
  assert.equal(comparison.totalStatus, 'match');
  assert.equal(comparison.estimate, 980);
  assert.equal(comparison.estimateDifference, -50);
  assert.equal(comparison.rows[0].amountDifference, null);
});

test('keeps the running total and the calculated item estimate provisional', () => {
  const receipt = {total: 450};
  const running = compare(parse('Plate ¥400\nSubtotal ¥400\nRunning total ¥400', 'display'), receipt);
  assert.equal(running.totalStatus, 'provisional');
  assert.equal(running.evidenceTotal, 400);
  assert.equal(running.difference, null);
  assert.equal(running.observedDifference, 50);
  assert.equal(running.estimateDifference, 50);
  const tag = parse('Plate\nTax included ¥150', 'tag');
  tag.items[0].quantity = 3;
  const estimate = compare(tag, receipt);
  assert.equal(estimate.totalStatus, 'provisional');
  assert.equal(estimate.evidenceTotal, null);
  assert.equal(estimate.estimate, 450);
});

test('rejects signs, refunds, fractional yen, and conflicting final totals', () => {
  for (const text of ['お支払合計 -100円\n返金 ¥100', 'お支払金額 ¥100-', 'お支払金額 (¥100)',
    'Amount due ¥1.50', 'Amount due ¥100\nAmount due ¥200', 'お支払い 100\nお支払い −200']) {
    const parsed = parse(text, 'display');
    assert.equal(parsed.totalKind, null, text);
    assert.deepEqual(parsed.items, [], text);
    assert.equal(compare(parsed, {total: 100}).difference, null, text);
  }
  assert.ok(parse('Plate €1.99', 'tag').warnings.includes('currency_unsupported'));
});

test('keeps repeated rows and voided quantities pending until buyer review', () => {
  const display = parse('Plate ¥330\nPlate ¥330\nYogurt ¥240', 'display');
  const receipt = {items: [{name: 'Plate', qty: 1, amount: 330}, {name: 'Yogurt', qty: 1, amount: 240}], total: 570};
  assert.equal(display.items.length, 3);
  assert.ok(display.warnings.includes('display_repeated_rows'));
  let result = compare(display, receipt);
  assert.deepEqual(result.rows.map(row => row.status), ['unverified', 'match']);
  assert.equal(result.rows[0].quantityDifference, null);
  display.items.splice(1, 1);
  display.items[0].reviewed = true;
  result = compare(display, receipt);
  assert.equal(result.rows[0].status, 'match');
  const voided = parse('Plate ¥330\nPlate ¥330 取消', 'display');
  assert.ok(voided.warnings.includes('display_void'));
  assert.equal(compare(voided, receipt).rows[0].status, 'unverified');
});

test('matches explicit language aliases and keeps product variants separate', () => {
  const display = parse('ヨー グルト ×2 ¥320\n牛乳 500ml ¥240\nお支払額 ¥560', 'display');
  const receipt = {items: [{name: 'Yogurt', aliases: ['ヨーグルト'], qty: 3, amount: 480},
    {name: '牛乳 1000ml', qty: 1, amount: 240}], total: 720};
  const result = compare(display, receipt);
  assert.equal(result.difference, 160);
  assert.deepEqual(result.rows.map(({name, status, quantityDifference, amountDifference}) => [name, status, quantityDifference, amountDifference]), [
    ['ヨー グルト', 'difference', 1, 160], ['牛乳 500ml', 'unmatched', null, null], ['牛乳 1000ml', 'unmatched', null, null]
  ]);
  const spoon = parse('スプーン 5本セット ¥300', 'display').items[0];
  assert.equal(spoon.name, 'スプーン 5本セット');
  assert.equal(spoon.quantity, 1);
});

test('leaves colliding aliases and the quantity from sampled video frames unverified', () => {
  const display = parse('りんご ¥270', 'display');
  const ambiguous = compare(display, {items: [
    {name: 'Red apple', aliases: ['りんご'], qty: 1, amount: 270},
    {name: 'Green apple', aliases: ['りんご'], qty: 1, amount: 270}
  ]});
  assert.equal(ambiguous.rows[0].status, 'unverified');
  display.warnings.push('clip_incomplete');
  const receipt = {items: [{name: 'りんご', qty: 2, amount: 540}]};
  assert.equal(compare(display, receipt).rows[0].quantityDifference, null);
  display.items[0].reviewed = true;
  assert.equal(compare(display, receipt).rows[0].quantityDifference, 1);
});
