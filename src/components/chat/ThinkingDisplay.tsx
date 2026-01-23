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
}

/**
 * Expandable thinking panel for completed messages.
 * Shows the model's actual reasoning topics and content with proper markdown rendering.
 * Sources preview is displayed inline after the toggle button.
 * Merges grounding chunks with legacy sources for unified display.
 */
export function ThinkingDisplay({ thinking, sources, images = [], mode, grounding, onOpenSources }: ThinkingDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);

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

  // Get last topic as summary label (from filtered thoughts)
  const lastTopic = hasThoughts ? thoughtsWithContent[thoughtsWithContent.length - 1]?.topic : null;
  const summaryLabel = lastTopic || (mode === 'research' ? 'Research process' : 'Reasoning');

  return (
    <div className="mb-3 sm:mb-4 space-y-2 sm:space-y-3">
      {/* Toggle button - compact on mobile */}
      {hasThoughts && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            "flex items-center gap-2 sm:gap-2.5 w-full text-left",
            "py-2 px-2.5 sm:py-2.5 sm:px-3.5 rounded-lg sm:rounded-xl",
            "bg-white/[0.02] active:bg-white/[0.04]",
            "border border-white/[0.04] active:border-white/[0.08]",
            "transition-all duration-300 group"
          )}
        >
          {isExpanded ? (
            <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors" strokeWidth={1.5} />
          )}
          <span className="text-[11px] sm:text-[12px] text-muted-foreground/50 group-hover:text-muted-foreground/70 tracking-wide transition-colors">
            {isExpanded ? 'Hide' : 'View'} {summaryLabel}
          </span>
          <span className="text-[9px] sm:text-[10px] text-muted-foreground/30 ml-auto tabular-nums">
            {thoughtsWithContent.length} {thoughtsWithContent.length === 1 ? 'step' : 'steps'}
          </span>
        </button>
      )}

      {/* Expanded thinking steps - compact on mobile */}
      {isExpanded && hasThoughts && (
        <div className={cn(
          "space-y-3 sm:space-y-4 p-3 sm:p-5 rounded-lg sm:rounded-xl",
          "bg-white/[0.015] border border-white/[0.05]",
          "animate-in fade-in slide-in-from-top-2 duration-300"
        )}>
          {thoughtsWithContent.map((step, i) => (
            <div 
              key={i} 
              className="pl-3 sm:pl-4 border-l-2 border-white/[0.06] hover:border-emerald-500/25 transition-colors"
            >
              {step.topic && (
                <span className="text-[9px] sm:text-[10px] font-medium text-emerald-400/50 uppercase tracking-wider mb-1.5 sm:mb-2 block">
                  {step.topic}
                </span>
              )}
              <div className="text-foreground/50">
                <MarkdownRenderer 
                  content={step.content} 
                  variant="compact"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sources section - BELOW the thinking expansion */}
      {hasSources && (
        <SourcesPreview
          sources={mergedSources}
          images={images}
          onClick={() => onOpenSources?.(mergedSources, images, false)}
        />
      )}
    </div>
  );
}
