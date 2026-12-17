'use client';
import Link from 'next/link';
import { useState } from 'react';
import { LogoutIcon } from './Icons';

// GitHub Pages (static) build me login band hai, to Logout bhi nahi dikhta
const LOGIN_ENABLED = process.env.NEXT_PUBLIC_LOGIN_ENABLED === '1';

/* upar ki hari patti: logo, title, chhoti line, ek link aur Logout */
export default function Header({ icon, title, subtitle, link }) {
  const [busy, setBusy] = useState(false);

  async function logout() {
    if (!window.confirm('Logout karna hai?')) return;
    setBusy(true);
    try { await fetch('/api/logout', { method: 'POST' }); } catch (e) { /* phir bhi login page par bhejo */ }
    window.location.replace('/login');
  }

  return (
    <header className="top">
      <div className="top-inner">
        <div className="brand">
          <span className="logo" aria-hidden="true">{icon}</span>
          <div className="brand-text">
            <h1>{title}</h1>
            <small>{subtitle || ' '}</small>
          </div>
        </div>
        <div className="top-actions">
          <Link className="btn ghost" href={link.href}>
            {link.icon}
            <span>{link.label}</span>
          </Link>
          {LOGIN_ENABLED && (
            <button type="button" className="btn ghost" onClick={logout} disabled={busy} aria-label="Logout">
              <LogoutIcon />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
