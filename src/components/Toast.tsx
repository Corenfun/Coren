import { useEffect, useRef, useState } from 'react';
import { XIcon } from '@/components/Icons';

export type ToastTone = 'info' | 'ok' | 'warn' | 'danger';

export interface ToastItem {
  id: string;
  message: string;
  tone?: ToastTone;
}

export interface ToastProps {
  message: string;
  tone?: ToastTone;
  onDismiss?: () => void;
}

const TONE_DOT: Record<ToastTone, string> = {
  info: 'bg-gold',
  ok: 'bg-status-ok',
  warn: 'bg-status-warn',
  danger: 'bg-status-danger',
};

export function Toast({ message, tone = 'info', onDismiss }: ToastProps) {
  const [paused, setPaused] = useState(false);
  const [entered, setEntered] = useState(false);
  const remainingRef = useRef(5000);
  const startedRef = useRef(Date.now());

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => {
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!onDismiss || paused) return;
    startedRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onDismiss();
    }, remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedRef.current));
    };
  }, [paused, onDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={() => {
        setPaused(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
      }}
      className={`surface-card flex items-center justify-between gap-3 rounded-md px-4 py-3 text-xs text-ink transition-[transform,opacity] duration-std ease-coren-out ${
        entered ? 'translate-x-0 opacity-100' : 'translate-x-4 opacity-0'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[tone]}`}
        />
        <span>{message}</span>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="focus-ring rounded-sm p-0.5 text-ink-muted hover:text-ink"
        >
          <XIcon size={14} />
        </button>
      ) : null}
    </div>
  );
}

export interface ToastStackProps {
  items: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ items, onDismiss }: ToastStackProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {items.map((item) => (
        <Toast
          key={item.id}
          message={item.message}
          tone={item.tone}
          onDismiss={() => {
            onDismiss(item.id);
          }}
        />
      ))}
    </div>
  );
}
