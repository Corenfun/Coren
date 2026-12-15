import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Subtle 18px gold cursor follower for desktop fine-pointer devices only.
 * 120ms exponential smoothing lag, mix-blend-mode: screen.
 * Disabled on touch/coarse pointers and prefers-reduced-motion.
 */
export function CursorGlow() {
  const reducedMotion = useReducedMotion();
  const dotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    if (!window.matchMedia('(pointer: fine)').matches) {
      return;
    }

    const dot = dotRef.current;
    if (!dot) return;

    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let visible = false;
    let rafId: number | null = null;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const alpha = 1 - Math.exp(-dtSec / 0.12);
      curX += (targetX - curX) * alpha;
      curY += (targetY - curY) * alpha;

      dot.style.transform = `translate3d(${(curX - 9).toFixed(2)}px, ${(curY - 9).toFixed(2)}px, 0)`;

      if (Math.abs(targetX - curX) > 0.15 || Math.abs(targetY - curY) > 0.15) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
        return;
      }
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        dot.style.opacity = '1';
      }
      schedule();
    };

    const onLeave = () => {
      visible = false;
      dot.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-50 hidden h-[18px] w-[18px] rounded-full opacity-0 transition-opacity duration-std [@media(pointer:fine)]:block"
      style={{
        background:
          'radial-gradient(circle, rgba(247,230,196,0.42) 0%, rgba(231,189,100,0.16) 55%, rgba(165,110,54,0) 75%)',
        mixBlendMode: 'screen',
      }}
    />
  );
}
