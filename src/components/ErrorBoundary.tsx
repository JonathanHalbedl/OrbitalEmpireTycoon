import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unerwarteter Fehler' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#090C10] text-[#E8EEF5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#151B23] border border-[#252F3D] rounded-xl p-6">
            <h1 className="font-display text-2xl font-bold tracking-wide text-amber-400">
              Systemfehler abgefangen
            </h1>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
              Dein lokaler Spielstand bleibt geschützt. Lade die Anwendung neu, um in dein Level zurückzukehren.
            </p>
            <p className="mt-3 text-xs font-mono-nums text-[#64748B] break-words bg-[#0E1319] p-3 rounded border border-[#252F3D]">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[44px] rounded-lg bg-amber-500 text-[#090C10] font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Neu laden
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
