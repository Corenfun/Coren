import { Fragment } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface LineRevealProps {
  lines: readonly string[];
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  goldWords?: readonly string[];
}

function renderLineWithGold(line: string, goldSet: Set<string> | null) {
  if (!goldSet || goldSet.size === 0) return line;
  const parts = line.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part.trim()) return <Fragment key={idx}>{part}</Fragment>;
    const normalized = part.replace(/[.,;:!?—]+$/g, '').toLowerCase();
    if (goldSet.has(part.toLowerCase()) || goldSet.has(normalized)) {
      return (
        <span key={idx} className="text-gold-gradient">
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

/**
 * Per-line mask reveal for route headings:
 * translateY(100%) -> 0 inside overflow-hidden, 700ms cubic-bezier(.22,1,.36,1).
 */
export function LineReveal({ lines, as = 'h1', className = '', goldWords }: LineRevealProps) {
  const reducedMotion = useReducedMotion();
  const goldSet = goldWords ? new Set(goldWords.map((w) => w.toLowerCase())) : null;

  const inner = lines.map((line, index) => (
    <span key={`${line}-${String(index)}`} className="block overflow-hidden">
      <span
        className={reducedMotion ? 'block' : 'coren-line-reveal-inner block'}
        style={
          reducedMotion
            ? undefined
            : {
                animationDelay: `${String(index * 70)}ms`,
              }
        }
      >
        {renderLineWithGold(line, goldSet)}
      </span>
    </span>
  ));

  if (as === 'h2') {
    return <h2 className={className}>{inner}</h2>;
  }
  if (as === 'h3') {
    return <h3 className={className}>{inner}</h3>;
  }
  return <h1 className={className}>{inner}</h1>;
}
