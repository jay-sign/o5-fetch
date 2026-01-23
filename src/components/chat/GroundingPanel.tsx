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
    <div className={cn("space-y-3", className)}>
      {/* Toggle button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "flex items-center gap-2.5 w-full text-left",
          "py-2.5 px-3.5 rounded-xl",
          "bg-white/[0.02] hover:bg-white/[0.04]",
          "border border-white/[0.04] hover:border-white/[0.08]",
          "transition-all duration-300 group"
        )}
      >
        {/* Icon */}
        <div className={cn(
          "w-6 h-6 rounded-md flex items-center justify-center",
          "bg-blue-500/10 border border-blue-500/15",
          isLive && "animate-pulse"
        )}>
          {hasQueries && !hasSources ? (
            <Search className="w-3 h-3 text-blue-400/70" strokeWidth={1.5} />
          ) : (
            <Globe className="w-3 h-3 text-blue-400/70" strokeWidth={1.5} />
          )}
        </div>

        {/* Label */}
        <span className="flex-1 text-[12px] text-muted-foreground/50 group-hover:text-muted-foreground/70 tracking-wide transition-colors">
          {isLive ? 'Researching...' : 'Research evidence'}
        </span>

        {/* Summary */}
        <span className="text-[10px] text-muted-foreground/30 tabular-nums">
          {summaryText}
          {hasCitations && ` · ${groundingSupports.length} citations`}
        </span>

        {/* Expand/collapse icon */}
        {isExpanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors" strokeWidth={1.5} />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors" strokeWidth={1.5} />
        )}
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className={cn(
          "p-4 rounded-xl space-y-4",
          "bg-white/[0.015] border border-white/[0.05]",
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
            <div className="h-px bg-white/[0.04]" />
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
