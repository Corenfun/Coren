import { ChevronDownIcon } from '@/components/Icons';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  const safeTotal = Math.max(1, totalPages);

  return (
    <nav aria-label="Pagination" className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => {
          onPageChange(page - 1);
        }}
        aria-label="Previous page"
        className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-sm border border-line bg-surface-2 text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronDownIcon size={14} className="rotate-90" />
      </button>

      <span className="type-mono px-2 text-xs text-ink-muted">
        {page} / {safeTotal}
      </span>

      <button
        type="button"
        disabled={page >= safeTotal}
        onClick={() => {
          onPageChange(page + 1);
        }}
        aria-label="Next page"
        className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-sm border border-line bg-surface-2 text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronDownIcon size={14} className="-rotate-90" />
      </button>
    </nav>
  );
}
