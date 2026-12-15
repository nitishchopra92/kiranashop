/* menu.js - add / edit / delete menu items, backup and reset */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return String(Number(Number(n).toFixed(2))); }

  var menu = null;
  var editingId = null;

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, 2200);
  }

  function save() {
    if (!Store.saveMenu(menu)) toast('Save nahi hua. Browser storage band hai?');
    updateStatus();
  }
  function updateStatus() {
    $('#status').textContent = Store.isEdited() ? 'Is device ke badlav save hain' : 'menu.json ka menu chal raha hai';
  }

  function render() {
    var q = Parser.norm($('#search').value);
    var items = menu.items.filter(function (it) {
      if (!q) return true;
      return [it.name].concat(it.aliases).some(function (n) { return Parser.norm(n).indexOf(q) > -1; });
    });
    $('#count').textContent = menu.items.length;
    $('#list').innerHTML = items.map(function (it) {
      return '<div class="list-item' + (it.id === editingId ? ' editing' : '') + '" data-id="' + esc(it.id) + '">' +
        '<div class="info"><b>' + esc(it.name) + '</b><small>' + esc(it.aliases.join(', ') || 'koi aur naam nahi') + '</small></div>' +
        '<div class="price">₹' + num(it.price) + '<span> / ' + esc(it.unit) + '</span>' +
          (it.halfPrice != null ? '<small>½ ' + (it.unit === 'litre' ? 'L' : 'kg') + ': ₹' + num(it.halfPrice) + '</small>' : '') + '</div>' +
        '<div class="row-actions">' +
          '<button type="button" data-act="edit">Edit</button>' +
          '<button type="button" class="danger" data-act="del">Delete</button>' +
        '</div></div>';
    }).join('') || '<p class="note">Koi item nahi mila.</p>';
  }

  function resetForm() {
    editingId = null;
    $('#itemForm').reset();
    $('#formTitle').textContent = 'Naya item jodo';
    $('#saveBtn').textContent = 'Item jodo';
    $('#cancelBtn').classList.add('hidden');
    toggleHalf();
    if (menu) render();
  }
  function toggleHalf() {
    var u = $('#fUnit').value;
    $('#halfBox').classList.toggle('hidden', u !== 'kg' && u !== 'litre');
  }
  function readHalf(unit) {
    var v = $('#fHalf').value.trim();
    if (v === '' || (unit !== 'kg' && unit !== 'litre')) return null;
    var n = parseFloat(v);
    return n >= 0 ? n : null;
  }

  function submitItem(e) {
    e.preventDefault();
    var name = $('#fName').value.trim();
    var price = parseFloat($('#fPrice').value);
    if (!name || !(price >= 0)) { toast('Naam aur rate sahi daalo'); return; }
    var aliases = $('#fAliases').value.split(',').map(function (a) { return a.trim(); }).filter(Boolean);
    var unit = $('#fUnit').value;
    if (editingId) {
      var it = menu.items.filter(function (x) { return x.id === editingId; })[0];
      it.name = name; it.price = price; it.unit = unit; it.aliases = aliases;
      var h = readHalf(unit); if (h === null) delete it.halfPrice; else it.halfPrice = h;
      toast('Item badal diya');
    } else {
      var dup = menu.items.some(function (x) { return Parser.norm(x.name) === Parser.norm(name); });
      if (dup && !confirm('Is naam ka item pehle se hai. Phir bhi jodna hai?')) return;
      var item = { id: Store.makeId(name), name: name, aliases: aliases, price: price, unit: unit };
      var nh = readHalf(unit); if (nh !== null) item.halfPrice = nh;
      menu.items.push(item);
      toast('Item jod diya');
    }
    save(); resetForm(); render();
  }

  function listClick(e) {
    var btn = e.target.closest('button[data-act]'); if (!btn) return;
    var id = btn.closest('.list-item').dataset.id;
    var it = menu.items.filter(function (x) { return x.id === id; })[0];
    if (btn.dataset.act === 'del') {
      if (confirm('"' + it.name + '" hata du?')) {
        menu.items = menu.items.filter(function (x) { return x.id !== id; });
        if (editingId === id) resetForm();
        save(); render(); toast('Item hata diya');
      }
    } else {
      editingId = id;
      $('#fName').value = it.name; $('#fPrice').value = it.price; $('#fUnit').value = it.unit;
      $('#fAliases').value = it.aliases.join(', ');
      $('#fHalf').value = it.halfPrice != null ? it.halfPrice : '';
      toggleHalf();
      $('#formTitle').textContent = 'Item edit karo';
      $('#saveBtn').textContent = 'Save karo';
      $('#cancelBtn').classList.remove('hidden');
      render();
      $('#itemForm').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#fName').focus({ preventScroll: true });
    }
  }

  function download() {
    var data = JSON.stringify({ shop: menu.shop, version: (menu.version || 1) + 1, items: menu.items }, null, 2);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'menu.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function importFile(e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        menu = Store.validate(JSON.parse(r.result));
        save(); $('#shopInput').value = menu.shop; render(); toast('Menu import ho gaya (' + menu.items.length + ' items)');
      } catch (err) { toast('File sahi nahi hai: ' + err.message); }
    };
    r.readAsText(f);
    e.target.value = '';
  }

  function reset() {
    if (!confirm('Is device ke saare badlav hata ke menu.json wala menu wapas laaun?')) return;
    Store.resetMenu();
    Store.loadMenu().then(function (m) {
      menu = m; $('#shopInput').value = menu.shop; resetForm(); render(); updateStatus(); toast('menu.json wala menu wapas aa gaya');
    }).catch(function (err) { toast(err.message); });
  }

  Store.loadMenu().then(function (m) {
    menu = m;
    $('#shopInput').value = menu.shop;
    $('#itemForm').addEventListener('submit', submitItem);
    $('#cancelBtn').addEventListener('click', resetForm);
    $('#fUnit').addEventListener('change', toggleHalf);
    toggleHalf();
    $('#list').addEventListener('click', listClick);
    $('#search').addEventListener('input', render);
    $('#shopInput').addEventListener('change', function () {
      menu.shop = $('#shopInput').value.trim() || 'Meri Dukaan'; save(); toast('Naam save ho gaya');
    });
    $('#dlBtn').addEventListener('click', download);
    $('#importBtn').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', importFile);
    $('#resetBtn').addEventListener('click', reset);
    render(); updateStatus();
  }).catch(function (err) {
    document.querySelector('main').innerHTML =
      '<section class="card"><h2>Menu load nahi hua</h2><p>' + esc(err.message) + '</p>' +
      '<p class="note">Folder ko local server se kholo: <code>python3 -m http.server 8000</code> phir <code>http://localhost:8000/menu.html</code></p></section>';
  });
})();
