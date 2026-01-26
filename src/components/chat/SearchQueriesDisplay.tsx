import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchQueriesDisplayProps {
  queries: string[];
  isLive?: boolean;
  className?: string;
}

/**
 * Displays the search queries used by the model during research.
 * Shows animated "Searching..." indicator with query pills.
 */
export function SearchQueriesDisplay({ 
  queries, 
  isLive = false,
  className 
}: SearchQueriesDisplayProps) {
  if (queries.length === 0) return null;

  return (
    <div className={cn("space-y-2", className)}>
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className={cn(
          "w-5 h-5 rounded-md flex items-center justify-center",
          "bg-blue-500/10 border border-blue-500/20",
          isLive && "animate-pulse"
        )}>
          <Search className="w-3 h-3 text-blue-400" strokeWidth={1.5} />
        </div>
        <span className="text-[12px] font-medium text-muted-foreground tracking-wide">
          {isLive ? 'Searching...' : 'Searched'}
        </span>
      </div>

      {/* Query pills */}
      <div className="flex flex-wrap gap-1.5 pl-7">
        {queries.map((query, i) => (
          <span
            key={i}
            className={cn(
              "inline-flex items-center px-2.5 py-1 rounded-lg",
              "text-[11px] text-secondary-foreground",
              "bg-secondary/50 border border-border",
              isLive && "animate-in fade-in slide-in-from-left-2 duration-300"
            )}
            style={{ animationDelay: isLive ? `${i * 100}ms` : undefined }}
          >
            "{query}"
          </span>
        ))}
      </div>
    </div>
  );
}
