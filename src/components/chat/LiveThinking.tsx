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
 * Live thinking display with aurora gradient background.
 * The entire container glows with flowing aurora colors that pulse and wave.
 * Text content sits on top with proper contrast for readability.
 */
export function LiveThinking({ thinking, mode, sources = [], images = [], grounding, onOpenSources }: LiveThinkingProps) {
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  
  const hasThoughts = thinking && thinking.length > 0;
  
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

  const currentLabel = latestThought?.topic || latestContentThought?.topic;
  const contentTopic = latestContentThought?.topic;
  const showContentTopic = contentTopic && contentTopic !== currentLabel;
  const hasContent = latestContentThought?.content && latestContentThought.content.trim().length > 0;
  const hasAnyContent = thoughtsWithContent.length > 0;

  return (
    <div className="aurora-thinking">
      {/* Aurora gradient layers */}
      <div className="aurora-layer aurora-layer-1" />
      <div className="aurora-layer aurora-layer-2" />
      <div className="aurora-layer aurora-layer-3" />
      <div className="aurora-shimmer" />
      
      {/* Content */}
      <div className="aurora-content">
        {/* Current stage label */}
        {currentLabel && (
          <p className="aurora-label">
            {currentLabel}
          </p>
        )}
        
        {/* Placeholder */}
        {!hasAnyContent && !currentLabel && (
          <p className="aurora-placeholder">
            Thinking...
          </p>
        )}

        {/* Current thought content */}
        {hasContent && (
          <div className="aurora-thought">
            {showContentTopic && (
              <p className="aurora-topic">
                {contentTopic}
              </p>
            )}
            <div className="aurora-text">
              <MarkdownRenderer 
                content={latestContentThought!.content} 
                variant="thought"
              />
            </div>
          </div>
        )}

        {/* Previous thoughts toggle */}
        {hasPreviousThoughts && (
          <div className="aurora-history">
            <button
              onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
              className="aurora-toggle"
            >
              {isHistoryExpanded ? 'Show less' : `Show ${previousThoughtsWithContent.length} more`}
              {isHistoryExpanded ? (
                <ChevronUp className="w-3 h-3" strokeWidth={2.25} />
              ) : (
                <ChevronDown className="w-3 h-3" strokeWidth={2.25} />
              )}
            </button>
            
            {isHistoryExpanded && (
              <div className="aurora-past">
                {previousThoughtsWithContent.map((step, i) => (
                  <div key={i} className="aurora-past-item">
                    {step.topic && (
                      <p className="aurora-past-topic">{step.topic}</p>
                    )}
                    <div className="aurora-past-text">
                      <MarkdownRenderer content={step.content} variant="compact" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sources */}
        {hasSources && (
          <div className="aurora-sources">
            <SourcesPreview
              sources={mergedSources}
              images={images}
              onClick={() => onOpenSources?.(mergedSources, images, true)}
              isLive
            />
          </div>
        )}
      </div>

      <style>{`
        .aurora-thinking {
          position: relative;
          padding: 16px 20px;
          border-radius: 16px;
          overflow: hidden;
          background: hsl(0, 0%, 10%);
        }

        /* Aurora gradient layers - flowing colors */
        .aurora-layer {
          position: absolute;
          inset: -50%;
          border-radius: 50%;
          filter: blur(60px);
          opacity: 0;
          will-change: transform, opacity;
          pointer-events: none;
        }

        .aurora-layer-1 {
          background: radial-gradient(
            ellipse at 20% 30%,
            hsla(200, 80%, 50%, 0.35) 0%,
            hsla(220, 70%, 45%, 0.2) 40%,
            transparent 70%
          );
          animation: aurora-wave-1 8s ease-in-out infinite;
        }

        .aurora-layer-2 {
          background: radial-gradient(
            ellipse at 80% 60%,
            hsla(280, 60%, 50%, 0.3) 0%,
            hsla(260, 50%, 45%, 0.15) 45%,
            transparent 75%
          );
          animation: aurora-wave-2 10s ease-in-out infinite;
        }

        .aurora-layer-3 {
          background: radial-gradient(
            ellipse at 50% 80%,
            hsla(320, 50%, 45%, 0.25) 0%,
            hsla(340, 40%, 40%, 0.1) 50%,
            transparent 80%
          );
          animation: aurora-wave-3 12s ease-in-out infinite;
        }

        .aurora-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            110deg,
            transparent 20%,
            hsla(200, 60%, 60%, 0.08) 40%,
            hsla(260, 50%, 55%, 0.06) 60%,
            transparent 80%
          );
          background-size: 200% 100%;
          animation: aurora-shimmer 4s ease-in-out infinite;
          pointer-events: none;
        }

        @keyframes aurora-wave-1 {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg) scale(1);
            opacity: 0.6;
          }
          25% {
            transform: translate(15%, 10%) rotate(5deg) scale(1.1);
            opacity: 0.8;
          }
          50% {
            transform: translate(25%, 5%) rotate(-3deg) scale(1.05);
            opacity: 0.7;
          }
          75% {
            transform: translate(10%, 15%) rotate(8deg) scale(1.15);
            opacity: 0.9;
          }
        }

        @keyframes aurora-wave-2 {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg) scale(1);
            opacity: 0.5;
          }
          33% {
            transform: translate(-20%, 15%) rotate(-10deg) scale(1.2);
            opacity: 0.75;
          }
          66% {
            transform: translate(-10%, -10%) rotate(5deg) scale(0.95);
            opacity: 0.6;
          }
        }

        @keyframes aurora-wave-3 {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg) scale(0.9);
            opacity: 0.4;
          }
          50% {
            transform: translate(10%, -20%) rotate(-8deg) scale(1.1);
            opacity: 0.7;
          }
        }

        @keyframes aurora-shimmer {
          0%, 100% {
            background-position: 200% 0;
            opacity: 0.3;
          }
          50% {
            background-position: -200% 0;
            opacity: 0.6;
          }
        }

        /* Content styling */
        .aurora-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .aurora-label {
          font-size: 13px;
          font-weight: 600;
          color: hsl(0, 0%, 90%);
          letter-spacing: 0.01em;
        }

        .aurora-placeholder {
          font-size: 13px;
          color: hsl(0, 0%, 60%);
        }

        .aurora-thought {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .aurora-topic {
          font-size: 12px;
          font-weight: 600;
          color: hsl(0, 0%, 82%);
        }

        .aurora-text {
          font-size: 13px;
          line-height: 1.6;
          color: hsl(0, 0%, 65%);
        }

        .aurora-history {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .aurora-toggle {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          color: hsl(0, 0%, 50%);
          transition: color 0.2s;
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
        }

        .aurora-toggle:hover {
          color: hsl(0, 0%, 70%);
        }

        .aurora-past {
          display: flex;
          flex-direction: column;
          gap: 10px;
          max-height: 200px;
          overflow-y: auto;
          padding-left: 12px;
          border-left: 1px solid hsl(0, 0%, 20%);
        }

        .aurora-past-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .aurora-past-topic {
          font-size: 11px;
          font-weight: 500;
          color: hsl(0, 0%, 55%);
        }

        .aurora-past-text {
          font-size: 12px;
          line-height: 1.5;
          color: hsl(0, 0%, 45%);
        }

        .aurora-sources {
          margin-top: 4px;
        }

        /* Mobile adjustments */
        @media (max-width: 640px) {
          .aurora-thinking {
            padding: 14px 16px;
            border-radius: 14px;
          }
          
          .aurora-label {
            font-size: 12px;
          }
          
          .aurora-text {
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
