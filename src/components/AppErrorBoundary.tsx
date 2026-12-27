'use client';
import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  appName?: string;
  resetKey?: string | number;
  onReset?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
  reloadCount: number;
}

export default class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: undefined,
      reloadCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
      errorStack: error?.stack,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (process.env.NODE_ENV !== 'production') {
      console.error(`[AppErrorBoundary:${this.props.appName || 'App'}]`, error, info);
    }
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '', errorStack: undefined });
    }
  }

  handleReload = () => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      errorStack: undefined,
      reloadCount: prev.reloadCount + 1,
    }));
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[220px] flex items-center justify-center p-4 bg-[#090d16]/95 text-zinc-100 select-none">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-zinc-900/80 backdrop-blur-xl p-5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">
                  {this.props.appName ? `${this.props.appName} hit a snag` : 'Application Error'}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  The desktop OS stayed protected. You can reload this app cleanly without affecting other open windows.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-black/50 border border-white/10 p-3 font-mono text-[11px] text-rose-300 max-h-28 overflow-y-auto break-words">
              {this.state.errorMessage}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:brightness-110 text-white text-xs font-semibold shadow-md transition-all"
              >
                <RotateCcw size={13} />
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.reloadCount}>{this.props.children}</React.Fragment>;
  }
}
