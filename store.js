/*
 * store.js - menu + bill storage.
 * Menu comes from menu.json (the "code" menu). If the shopkeeper edits the menu on
 * menu.html, the edited copy is kept in this browser (localStorage) and wins over menu.json
 * until "Reset" is pressed.
 */
(function (root) {
  'use strict';
  var MENU_KEY = 'kirana_menu_v1';
  var BILLS_KEY = 'kirana_bills_v1';
  var CART_KEY = 'kirana_cart_v1';
  var COUNTER_KEY = 'kirana_billno_v1';
  var UNITS = ['kg', 'litre', 'packet', 'piece', 'dozen'];

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  function makeId(name) {
    var slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    return slug + '-' + Math.random().toString(36).slice(2, 6);
  }

  function validate(m) {
    if (!m || !Array.isArray(m.items)) throw new Error('Menu ka format galat hai (items list chahiye)');
    var seen = {};
    var items = [];
    m.items.forEach(function (i) {
      if (!i || !i.name || isNaN(Number(i.price)) || Number(i.price) < 0) return;
      var id = i.id && !seen[i.id] ? String(i.id) : makeId(i.name);
      seen[id] = true;
      items.push({
        id: id,
        name: String(i.name).trim(),
        aliases: Array.isArray(i.aliases) ? i.aliases.map(function (a) { return String(a).trim(); }).filter(Boolean) : [],
        price: Number(i.price),
        unit: UNITS.indexOf(i.unit) > -1 ? i.unit : 'kg'
      });
      var it = items[items.length - 1];
      var hp = Number(i.halfPrice);
      // aadha kilo / aadha litre ka alag rate (optional); sirf kg aur litre wale items me
      if (i.halfPrice !== '' && i.halfPrice != null && hp >= 0 && (it.unit === 'kg' || it.unit === 'litre')) it.halfPrice = hp;
    });
    return { shop: m.shop ? String(m.shop) : 'Meri Dukaan', version: m.version || 1, items: items };
  }

  function round2(n) { return Math.round(n * 100) / 100; }
  // 0.5, 1.5, 2.5 ... par aadhe ka alag rate lagta hai: 1.5 kg = 1 x rate + aadha rate
  function priceFor(item, qty) {
    if (item.halfPrice == null) return round2(item.price * qty);
    var whole = Math.floor(qty + 1e-9), rest = Math.round((qty - whole) * 1000) / 1000;
    if (rest === 0.5) return round2(whole * item.price + item.halfPrice);
    return round2(item.price * qty);
  }

  function fetchDefault() {
    return fetch('menu.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('menu.json nahi mila (' + r.status + ')');
      return r.json();
    }).then(validate);
  }

  function loadMenu() {
    var raw = get(MENU_KEY);
    if (raw) {
      try {
        var o = JSON.parse(raw);
        if (o && o.edited) return Promise.resolve(validate(o.menu));
      } catch (e) { /* fall through to menu.json */ }
    }
    return fetchDefault();
  }
  function saveMenu(menu) { return set(MENU_KEY, JSON.stringify({ edited: true, menu: menu })); }
  function resetMenu() { del(MENU_KEY); }
  function isEdited() { return !!get(MENU_KEY); }

  // ----- bills -----
  function loadBills() { try { return JSON.parse(get(BILLS_KEY)) || []; } catch (e) { return []; } }
  function nextBillNo() {
    var n = parseInt(get(COUNTER_KEY), 10) || 0;
    return n + 1;
  }
  function saveBill(bill) {
    var bills = loadBills();
    bills.push(bill);
    set(BILLS_KEY, JSON.stringify(bills.slice(-500)));
    set(COUNTER_KEY, String(bill.no));
  }
  function today() {
    var d = new Date(), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var list = loadBills().filter(function (b) { return b.ts >= start; });
    return { count: list.length, total: list.reduce(function (s, b) { return s + b.total; }, 0) };
  }

  // ----- cart (survives refresh) -----
  function loadCart() { try { return JSON.parse(get(CART_KEY)) || []; } catch (e) { return []; } }
  function saveCart(c) { set(CART_KEY, JSON.stringify(c)); }

  root.Store = {
    UNITS: UNITS, makeId: makeId, validate: validate, priceFor: priceFor,
    loadMenu: loadMenu, saveMenu: saveMenu, resetMenu: resetMenu, isEdited: isEdited,
    nextBillNo: nextBillNo, saveBill: saveBill, today: today,
    loadCart: loadCart, saveCart: saveCart
  };
})(window);
