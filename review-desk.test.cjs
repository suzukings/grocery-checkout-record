'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {check,examples,amount,minor}=require('./review-desk.js');
for(const [id,total,change] of [['walmart',761,239],['grocery',1139,0],['abc',804,196],['market',930,70],['dept',2640,0]]){
  test(id+' balances at receipt precision',()=>{
    const v=examples[id],a=check(v.text,v.currency);
    assert.deepEqual(a.problems,[]);
    assert.equal(a.totals.total,total);assert.equal(a.calc,total);assert.equal(a.expectedChange,change);
  });
}
const us=(s,a)=>check(s,'USD',a);
const w=examples.walmart.text;
test('Dollar math never uses float sums or implicit conversion',()=>{
  assert.equal(minor('$1,234.05','USD'),123405);
  assert.equal(minor('5.5','USD'),null);assert.equal(minor('５００円','JPY'),500);
  assert.equal(minor('５.５０','JPY'),null);
  assert.equal(minor('-2.02','USD'),null);assert.equal(amount(9,'USD'),'$0.09');
  assert.ok(us('A 0.10\nB 0.20\nTOTAL 0.30\nDEBIT 0.30').ok);
  assert.equal(us(w+'\n¥1000').ok,false);assert.equal(check(w,'JPY').ok,false);
  assert.equal(us('CAD\n'+w).ok,false);
});
test('Printed grocery savings and membership recap are not extra coupons',()=>{
  const a=us(examples.grocery.text);assert.equal(a.totals.discount,150);assert.equal(a.net,1099);
  assert.equal(check(examples.market.text,'JPY').totals.tax,undefined);
});
test('Separate tax lines and split tenders are reconciled independently',()=>{
  const v=us('BREAD 1.00 F\nSOAP 4.00 T\nTAX 1 0.10\nTAX 2 0.20\nTOTAL 5.30\nVISA TEND 1.30\nGIFT CARD 2.00\nCASH TEND 3.00\nCHANGE DUE 1.00');
  assert.ok(v.ok);assert.equal(v.totals.tax,30);assert.equal(v.expectedChange,100);
});
test('One wrong digit points to change or item sum without correcting the source',()=>{
  const a=us(w.replace('2.39','2.49'));assert.equal(a.ok,false);
  assert.equal(a.problems[0].code,'change');assert.equal(a.problems[0].expected,239);assert.equal(a.problems[0].seen,249);
  assert.ok(w.split('\n')[a.problems[0].n-1].includes('CHANGE'));
  assert.equal(us(w.replace('3.28','3.98')).problems[0].code,'subtotal');
  assert.equal(us(w).ok,true);
});
test('Refuse false matches for incomplete and conflicting evidence',()=>{
  for(const s of [w+'\nTOTAL 7.61',w.replace('10.00','10.0O'),w.replace('7.61','7.6'),w.replace(/CHANGE DUE.*/,''),
    w.replace('3.28','３．２Ｏ'),w+'\nCASH BACK 0.00',w+'\nREFUND 0.25',w+'\nUNKNOWN 12.30',w.replace('10.00','1.00'),'TOTAL 0.00','',w+'\nVOID 2.22'])assert.equal(us(s).ok,false,s);
});
test('What was handed over cannot be inferred from printed numbers',()=>{
  const a=us(w,{cash:'10.00',change:'2.29'});assert.equal(a.problems[0].code,'actualchange');
  assert.equal(us(w,{change:'2.39',discount:'0.50'}).ok,false);
  assert.equal(us(w,{change:'2.39',cash:'10.00'}).ok,true);
  assert.equal(us(w,{change:'2,39'}).ok,false);
  assert.equal(us(examples.abc.text,{gift:'10.00'}).ok,false);
});
