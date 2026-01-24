import { Search, Sparkles, BookOpen, TrendingUp, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface EmptyStateProps {
  onSuggestionClick: (query: string, mode: ResponseMode) => void;
  isMobile?: boolean;
}

const SUGGESTIONS = [
  {
    icon: TrendingUp,
    query: "What are the latest developments in AI and machine learning in 2024?",
    label: "AI Trends",
    mode: 'research' as ResponseMode,
  },
  {
    icon: BookOpen,
    query: "Explain quantum computing and its potential applications",
    label: "Quantum Computing",
    mode: 'research' as ResponseMode,
  },
  {
    icon: Lightbulb,
    query: "What are the most effective productivity techniques backed by science?",
    label: "Productivity",
    mode: 'research' as ResponseMode,
  },
  {
    icon: Sparkles,
    query: "Compare the major cloud providers: AWS, Google Cloud, and Azure",
    label: "Cloud Comparison",
    mode: 'research' as ResponseMode,
  },
];

/**
 * Enhanced empty state with branding and suggestion chips
 */
export function EmptyState({ onSuggestionClick, isMobile = false }: EmptyStateProps) {
  return (
    <div className="h-full flex flex-col items-center justify-center px-6 pb-24 animate-ink-in">
      {/* Brand */}
      <div className="mb-8 text-center">
        <h1 className={cn(
          "font-serif text-foreground/95 tracking-tight mb-3",
          isMobile ? "text-4xl" : "text-5xl"
        )}>
          o5 Fetch
        </h1>
        <p className={cn(
          "text-foreground/40 max-w-md leading-relaxed",
          isMobile ? "text-[14px]" : "text-[15px]"
        )}>
          Deep research, structured insights
        </p>
      </div>

      {/* Suggestions */}
      <div className={cn(
        "w-full max-w-xl",
        isMobile ? "px-2" : "px-4"
      )}>
        <div className="flex items-center justify-center gap-2 mb-4">
          <Search className="w-3.5 h-3.5 text-foreground/25" strokeWidth={1.5} />
          <span className="text-[11px] text-foreground/30 uppercase tracking-wider font-medium">
            Try asking
          </span>
        </div>
        
        <div className={cn(
          "grid gap-2",
          isMobile ? "grid-cols-1" : "grid-cols-2"
        )}>
          {SUGGESTIONS.map((suggestion, i) => {
            const Icon = suggestion.icon;
            return (
              <button
                key={i}
                onClick={() => onSuggestionClick(suggestion.query, suggestion.mode)}
                className={cn(
                  "group flex items-start gap-3 p-3.5 rounded-xl text-left",
                  "bg-white/[0.02] hover:bg-white/[0.04]",
                  "border border-white/[0.04] hover:border-white/[0.08]",
                  "transition-all duration-200",
                  "focus:outline-none focus-visible:ring-1 focus-visible:ring-white/20"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                  "bg-white/[0.03] border border-white/[0.05]",
                  "group-hover:bg-emerald-500/10 group-hover:border-emerald-500/15",
                  "transition-all duration-200"
                )}>
                  <Icon className={cn(
                    "w-4 h-4 text-foreground/30",
                    "group-hover:text-emerald-400/70",
                    "transition-colors duration-200"
                  )} strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-foreground/50 group-hover:text-foreground/70 transition-colors mb-0.5">
                    {suggestion.label}
                  </p>
                  <p className="text-[13px] text-foreground/70 group-hover:text-foreground/90 line-clamp-2 leading-relaxed transition-colors">
                    {suggestion.query}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Keyboard hint - desktop only */}
        {!isMobile && (
          <div className="flex items-center justify-center gap-4 mt-6 text-[11px] text-foreground/20">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] font-mono">⌘</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] font-mono">N</kbd>
              <span className="ml-1">New chat</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] font-mono">⌘</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] font-mono">K</kbd>
              <span className="ml-1">Search</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
