'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '../public/replay-space.js'), 'utf8');
const start = src.indexOf('  function fvgZonesAt(');
const end = src.indexOf('  function fvgInstances(', start);
assert.ok(start >= 0 && end > start);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src.slice(start, end), ctx);

function scan(bars) {
  const zones = [];
  for (let b = 1; b < bars.length; b++) {
    const a = b >= 2 ? bars[b - 2] : null;
    const found = ctx.fvgZonesAt(a, bars[b - 1], bars[b], b);
    for (const z of found) zones.push(JSON.parse(JSON.stringify(z)));
  }
  return zones;
}

test('Asia/open price gap up produces one clean gap zone without duplicate overlapping FVG boxes', () => {
  const bars = [
    { low: 100, high: 104 }, // 0: pre-gap
    { low: 99,  high: 104 }, // 1: last pre-gap candle
    { low: 155, high: 164 }, // 2: first post-gap candle (Asia gap up)
    { low: 162, high: 166 }, // 3: second post-gap candle
  ];
  assert.deepEqual(scan(bars), [
    { first: 1, last: 2, low: 104, high: 155, up: true, gap: true },
  ]);
});

test('price gap down produces one clean bearish gap zone without duplicate overlapping FVG boxes', () => {
  const bars = [
    { low: 200, high: 205 },
    { low: 199, high: 204 },
    { low: 140, high: 150 },
    { low: 135, high: 142 },
  ];
  assert.deepEqual(scan(bars), [
    { first: 1, last: 2, low: 150, high: 199, up: false, gap: true },
  ]);
});

test('normal three-candle bullish and bearish FVGs still detect across [b-2, b]', () => {
  const bull = [
    { low: 100, high: 105 },
    { low: 103, high: 120 },
    { low: 115, high: 122 },
  ];
  assert.deepEqual(scan(bull), [
    { first: 0, last: 2, low: 105, high: 115, up: true },
  ]);

  const bear = [
    { low: 115, high: 120 },
    { low: 100, high: 117 },
    { low: 98,  high: 105 },
  ];
  assert.deepEqual(scan(bear), [
    { first: 0, last: 2, low: 105, high: 115, up: false },
  ]);
});
