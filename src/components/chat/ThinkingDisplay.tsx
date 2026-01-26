import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useMemo } from 'react';
import type { ThinkingStep, Source, ResponseMode, ImageSource, GroundingMetadata } from '@/types/conversation';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SourcesPreview } from './SourcesPreview';

// Helper to guess source type from URL
function guessSourceType(url: string): Source['type'] {
  const lowerUrl = url.toLowerCase();
  
  if (lowerUrl.includes('arxiv') || lowerUrl.includes('scholar') || 
      lowerUrl.includes('.edu') || lowerUrl.includes('pubmed')) {
    return 'academic';
  }
  if (lowerUrl.includes('news') || lowerUrl.includes('cnn') || 
      lowerUrl.includes('bbc') || lowerUrl.includes('reuters')) {
    return 'news';
  }
  if (lowerUrl.includes('.gov') || lowerUrl.includes('report')) {
    return 'report';
  }
  if (lowerUrl.includes('twitter') || lowerUrl.includes('reddit') || 
      lowerUrl.includes('x.com')) {
    return 'social';
  }
  
  return 'article';
}

interface ThinkingDisplayProps {
  thinking: ThinkingStep[];
  sources: Source[];
  images?: ImageSource[];
  mode: ResponseMode;
  grounding?: GroundingMetadata;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  /** Visual variant - 'default' or 'error' for failed states */
  variant?: 'default' | 'error';
}

/**
 * Expandable thinking panel for completed messages.
 * Shows the model's actual reasoning topics and content with proper markdown rendering.
 * Sources preview is displayed inline after the toggle button.
 * Merges grounding chunks with legacy sources for unified display.
 * 
 * Features aurora-styled toggle button with gradient accent.
 * 
 * COLOR HIERARCHY:
 * - Topic labels: 88% brightness (prominent)
 * - Content text: 55% brightness (clearly subordinate via MarkdownRenderer thought variant)
 */
export function ThinkingDisplay({ thinking, sources, images = [], mode, grounding, onOpenSources, variant = 'default' }: ThinkingDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const isError = variant === 'error';

  // Merge grounding chunks with legacy sources
  const mergedSources = useMemo(() => {
    const groundingChunks = grounding?.groundingChunks || [];
    const groundingSources: Source[] = groundingChunks.map((chunk, idx) => ({
      id: `grounding-${idx}`,
      url: chunk.uri,
      title: chunk.title,
      siteName: chunk.domain,
      favicon: `https://www.google.com/s2/favicons?domain=${chunk.domain}&sz=32`,
      type: guessSourceType(chunk.uri),
      timestamp: Date.now(),
    }));
    
    // Dedupe: grounding takes priority
    const seenUrls = new Set<string>();
    const allSources: Source[] = [];
    
    for (const s of groundingSources) {
      if (!seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        allSources.push(s);
      }
    }
    for (const s of sources) {
      if (!seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        allSources.push(s);
      }
    }
    
    return allSources;
  }, [sources, grounding]);

  // Filter to only thoughts with actual content for display
  const thoughtsWithContent = (thinking || []).filter(t => t.content && t.content.trim().length > 0);
  const hasThoughts = thoughtsWithContent.length > 0;
  const hasSources = mergedSources.length > 0 || images.length > 0;
  
  // Return null only if there's nothing to show
  if (!hasThoughts && !hasSources) return null;

  // Generate a proper summary label based on mode
  const getSummaryLabel = () => {
    if (mode === 'research') {
      return 'research process';
    } else {
      return 'reasoning';
    }
  };
  
  const summaryLabel = getSummaryLabel();

  return (
    <div className="mb-4 space-y-3">
      {/* Combined toggle: thinking + sources - responsive flex wrap */}
      <div className="flex items-center gap-2 flex-wrap">
        {hasThoughts && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className={cn(
              "thinking-toggle-button relative inline-flex items-center gap-1.5 sm:gap-2 text-left",
              "py-1.5 px-3 sm:px-3.5 rounded-full",
              "transition-all duration-300 group overflow-hidden",
              "flex-shrink-0 min-w-0",
              isError 
                ? "bg-destructive/10 hover:bg-destructive/15" 
                : "bg-surface-1 hover:bg-surface-hover"
            )}
          >
            {/* Aurora gradient accent bar */}
            {!isError && (
              <span className="thinking-aurora-bar absolute left-0 top-0 bottom-0 w-1 rounded-l-full overflow-hidden">
                <span className="absolute inset-0 thinking-aurora-gradient" />
              </span>
            )}
            
            <span className={cn(
              "text-[11px] sm:text-xs transition-colors whitespace-nowrap",
              !isError && "pl-1",
              isError 
                ? "text-destructive/70 group-hover:text-destructive" 
                : "text-[hsl(0,0%,65%)] group-hover:text-[hsl(0,0%,75%)]"
            )}>
              {isExpanded ? 'Hide' : 'View'} {summaryLabel}
            </span>
            <span className={cn(
              "text-[11px] sm:text-xs tabular-nums",
              isError ? "text-destructive/50" : "text-[hsl(0,0%,50%)]"
            )}>
              ({thoughtsWithContent.length})
            </span>
            {isExpanded ? (
              <ChevronUp className={cn(
                "w-3 h-3 flex-shrink-0 transition-colors",
                isError 
                  ? "text-destructive/50 group-hover:text-destructive/70" 
                  : "text-[hsl(0,0%,45%)] group-hover:text-[hsl(0,0%,60%)]"
              )} strokeWidth={2.25} />
            ) : (
              <ChevronDown className={cn(
                "w-3 h-3 flex-shrink-0 transition-colors",
                isError 
                  ? "text-destructive/50 group-hover:text-destructive/70" 
                  : "text-[hsl(0,0%,45%)] group-hover:text-[hsl(0,0%,60%)]"
              )} strokeWidth={2.25} />
            )}
          </button>
        )}

        {hasSources && (
          <SourcesPreview
            sources={mergedSources}
            images={images}
            onClick={() => onOpenSources?.(mergedSources, images, false)}
          />
        )}
      </div>

      {isExpanded && hasThoughts && (
        <div className={cn(
          "thinking-expanded-content space-y-3 sm:space-y-4 pl-3 sm:pl-4",
          "animate-in fade-in slide-in-from-top-1 duration-200",
          "relative"
        )}>
          {/* Aurora gradient left border */}
          <div className={cn(
            "absolute left-0 top-0 bottom-0 w-[2px] rounded-full overflow-hidden",
            isError ? "bg-destructive/20" : ""
          )}>
            {!isError && <div className="absolute inset-0 thinking-aurora-gradient" />}
          </div>
          
          {thoughtsWithContent.map((step, i) => (
            <div key={i} className="space-y-1 min-w-0">
              {step.topic && (
                <p className="text-[11px] sm:text-[12px] font-semibold text-[hsl(0,0%,82%)] break-words">
                  {step.topic}
                </p>
              )}
              <div className="text-[12px] sm:text-[13px] leading-relaxed overflow-wrap-anywhere">
                <MarkdownRenderer 
                  content={step.content} 
                  variant="compact"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        .thinking-aurora-gradient {
          background: linear-gradient(
            180deg,
            hsl(280 60% 65%) 0%,
            hsl(220 75% 60%) 25%,
            hsl(180 70% 55%) 50%,
            hsl(220 75% 60%) 75%,
            hsl(280 60% 65%) 100%
          );
          background-size: 100% 200%;
          animation: thinking-aurora-flow 3s ease-in-out infinite;
        }

        @keyframes thinking-aurora-flow {
          0%, 100% {
            background-position: 0% 0%;
          }
          50% {
            background-position: 0% 100%;
          }
        }

        .thinking-toggle-button:hover .thinking-aurora-gradient {
          animation-duration: 1.5s;
        }
      `}</style>
    </div>
  );
}
