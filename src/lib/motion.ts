import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    prefersReducedMotion,
    () => false,
  );
}

// Brass, burgundy, pine and paper: a small, refined scatter rather than confetti.
const COLORS = ['#B8860B', '#8B1E24', '#2F4A3A', '#D8D0C5', '#B8860B'];

/** A small sparkle/confetti burst. No-op under prefers-reduced-motion. */
export function celebrate(origin?: { x: number; y: number }) {
  if (prefersReducedMotion() || typeof document === 'undefined') return;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight * 0.45;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:80;overflow:hidden';
  document.body.appendChild(layer);

  const count = 22;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    const star = i % 4 === 0;
    const size = star ? 14 : 6 + Math.random() * 6;
    const color = COLORS[i % COLORS.length];
    p.textContent = star ? '✦' : '';
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;
      margin:${-size / 2}px 0 0 ${-size / 2}px;font-size:${size}px;line-height:1;color:${color};
      background:${star ? 'transparent' : color};border-radius:${i % 3 === 0 ? '50%' : '2px'};
      box-shadow:none`;
    layer.appendChild(p);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = 70 + Math.random() * 110;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 40;
    p.animate(
      [
        { transform: 'translate(0,0) scale(0.4) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(1) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.15}px,${dy + 90}px) scale(0.7) rotate(${Math.random() * 540}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' },
    );
  }
  setTimeout(() => layer.remove(), 1800);
}
