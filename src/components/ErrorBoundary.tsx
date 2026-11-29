import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Terjadi kesalahan pada aplikasi.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission') || parsed.error.toLowerCase().includes('insufficient')) {
          message = 'Akses ke data Firebase ditolak atau sesi Anda perlu dimuat ulang. Silakan masuk ulang atau muat ulang halaman.';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F9F5] p-6 text-[#14241B] dark:bg-[#0B1610] dark:text-[#F2F5F0]">
          <div className="w-full max-w-md rounded-2xl border border-[#DDE5DC] bg-white p-8 text-center shadow-sm dark:border-[#243B2F] dark:bg-[#132219]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
              {this.state.message}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button
                type="button"
                onClick={() => window.location.reload()}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Muat Ulang Aplikasi</span>
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
