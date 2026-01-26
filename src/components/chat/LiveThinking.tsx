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
 * 
 * COLOR HIERARCHY:
 * - Current topic: 88% brightness (prominent)
 * - Current content: 55% brightness (via MarkdownRenderer thought variant)
 * - Previous topics: 65% brightness (dimmed)
 * - Previous content: 50% brightness (clearly subordinate)
 */
export function LiveThinking({ thinking, mode, sources = [], images = [], grounding, onOpenSources }: LiveThinkingProps) {
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  
  const hasThoughts = thinking && thinking.length > 0;
  
  // Find the most recent thought that has actual content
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
    <div className="live-thinking-container space-y-2 sm:space-y-3 min-w-0">
      {/* Current stage label with subtle glow indicator */}
      <div className="flex items-center gap-2">
        {/* Breathing dot indicator */}
        <div className="relative flex-shrink-0">
          <div className="w-1.5 h-1.5 rounded-full bg-thinking-topic animate-thinking-dot" />
          <div className="absolute inset-0 w-1.5 h-1.5 rounded-full bg-thinking-topic/50 animate-thinking-dot-glow" />
        </div>
        <span className="text-[12px] sm:text-[13px] font-medium text-thinking-topic truncate">
          {currentLabel}
        </span>
      </div>
      
      {/* Placeholder */}
      {!hasAnyContent && (
        <p className="text-[12px] sm:text-[13px] text-muted-foreground pl-5 sm:pl-6">
          Processing...
        </p>
      )}

      {/* Current thought content */}
      {hasContent && (
        <div className="pl-5 sm:pl-6 space-y-1 animate-in fade-in duration-200 min-w-0">
          {showContentTopic && (
            <p className="text-[11px] sm:text-[12px] font-semibold text-thinking-topic break-words">
              {contentTopic}
            </p>
          )}
          <div className="text-[12px] sm:text-[13px] leading-relaxed overflow-wrap-anywhere">
            <MarkdownRenderer 
              content={latestContentThought!.content} 
              variant="thought"
            />
          </div>
        </div>
      )}

      {/* Previous thoughts toggle */}
      {hasPreviousThoughts && (
        <div className="pl-5 sm:pl-6">
          <button
            onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
            className={cn(
              "inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] text-muted-foreground",
              "hover:text-secondary-foreground transition-colors"
            )}
          >
            {isHistoryExpanded ? 'Show less' : `Show ${previousThoughtsWithContent.length} more`}
            {isHistoryExpanded ? (
              <ChevronUp className="w-3 h-3 flex-shrink-0" strokeWidth={2.25} />
            ) : (
              <ChevronDown className="w-3 h-3 flex-shrink-0" strokeWidth={2.25} />
            )}
          </button>
          
          {/* Expanded previous thoughts */}
          {isHistoryExpanded && (
            <div className="mt-2 sm:mt-3 space-y-2.5 sm:space-y-3 max-h-48 sm:max-h-64 overflow-y-auto animate-in fade-in duration-150">
              {previousThoughtsWithContent.map((step, i) => (
                <div key={i} className="space-y-0.5 min-w-0">
                  {step.topic && (
                    <p className="text-[11px] sm:text-[12px] font-semibold text-thinking-history-topic break-words">
                      {step.topic}
                    </p>
                  )}
                  <div className="text-[11px] sm:text-[12px] leading-relaxed overflow-wrap-anywhere">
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

      {/* Sources section */}
      {hasSources && (
        <div className="pl-5 sm:pl-6">
          <SourcesPreview
            sources={mergedSources}
            images={images}
            onClick={() => onOpenSources?.(mergedSources, images, true)}
            isLive
          />
        </div>
      )}

      {/* Scoped animations for live thinking */}
      <style>{`
        @keyframes thinking-dot-pulse {
          0%, 100% {
            opacity: 0.6;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.2);
          }
        }

        @keyframes thinking-dot-glow-pulse {
          0%, 100% {
            opacity: 0;
            transform: scale(1);
          }
          50% {
            opacity: 0.6;
            transform: scale(2);
          }
        }

        .animate-thinking-dot {
          animation: thinking-dot-pulse 2s ease-in-out infinite;
        }

        .animate-thinking-dot-glow {
          animation: thinking-dot-glow-pulse 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
