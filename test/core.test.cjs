const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../src/core.cjs');

function shop() {
  const s = MS.newState();
  s.materials.push({ id: 'wax', name: 'Soy wax', unit: 'oz', qty: 80, reorder: 20, cost: 0.25, supplier: 'WaxCo' });
  s.materials.push({ id: 'jar', name: 'Jar', unit: 'pcs', qty: 10, reorder: 5, cost: 2, supplier: '' });
  s.products.push({ id: 'c', name: 'Candle', stock: 0, recipe: [{ matId: 'wax', qty: 8 }, { matId: 'jar', qty: 1 }] });
  return s;
}

test('product cost uses average material costs', () => { assert.equal(MS.productCost(shop(), shop().products[0]), 4); });
test('canMake is limited by the scarcest material', () => { assert.equal(MS.canMake(shop(), shop().products[0]), 10); });
test('canMake is null for an empty recipe', () => { assert.equal(MS.canMake(shop(), { recipe: [] }), null); });

test('purchase re-weights the average cost', () => {
  const s = shop();
  assert.equal(MS.applyPurchase(s, 'wax', 20, 10).ok, true);   // 20 oz at 0.50
  assert.equal(s.materials[0].qty, 100);
  assert.equal(s.materials[0].cost, 0.3);                       // (80*0.25 + 10) / 100
});

test('purchase validates input', () => {
  const s = shop();
  assert.equal(MS.applyPurchase(s, 'nope', 1, 1).ok, false);
  assert.equal(MS.applyPurchase(s, 'wax', 0, 1).ok, false);
  assert.equal(MS.applyPurchase(s, 'wax', 1, -1).ok, false);
});

test('batch deducts materials and adds finished stock', () => {
  const s = shop();
  const r = MS.applyBatch(s, 'c', 5);
  assert.equal(r.ok, true);
  assert.equal(r.cost, 20);
  assert.equal(s.materials[0].qty, 40);
  assert.equal(s.materials[1].qty, 5);
  assert.equal(s.products[0].stock, 5);
});

test('batch refuses when short and changes nothing', () => {
  const s = shop();
  const r = MS.applyBatch(s, 'c', 11);
  assert.equal(r.ok, false);
  assert.match(r.error, /Jar/);
  assert.equal(s.materials[0].qty, 80);
  assert.equal(s.products[0].stock, 0);
});

test('sale reduces stock and refuses overselling', () => {
  const s = shop(); MS.applyBatch(s, 'c', 3);
  assert.equal(MS.applySale(s, 'c', 2).ok, true);
  assert.equal(s.products[0].stock, 1);
  assert.equal(MS.applySale(s, 'c', 5).ok, false);
});

test('low stock and shopping list', () => {
  const s = shop(); MS.applyBatch(s, 'c', 8);   // wax 16, jars 2
  assert.deepEqual(MS.lowStock(s).map(m => m.id).sort(), ['jar', 'wax']);
  const list = MS.shoppingList(s);
  assert.match(list, /Soy wax: buy about 24 oz \(have 16\) from WaxCo/);
  assert.match(list, /Jar: buy about 8 pcs/);
});

test('log records actions newest first', () => {
  const s = shop(); MS.applyBatch(s, 'c', 1); MS.applySale(s, 'c', 1);
  assert.equal(s.log[0].type, 'sale'); assert.equal(s.log[1].type, 'batch');
});

test('materials CSV round trip keeps quotes and commas', () => {
  const s = shop(); s.materials[0].name = 'Wax, "premium"';
  const back = MS.materialsFromCSV(MS.materialsToCSV(s));
  assert.equal(back.length, 2);
  assert.equal(back[0].name, 'Wax, "premium"');
  assert.equal(back[0].qty, 80);
  assert.equal(back[1].cost, 2);
});
