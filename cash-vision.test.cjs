'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { detect, detectPixels } = require('./cash-vision.js');

function photograph(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const colour = paint(x, y);
      data.set([...colour, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

test('marks distinct circular and rectangular cash candidates from a portrait photo', () => {
  const pixels = photograph(120, 180, (x, y) => {
    if ((x - 25) ** 2 + (y - 43) ** 2 <= 12 ** 2) return [115, 111, 99];
    if (x >= 24 && x < 99 && y >= 92 && y < 129) return [195, 162, 129];
    return [243, 241, 239];
  });
  const [coin, note, ...extra] = detectPixels(pixels);
  assert.deepEqual(extra, []);
  assert.deepEqual(coin, { x: 13 / 120, y: 31 / 180, w: 25 / 120, h: 25 / 180, kind: 'coin' });
  assert.deepEqual(note, { x: 24 / 120, y: 92 / 180, w: 75 / 120, h: 37 / 180, kind: 'note' });
  assert.equal(Object.hasOwn(coin, 'denomination'), false);
});

test('keeps overlapping coins as one unclassified area for visual review', () => {
  const pixels = photograph(100, 100, (x, y) => {
    return ((x - 38) ** 2 + (y - 50) ** 2 <= 15 ** 2 || (x - 59) ** 2 + (y - 50) ** 2 <= 15 ** 2)
      ? [194, 186, 172] : [29, 28, 30];
  });
  const matches = detectPixels(pixels);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].kind, 'unknown');
});

test('a busy background, a cropped shape, or a blank image produces no candidates', () => {
  assert.deepEqual(detectPixels(photograph(120, 100, (x, y) => (x + y) % 2 ? [235, 230, 225] : [15, 22, 18])), []);
  assert.deepEqual(detectPixels(photograph(120, 100, (x, y) => (x - 6) ** 2 + (y - 45) ** 2 <= 16 ** 2 ? [80, 70, 65] : [230, 230, 229])), []);
  assert.deepEqual(detectPixels(photograph(120, 100, () => [240, 240, 245])), []);
  assert.deepEqual(detect(null), []);
});

const {liveCounter, noteValue, count} = require('./cash-vision.js');

test('the live counter requires two observations, forgets absent cash and never adds frames', () => {
  const frame = [{kind:'note',x:.1,y:.25,w:.65,h:.23},{kind:'coin',x:.14,y:.7,w:.09,h:.06}];
  const observe=liveCounter();
  assert.deepEqual(observe(frame),[]);
  for(let i=0;i<100;i++) assert.deepEqual(count(observe(frame)),{notes:1,coins:1,unknown:0});
  assert.deepEqual(observe([]),[]);
  assert.deepEqual(observe(frame),[]);
  assert.deepEqual(count(observe(frame)),{notes:1,coins:1,unknown:0});
  assert.deepEqual(count([{kind:'unknown',value:2000},{kind:'coin',ignored:true},{kind:'unknown'}]),{notes:1,coins:0,unknown:1});
});

test('cash slot with a busy border counts a whole sheet only after it exits', () => {
  const payout=height=>photograph(240,280,(x,y)=>{
    if(x<21||x>219||y<47||y>260) return [200,191,189];
    if(x>=45&&x<195&&y>=70&&y<70+height) return [180,207,222];
    return [20,20,20];
  });
  assert.deepEqual(count(detectPixels(payout(0))),{notes:0,coins:0,unknown:0});
  assert.equal(count(detectPixels(payout(25))).notes,0);
  assert.equal(count(detectPixels(payout(75))).notes,1);
});

test('separate tilted paper is detected without guessing amounts from dimensions',()=>{
  const pixels=photograph(260,240,(x,y)=>{
    const dx=x-130,dy=y-120,a=.35;
    return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<75 && Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<35
      ? [170,190,226] : [19,24,26];
  });
  assert.equal(detectPixels(pixels)[0].kind,'note');
});

test('note OCR accepts isolated yen amounts and rejects mixed values and serial digits',()=>{
  for (const [text,expected] of [['１，０００',1000],['2,000円',2000],['5000\n5000',5000],['10,000',10000],['1231000',null],['1000 5000',null],['500',null],['',null]]) {
    assert.equal(noteValue(text),expected,text);
  }
});

test('Opposite note corners must agree, including uncertain OCR digits', () => {
  const { noteValue } = require('./cash-vision.js');
  assert.equal(noteValue('2000\n9000'), null);
  assert.equal(noteValue('5000\n2000'), null);
  assert.equal(noteValue('10,000\n10000'), 10000);
  assert.equal(noteValue('５０００'), 5000);
});
