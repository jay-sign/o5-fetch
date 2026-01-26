import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useMemo } from 'react';
import type { ThinkingStep, ResponseMode, Source, ImageSource, GroundingMetadata } from '@/types/conversation';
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

interface LiveThinkingProps {
  thinking: ThinkingStep[];
  mode: ResponseMode;
  sources?: Source[];
  images?: ImageSource[];
  grounding?: GroundingMetadata;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
}

/**
 * Live thinking display during active agent processing.
 * 
 * Design:
 * - Top: Current thought topic from model (fallback to mode label if none)
 * - Body: Current thought content (markdown rendered)
 * - Expandable: Previous thoughts in chronological order
 * - Sources preview: Compact inline display below "show more"
 * - Merges grounding chunks with legacy sources for unified display
 */
export function LiveThinking({ thinking, mode, sources = [], images = [], grounding, onOpenSources }: LiveThinkingProps) {
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  
  const hasThoughts = thinking && thinking.length > 0;
  
  // Find the most recent thought that has actual content
  // This ensures we display real thoughts even when a stage label is the "latest"
  const thoughtsWithContent = hasThoughts 
    ? thinking.filter(t => t.content && t.content.trim().length > 0)
    : [];
  
  // The latest thought (may be empty stage label)
  const latestThought = hasThoughts ? thinking[thinking.length - 1] : null;
  
  // The most recent thought WITH content (this is what we display)
  const latestContentThought = thoughtsWithContent.length > 0 
    ? thoughtsWithContent[thoughtsWithContent.length - 1] 
    : null;
  
  // For history, show all thoughts with content except the one we're currently displaying
  const previousThoughtsWithContent = latestContentThought
    ? thoughtsWithContent.slice(0, -1)
    : [];
  const hasPreviousThoughts = previousThoughtsWithContent.length > 0;
  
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
  
  const hasSources = mergedSources.length > 0 || images.length > 0;

  // Show the latest topic (from stage label or from content thought)
  const modeLabel = mode === 'research' ? 'Researching' : 'Thinking';
  const currentLabel = latestThought?.topic || latestContentThought?.topic || modeLabel;
  
  // Display topic from the content thought if different from stage label
  const contentTopic = latestContentThought?.topic;
  const showContentTopic = contentTopic && contentTopic !== currentLabel;
  
  // Check if we have content to show
  const hasContent = latestContentThought?.content && latestContentThought.content.trim().length > 0;
  const hasAnyContent = thoughtsWithContent.length > 0;

  return (
    <div className="space-y-3">
      {/* Current stage label - always show the active stage */}
      <div className="flex items-center gap-2">
        <span className="text-[13px] font-medium text-secondary-foreground/90 tracking-wide">
          {currentLabel}...
        </span>
      </div>
      
      {/* Show placeholder until we have actual thought content */}
      {!hasAnyContent && (
        <p className="text-[13px] text-muted-foreground">
          Processing your request...
        </p>
      )}

      {/* Current thought content - show the most recent thought with content */}
      {hasContent && (
        <div className="animate-in fade-in duration-200 space-y-1.5">
          {/* Show content topic if different from stage label */}
          {showContentTopic && (
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-foreground/40 animate-pulse" />
              <span className="text-[11px] font-semibold text-foreground/80 uppercase tracking-widest">
                {contentTopic}
              </span>
            </div>
          )}
          <div className="pl-3.5 text-muted-foreground text-[13px] leading-relaxed">
            <MarkdownRenderer 
              content={latestContentThought!.content} 
              variant="thought"
            />
          </div>
        </div>
      )}

      {/* Previous thoughts toggle */}
      {hasPreviousThoughts && (
        <div className="pt-3 border-t border-border/50">
          <button
            onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
            className={cn(
              "flex items-center gap-1.5 text-[11px] text-muted-foreground",
              "hover:text-secondary-foreground transition-colors"
            )}
          >
            {isHistoryExpanded ? (
              <ChevronUp className="w-3 h-3" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="w-3 h-3" strokeWidth={1.5} />
            )}
            {isHistoryExpanded ? 'Show less' : 'Show more'}
          </button>
          
          {/* Expanded previous thoughts - only shows thoughts with content */}
          {isHistoryExpanded && (
            <div className="mt-3 space-y-3 max-h-64 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-200">
              {previousThoughtsWithContent.map((step, i) => (
                <div 
                  key={i} 
                  className="space-y-1"
                >
                  {step.topic && (
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-muted-foreground/50" />
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                        {step.topic}
                      </span>
                    </div>
                  )}
                  <div className="pl-3 text-muted-foreground/80 text-[12px] leading-relaxed">
                    <MarkdownRenderer 
                      content={step.content} 
                      variant="compact"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sources section - BELOW the show more area */}
      {hasSources && (
        <div className={cn(
          "pt-3",
          hasPreviousThoughts && "mt-3 border-t border-border/50"
        )}>
          <SourcesPreview
            sources={mergedSources}
            images={images}
            onClick={() => onOpenSources?.(mergedSources, images, true)}
            isLive
          />
        </div>
      )}
    </div>
  );
}
