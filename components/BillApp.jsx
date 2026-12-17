'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Parser from '@/lib/parser';
import * as Store from '@/lib/store';
import {
  money, trimQ, round3, fmtQty, stepFor, rateText, slipRate, slipText, billDate,
  matchesSearch, bestAlternative, UNIT_SHORT
} from '@/lib/format';
import Header from './Header';
import useSpeech from './useSpeech';
import useToast, { Toast } from './useToast';
import { CartIcon, MenuIcon, MicIcon, StopIcon, SearchIcon, XIcon } from './Icons';

const HINT = 'Mic dabao aur bolo: "1 kilo cheeni, 2 Maggi, aadha kilo atta"';
const WISPR_HINT = 'Wispr Flow chalu hai: "Bolo" dabao, phir Wispr Flow se bolo. Phone par Wispr keyboard chuno, ' +
  'computer par Wispr ki key (jaise Fn) dabaye rakho. Bolna rukte hi items jud jayenge.';
// is phone/computer par kaunsa voice tareeka chalega: 'google' (browser ka) ya 'wispr' (Wispr Flow app)
const MODE_KEY = 'kirana_voice_mode_v1';
const AUTO_ADD_MS = 1200;

export default function BillApp() {
  const [menu, setMenu] = useState(null);
  const [cart, setCart] = useState([]);           // [{id, qty, check}]
  const [heard, setHeard] = useState({ text: HINT });  // {text} ya {said, added}
  const [unknown, setUnknown] = useState([]);     // [{key, text}]
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [lang, setLang] = useState('hi-IN');
  const [mode, setMode] = useState('google');
  const [bill, setBill] = useState(null);         // slip khuli ho to bill object
  const [phone, setPhone] = useState('');
  const [today, setToday] = useState(null);
  const [toastMsg, toast] = useToast();
  const loaded = useRef(false);
  const typeRef = useRef(null);
  const menuRef = useRef(null);
  menuRef.current = menu;

  // ---------- shuru me browser se menu, cart, aaj ka hisaab padho ----------
  useEffect(function () {
    const m = Store.loadMenu();
    const ids = new Set(m.items.map(function (i) { return i.id; }));
    setMenu(m);
    // menu se hata diye gaye items cart se bhi hatao
    setCart(Store.loadCart().filter(function (l) { return ids.has(l.id); }));
    setToday(Store.today());
    let saved = null;
    try { saved = window.localStorage.getItem(MODE_KEY); } catch (e) { /* ignore */ }
    if (saved === 'wispr') { setMode('wispr'); setHeard({ text: WISPR_HINT }); }
    loaded.current = true;
    document.title = m.shop + ' - Bill';
  }, []);

  useEffect(function () { if (loaded.current) Store.saveCart(cart); }, [cart]);

  // body par classes: phone ki neeche wali patti aur print ke liye
  useEffect(function () {
    document.body.classList.add('bill-page');
    return function () { document.body.classList.remove('bill-page', 'has-cart', 'modal-open'); };
  }, []);
  useEffect(function () { document.body.classList.toggle('has-cart', cart.length > 0); }, [cart.length]);
  useEffect(function () { document.body.classList.toggle('modal-open', !!bill); }, [bill]);

  const byId = useMemo(function () {
    const map = {};
    if (menu) menu.items.forEach(function (i) { map[i.id] = i; });
    return map;
  }, [menu]);

  const lineAmount = useCallback(function (l) { return Store.priceFor(byId[l.id], l.qty); }, [byId]);
  const total = useMemo(function () {
    return Math.round(cart.reduce(function (s, l) { return byId[l.id] ? s + lineAmount(l) : s; }, 0) * 100) / 100;
  }, [cart, byId, lineAmount]);

  // ---------- cart ----------
  const addToCart = useCallback(function (adds) {
    setCart(function (prev) {
      const next = prev.map(function (l) { return Object.assign({}, l); });
      adds.forEach(function (a) {
        const f = next.find(function (l) { return l.id === a.id; });
        if (f) { f.qty = round3(f.qty + a.qty); f.check = f.check || !!a.check; }
        else next.push({ id: a.id, qty: a.qty, check: !!a.check });
      });
      return next;
    });
  }, []);

  function changeQty(id, fn) {
    setCart(function (prev) {
      return prev.flatMap(function (l) {
        if (l.id !== id) return [l];
        const q = round3(fn(l.qty));
        return q > 0 ? [{ id: l.id, qty: q, check: false }] : [];
      });
    });
  }
  function removeLine(id) { setCart(function (prev) { return prev.filter(function (l) { return l.id !== id; }); }); }

  function clearCart() {
    if (!window.confirm('Cart khali kar du?')) return;
    setCart([]); setUnknown([]);
  }

  // ---------- bola / likha hua text ----------
  const handleText = useCallback(function (text) {
    const m = menuRef.current;
    if (!m) return;
    const res = Parser.parse(text, m);
    if (res.lines.length) {
      addToCart(res.lines.map(function (ln) { return { id: ln.id, qty: ln.qty, check: ln.score < 0.8 || ln.warn }; }));
    }
    setHeard({ said: text, added: res.lines.map(function (ln) { return fmtQty(ln.qty, ln.item.unit) + ' ' + ln.item.name; }) });
    const stamp = Date.now();
    setUnknown(res.unknown.map(function (t, i) { return { key: stamp + '-' + i, text: t }; }));
    if (!res.lines.length && !res.unknown.length) toast('Kuch samajh nahi aaya, dobara bolo');
  }, [addToCart, toast]);

  const speech = useSpeech({
    lang: lang,
    onFinal: handleText,
    onInterim: function (t) { setHeard({ text: t, live: true }); },
    onMessage: function (t) { setHeard({ text: t }); },
    pickBest: function (r) { return bestAlternative(r, menuRef.current); }
  });

  useEffect(function () {
    if (mode !== 'google') return;
    if (speech.status === 'unsupported') setHeard({ text: 'Is browser me voice nahi chalta. Chrome use karo, ya neeche likh ke jodo.' });
    if (speech.status === 'insecure') {
      setHeard({ text: 'Voice ke liye https link chahiye (ya isi computer par http://localhost). Abhi ka link: ' +
        window.location.origin + ' — is par mic nahi chalega. Neeche likh ke jod sakte ho.' });
    }
  }, [speech.status, mode]);

  function chooseMode(m) {
    if (m === mode) return;
    if (speech.listening) speech.toggle();
    setMode(m);
    try { window.localStorage.setItem(MODE_KEY, m); } catch (e) { /* ignore */ }
    setHeard({ text: m === 'wispr' ? WISPR_HINT : HINT });
  }

  // Wispr Flow: "Bolo" dabane par text box me cursor, taaki Wispr wahin likhe
  function startWispr() {
    const el = typeRef.current;
    if (!el) return;
    el.focus();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHeard({ text: 'Ab Wispr Flow se bolo… (bolna rukte hi items jud jayenge)' });
  }

  // Wispr Flow ne text likh diya: thoda rukte hi apne aap jodo
  useEffect(function () {
    if (mode !== 'wispr' || !typed.trim()) return;
    const t = setTimeout(function () {
      handleText(typed.trim());
      setTyped('');
    }, AUTO_ADD_MS);
    return function () { clearTimeout(t); };
  }, [typed, mode, handleText]);

  function submitTyped(e) {
    e.preventDefault();
    const v = typed.trim();
    if (v) { handleText(v); setTyped(''); }
  }

  // ---------- menu grid ----------
  function tapItem(it, q) {
    addToCart([{ id: it.id, qty: q, check: false }]);
    toast(fmtQty(q, it.unit) + ' ' + it.name + ' add hua');
  }

  // ---------- slip ----------
  function openSlip() {
    if (!cart.length) return;
    const lines = cart.filter(function (l) { return byId[l.id]; }).map(function (l) {
      const it = byId[l.id];
      const amt = lineAmount(l);
      // aadhe ka rate laga ho to slip par woh bhi likho, warna hisaab galat dikhega
      const halfUsed = it.halfPrice != null && Math.abs(amt - Math.round(it.price * l.qty * 100) / 100) > 0.001;
      return { name: it.name, qty: l.qty, unit: it.unit, rate: it.price, half: halfUsed ? it.halfPrice : null, amount: amt };
    });
    setBill({ no: Store.nextBillNo(), ts: Date.now(), shop: menu.shop, lines: lines, total: total, saved: false });
  }
  function closeSlip() { setBill(null); }

  function ensureSaved() {
    if (bill && !bill.saved) {
      Store.saveBill(Object.assign({}, bill, { saved: true }));
      setBill(Object.assign({}, bill, { saved: true }));
      setToday(Store.today());
    }
  }
  function printSlip() {
    ensureSaved();
    // state update ke baad print, taaki slip poori dikhe
    setTimeout(function () { window.print(); }, 50);
  }
  function sendWhatsApp() {
    ensureSaved();
    let p = phone.replace(/\D/g, '');
    if (p.length === 10) p = '91' + p;
    window.open('https://wa.me/' + p + '?text=' + encodeURIComponent(slipText(bill)), '_blank');
  }
  function newBill() {
    ensureSaved();
    setCart([]); setUnknown([]); setPhone('');
    setHeard({ text: 'Naya bill shuru. Mic dabao aur bolo.' });
    setBill(null);
  }

  useEffect(function () {
    if (!bill) return;
    function onKey(e) { if (e.key === 'Escape') setBill(null); }
    document.addEventListener('keydown', onKey);
    return function () { document.removeEventListener('keydown', onKey); };
  }, [bill]);

  // ---------- render ----------
  const q = Parser.norm(search);
  const gridItems = menu ? menu.items.filter(function (it) { return matchesSearch(it, q); }) : [];
  const count = cart.length;
  const micDisabled = speech.status !== 'ready';

  return (
    <>
      <Header
        icon={<CartIcon />}
        title={menu ? menu.shop : 'Kirana Bill'}
        subtitle={today ? 'Aaj ' + today.count + ' bill · ' + money(today.total) : ''}
        link={{ href: '/menu', label: 'Menu badlo', icon: <MenuIcon /> }}
      />

      <main className="layout bill-layout">
        <div className="col-main">
          <section className="card voice">
            <div className="card-head">
              <h2>Bolkar item jodo</h2>
              {mode === 'google' && (
                <select value={lang} onChange={function (e) { setLang(e.target.value); }} aria-label="Bhasha">
                  <option value="hi-IN">हिंदी</option>
                  <option value="en-IN">English</option>
                </select>
              )}
            </div>
            <div className="seg" role="radiogroup" aria-label="Voice ka tareeka">
              <button type="button" role="radio" aria-checked={mode === 'google'}
                className={mode === 'google' ? 'active' : ''} onClick={function () { chooseMode('google'); }}>
                Browser voice
              </button>
              <button type="button" role="radio" aria-checked={mode === 'wispr'}
                className={mode === 'wispr' ? 'active' : ''} onClick={function () { chooseMode('wispr'); }}>
                Wispr Flow
              </button>
            </div>
            {mode === 'wispr' ? (
              <button type="button" className="mic" onClick={startWispr}>
                <MicIcon /><span>Wispr Flow se bolo</span>
              </button>
            ) : (
              <button type="button" className={'mic' + (speech.listening ? ' on' : '')} onClick={speech.toggle} disabled={micDisabled}>
                {speech.listening
                  ? <><StopIcon /><span>Sun raha hoon… (rokne ke liye dabao)</span></>
                  : <><MicIcon /><span>Dabao aur bolo</span></>}
              </button>
            )}
            <div className="heard">
              {heard.said != null
                ? <>Suna: <b>{heard.said}</b>{heard.added.length ? <><br />Add hua: {heard.added.join(', ')}</> : null}</>
                : heard.text}
            </div>
            <form className="type-form" autoComplete="off" onSubmit={submitTyped}>
              <input ref={typeRef} value={typed} onChange={function (e) { setTyped(e.target.value); }}
                placeholder={mode === 'wispr' ? 'Yahan Wispr Flow likhega…' : 'Ya likho: 1 kilo cheeni, 2 maggi'}
                aria-label="Item likho" />
              <button type="submit" className="primary">Jodo</button>
            </form>
            {unknown.length > 0 && (
              <div className="unknown">
                {unknown.map(function (u) {
                  return (
                    <span className="chip" key={u.key}>
                      Samajh nahi aaya: {u.text}
                      <button type="button" aria-label="hatao" onClick={function () {
                        setUnknown(function (prev) { return prev.filter(function (x) { return x.key !== u.key; }); });
                      }}>✕</button>
                    </span>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h2>Menu se chuno</h2></div>
            <div className="search">
              <SearchIcon />
              <input type="search" value={search} onChange={function (e) { setSearch(e.target.value); }}
                placeholder="Item dhundo..." aria-label="Item dhundo" />
            </div>
            <div className="grid">
              {!menu ? <div className="empty">Menu load ho raha hai…</div>
                : gridItems.length === 0 ? <div className="empty">Koi item nahi mila.</div>
                : gridItems.map(function (it) { return <Tile key={it.id} it={it} onTap={tapItem} />; })}
            </div>
          </section>
        </div>

        <aside className="col-side">
          <section className="card cart-card" id="cartPanel">
            <div className="card-head">
              <h2>Cart <span className="pill">{count}</span></h2>
              <button type="button" className="link-btn" onClick={clearCart} disabled={!count}>Sab hatao</button>
            </div>
            <div className="cart">
              {count === 0
                ? <div className="empty"><b>Cart khali hai</b>Mic dabake bolo, ya menu se item chuno.</div>
                : cart.map(function (l) {
                  const it = byId[l.id];
                  if (!it) return null;
                  return (
                    <CartLine key={l.id} l={l} it={it} amount={lineAmount(l)}
                      onStep={function (dir) { changeQty(l.id, function (qq) { return qq + dir * stepFor(it.unit); }); }}
                      onSet={function (v) { changeQty(l.id, function () { return v > 0 ? v : 0; }); }}
                      onRemove={function () { removeLine(l.id); }} />
                  );
                })}
            </div>
            <div className="cart-foot">
              <div className="totalRow"><span>Kul total</span><strong>{money(total)}</strong></div>
              <button type="button" className="primary big" onClick={openSlip} disabled={!count}>Slip banao</button>
            </div>
          </section>
        </aside>
      </main>

      {/* phone: total hamesha neeche dikhe */}
      <div className="bottom-bar">
        <button type="button" className="bar-info" aria-label="Cart dekho" onClick={function () {
          document.getElementById('cartPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}>
          <small>{count + (count === 1 ? ' item' : ' items')}</small>
          <strong>{money(total)}</strong>
        </button>
        <button type="button" className="primary" onClick={openSlip} disabled={!count}>Slip banao</button>
      </div>

      {bill && (
        <div id="slipModal" className="modal" role="dialog" aria-modal="true" aria-label="Bill slip"
          onClick={function (e) { if (e.target === e.currentTarget) closeSlip(); }}>
          <div className="modal-card">
            <div className="paper"><Slip b={bill} /></div>
            <div className="slip-actions no-print">
              <label className="field-label" htmlFor="phone">Customer ka WhatsApp number (optional)</label>
              <input id="phone" type="tel" inputMode="numeric" placeholder="98xxxxxxxx"
                value={phone} onChange={function (e) { setPhone(e.target.value); }} />
              <div className="two">
                <button type="button" onClick={printSlip}>🖨️ Print</button>
                <button type="button" className="wa" onClick={sendWhatsApp}>WhatsApp bhejo</button>
              </div>
              <button type="button" className="primary big" onClick={newBill}>Naya bill</button>
              <button type="button" className="link-btn center" onClick={closeSlip}>← Wapas cart par</button>
            </div>
          </div>
        </div>
      )}

      <Toast msg={toastMsg} />
    </>
  );
}

/* menu grid ki ek tile: kg/litre par ½ aur 1, baaki par + 1 */
function Tile({ it, onTap }) {
  const u = UNIT_SHORT[it.unit] || it.unit;
  const bulk = it.unit === 'kg' || it.unit === 'litre';
  const half = it.halfPrice != null ? it.halfPrice : Math.round(it.price * 50) / 100;
  return (
    <div className="tile">
      <div className="tname" title={it.name}>{it.name}</div>
      <div className="qbtns">
        {bulk ? (
          <>
            <button type="button" onClick={function () { onTap(it, 0.5); }}><b>½ {u}</b><small>{money(half)}</small></button>
            <button type="button" onClick={function () { onTap(it, 1); }}><b>1 {u}</b><small>{money(it.price)}</small></button>
          </>
        ) : (
          <button type="button" className="one" onClick={function () { onTap(it, 1); }}><b>+ 1 {u}</b><small>{money(it.price)}</small></button>
        )}
      </div>
    </div>
  );
}

/* cart ki ek line: naam, rate, − qty +, rakam, hatao */
function CartLine({ l, it, amount, onStep, onSet, onRemove }) {
  function commit(e) {
    const v = parseFloat(e.target.value);
    if (String(v) !== trimQ(l.qty)) onSet(isNaN(v) ? 0 : v);
  }
  return (
    <div className={'line' + (l.check ? ' check' : '')}>
      <div className="nm">
        {it.name}{l.check && <span className="badge">check karo</span>}
        <small>{rateText(it)}</small>
      </div>
      <div className="amt">{money(amount)}</div>
      <div className="ctl">
        <div className="stepper">
          <button type="button" aria-label="kam karo" onClick={function () { onStep(-1); }}>−</button>
          {/* key me qty: bahar se qty badle to box naya value dikhaye */}
          <input key={l.qty} type="number" inputMode="decimal" step="any" min="0" defaultValue={trimQ(l.qty)}
            aria-label="quantity" onBlur={commit}
            onKeyDown={function (e) { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          <button type="button" aria-label="badhao" onClick={function () { onStep(1); }}>+</button>
        </div>
        <span className="u">{it.unit}</span>
        <button type="button" className="rm" aria-label="hatao" onClick={onRemove}><XIcon /></button>
      </div>
    </div>
  );
}

function Slip({ b }) {
  return (
    <div className="slip">
      <h3>{b.shop}</h3>
      <div className="meta">Bill #{b.no} &middot; {billDate(b.ts)}</div>
      <table>
        <tbody>
          <tr className="sep"><td colSpan={2}></td></tr>
          {b.lines.map(function (l, i) {
            return (
              <tr key={i}>
                <td>{l.name}<br /><small>{fmtQty(l.qty, l.unit)} {slipRate(l)}</small></td>
                <td>{money(l.amount)}</td>
              </tr>
            );
          })}
          <tr className="sep"><td colSpan={2}></td></tr>
          <tr className="grand"><td>TOTAL</td><td>{money(b.total)}</td></tr>
        </tbody>
      </table>
      <div className="thanks">Dhanyavaad! Phir aaiye.</div>
    </div>
  );
}
