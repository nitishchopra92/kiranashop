'use client';
import { useEffect, useRef, useState } from 'react';
import Parser from '@/lib/parser';
import * as Store from '@/lib/store';
import { num, matchesSearch } from '@/lib/format';
import Header from './Header';
import useToast, { Toast } from './useToast';
import { BackIcon, MenuIcon, SearchIcon } from './Icons';

const EMPTY_FORM = { name: '', price: '', unit: 'kg', half: '', aliases: '' };

export default function MenuApp() {
  const [menu, setMenu] = useState(null);
  const [edited, setEdited] = useState(false);
  const [shop, setShop] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [toastMsg, toast] = useToast();
  const fileRef = useRef(null);
  const formRef = useRef(null);
  const nameRef = useRef(null);

  useEffect(function () {
    const m = Store.loadMenu();
    setMenu(m); setShop(m.shop); setEdited(Store.isEdited());
  }, []);

  function save(next) {
    if (!Store.saveMenu(next)) toast('Save nahi hua. Browser storage band hai?');
    setMenu(next); setEdited(true);
  }

  function setField(k, v) { setForm(function (f) { return Object.assign({}, f, { [k]: v }); }); }
  const bulk = form.unit === 'kg' || form.unit === 'litre';

  function resetForm() { setEditingId(null); setForm(EMPTY_FORM); }

  function readHalf() {
    const v = String(form.half).trim();
    if (v === '' || !bulk) return null;
    const n = parseFloat(v);
    return n >= 0 ? n : null;
  }

  function submit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const price = parseFloat(form.price);
    if (!name || !(price >= 0)) { toast('Naam aur rate sahi daalo'); return; }
    const aliases = form.aliases.split(',').map(function (a) { return a.trim(); }).filter(Boolean);
    const half = readHalf();
    let items;
    if (editingId) {
      items = menu.items.map(function (x) {
        if (x.id !== editingId) return x;
        const it = { id: x.id, name: name, price: price, unit: form.unit, aliases: aliases };
        if (half !== null) it.halfPrice = half;
        return it;
      });
      toast('Item badal diya');
    } else {
      const dup = menu.items.some(function (x) { return Parser.norm(x.name) === Parser.norm(name); });
      if (dup && !window.confirm('Is naam ka item pehle se hai. Phir bhi jodna hai?')) return;
      const it = { id: Store.makeId(name), name: name, aliases: aliases, price: price, unit: form.unit };
      if (half !== null) it.halfPrice = half;
      items = menu.items.concat([it]);
      toast('Item jod diya');
    }
    save(Object.assign({}, menu, { items: items }));
    resetForm();
  }

  function startEdit(it) {
    setEditingId(it.id);
    setForm({
      name: it.name, price: String(it.price), unit: it.unit,
      half: it.halfPrice != null ? String(it.halfPrice) : '', aliases: it.aliases.join(', ')
    });
    formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    nameRef.current.focus({ preventScroll: true });
  }

  function remove(it) {
    if (!window.confirm('"' + it.name + '" hata du?')) return;
    if (editingId === it.id) resetForm();
    save(Object.assign({}, menu, { items: menu.items.filter(function (x) { return x.id !== it.id; }) }));
    toast('Item hata diya');
  }

  function saveShop() {
    const s = shop.trim() || 'Meri Dukaan';
    if (s === menu.shop) return;
    setShop(s);
    save(Object.assign({}, menu, { shop: s }));
    toast('Naam save ho gaya');
  }

  function download() {
    const data = JSON.stringify({ shop: menu.shop, version: (menu.version || 1) + 1, items: menu.items }, null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'menu.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function importFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = function () {
      try {
        const m = Store.validate(JSON.parse(r.result));
        save(m); setShop(m.shop); resetForm();
        toast('Menu import ho gaya (' + m.items.length + ' items)');
      } catch (err) { toast('File sahi nahi hai: ' + err.message); }
    };
    r.readAsText(f);
    e.target.value = '';
  }

  function reset() {
    if (!window.confirm('Is device ke saare badlav hata ke default menu wapas laaun?')) return;
    Store.resetMenu();
    const m = Store.loadMenu();
    setMenu(m); setShop(m.shop); setEdited(false); resetForm();
    toast('Default menu wapas aa gaya');
  }

  const q = Parser.norm(search);
  const items = menu ? menu.items.filter(function (it) { return matchesSearch(it, q); }) : [];

  return (
    <>
      <Header
        icon={<MenuIcon size={22} />}
        title="Menu badlo"
        subtitle={menu ? (edited ? 'Is device ke badlav save hain' : 'Default menu chal raha hai') : ''}
        link={{ href: '/', label: 'Bill par jao', icon: <BackIcon /> }}
      />

      <main className="layout menu-layout">
        <div className="col-side">
          <section className="card">
            <div className="card-head"><h2>Dukaan ka naam</h2></div>
            <input value={shop} onChange={function (e) { setShop(e.target.value); }} onBlur={function () { if (menu) saveShop(); }}
              onKeyDown={function (e) { if (e.key === 'Enter') e.currentTarget.blur(); }}
              placeholder="Dukaan ka naam" aria-label="Dukaan ka naam" disabled={!menu} />
            <p className="note">Ye naam bill slip ke upar chhapta hai.</p>
          </section>

          <section className="card form-card" ref={formRef}>
            <div className="card-head"><h2>{editingId ? 'Item edit karo' : 'Naya item jodo'}</h2></div>
            <form className="form-grid" autoComplete="off" onSubmit={submit}>
              <div className="full">
                <label className="field-label" htmlFor="fName">Item ka naam</label>
                <input id="fName" ref={nameRef} required placeholder="jaise: Cheeni"
                  value={form.name} onChange={function (e) { setField('name', e.target.value); }} />
              </div>
              <div>
                <label className="field-label" htmlFor="fPrice">Rate (₹)</label>
                <input id="fPrice" type="number" inputMode="decimal" step="any" min="0" required placeholder="45"
                  value={form.price} onChange={function (e) { setField('price', e.target.value); }} />
              </div>
              <div>
                <label className="field-label" htmlFor="fUnit">Unit</label>
                <select id="fUnit" value={form.unit} onChange={function (e) { setField('unit', e.target.value); }}>
                  {Store.UNITS.map(function (u) { return <option key={u} value={u}>{u}</option>; })}
                </select>
              </div>
              {bulk && (
                <div className="full">
                  <label className="field-label" htmlFor="fHalf">Aadha {form.unit === 'litre' ? 'litre' : 'kg'} ka rate (₹)</label>
                  <input id="fHalf" type="number" inputMode="decimal" step="any" min="0" placeholder="jaise: 23"
                    value={form.half} onChange={function (e) { setField('half', e.target.value); }} />
                  <p className="hint">Khali chhodo to rate ka aadha lagega.</p>
                </div>
              )}
              <div className="full">
                <label className="field-label" htmlFor="fAliases">Aur naam (comma se alag karo)</label>
                <input id="fAliases" placeholder="chini, sugar, चीनी"
                  value={form.aliases} onChange={function (e) { setField('aliases', e.target.value); }} />
                <p className="hint">Grahak jo alag naam bolte hain woh likho, Hindi me bhi. Isse voice jaldi pehchanti hai.</p>
              </div>
              <div className="full form-actions">
                <button className="primary" type="submit" disabled={!menu}>{editingId ? 'Save karo' : 'Item jodo'}</button>
                {editingId && <button type="button" onClick={resetForm}>Cancel</button>}
              </div>
            </form>
          </section>
        </div>

        <div className="col-main">
          <section className="card">
            <div className="card-head">
              <h2>Items <span className="pill">{menu ? menu.items.length : 0}</span></h2>
            </div>
            <div className="search">
              <SearchIcon />
              <input type="search" value={search} onChange={function (e) { setSearch(e.target.value); }}
                placeholder="Item dhundo..." aria-label="Item dhundo" />
            </div>
            <div className="item-list">
              {menu && items.length === 0 && <p className="note">Koi item nahi mila.</p>}
              {items.map(function (it) {
                return (
                  <div key={it.id} className={'list-item' + (it.id === editingId ? ' editing' : '')}>
                    <div className="info">
                      <b>{it.name}</b>
                      <small>{it.aliases.join(', ') || 'koi aur naam nahi'}</small>
                    </div>
                    <div className="price">
                      ₹{num(it.price)}<span> / {it.unit}</span>
                      {it.halfPrice != null && <small>½ {it.unit === 'litre' ? 'L' : 'kg'}: ₹{num(it.halfPrice)}</small>}
                    </div>
                    <div className="row-actions">
                      <button type="button" onClick={function () { startEdit(it); }}>Edit</button>
                      <button type="button" className="danger" onClick={function () { remove(it); }}>Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>Backup aur menu.json</h2></div>
            <p className="note">Yahan ke badlav sirf is phone/browser me save hote hain. Hamesha ke liye project ki
              <b> data/menu.json</b> me daalna ho to &quot;menu.json download&quot; dabao, purani file ko isse badlo aur dobara deploy karo.</p>
            <div className="footer-actions">
              <button type="button" className="primary" onClick={download} disabled={!menu}>menu.json download</button>
              <button type="button" onClick={function () { fileRef.current.click(); }}>Import karo</button>
              <button type="button" className="danger" onClick={reset}>Reset (default menu)</button>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={importFile} />
          </section>
        </div>
      </main>

      <Toast msg={toastMsg} />
    </>
  );
}
