import { useEffect, useState } from 'react';

interface Convite extends Event { prompt: () => Promise<unknown> }
let convite: Convite | null = null;
const avisar = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e as Convite; avisar.forEach((f) => f()); });
  window.addEventListener('appinstalled', () => { convite = null; avisar.forEach((f) => f()); });
}
export function useInstalar() {
  const [, muda] = useState(0);
  useEffect(() => { const f = () => muda((n) => n + 1); avisar.add(f); return () => { avisar.delete(f); }; }, []);
  const instalado = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return { instalado, instalar: convite ? () => { const c = convite; convite = null; void c?.prompt(); avisar.forEach((f) => f()); } : null };
}
/** Registra o funcionamento sem internet e avisa quando há versão nova pronta. */
export function useAtualizacao() {
  const [novo, setNovo] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    const tinha = !!navigator.serviceWorker.controller;
    let recarregou = false;
    const troca = () => { if (tinha && !recarregou) { recarregou = true; window.location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', troca);
    navigator.serviceWorker.register('./sw.js').then((r) => {
      const ver = (s: ServiceWorker | null) => { if (s?.state === 'installed' && navigator.serviceWorker.controller) setNovo(s); };
      ver(r.waiting);
      r.addEventListener('updatefound', () => { const s = r.installing; s?.addEventListener('statechange', () => ver(s)); });
    }).catch(() => undefined);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', troca);
  }, []);
  return novo ? () => novo.postMessage('atualizar') : null;
}
