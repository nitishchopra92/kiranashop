/* app.js - billing screen: voice/typed items -> cart -> total -> slip */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return String(Number(Number(n).toFixed(2))); }
  function money(n) { return '₹' + num(n); }
  function trimQ(q) { return String(Math.round(q * 1000) / 1000); }

  function fmtQty(q, unit) {
    if (unit === 'kg') return q < 1 ? Math.round(q * 1000) + ' g' : trimQ(q) + ' kg';
    if (unit === 'litre') return q < 1 ? Math.round(q * 1000) + ' ml' : trimQ(q) + ' L';
    if (unit === 'dozen') return trimQ(q) + ' dozen';
    if (unit === 'packet') return trimQ(q) + ' pkt';
    return trimQ(q) + ' pc';
  }
  function unitLabel(unit) { return unit === 'litre' ? 'litre' : unit; }
  function stepFor(unit) { return unit === 'kg' || unit === 'litre' ? 0.25 : 1; }

  var ICON_X = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var ICON_MIC = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var ICON_STOP = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  var MIC_IDLE = ICON_MIC + '<span>Dabao aur bolo</span>';
  var MIC_ON = ICON_STOP + '<span>Sun raha hoon… (rokne ke liye dabao)</span>';

  var menu = null;
  var cart = Store.loadCart();      // [{id, qty, check}]
  var rec = null, listening = false;
  var currentBill = null;

  function byId(id) { return menu.items.filter(function (i) { return i.id === id; })[0]; }
  function lineAmount(l) { return Store.priceFor(byId(l.id), l.qty); }
  function halfLabel(it) { return it.unit === 'litre' ? '½ L' : '½ kg'; }
  function rateText(it) {
    return money(it.price) + ' / ' + unitLabel(it.unit) + (it.halfPrice != null ? ' · ' + halfLabel(it) + ' ' + money(it.halfPrice) : '');
  }
  function cartTotal() { return cart.reduce(function (s, l) { return s + lineAmount(l); }, 0); }
  function persist() { Store.saveCart(cart); }

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2200);
  }

  // ---------- cart ----------
  function addToCart(id, qty, check) {
    var found = cart.filter(function (l) { return l.id === id; })[0];
    if (found) { found.qty = Math.round((found.qty + qty) * 1000) / 1000; found.check = found.check || !!check; }
    else cart.push({ id: id, qty: qty, check: !!check });
    persist(); renderCart();
  }

  function renderCart() {
    var box = $('#cart');
    if (!cart.length) {
      box.innerHTML = '<div class="empty"><b>Cart khali hai</b>Mic dabake bolo, ya menu se item chuno.</div>';
    } else {
      box.innerHTML = cart.map(function (l, idx) {
        var it = byId(l.id);
        return '<div class="line' + (l.check ? ' check' : '') + '" data-i="' + idx + '">' +
          '<div class="nm">' + esc(it.name) + (l.check ? '<span class="badge">check karo</span>' : '') +
          '<small>' + rateText(it) + '</small></div>' +
          '<div class="amt">' + money(lineAmount(l)) + '</div>' +
          '<div class="ctl">' +
            '<div class="stepper">' +
              '<button type="button" data-act="minus" aria-label="kam karo">−</button>' +
              '<input type="number" inputmode="decimal" step="any" min="0" value="' + trimQ(l.qty) + '" data-act="qty" aria-label="quantity">' +
              '<button type="button" data-act="plus" aria-label="badhao">+</button>' +
            '</div>' +
            '<span class="u">' + unitLabel(it.unit) + '</span>' +
            '<button type="button" class="rm" data-act="rm" aria-label="hatao">' + ICON_X + '</button>' +
          '</div></div>';
      }).join('');
    }
    var tot = money(cartTotal());
    $('#total').textContent = tot;
    $('#barTotal').textContent = tot;
    $('#cartCount').textContent = cart.length;
    $('#barCount').textContent = cart.length + (cart.length === 1 ? ' item' : ' items');
    $('#slipBtn').disabled = !cart.length;
    $('#barSlipBtn').disabled = !cart.length;
    $('#clearBtn').disabled = !cart.length;
    document.body.classList.toggle('has-cart', cart.length > 0);
  }

  function cartClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn || btn.tagName === 'INPUT') return;
    var row = btn.closest('.line'); if (!row) return;
    var l = cart[+row.dataset.i], it = byId(l.id), act = btn.dataset.act;
    if (act === 'rm') cart.splice(+row.dataset.i, 1);
    else if (act === 'plus') { l.qty = Math.round((l.qty + stepFor(it.unit)) * 1000) / 1000; l.check = false; }
    else if (act === 'minus') {
      l.qty = Math.round((l.qty - stepFor(it.unit)) * 1000) / 1000; l.check = false;
      if (l.qty <= 0) cart.splice(+row.dataset.i, 1);
    }
    persist(); renderCart();
  }
  function cartChange(e) {
    if (e.target.dataset.act !== 'qty') return;
    var row = e.target.closest('.line'), i = +row.dataset.i;
    var v = parseFloat(e.target.value);
    if (!(v > 0)) cart.splice(i, 1); else { cart[i].qty = v; cart[i].check = false; }
    persist(); renderCart();
  }

  // ---------- parsing voice / typed text ----------
  function handleText(text) {
    var res = Parser.parse(text, menu);
    var added = [];
    res.lines.forEach(function (ln) {
      var low = ln.score < 0.8 || ln.warn;
      addToCart(ln.id, ln.qty, low);
      added.push(fmtQty(ln.qty, ln.item.unit) + ' ' + ln.item.name);
    });
    $('#heard').innerHTML = 'Suna: <b>' + esc(text) + '</b>' +
      (added.length ? '<br>Add hua: ' + esc(added.join(', ')) : '');
    var u = $('#unknown');
    u.innerHTML = res.unknown.map(function (t) {
      return '<span class="chip">Samajh nahi aaya: ' + esc(t) + '<button type="button" aria-label="hatao">✕</button></span>';
    }).join('');
    if (!res.lines.length && !res.unknown.length) toast('Kuch samajh nahi aaya, dobara bolo');
  }

  // ek andaaze ka number: jitne items pakke match hue utna achha, jo samajh na aaye uski saza
  function altScore(text) {
    var res = Parser.parse(text, menu);
    var s = 0;
    res.lines.forEach(function (ln) { s += ln.score - (ln.warn ? 0.2 : 0); });
    return s - res.unknown.length * 0.75;
  }
  function bestAlternative(result) {
    var best = result[0].transcript, bestScore = altScore(best);
    for (var k = 1; k < result.length; k++) {
      var sc = altScore(result[k].transcript);
      if (sc > bestScore + 0.01) { best = result[k].transcript; bestScore = sc; }
    }
    return best;
  }

  function setupSpeech() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mic = $('#micBtn');
    mic.innerHTML = MIC_IDLE;
    if (!SR) {
      mic.disabled = true;
      $('#heard').textContent = 'Is browser me voice nahi chalta. Chrome use karo, ya neeche type karo.';
      return;
    }
    // Mic sirf https ya localhost par chalta hai. Phone par http://192.168.x.x jaisa link khola ho to
    // browser chupchaap mic block kar deta hai.
    if (!window.isSecureContext) {
      mic.disabled = true;
      $('#heard').textContent = 'Voice ke liye https link chahiye (ya isi computer par http://localhost). ' +
        'Abhi ka link: ' + location.origin + ' — is par mic nahi chalega. Neeche type karke add kar sakte ho.';
      return;
    }

    var pending = '', handled = false, lastError = '';
    rec = new SR();
    rec.continuous = false;
    rec.interimResults = true;
    // browser ek ki jagah 5 andaaze deta hai ("cheeni" / "chini" / "Chennai"...);
    // hum wo chunte hain jo menu se sabse achha match ho
    rec.maxAlternatives = 5;
    rec.onstart = function () {
      listening = true; pending = ''; handled = false; lastError = '';
      mic.classList.add('on'); mic.innerHTML = MIC_ON;
      $('#heard').textContent = 'Bolo... (jaise: 1 kilo cheeni, 2 Maggi)';
    };
    rec.onend = function () {
      listening = false; mic.classList.remove('on'); mic.innerHTML = MIC_IDLE;
      // Kai Android phones par aakhri result "final" mark hue bina hi mic band ho jata hai:
      // jo suna tha woh phir bhi add karo.
      if (!handled && pending.trim()) { handled = true; handleText(pending.trim()); }
      else if (!handled && !lastError) $('#heard').textContent = 'Kuch sunai nahi diya. Mic dabao aur saaf bolo.';
    };
    rec.onerror = function (e) {
      lastError = e.error;
      if (e.error === 'aborted') return;
      var msg = {
        'not-allowed': 'Mic ki permission nahi mili. Address bar ke 🔒 icon par tap karke Microphone "Allow" karo, phir page reload karo.',
        'service-not-allowed': 'Is browser me voice service band hai. Google Chrome me kholo.',
        'no-speech': 'Kuch sunai nahi diya, dobara bolo.',
        'network': 'Voice ke liye internet chahiye (Chrome awaaz Google ko bhejkar text banata hai). Brave/kuch browsers me ye nahi chalta — Chrome use karo.',
        'audio-capture': 'Mic nahi mila. Koi aur app mic to use nahi kar rahi?',
        'language-not-supported': 'Ye bhasha is browser me nahi chalti. Upar se doosri bhasha chuno.'
      }[e.error] || ('Voice error: ' + e.error);
      $('#heard').textContent = msg;
    };
    rec.onresult = function (e) {
      var interim = '', final = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        if (r.isFinal) final += bestAlternative(r) + ' '; else interim += r[0].transcript;
      }
      if (final.trim()) { handled = true; pending = ''; handleText(final.trim()); }
      else if (interim.trim()) { pending = interim; $('#heard').textContent = interim; }
    };
    mic.addEventListener('click', function () {
      if (listening) { rec.stop(); return; }
      rec.lang = $('#lang').value;
      try { rec.start(); }
      catch (err) {
        // pichla session abhi band ho raha ho to ek baar rok ke dobara try karo
        try { rec.abort(); } catch (e2) { /* ignore */ }
        setTimeout(function () {
          try { rec.start(); } catch (e3) { $('#heard').textContent = 'Mic shuru nahi hua: ' + e3.message; }
        }, 300);
      }
    });
  }

  // ---------- menu grid ----------
  function renderGrid() {
    var q = Parser.norm($('#search').value);
    var items = menu.items.filter(function (it) {
      if (!q) return true;
      return [it.name].concat(it.aliases).some(function (n) { return Parser.norm(n).indexOf(q) > -1; });
    });
    var UNIT_SHORT = { kg: 'kg', litre: 'L', packet: 'pkt', piece: 'pc', dozen: 'dozen' };
    $('#grid').innerHTML = items.map(function (it) {
      var u = UNIT_SHORT[it.unit] || it.unit;
      var btns;
      if (it.unit === 'kg' || it.unit === 'litre') {
        // kg / litre wale items: aadha aur ek, dono ke alag button
        var half = it.halfPrice != null ? it.halfPrice : Math.round(it.price * 50) / 100;
        btns = '<button type="button" data-id="' + esc(it.id) + '" data-qty="0.5"><b>½ ' + u + '</b><small>' + money(half) + '</small></button>' +
          '<button type="button" data-id="' + esc(it.id) + '" data-qty="1"><b>1 ' + u + '</b><small>' + money(it.price) + '</small></button>';
      } else {
        btns = '<button type="button" class="one" data-id="' + esc(it.id) + '" data-qty="1"><b>+ 1 ' + u + '</b><small>' + money(it.price) + '</small></button>';
      }
      return '<div class="tile"><div class="tname" title="' + esc(it.name) + '">' + esc(it.name) + '</div>' +
        '<div class="qbtns">' + btns + '</div></div>';
    }).join('') || '<div class="empty">Koi item nahi mila.</div>';
  }

  // ---------- slip ----------
  function buildBill() {
    var lines = cart.map(function (l) {
      var it = byId(l.id);
      var amt = lineAmount(l);
      // aadhe ka rate laga ho to slip par "x rate" ki jagah woh likho, warna hisaab galat dikhega
      var halfUsed = it.halfPrice != null && Math.abs(amt - Math.round(it.price * l.qty * 100) / 100) > 0.001;
      return { name: it.name, qty: l.qty, unit: it.unit, rate: it.price, half: halfUsed ? it.halfPrice : null, amount: amt };
    });
    return { no: Store.nextBillNo(), ts: Date.now(), shop: menu.shop, lines: lines, total: Math.round(cartTotal() * 100) / 100, saved: false };
  }

  function slipRate(l) {
    var h = l.unit === 'litre' ? '½ L' : '½ kg';
    return l.half != null ? '(' + money(l.rate) + ', ' + h + ' ' + money(l.half) + ')' : 'x ' + money(l.rate);
  }

  function slipHtml(b) {
    var d = new Date(b.ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    var rows = b.lines.map(function (l) {
      return '<tr><td>' + esc(l.name) + '<br><small>' + esc(fmtQty(l.qty, l.unit)) + ' ' + esc(slipRate(l)) + '</small></td>' +
        '<td>' + money(l.amount) + '</td></tr>';
    }).join('');
    return '<h3>' + esc(b.shop) + '</h3><div class="meta">Bill #' + b.no + ' &middot; ' + esc(d) + '</div>' +
      '<table><tr class="sep"><td colspan="2"></td></tr>' + rows +
      '<tr class="sep"><td colspan="2"></td></tr>' +
      '<tr class="grand"><td>TOTAL</td><td>' + money(b.total) + '</td></tr></table>' +
      '<div class="thanks">Dhanyavaad! Phir aaiye.</div>';
  }

  function slipText(b) {
    var d = new Date(b.ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    var out = ['*' + b.shop + '*', 'Bill #' + b.no + ' | ' + d, '------------------'];
    b.lines.forEach(function (l) { out.push(l.name + ' - ' + fmtQty(l.qty, l.unit) + ' ' + slipRate(l) + ' = ' + money(l.amount)); });
    out.push('------------------', '*Total: ' + money(b.total) + '*', 'Dhanyavaad!');
    return out.join('\n');
  }

  function ensureSaved() {
    if (currentBill && !currentBill.saved) { currentBill.saved = true; Store.saveBill(currentBill); showToday(); }
  }

  function openSlip() {
    if (!cart.length) return;
    currentBill = buildBill();
    $('#slip').innerHTML = slipHtml(currentBill);
    $('#slipModal').classList.remove('hidden');
    document.body.classList.add('modal-open');
  }
  function closeSlip() { $('#slipModal').classList.add('hidden'); document.body.classList.remove('modal-open'); }

  function showToday() {
    var t = Store.today();
    $('#todayInfo').textContent = 'Aaj ' + t.count + ' bill · ' + money(t.total);
  }

  // ---------- init ----------
  function bind() {
    $('#cart').addEventListener('click', cartClick);
    $('#cart').addEventListener('change', cartChange);
    $('#grid').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-id]'); if (!b) return;
      var q = parseFloat(b.dataset.qty) || 1;
      var it = byId(b.dataset.id);
      addToCart(b.dataset.id, q, false);
      toast(fmtQty(q, it.unit) + ' ' + it.name + ' add hua');
    });
    $('#search').addEventListener('input', renderGrid);
    $('#typeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#typeInput').value.trim();
      if (v) { handleText(v); $('#typeInput').value = ''; }
    });
    $('#unknown').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (b) b.closest('.chip').remove();
    });
    $('#clearBtn').addEventListener('click', function () {
      if (confirm('Cart khali kar du?')) { cart = []; persist(); renderCart(); $('#unknown').innerHTML = ''; }
    });
    $('#slipBtn').addEventListener('click', openSlip);
    $('#barSlipBtn').addEventListener('click', openSlip);
    $('#barInfo').addEventListener('click', function () {
      $('#cartPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#slipModal').addEventListener('click', function (e) { if (e.target === this) closeSlip(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#slipModal').classList.contains('hidden')) closeSlip();
    });
    $('#backBtn').addEventListener('click', closeSlip);
    $('#printBtn').addEventListener('click', function () { ensureSaved(); window.print(); });
    $('#waBtn').addEventListener('click', function () {
      ensureSaved();
      var phone = $('#phone').value.replace(/\D/g, '');
      if (phone.length === 10) phone = '91' + phone;
      var url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(slipText(currentBill));
      window.open(url, '_blank');
    });
    $('#newBillBtn').addEventListener('click', function () {
      ensureSaved();
      cart = []; persist(); renderCart();
      $('#heard').textContent = 'Naya bill shuru. Mic dabao aur bolo.';
      $('#phone').value = '';
      closeSlip();
    });
  }

  Store.loadMenu().then(function (m) {
    menu = m;
    // drop cart lines whose item was deleted from the menu
    cart = cart.filter(function (l) { return byId(l.id); });
    $('#shopName').textContent = menu.shop;
    document.title = menu.shop + ' - Bill';
    bind(); setupSpeech(); renderGrid(); renderCart(); showToday();
  }).catch(function (err) {
    document.querySelector('main').innerHTML =
      '<section class="card"><h2>Menu load nahi hua</h2><p>' + esc(err.message) + '</p>' +
      '<p class="note">Is folder ko ek local server se kholo (file ko double-click karne se menu.json nahi padhta). ' +
      'Terminal me chalao: <code>python3 -m http.server 8000</code> aur browser me <code>http://localhost:8000</code> kholo.</p></section>';
  });
})();
