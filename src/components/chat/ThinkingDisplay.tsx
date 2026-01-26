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
      {/* Toggle button - only show if we have thoughts */}
      {hasThoughts && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            "flex items-center gap-2.5 w-full text-left",
            "py-2 px-3 rounded-lg",
            "bg-secondary/30 hover:bg-secondary/50",
            "border border-border/50 hover:border-border",
            "transition-all duration-200 group"
          )}
        >
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground group-hover:text-secondary-foreground transition-colors" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground group-hover:text-secondary-foreground transition-colors" strokeWidth={1.5} />
          )}
          <span className="text-[12px] text-muted-foreground group-hover:text-secondary-foreground tracking-wide transition-colors">
            {isExpanded ? 'Hide' : 'View'} {summaryLabel}
          </span>
          <span className="text-[10px] text-muted-foreground/70 ml-auto tabular-nums">
            {thoughtsWithContent.length} {thoughtsWithContent.length === 1 ? 'step' : 'steps'}
          </span>
        </button>
      )}

      {/* Expanded thinking steps */}
      {isExpanded && hasThoughts && (
        <div className={cn(
          "space-y-3 p-4 rounded-lg",
          "bg-secondary/20 border border-border/50",
          "animate-in fade-in slide-in-from-top-2 duration-300"
        )}>
          {thoughtsWithContent.map((step, i) => (
            <div 
              key={i} 
              className="space-y-1.5"
            >
              {step.topic && (
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-foreground/40" />
                  <span className="text-[11px] font-semibold text-foreground/80 uppercase tracking-widest">
                    {step.topic}
                  </span>
                </div>
              )}
              <div className="pl-3.5 text-muted-foreground text-[13px] leading-relaxed">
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
