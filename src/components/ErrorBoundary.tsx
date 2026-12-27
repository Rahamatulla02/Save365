import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong while loading Save365.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Save365 ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh bg-canvas text-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-hairline rounded-2xl p-6 text-center space-y-4">
          <h1 className="text-lg font-semibold text-ink">Unable to load Save365</h1>
          <p className="text-sm text-ink-secondary">
            A connection or data error interrupted the app. Your saved local progress is safe.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors cursor-pointer"
          >
            Reload Save365
          </button>
        </div>
      </div>
    );
  }
}
