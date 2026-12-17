/*
 * store.js - menu + bill storage (sirf browser me chalta hai).
 * Default menu data/menu.json se aata hai. Menu page par badlav karne par badla hua menu
 * is browser (localStorage) me rehta hai aur "Reset" dabane tak wahi chalta hai.
 */
import defaultMenu from '@/data/menu.json';

const MENU_KEY = 'kirana_menu_v1';
const BILLS_KEY = 'kirana_bills_v1';
const CART_KEY = 'kirana_cart_v1';
const COUNTER_KEY = 'kirana_billno_v1';
export const UNITS = ['kg', 'litre', 'packet', 'piece', 'dozen'];

function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function set(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function del(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

export function makeId(name) {
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  return slug + '-' + Math.random().toString(36).slice(2, 6);
}

export function validate(m) {
  if (!m || !Array.isArray(m.items)) throw new Error('Menu ka format galat hai (items list chahiye)');
  const seen = {};
  const items = [];
  m.items.forEach(function (i) {
    if (!i || !i.name || isNaN(Number(i.price)) || Number(i.price) < 0) return;
    const id = i.id && !seen[i.id] ? String(i.id) : makeId(i.name);
    seen[id] = true;
    const it = {
      id: id,
      name: String(i.name).trim(),
      aliases: Array.isArray(i.aliases) ? i.aliases.map(function (a) { return String(a).trim(); }).filter(Boolean) : [],
      price: Number(i.price),
      unit: UNITS.indexOf(i.unit) > -1 ? i.unit : 'kg'
    };
    const hp = Number(i.halfPrice);
    // aadha kilo / aadha litre ka alag rate (optional); sirf kg aur litre wale items me
    if (i.halfPrice !== '' && i.halfPrice != null && hp >= 0 && (it.unit === 'kg' || it.unit === 'litre')) it.halfPrice = hp;
    items.push(it);
  });
  return { shop: m.shop ? String(m.shop) : 'Meri Dukaan', version: m.version || 1, items: items };
}

function round2(n) { return Math.round(n * 100) / 100; }
// 0.5, 1.5, 2.5 ... par aadhe ka alag rate lagta hai: 1.5 kg = 1 x rate + aadha rate
export function priceFor(item, qty) {
  if (item.halfPrice == null) return round2(item.price * qty);
  const whole = Math.floor(qty + 1e-9), rest = Math.round((qty - whole) * 1000) / 1000;
  if (rest === 0.5) return round2(whole * item.price + item.halfPrice);
  return round2(item.price * qty);
}

export function defaultMenuCopy() { return validate(defaultMenu); }

export function loadMenu() {
  const raw = get(MENU_KEY);
  if (raw) {
    try {
      const o = JSON.parse(raw);
      if (o && o.edited) return validate(o.menu);
    } catch (e) { /* kharab data: default menu chalao */ }
  }
  return defaultMenuCopy();
}
export function saveMenu(menu) { return set(MENU_KEY, JSON.stringify({ edited: true, menu: menu })); }
export function resetMenu() { del(MENU_KEY); }
export function isEdited() { return !!get(MENU_KEY); }

// ----- bills -----
function loadBills() { try { return JSON.parse(get(BILLS_KEY)) || []; } catch (e) { return []; } }
export function nextBillNo() { return (parseInt(get(COUNTER_KEY), 10) || 0) + 1; }
export function saveBill(bill) {
  const bills = loadBills();
  bills.push(bill);
  set(BILLS_KEY, JSON.stringify(bills.slice(-500)));
  set(COUNTER_KEY, String(bill.no));
}
export function today() {
  const d = new Date(), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const list = loadBills().filter(function (b) { return b.ts >= start; });
  return { count: list.length, total: list.reduce(function (s, b) { return s + b.total; }, 0) };
}

// ----- cart (refresh ke baad bhi bacha rahe) -----
export function loadCart() { try { return JSON.parse(get(CART_KEY)) || []; } catch (e) { return []; } }
export function saveCart(c) { set(CART_KEY, JSON.stringify(c)); }
