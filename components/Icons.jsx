const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" {...line} aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" />
      <circle cx="10" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" />
    </svg>
  );
}
export function MenuIcon({ size = 18 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} {...line} aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg>;
}
export function BackIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" {...line} aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}
export function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...line} aria-hidden="true">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
    </svg>
  );
}
export function SearchIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" {...line} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
}
export function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" {...line} aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
export function StopIcon() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>;
}
export function XIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" {...line} strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
export function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" {...line} aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
