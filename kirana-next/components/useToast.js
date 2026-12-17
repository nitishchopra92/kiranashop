'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/* neeche thodi der ke liye dikhne wala chhota message */
export default function useToast() {
  const [msg, setMsg] = useState('');
  const timer = useRef(null);
  const show = useCallback(function (text) {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(function () { setMsg(''); }, 2200);
  }, []);
  useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
  return [msg, show];
}

export function Toast({ msg }) {
  return (
    <div className={'toast' + (msg ? '' : ' hidden')} role="status" aria-live="polite">{msg}</div>
  );
}
