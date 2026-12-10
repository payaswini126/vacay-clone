import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../motion';

/**
 * "Sun over the calendar": a wall of day tiles (weekend columns tinted). The cursor is a sun that warms the days it passes;
 * press and drag to paint vacation days and the HUD prices the streak like the planner does (weekdays cost PTO, touching
 * weekends come free). Scroll and the whole calendar sags into a hammock.
 */
export function HeroCanvas({ onStats }: { onStats?: (s: { pto: number; off: number; x: number; y: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!; const reduce = prefersReducedMotion();
    let W = 0, H = 0, raf = 0, t = 0, cols = 7, rows = 6, size = 60;
    const sun = { x: 0, y: 0, tx: 0, ty: 0 };
    let warm: number[] = []; let painted = new Set<number>(); let painting = false; let erase = false;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(7, 7 * Math.floor(W / (7 * 62))); size = W / cols; rows = Math.ceil(H / size) + 1;
      warm = new Array(cols * rows).fill(0); painted = new Set([3 * cols + 4, 3 * cols + 5].filter((i) => i < cols * rows));
      if (!sun.x) { sun.x = sun.tx = W * 0.78; sun.y = sun.ty = H * 0.3; }
      report();
    };
    const weekend = (i: number) => i % 7 === 5 || i % 7 === 6;
    const report = () => {
      let off = 0; let run = 0; let has = false;
      const flush = () => { if (has) off += run; run = 0; has = false; };
      for (let i = 0; i < cols * rows; i++) { if (painted.has(i) || weekend(i)) { run++; if (painted.has(i)) has = true; } else flush(); }
      flush();
      onStats?.({ pto: [...painted].filter((i) => !weekend(i)).length, off, x: Math.round(sun.x), y: Math.round(sun.y) });
    };
    const scrollP = () => Math.min(1, Math.max(0, window.scrollY / (H * 0.8)));
    const tileAt = (x: number, y: number) => { const p = scrollP(); const c = Math.floor(x / size); const sag = Math.sin((c + 0.5) / cols * Math.PI) * p * H * 0.35; const r = Math.floor((y - sag) / size); return c >= 0 && c < cols && r >= 0 && r < rows ? r * cols + c : -1; };
    const draw = () => {
      t++; const p = scrollP(); ctx.clearRect(0, 0, W, H);
      sun.x += (sun.tx - sun.x) * 0.1; sun.y += (sun.ty - sun.y) * 0.1;
      for (let i = 0; i < cols * rows; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        const sag = Math.sin((c + 0.5) / cols * Math.PI) * p * H * 0.35;
        const cx = c * size + size / 2, cy = r * size + size / 2 + sag;
        const d = Math.hypot(cx - sun.x, cy - sun.y);
        const target = d < size * 2.4 ? 1 - d / (size * 2.4) : 0;
        warm[i] += (target - warm[i]) * 0.12;
        const pad = 5 + (1 - warm[i]) * 2; const s = size - pad * 2;
        const rot = reduce ? 0 : Math.sin(t / 50 + i) * 0.02 * p;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot + (c - cols / 2) * 0.012 * p); ctx.scale(1 + warm[i] * 0.08, 1 + warm[i] * 0.08);
        const isP = painted.has(i);
        ctx.fillStyle = isP ? '#F26B5B' : weekend(i) ? '#CFE3FB' : '#FFFFFF';
        ctx.strokeStyle = 'rgba(20,48,58,.16)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.32); ctx.fill(); ctx.stroke();
        if (warm[i] > 0.05 && !isP) { ctx.fillStyle = `rgba(249,214,92,${warm[i] * 0.75})`; ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.32); ctx.fill(); }
        ctx.fillStyle = isP ? '#14303A' : 'rgba(20,48,58,.55)'; ctx.font = `600 ${Math.round(size * 0.2)}px "Space Mono", monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(String((r * cols + c) % 31 + 1), -s / 2 + s * 0.14, -s / 2 + s * 0.12);
        if (isP) { ctx.font = `${Math.round(size * 0.34)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🌴', s * 0.08, s * 0.12); }
        ctx.restore();
      }
      if (p < 0.9) {
        ctx.globalAlpha = 1 - p;
        const R = size * 0.55;
        ctx.strokeStyle = '#F9D65C'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + (reduce ? 0 : t / 120); ctx.beginPath(); ctx.moveTo(sun.x + Math.cos(a) * R * 1.35, sun.y + Math.sin(a) * R * 1.35); ctx.lineTo(sun.x + Math.cos(a) * R * 1.75, sun.y + Math.sin(a) * R * 1.75); ctx.stroke(); }
        ctx.fillStyle = '#F9D65C'; ctx.strokeStyle = '#14303A'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sun.x, sun.y, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#14303A'; ctx.beginPath(); ctx.arc(sun.x - R * 0.3, sun.y - R * 0.1, R * 0.1, 0, Math.PI * 2); ctx.arc(sun.x + R * 0.3, sun.y - R * 0.1, R * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.lineWidth = 2.5; ctx.arc(sun.x, sun.y + R * 0.1, R * 0.32, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const paint = (x: number, y: number) => { const i = tileAt(x, y); if (i < 0) return; if (erase) painted.delete(i); else painted.add(i); report(); };
    const move = (e: PointerEvent) => { const q = pos(e); sun.tx = q.x; sun.ty = q.y; if (painting) paint(q.x, q.y); else report(); if (reduce) { sun.x = q.x; sun.y = q.y; draw(); } };
    const down = (e: PointerEvent) => { const q = pos(e); const i = tileAt(q.x, q.y); painting = true; erase = i >= 0 && painted.has(i); paint(q.x, q.y); cv.setPointerCapture(e.pointerId); if (reduce) draw(); };
    const up = () => { painting = false; };
    resize(); window.addEventListener('resize', resize);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
    const onScroll = () => { if (reduce) draw(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointerup', up); window.removeEventListener('scroll', onScroll); };
  }, [onStats]);
  return <canvas ref={ref} className="hero__canvas" aria-hidden="true" />;
}
