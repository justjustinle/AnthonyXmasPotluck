import { Component, type ReactNode } from 'react';
import { Sprig } from './Ornaments';

/**
 * If anything crashes while the page is drawing, show a friendly message with
 * the error and a Reload button, instead of leaving a blank white page.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Page crashed:', error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="grid min-h-dvh place-items-center bg-paper px-8 text-center text-ink">
        <div className="max-w-sm">
          <Sprig className="mx-auto h-6 w-20 text-pine" />
          <p className="font-display mt-6 text-[2rem] leading-tight">Something went wrong</p>
          <p className="mt-3 text-[0.9375rem] text-ink-soft">Reloading usually fixes it.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="font-display mt-8 min-h-12 w-full rounded-sm bg-wine-btn px-6 text-[1.4rem] font-medium text-on-wine hover:bg-wine-btn-hover"
          >
            Reload
          </button>
          <p className="mt-8 text-[0.75rem] break-words text-ink-faint">{error.message || String(error)}</p>
        </div>
      </main>
    );
  }
}
