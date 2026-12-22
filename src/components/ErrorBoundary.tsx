import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : 'Terjadi kesalahan tidak terduga pada aplikasi.',
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full pxf-shell-bg flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl pxf-card border-2 border-rose-500/50 p-6 space-y-4 shadow-2xl text-center">
            <h1 className="font-display text-2xl font-bold text-[var(--pxf-text)]">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-xs text-[var(--pxf-text-muted)] leading-relaxed">
              Aplikasi mengalami kesalahan pemrosesan sementara. Data save offline Anda tetap tersimpan di browser.
            </p>
            {this.state.errorMessage && (
              <p className="text-[11px] font-mono-num text-rose-400 break-words bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs cursor-pointer"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
