export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  tabs: readonly TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

export function Tabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-6 border-b border-line"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={tab.disabled}
            onClick={() => {
              onChange(tab.id);
            }}
            className={`focus-ring relative pb-3 text-xs font-semibold uppercase tracking-[0.09em] transition-colors duration-micro disabled:cursor-not-allowed disabled:opacity-40 ${
              active ? 'text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-[1px] h-[1px] origin-left bg-gold transition-transform duration-std ease-coren-out ${
                active ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
