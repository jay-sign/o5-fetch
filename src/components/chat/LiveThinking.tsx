import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useMemo } from 'react';
import type { ThinkingStep, ResponseMode, Source, ImageSource, GroundingMetadata } from '@/types/conversation';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SourcesPreview } from './SourcesPreview';
import { AuroraThinkingIndicator } from './AuroraThinkingIndicator';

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
 * - Aurora gradient indicator with flowing waves
 * - Current thought content with smooth animations
 * - Expandable previous thoughts
 * - Sources preview inline
 */
export function LiveThinking({ thinking, mode, sources = [], images = [], grounding, onOpenSources }: LiveThinkingProps) {
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  
  const hasThoughts = thinking && thinking.length > 0;
  
  // Find thoughts with actual content
  const thoughtsWithContent = hasThoughts 
    ? thinking.filter(t => t.content && t.content.trim().length > 0)
    : [];
  
  const latestThought = hasThoughts ? thinking[thinking.length - 1] : null;
  const latestContentThought = thoughtsWithContent.length > 0 
    ? thoughtsWithContent[thoughtsWithContent.length - 1] 
    : null;
  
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

  const modeLabel = mode === 'research' ? 'Researching' : 'Thinking';
  const currentLabel = latestThought?.topic || latestContentThought?.topic || modeLabel;
  const contentTopic = latestContentThought?.topic;
  const showContentTopic = contentTopic && contentTopic !== currentLabel;
  const hasContent = latestContentThought?.content && latestContentThought.content.trim().length > 0;
  const hasAnyContent = thoughtsWithContent.length > 0;

  return (
    <div className="live-thinking-container space-y-3 sm:space-y-4 min-w-0">
      {/* Aurora gradient background glow */}
      <div className="aurora-glow-container" />
      
      {/* Aurora indicator with label */}
      <AuroraThinkingIndicator 
        mode={mode} 
        label={currentLabel}
      />
      
      {/* Placeholder when no content yet */}
      {!hasAnyContent && (
        <p className="text-[12px] sm:text-[13px] text-muted-foreground pl-9 animate-pulse">
          Processing...
        </p>
      )}

      {/* Current thought content */}
      {hasContent && (
        <div className="pl-9 space-y-1.5 animate-in fade-in slide-in-from-left-1 duration-300 min-w-0">
          {showContentTopic && (
            <p className="text-[11px] sm:text-[12px] font-semibold text-[hsl(0,0%,80%)] break-words">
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
        <div className="pl-9">
          <button
            onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
            className={cn(
              "inline-flex items-center gap-1.5 text-[10px] sm:text-[11px]",
              "text-muted-foreground hover:text-secondary-foreground",
              "transition-colors duration-200"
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
            <div className="mt-3 space-y-3 max-h-48 sm:max-h-64 overflow-y-auto animate-in fade-in duration-200">
              {previousThoughtsWithContent.map((step, i) => (
                <div key={i} className="space-y-1 min-w-0 pl-2 border-l border-border/20">
                  {step.topic && (
                    <p className="text-[10px] sm:text-[11px] font-medium text-[hsl(0,0%,60%)] break-words">
                      {step.topic}
                    </p>
                  )}
                  <div className="text-[11px] sm:text-[12px] leading-relaxed overflow-wrap-anywhere text-[hsl(0,0%,45%)]">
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
        <div className="pl-9">
          <SourcesPreview
            sources={mergedSources}
            images={images}
            onClick={() => onOpenSources?.(mergedSources, images, true)}
            isLive
          />
        </div>
      )}

      <style>{`
        .live-thinking-container {
          position: relative;
        }

        .aurora-glow-container {
          position: absolute;
          top: -8px;
          left: -12px;
          right: -12px;
          height: 60px;
          pointer-events: none;
          background: radial-gradient(
            ellipse 80% 50% at 10% 20%,
            hsla(220, 60%, 50%, 0.08) 0%,
            hsla(260, 50%, 50%, 0.04) 40%,
            transparent 70%
          );
          filter: blur(20px);
          animation: aurora-ambient 6s ease-in-out infinite;
          z-index: 0;
        }

        @keyframes aurora-ambient {
          0%, 100% {
            opacity: 0.4;
            transform: translateX(0) scale(1);
          }
          50% {
            opacity: 0.7;
            transform: translateX(5%) scale(1.05);
          }
        }
      `}</style>
    </div>
  );
}
