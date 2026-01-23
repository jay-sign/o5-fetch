import { Component, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex items-center justify-center min-h-[200px] p-6">
          <div className={cn(
            "max-w-md w-full p-6 rounded-2xl text-center",
            "bg-card/50 border border-white/[0.06]"
          )}>
            <div className={cn(
              "w-12 h-12 mx-auto mb-4 rounded-xl flex items-center justify-center",
              "bg-destructive/10 border border-destructive/20"
            )}>
              <AlertTriangle className="w-6 h-6 text-destructive/70" />
            </div>
            
            <h3 className="text-lg font-medium text-foreground/80 mb-2">
              Something went wrong
            </h3>
            
            <p className="text-sm text-foreground/50 mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            
            <button
              onClick={this.handleReset}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded-lg",
                "bg-white/[0.06] hover:bg-white/[0.1]",
                "text-foreground/70 hover:text-foreground",
                "border border-white/[0.08] hover:border-white/[0.12]",
                "transition-all duration-200"
              )}
            >
              <RefreshCw className="w-4 h-4" />
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
