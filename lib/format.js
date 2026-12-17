/* format.js - paisa, quantity aur slip ka text banane wale chhote helpers */
import Parser from '@/lib/parser';

export function num(n) { return String(Number(Number(n).toFixed(2))); }
export function money(n) { return '₹' + num(n); }
export function trimQ(q) { return String(Math.round(q * 1000) / 1000); }
export function round3(n) { return Math.round(n * 1000) / 1000; }

export function fmtQty(q, unit) {
  if (unit === 'kg') return q < 1 ? Math.round(q * 1000) + ' g' : trimQ(q) + ' kg';
  if (unit === 'litre') return q < 1 ? Math.round(q * 1000) + ' ml' : trimQ(q) + ' L';
  if (unit === 'dozen') return trimQ(q) + ' dozen';
  if (unit === 'packet') return trimQ(q) + ' pkt';
  return trimQ(q) + ' pc';
}
export function stepFor(unit) { return unit === 'kg' || unit === 'litre' ? 0.25 : 1; }
export function halfLabel(unit) { return unit === 'litre' ? '½ L' : '½ kg'; }
export const UNIT_SHORT = { kg: 'kg', litre: 'L', packet: 'pkt', piece: 'pc', dozen: 'dozen' };

export function rateText(it) {
  return money(it.price) + ' / ' + it.unit + (it.halfPrice != null ? ' · ' + halfLabel(it.unit) + ' ' + money(it.halfPrice) : '');
}

// slip line ka rate: aadhe ka rate laga ho to woh bhi likho, warna "x rate"
export function slipRate(l) {
  return l.half != null ? '(' + money(l.rate) + ', ' + halfLabel(l.unit) + ' ' + money(l.half) + ')' : 'x ' + money(l.rate);
}

export function billDate(ts) {
  return new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function slipText(b) {
  const out = ['*' + b.shop + '*', 'Bill #' + b.no + ' | ' + billDate(b.ts), '------------------'];
  b.lines.forEach(function (l) { out.push(l.name + ' - ' + fmtQty(l.qty, l.unit) + ' ' + slipRate(l) + ' = ' + money(l.amount)); });
  out.push('------------------', '*Total: ' + money(b.total) + '*', 'Dhanyavaad!');
  return out.join('\n');
}

export function matchesSearch(it, q) {
  if (!q) return true;
  return [it.name].concat(it.aliases).some(function (n) { return Parser.norm(n).indexOf(q) > -1; });
}

// browser ke 5 andaazon me se wo chuno jo menu se sabse achha mile
function altScore(text, menu) {
  const res = Parser.parse(text, menu);
  let s = 0;
  res.lines.forEach(function (ln) { s += ln.score - (ln.warn ? 0.2 : 0); });
  return s - res.unknown.length * 0.75;
}
export function bestAlternative(result, menu) {
  let best = result[0].transcript;
  if (!menu) return best;
  let bestScore = altScore(best, menu);
  for (let k = 1; k < result.length; k++) {
    const sc = altScore(result[k].transcript, menu);
    if (sc > bestScore + 0.01) { best = result[k].transcript; bestScore = sc; }
  }
  return best;
}
