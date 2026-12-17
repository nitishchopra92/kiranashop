'use client';
import { useState } from 'react';
import { LockIcon } from './Icons';

export default function LoginForm({ next, configured, initialError }) {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(configured ? initialError : 'Server par LOGIN_ID, LOGIN_PASSWORD aur AUTH_SECRET set nahi hain. README dekho.');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id, password: password })
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) { setError(data.error || 'Login nahi hua.'); setBusy(false); return; }
      // poora page dobara load: nayi cookie ke saath server se taaza page aaye
      window.location.replace(next);
    } catch (err) {
      setError('Server se baat nahi ho paayi. Internet check karo.');
      setBusy(false);
    }
  }

  return (
    <main className="login-wrap">
      <form className="card login-card" method="post" action="/api/login" onSubmit={submit} autoComplete="on">
        <input type="hidden" name="next" value={next} />
        <div className="login-head">
          <span className="login-logo"><LockIcon /></span>
          <h1>Kirana Bill</h1>
          <p>Aage badhne ke liye login karo</p>
        </div>
        <div className="login-fields">
          <div>
            <label className="field-label" htmlFor="lid">Login ID</label>
            <input id="lid" name="id" autoComplete="username" required autoFocus
              value={id} onChange={function (e) { setId(e.target.value); }} />
          </div>
          <div>
            <label className="field-label" htmlFor="lpw">Password</label>
            <input id="lpw" name="password" type="password" autoComplete="current-password" required
              value={password} onChange={function (e) { setPassword(e.target.value); }} />
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button type="submit" className="primary big" disabled={busy || !configured}>
            {busy ? 'Ruko…' : 'Login'}
          </button>
        </div>
      </form>
    </main>
  );
}
