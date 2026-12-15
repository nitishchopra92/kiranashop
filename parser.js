/*
 * parser.js - turns spoken / typed Hinglish or Hindi text into cart lines.
 *   "1 kilo cheeni 2 maggi"  ->  [{item: cheeni, qty: 1}, {item: maggi, qty: 2}]
 * Works in the browser (window.Parser) and in Node (module.exports) for testing.
 */
(function (root) {
  'use strict';

  // ---------- text normalising ----------
  function norm(s) {
    s = String(s == null ? '' : s).normalize('NFD').toLowerCase();
    s = s.replace(/[०-९]/g, function (d) { return String(d.charCodeAt(0) - 0x0966); }); // Devanagari digits
    s = s.replace(/़/g, '').replace(/ँ/g, 'ं');   // drop nukta, chandrabindu -> anusvara
    s = s.replace(/[̀-ͯ]/g, '');                        // strip Latin accents
    s = s.replace(/[,;।]/g, ' | ');                          // , ; | are item separators
    s = s.replace(/(\d)([^\d\s.\/|])/g, '$1 $2');                 // 500g -> 500 g
    s = s.replace(/[^\p{L}\p{M}\p{N}.\/|\s]/gu, ' ');
    s = s.replace(/\.(?!\d)/g, ' ').replace(/([^\d])\./g, '$1 ');  // keep only decimal dots
    return s.replace(/\s+/g, ' ').trim();
  }

  function mapNorm(o) {
    var r = Object.create(null);
    Object.keys(o).forEach(function (k) { r[norm(k)] = o[k]; });
    return r;
  }
  function setNorm(arr) {
    var r = Object.create(null);
    arr.forEach(function (k) { r[norm(k)] = true; });
    return r;
  }

  // ---------- word lists ----------
  var NUMW = mapNorm({
    ek: 1, one: 1, 'एक': 1,
    do: 2, two: 2, 'दो': 2,
    teen: 3, tin: 3, three: 3, 'तीन': 3,
    char: 4, chaar: 4, four: 4, 'चार': 4,
    panch: 5, paanch: 5, five: 5, 'पांच': 5,
    chhe: 6, chhah: 6, six: 6, 'छह': 6, 'छे': 6,
    saat: 7, seven: 7, 'सात': 7,
    aath: 8, eight: 8, 'आठ': 8,
    nau: 9, nine: 9, 'नौ': 9,
    das: 10, ten: 10, 'दस': 10,
    gyarah: 11, 'ग्यारह': 11,
    barah: 12, 'बारह': 12,
    bees: 20, 'बीस': 20,
    pachees: 25, 'पच्चीस': 25,
    pachas: 50, 'पचास': 50,
    aadha: 0.5, adha: 0.5, half: 0.5, 'आधा': 0.5, 'आधी': 0.5,
    dedh: 1.5, 'डेढ़': 1.5,
    dhai: 2.5, dhaai: 2.5, adhai: 2.5, 'ढाई': 2.5,
    sava: 1.25, 'सवा': 1.25
  });
  var SAU = setNorm(['sau', 'सौ']);
  var SEP = setNorm(['aur', 'और', 'and', 'plus', 'phir', 'फिर', 'tatha', 'तथा']);
  var FILL = setNorm([
    'de', 'dena', 'dijiye', 'dijie', 'chahiye', 'bhaiya', 'bhai', 'ji', 'please', 'plz', 'mujhe', 'humko', 'hume',
    'add', 'karo', 'kar', 'ka', 'ki', 'ke', 'ko', 'wala', 'wali', 'vala', 'vali', 'bhi', 'the',
    'दे', 'देना', 'दीजिए', 'चाहिए', 'भैया', 'भाई', 'जी', 'मुझे', 'को', 'का', 'की', 'के', 'वाला', 'वाली', 'भी', 'करो', 'कर', 'ऐड'
  ]);
  var UNITW = mapNorm({
    kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', 'किलो': 'kg', 'किलोग्राम': 'kg', 'केजी': 'kg',
    g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', 'ग्राम': 'g',
    paav: 'paav', pav: 'paav', 'पाव': 'paav',
    l: 'l', ltr: 'l', litre: 'l', liter: 'l', litres: 'l', 'लीटर': 'l', 'लिटर': 'l',
    ml: 'ml', 'एमएल': 'ml',
    packet: 'packet', packets: 'packet', pkt: 'packet', 'पैकेट': 'packet',
    piece: 'piece', pieces: 'piece', pcs: 'piece', pc: 'piece', 'पीस': 'piece', 'नग': 'piece',
    dozen: 'dozen', darjan: 'dozen', 'दर्जन': 'dozen'
  });
  var UNIT_INFO = {
    kg: { cat: 'w', f: 1 }, g: { cat: 'w', f: 0.001 }, paav: { cat: 'w', f: 0.25 },
    l: { cat: 'v', f: 1 }, ml: { cat: 'v', f: 0.001 },
    packet: { cat: 'c', f: 1 }, piece: { cat: 'c', f: 1 }, dozen: { cat: 'c', f: 12 }
  };

  function isNum(t) {
    return /^\d+(\.\d+)?$/.test(t) || /^\d+\/\d+$/.test(t) || t in NUMW;
  }
  function numVal(t) {
    if (t in NUMW) return NUMW[t];
    if (t.indexOf('/') > -1) { var p = t.split('/'); return Number(p[0]) / Number(p[1]); }
    return parseFloat(t);
  }
  function evalQty(tokens) {
    var total = null;
    tokens.forEach(function (t) {
      if (t in SAU) { total = (total === null ? 1 : total) * 100; }
      else { var n = numVal(t); total = total === null ? n : total + n; }
    });
    return total;
  }

  // ---------- segmenting ----------
  function newSeg() { return { qty: [], unit: null, name: [], raw: [] }; }

  function tokenize(text) {
    var s = norm(text);
    s = s.replace(/(^|\s)(de do|दे दो)(?=\s|$)/g, ' ');
    return s.split(/\s+/).filter(Boolean).map(function (t) { return t in SEP ? '|' : t; });
  }

  function segments(tokens) {
    var segs = [], cur = newSeg();
    function push() {
      if (cur.qty.length || cur.name.length || cur.unit) segs.push(cur);
      cur = newSeg();
    }
    tokens.forEach(function (t) {
      if (t === '|') { push(); return; }
      if (t in FILL) return;
      cur.raw.push(t);
      if (isNum(t)) {
        if (cur.name.length) { cur.raw.pop(); push(); cur.raw.push(t); }
        cur.qty.push(t);
        return;
      }
      if ((t in SAU) && cur.qty.length && !cur.name.length) { cur.qty.push(t); return; }
      // one-letter units ("g", "l") count only right after a number, so "parle g" stays a name
      if ((t in UNITW) && !cur.unit && (t.length > 1 || (cur.qty.length && !cur.name.length))) { cur.unit = UNITW[t]; return; }
      cur.name.push(t);
    });
    push();
    // "cheeni 1 kilo": quantity came after the name -> merge
    var out = [];
    segs.forEach(function (sg) {
      var prev = out[out.length - 1];
      if (!sg.name.length && prev && prev.name.length && !prev.qty.length && !prev.unit) {
        prev.qty = sg.qty; prev.unit = sg.unit; prev.raw = prev.raw.concat(sg.raw);
      } else out.push(sg);
    });
    return out;
  }

  // ---------- matching ----------
  function phon(s) {
    return s.replace(/(.)\1+/g, '$1').replace(/w/g, 'v').replace(/z/g, 'j').replace(/ph/g, 'f');
  }
  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, i, j;
    if (!m) return n; if (!n) return m;
    var prev = [], cur = [];
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  function sim(a, b) {
    a = phon(a); b = phon(b);
    if (a === b) return 1;
    return 1 - lev(a, b) / Math.max(a.length, b.length);
  }
  function score(spoken, alias) {
    if (spoken === alias) return 1;
    if ((' ' + spoken + ' ').indexOf(' ' + alias + ' ') > -1) return 0.95;
    if (spoken.length >= 3 && (' ' + alias + ' ').indexOf(' ' + spoken + ' ') > -1) return 0.85;
    var best = sim(spoken, alias);
    if (spoken.indexOf(' ') > -1) {
      spoken.split(' ').forEach(function (tk) {
        if (tk.length >= 3) best = Math.max(best, sim(tk, alias) * 0.9);
      });
    }
    return best;
  }

  // aliases get the same filler words dropped as spoken text ("chane ka atta" -> "chane atta")
  function aliasNorm(n) {
    return norm(n).split(' ').filter(function (t) { return !(t in FILL); }).join(' ');
  }

  function matchItem(nameText, items) {
    var ranked = items.map(function (it) {
      var names = [it.name].concat(it.aliases || []);
      var best = 0;
      names.forEach(function (n) {
        var nn = aliasNorm(n);
        if (nn) best = Math.max(best, score(nameText, nn));
      });
      return { item: it, score: best };
    }).sort(function (a, b) { return b.score - a.score; });
    if (!ranked.length || ranked[0].score < 0.6) return null;
    return { item: ranked[0].item, score: ranked[0].score, alt: ranked[1] && ranked[1].score >= 0.6 ? ranked[1].item : null };
  }

  function toItemUnit(qty, spoken, itemUnit) {
    var q = qty === null ? 1 : qty;
    if (!spoken) return { qty: q };
    var info = UNIT_INFO[spoken];
    var bulk = itemUnit === 'kg' || itemUnit === 'litre';
    if (info.cat === 'w' || info.cat === 'v') return bulk ? { qty: q * info.f } : { qty: q, warn: true };
    if (spoken === 'dozen') {
      if (itemUnit === 'dozen') return { qty: q };
      if (itemUnit === 'piece') return { qty: q * 12 };
      return { qty: q, warn: true };
    }
    if (bulk) return { qty: q, warn: true };
    if (itemUnit === 'dozen' && spoken === 'piece') return { qty: q / 12 };
    return { qty: q };
  }

  function round3(n) { return Math.round(n * 1000) / 1000; }

  // ---------- public ----------
  function parse(text, menu) {
    var lines = [], unknown = [];
    segments(tokenize(text)).forEach(function (sg) {
      var rawText = sg.raw.join(' ');
      if (!sg.name.length) { if (rawText) unknown.push(rawText); return; }
      var m = matchItem(sg.name.join(' '), menu.items || []);
      if (!m) { unknown.push(rawText); return; }
      var q = sg.qty.length ? evalQty(sg.qty) : null;
      if (sg.unit === 'paav' && q === null) q = 1;
      var conv = toItemUnit(q, sg.unit, m.item.unit);
      lines.push({
        id: m.item.id, item: m.item, qty: round3(conv.qty), score: m.score,
        warn: !!conv.warn, alt: m.alt, raw: rawText
      });
    });
    return { lines: lines, unknown: unknown };
  }

  var api = { parse: parse, norm: norm, matchItem: matchItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(typeof window !== 'undefined' ? window : this);
