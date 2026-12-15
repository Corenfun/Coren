import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SITE } from '@/config/site';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Coren] Uncaught boundary error:', error, info.componentStack);
  }

  private readonly handleReload = (): void => {
    window.location.reload();
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="coren-stage-bg flex min-h-screen w-full flex-col items-center justify-center px-6 text-center text-ink">
        <p className="type-eyebrow">{SITE.brand.name}</p>
        <h1 className="mt-3 text-xl font-medium tracking-tight text-ink">
          Interface fault recovered
        </h1>
        <p className="mt-2 max-w-md text-sm text-ink-muted">{this.state.message}</p>
        <button
          type="button"
          onClick={this.handleReload}
          className="focus-ring mt-6 rounded-pill border border-line-strong bg-surface-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.09em] text-ink hover:border-gold"
        >
          Reload Workspace
        </button>
      </main>
    );
  }
}
