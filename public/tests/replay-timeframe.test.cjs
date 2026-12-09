const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'replay-space.js'), 'utf8');
const start = source.indexOf('  /* TradingView-style timeframe entry');
const end = source.indexOf('  function lowerBound', start);
const tfsStart = source.indexOf('  var TFS = [');
const tfsEnd = source.indexOf('  var STYLE_DEFAULT =', tfsStart);
assert.ok(start >= 0 && end > start && tfsStart >= 0 && tfsEnd > tfsStart);
const ctx = { uid: () => 'u1', FAV_TF_KEY: 'tj_replay_fav_tfs' };
vm.createContext(ctx);
vm.runInContext(source.slice(tfsStart, tfsEnd) + '\n' + source.slice(start, end), ctx);

test('plain minute shortcuts normalize to supported resolutions', () => {
  assert.equal(ctx.normalizeTfInput('3'), '3m');
  assert.equal(ctx.normalizeTfInput('3', false), null);
  assert.equal(ctx.normalizeTfInput('5'), '5m');
  assert.equal(ctx.normalizeTfInput('15'), '15m');
  assert.equal(ctx.normalizeTfInput('30m'), '30m');
});

test('hour, day, week and month suffixes normalize like TradingView', () => {
  assert.equal(ctx.normalizeTfInput('1h'), '1h');
  assert.equal(ctx.normalizeTfInput('60'), '1h');
  assert.equal(ctx.normalizeTfInput('4h'), '4h');
  assert.equal(ctx.normalizeTfInput('240'), '4h');
  assert.equal(ctx.normalizeTfInput('1d'), '1D');
  assert.equal(ctx.normalizeTfInput('1w'), '1W');
  assert.equal(ctx.normalizeTfInput('1M'), '1M');
  assert.equal(ctx.normalizeTfInput('3M'), '3M');
});

test('invalid values are rejected without guessing', () => {
  for (const value of ['', '0', '2h', '7x', 'm', '12', '121212', '1234567']) assert.equal(ctx.normalizeTfInput(value), null, value);
});

test('prefix filter blocks nonsensical entries like 121212 and respects M3 availability', () => {
  assert.equal(ctx.tfInputCanAccept('', '1', false), true);
  assert.equal(ctx.tfInputCanAccept('1', '2', false), false);
  assert.equal(ctx.tfInputCanAccept('1', '5', false), true);
  assert.equal(ctx.tfInputCanAccept('15', '1', false), false);
  assert.equal(ctx.tfInputCanAccept('', '7', false), false);
  assert.equal(ctx.tfInputCanAccept('', 'm', false), false);
  assert.equal(ctx.tfInputCanAccept('3', 'm', false), false);
  assert.equal(ctx.tfInputCanAccept('3', 'm', true), true);
  assert.equal(ctx.tfInputCanAccept('3', '0', false), true);
  assert.equal(ctx.tfInputCanAccept('3', 'M', false), true);
  assert.deepEqual(Array.from(ctx.tfInputSuggestions('1', false)), ['15m', '1h', '1D', '1W', '1M']);
  assert.deepEqual(Array.from(ctx.normFavTfs(['1D', '3m', '30m', '1h', '1h'], false)), ['30m', '1h', '1D']);
  assert.deepEqual(Array.from(ctx.normFavTfs(['1D', '3m', '30m'], true)), ['3m', '30m', '1D']);
});

test('3m availability reads the nested published M3 metadata', () => {
  const fnStart = source.indexOf('  function isTfAvailable');
  const fnEnd = source.indexOf('  function updateTfButtons', fnStart);
  assert.ok(fnStart >= 0 && fnEnd > fnStart);
  const availabilityCtx = { S: {} };
  vm.createContext(availabilityCtx);
  vm.runInContext(
    `var S = { sess: {
      d: { m3: { m3Start: 100 }, T: [200] },
      cur: 0
    } };\n${source.slice(fnStart, fnEnd)}`,
    availabilityCtx
  );
  assert.equal(availabilityCtx.isTfAvailable('3m'), true);
});
