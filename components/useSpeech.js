'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const ERRORS = {
  'not-allowed': 'Mic ki permission nahi mili. Address bar ke 🔒 icon par tap karke Microphone "Allow" karo, phir page reload karo.',
  'service-not-allowed': 'Is browser me voice service band hai. Google Chrome me kholo.',
  'no-speech': 'Kuch sunai nahi diya, dobara bolo.',
  'network': 'Voice ke liye internet chahiye (Chrome awaaz Google ko bhejkar text banata hai). Brave/kuch browsers me ye nahi chalta — Chrome use karo.',
  'audio-capture': 'Mic nahi mila. Koi aur app mic to use nahi kar rahi?',
  'language-not-supported': 'Ye bhasha is browser me nahi chalti. Upar se doosri bhasha chuno.'
};

/*
 * Browser ki apni Web Speech API (Chrome me Google ki service) se awaaz -> text.
 * status: 'checking' | 'ready' | 'unsupported' | 'insecure'
 * Callbacks:
 *   onFinal(text)   pura suna hua text (5 andaazon me se pickBest ne jo chuna)
 *   onInterim(text) bolte waqt beech ka text
 *   onMessage(text) status / error ka message
 *   pickBest(result) SpeechRecognitionResult -> sabse sahi transcript
 */
export default function useSpeech({ lang, onFinal, onInterim, onMessage, pickBest }) {
  const [status, setStatus] = useState('checking');
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const cb = useRef({});
  cb.current = { onFinal, onInterim, onMessage, pickBest };
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(function () {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setStatus('unsupported'); return; }
    // Mic sirf https ya localhost par chalta hai
    if (!window.isSecureContext) { setStatus('insecure'); return; }

    let pending = '', handled = false, lastError = '';
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;

    rec.onstart = function () {
      pending = ''; handled = false; lastError = '';
      setListening(true);
      cb.current.onMessage('Bolo... (jaise: 1 kilo cheeni, 2 Maggi)');
    };
    rec.onend = function () {
      setListening(false);
      // Kai Android phones par aakhri result "final" mark hue bina hi mic band ho jata hai:
      // jo suna tha woh phir bhi add karo.
      if (!handled && pending.trim()) { handled = true; cb.current.onFinal(pending.trim()); }
      else if (!handled && !lastError) cb.current.onMessage('Kuch sunai nahi diya. Mic dabao aur saaf bolo.');
    };
    rec.onerror = function (e) {
      lastError = e.error;
      if (e.error === 'aborted') return;
      cb.current.onMessage(ERRORS[e.error] || ('Voice error: ' + e.error));
    };
    rec.onresult = function (e) {
      let interim = '', final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += (cb.current.pickBest ? cb.current.pickBest(r) : r[0].transcript) + ' ';
        else interim += r[0].transcript;
      }
      if (final.trim()) { handled = true; pending = ''; cb.current.onFinal(final.trim()); }
      else if (interim.trim()) { pending = interim; cb.current.onInterim(interim); }
    };

    recRef.current = rec;
    setStatus('ready');
    return function () {
      rec.onstart = rec.onend = rec.onerror = rec.onresult = null;
      try { rec.abort(); } catch (e) { /* ignore */ }
      recRef.current = null;
    };
  }, []);

  const toggle = useCallback(function () {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) { rec.stop(); return; }
    rec.lang = langRef.current;
    try { rec.start(); }
    catch (err) {
      // pichla session abhi band ho raha ho to ek baar rok ke dobara try karo
      try { rec.abort(); } catch (e2) { /* ignore */ }
      setTimeout(function () {
        try { rec.start(); } catch (e3) { cb.current.onMessage('Mic shuru nahi hua: ' + e3.message); }
      }, 300);
    }
  }, [listening]);

  return { status, listening, toggle };
}
