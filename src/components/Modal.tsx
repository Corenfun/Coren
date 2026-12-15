import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@/components/Icons';

export interface ModalProps {
  open: boolean;
  title: string;
  titleBadge?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, title, titleBadge, onClose, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    if (panel) {
      const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab' && panel) {
        const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const dialog = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(8,5,2,0.72)] p-4 font-sans text-ink backdrop-blur-[12px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close backdrop"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div
        ref={panelRef}
        className="surface-card coren-modal-enter relative z-10 w-[min(max(440px,calc(440*var(--u))),92vw)] p-5 sm:p-6"
        style={{
          borderRadius: 'clamp(16px, calc(20 * var(--u)), 22px)',
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2
              className="font-sans font-medium text-ink"
              style={{
                fontSize: 'clamp(18px, calc(20 * var(--u)), 22px)',
                letterSpacing: '-0.01em',
                lineHeight: 1.2,
              }}
            >
              {title}
            </h2>
            {titleBadge}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="focus-ring inline-flex shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-micro hover:bg-surface-3 hover:text-ink"
            style={{
              width: 'clamp(28px, calc(32 * var(--u)), 34px)',
              height: 'clamp(28px, calc(32 * var(--u)), 34px)',
            }}
          >
            <XIcon size={16} />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
}
