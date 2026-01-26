import { ChevronDown, ChevronUp, Search, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import type { GroundingMetadata } from '@/types/conversation';
import { SearchQueriesDisplay } from './SearchQueriesDisplay';
import { GroundingSources } from './GroundingSources';

interface GroundingPanelProps {
  grounding: GroundingMetadata;
  isLive?: boolean;
  className?: string;
}

/**
 * Collapsible panel showing the model's research evidence:
 * - Search queries used
 * - Sources found (grounding chunks)
 * - Citation mappings
 */
export function GroundingPanel({ 
  grounding, 
  isLive = false,
  className 
}: GroundingPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const { webSearchQueries, groundingChunks, groundingSupports } = grounding;
  
  const hasQueries = webSearchQueries.length > 0;
  const hasSources = groundingChunks.length > 0;
  const hasCitations = groundingSupports.length > 0;
  
  if (!hasQueries && !hasSources) return null;

  const summaryText = hasSources 
    ? `${groundingChunks.length} source${groundingChunks.length !== 1 ? 's' : ''}` 
    : hasQueries 
    ? `${webSearchQueries.length} search${webSearchQueries.length !== 1 ? 'es' : ''}` 
    : '';

  return (
    <div className={cn("space-y-2 sm:space-y-3", className)}>
      {/* Toggle button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "flex items-center gap-2 sm:gap-2.5 w-full text-left touch-manipulation",
          "py-2 sm:py-2.5 px-3 sm:px-3.5 rounded-xl",
          "bg-secondary/40 hover:bg-secondary/60 active:bg-secondary/60",
          "transition-all duration-300 group"
        )}
      >
        {/* Icon */}
        <div className={cn(
          "w-5 h-5 sm:w-6 sm:h-6 rounded-md flex items-center justify-center flex-shrink-0",
          "bg-accent/50",
          isLive && "animate-pulse"
        )}>
          {hasQueries && !hasSources ? (
            <Search className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-accent-foreground" strokeWidth={1.5} />
          ) : (
            <Globe className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-accent-foreground" strokeWidth={1.5} />
          )}
        </div>

        {/* Label */}
        <span className="flex-1 text-[11px] sm:text-[12px] text-muted-foreground group-hover:text-secondary-foreground tracking-wide transition-colors truncate">
          {isLive ? 'Researching...' : 'Research evidence'}
        </span>

        {/* Summary - hide on very small screens */}
        <span className="hidden xs:block text-[9px] sm:text-[10px] text-muted-foreground tabular-nums flex-shrink-0">
          {summaryText}
          {hasCitations && ` · ${groundingSupports.length} citations`}
        </span>

        {/* Expand/collapse icon */}
        {isExpanded ? (
          <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground group-hover:text-secondary-foreground transition-colors flex-shrink-0" strokeWidth={1.5} />
        ) : (
          <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground group-hover:text-secondary-foreground transition-colors flex-shrink-0" strokeWidth={1.5} />
        )}
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className={cn(
          "p-3 sm:p-4 rounded-xl space-y-3 sm:space-y-4",
          "bg-secondary/30",
          "animate-in fade-in slide-in-from-top-2 duration-300"
        )}>
          {/* Search queries */}
          {hasQueries && (
            <SearchQueriesDisplay 
              queries={webSearchQueries} 
              isLive={isLive && !hasSources}
            />
          )}

          {/* Separator */}
          {hasQueries && hasSources && (
            <div className="h-px bg-border" />
          )}

          {/* Sources */}
          {hasSources && (
            <GroundingSources 
              chunks={groundingChunks}
            />
          )}
        </div>
      )}

      {/* Compact inline sources when collapsed */}
      {!isExpanded && hasSources && (
        <GroundingSources 
          chunks={groundingChunks}
          compact
        />
      )}
    </div>
  );
}
