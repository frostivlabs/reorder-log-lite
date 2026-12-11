/* Frostiv Maker Stock core. Pure functions, no dependencies. */
(function (root) {
  'use strict';
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r4(v) { return Math.round(v * 10000) / 10000; }

  function newState() { return { materials: [], products: [], log: [] }; }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function entry(s, type, text) { s.log.unshift({ t: Date.now(), type: type, text: text }); if (s.log.length > 500) s.log.length = 500; }

  // Record a purchase: stock goes up and the average cost is re-weighted.
  function applyPurchase(s, matId, qty, totalPaid) {
    var m = byId(s.materials, matId); qty = num(qty); totalPaid = num(totalPaid);
    if (!m) return { ok: false, error: 'Pick a material.' };
    if (qty <= 0) return { ok: false, error: 'Quantity must be more than zero.' };
    if (totalPaid < 0) return { ok: false, error: 'Total paid cannot be negative.' };
    var oldQty = Math.max(0, num(m.qty));
    var oldValue = oldQty * num(m.cost);
    var newQty = oldQty + qty;
    m.cost = r4((oldValue + totalPaid) / newQty);
    m.qty = r4(num(m.qty) + qty);
    entry(s, 'purchase', 'Bought ' + qty + ' ' + m.unit + ' of ' + m.name + ' for $' + r2(totalPaid));
    return { ok: true };
  }

  // Cost to make one item from current average material costs.
  function productCost(s, p) {
    return r2((p.recipe || []).reduce(function (sum, line) {
      var m = byId(s.materials, line.matId);
      return sum + (m ? num(m.cost) * num(line.qty) : 0);
    }, 0));
  }

  // How many items can be made from what is on hand. null when the recipe is empty.
  function canMake(s, p) {
    var lines = (p.recipe || []).filter(function (l) { return num(l.qty) > 0; });
    if (!lines.length) return null;
    var best = Infinity;
    lines.forEach(function (l) {
      var m = byId(s.materials, l.matId);
      var n = m ? Math.floor((num(m.qty) + 1e-9) / num(l.qty)) : 0;
      if (n < best) best = n;
    });
    return best === Infinity ? null : Math.max(0, best);
  }

  // Make a batch: deduct materials, add finished stock. Refuses if short.
  function applyBatch(s, prodId, n) {
    var p = byId(s.products, prodId); n = Math.floor(num(n));
    if (!p) return { ok: false, error: 'Pick a product.' };
    if (n <= 0) return { ok: false, error: 'Batch size must be at least 1.' };
    if (!(p.recipe || []).length) return { ok: false, error: 'Add materials to the recipe first.' };
    var short = [];
    p.recipe.forEach(function (l) {
      var m = byId(s.materials, l.matId); var need = num(l.qty) * n;
      if (!m || num(m.qty) + 1e-9 < need) short.push({ name: m ? m.name : 'Missing material', need: r4(need), have: m ? r4(m.qty) : 0, unit: m ? m.unit : '' });
    });
    if (short.length) return { ok: false, error: 'Not enough ' + short.map(function (x) { return x.name + ' (need ' + x.need + ', have ' + x.have + ')'; }).join(', '), short: short };
    var cost = productCost(s, p) * n;
    p.recipe.forEach(function (l) { var m = byId(s.materials, l.matId); m.qty = r4(num(m.qty) - num(l.qty) * n); });
    p.stock = Math.floor(num(p.stock)) + n;
    entry(s, 'batch', 'Made ' + n + ' x ' + p.name + ' (materials about $' + r2(cost) + ')');
    return { ok: true, cost: r2(cost) };
  }

  function applySale(s, prodId, n) {
    var p = byId(s.products, prodId); n = Math.floor(num(n));
    if (!p) return { ok: false, error: 'Pick a product.' };
    if (n <= 0) return { ok: false, error: 'Quantity must be at least 1.' };
    if (n > num(p.stock)) return { ok: false, error: 'Only ' + Math.floor(num(p.stock)) + ' of ' + p.name + ' in stock.' };
    p.stock = Math.floor(num(p.stock)) - n;
    entry(s, 'sale', 'Sold or gave away ' + n + ' x ' + p.name);
    return { ok: true };
  }

  function lowStock(s) {
    return s.materials.filter(function (m) { return num(m.reorder) > 0 && num(m.qty) <= num(m.reorder); });
  }

  // Plain-text shopping list for materials at or below the reorder level, topping up to 2x reorder.
  function shoppingList(s) {
    return lowStock(s).map(function (m) {
      var want = Math.max(num(m.reorder) * 2 - num(m.qty), 0);
      return m.name + ': buy about ' + r4(want) + ' ' + m.unit + ' (have ' + r4(m.qty) + ')' + (m.supplier ? ' from ' + m.supplier : '');
    }).join('\n');
  }

  function csvEscape(v) { var t = String(v == null ? '' : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  function materialsToCSV(s) {
    var rows = [['name', 'unit', 'qty', 'reorder', 'cost', 'supplier']];
    s.materials.forEach(function (m) { rows.push([m.name, m.unit, m.qty, m.reorder, m.cost, m.supplier || '']); });
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n') + '\n';
  }
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; rows.push(row); row = []; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
  }
  var seq = 0;
  function uid() { seq++; return 'm' + Date.now().toString(36) + seq + Math.random().toString(36).slice(2, 6); }
  function materialsFromCSV(text) {
    var rows = parseCSV(text); if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {}; head.forEach(function (h, i) { o[h] = r[i] == null ? '' : r[i]; });
      return { id: uid(), name: o.name || 'Material', unit: o.unit || 'pcs', qty: num(o.qty), reorder: num(o.reorder), cost: num(o.cost), supplier: o.supplier || '' };
    });
  }

  var api = { newState: newState, byId: byId, applyPurchase: applyPurchase, productCost: productCost, canMake: canMake,
    applyBatch: applyBatch, applySale: applySale, lowStock: lowStock, shoppingList: shoppingList,
    materialsToCSV: materialsToCSV, materialsFromCSV: materialsFromCSV, parseCSV: parseCSV, uid: uid, r2: r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MS = api;
})(typeof window !== 'undefined' ? window : this);
