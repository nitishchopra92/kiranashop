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
      box.innerHTML = '<div class="empty">Cart khali hai. Bolo ya neeche se item chuno.</div>';
    } else {
      box.innerHTML = cart.map(function (l, idx) {
        var it = byId(l.id);
        return '<div class="line' + (l.check ? ' check' : '') + '" data-i="' + idx + '">' +
          '<div class="nm">' + esc(it.name) + (l.check ? '<span class="badge">check karo</span>' : '') +
          '<small>' + rateText(it) + '</small></div>' +
          '<div class="amt">' + money(lineAmount(l)) + '</div>' +
          '<div class="ctl">' +
            '<button type="button" data-act="minus">−</button>' +
            '<input type="number" inputmode="decimal" step="any" min="0" value="' + trimQ(l.qty) + '" data-act="qty">' +
            '<span class="u">' + unitLabel(it.unit) + '</span>' +
            '<button type="button" data-act="plus">+</button>' +
            '<button type="button" class="danger rm" data-act="rm">✕</button>' +
          '</div></div>';
      }).join('');
    }
    $('#total').textContent = money(cartTotal());
    $('#slipBtn').disabled = !cart.length;
    $('#clearBtn').disabled = !cart.length;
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

  function setupSpeech() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mic = $('#micBtn');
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
    rec.maxAlternatives = 1;
    rec.onstart = function () {
      listening = true; pending = ''; handled = false; lastError = '';
      mic.classList.add('on'); mic.textContent = '⏹ Sun raha hoon...';
      $('#heard').textContent = 'Bolo... (jaise: 1 kilo cheeni, 2 Maggi)';
    };
    rec.onend = function () {
      listening = false; mic.classList.remove('on'); mic.textContent = '🎤 Bolo';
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
        if (r.isFinal) final += r[0].transcript + ' '; else interim += r[0].transcript;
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
    $('#grid').innerHTML = items.map(function (it) {
      return '<button type="button" data-id="' + esc(it.id) + '">' + esc(it.name) +
        '<small>' + rateText(it) + '</small></button>';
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
  }
  function closeSlip() { $('#slipModal').classList.add('hidden'); }

  function showToday() {
    var t = Store.today();
    $('#todayInfo').textContent = 'Aaj: ' + t.count + ' bill, ' + money(t.total);
  }

  // ---------- init ----------
  function bind() {
    $('#cart').addEventListener('click', cartClick);
    $('#cart').addEventListener('change', cartChange);
    $('#grid').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-id]'); if (!b) return;
      addToCart(b.dataset.id, 1, false);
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
