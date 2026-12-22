const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { webcrypto } = require('node:crypto');

function loadDice(){
  const code = fs.readFileSync(path.join(__dirname, '..', 'app-dice.js'), 'utf8');
  const ctx = { window: { crypto: webcrypto }, crypto: webcrypto, console, Math, parseInt, isNaN, Set, Array, Object, JSON, String, Number, setTimeout, clearTimeout, document: { getElementById: () => null, querySelectorAll: () => [] }, showToast(){}, addJournal(){}, playSound(){}, saveGameState(){}, renderAll(){}, nextRollUid: () => 1, nowTime: () => 0, escapeHtml: s => s, escapeAttr: s => s, icon: () => '', state: { diceHistory: [], savedRolls: [] }, activeRoll: null, activeSpell: null };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

test('validateExpression accepts common formulas', () => {
  const c = loadDice();
  ['1d20+5','2d6+3','4d6kh3','2d20kl1+2','1d8+1d6','8d6','3d4+3','100d1000'].forEach(f => assert.equal(c.validateExpression(f).valid, true, f));
});
test('validateExpression rejects bad formulas', () => {
  const c = loadDice();
  ['abc','1d1','0d6','101d6','1d6kh9','1d6+','d','1d6*2'].forEach(f => assert.equal(c.validateExpression(f).valid, false, f));
});
test('parseDiceExpression totals and keep-highest', () => {
  const c = loadDice();
  const r = c.parseDiceExpression('4d6kh3');
  assert.equal(r.allDice.length, 4);
  assert.equal(r.allDice.filter(d => d.selected).length, 3);
  const kept = r.allDice.filter(d => d.selected).map(d => d.value).sort((a,b)=>a-b);
  const all = r.allDice.map(d => d.value).sort((a,b)=>a-b);
  assert.deepEqual(kept, all.slice(1));
  assert.equal(r.total, kept.reduce((a,b)=>a+b,0));
});
test('parseDiceExpression modifiers and signs', () => {
  const c = loadDice();
  const r = c.parseDiceExpression('1d20+5-2');
  assert.equal(r.modifier, 3);
  assert.equal(r.total, r.allDice[0].value + 3);
});
test('getSelectedSum respects spent and modifierUsed', () => {
  const c = loadDice();
  c.activeRoll = { dice: [{ id:0, value:6, sides:6, sign:'+', selected:true, spent:false }], modifier:3, modifierUsed:false };
  assert.equal(c.getSelectedSum(), 9);
  c.activeRoll.dice[0].spent = true;
  assert.equal(c.getSelectedSum(), 0);
  c.activeRoll.modifierUsed = true;
  c.activeRoll.dice = [];
  assert.equal(c.getSelectedSum(), 0);
});
