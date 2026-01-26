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
 * Design: Aurora gradient experience
 * - Flowing aurora gradients integrated into container
 * - Wave-like color transitions synced with pulse
 * - Organic, breathing aesthetic
 * - No separate indicators - the whole container is alive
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

  const isResearch = mode === 'research';
  const currentLabel = latestThought?.topic || latestContentThought?.topic || (isResearch ? 'Researching' : 'Thinking');
  const contentTopic = latestContentThought?.topic;
  const showContentTopic = contentTopic && contentTopic !== currentLabel;
  const hasContent = latestContentThought?.content && latestContentThought.content.trim().length > 0;
  const hasAnyContent = thoughtsWithContent.length > 0;

  return (
    <div className="aurora-thinking-container">
      {/* Aurora gradient mesh background */}
      <div className="aurora-mesh">
        <div className="aurora-wave aurora-wave-1" />
        <div className="aurora-wave aurora-wave-2" />
        <div className="aurora-wave aurora-wave-3" />
        <div className="aurora-glow" />
      </div>

      {/* Content layer */}
      <div className="aurora-content">
        {/* Current state label with aurora text effect */}
        <p className="aurora-label">{currentLabel}</p>
        
        {/* Placeholder when no content yet */}
        {!hasAnyContent && (
          <p className="aurora-placeholder">Processing...</p>
        )}

        {/* Current thought content */}
        {hasContent && (
          <div className="aurora-thought animate-in fade-in slide-in-from-left-1 duration-300">
            {showContentTopic && (
              <p className="aurora-topic">{contentTopic}</p>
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
              className="aurora-history-toggle"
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
              <div className="aurora-history-list animate-in fade-in duration-200">
                {previousThoughtsWithContent.map((step, i) => (
                  <div key={i} className="aurora-history-item">
                    {step.topic && (
                      <p className="aurora-history-topic">{step.topic}</p>
                    )}
                    <div className="aurora-history-text">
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
        .aurora-thinking-container {
          position: relative;
          padding: 16px 20px;
          border-radius: 16px;
          overflow: hidden;
          background: hsl(0 0% 10% / 0.6);
          backdrop-filter: blur(12px);
          min-width: 0;
        }

        /* Aurora gradient mesh - flowing waves */
        .aurora-mesh {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 0;
        }

        .aurora-wave {
          position: absolute;
          border-radius: 50%;
          filter: blur(40px);
          mix-blend-mode: screen;
        }

        .aurora-wave-1 {
          top: -30%;
          left: -20%;
          width: 70%;
          height: 120%;
          background: linear-gradient(
            135deg,
            hsla(180, 65%, 45%, 0.25) 0%,
            hsla(200, 70%, 50%, 0.2) 30%,
            hsla(220, 60%, 55%, 0.15) 60%,
            transparent 100%
          );
          animation: aurora-wave-flow-1 8s ease-in-out infinite;
        }

        .aurora-wave-2 {
          top: -20%;
          right: -30%;
          width: 80%;
          height: 140%;
          background: linear-gradient(
            225deg,
            hsla(260, 55%, 55%, 0.2) 0%,
            hsla(280, 50%, 50%, 0.18) 30%,
            hsla(300, 45%, 50%, 0.12) 60%,
            transparent 100%
          );
          animation: aurora-wave-flow-2 10s ease-in-out infinite;
          animation-delay: -2s;
        }

        .aurora-wave-3 {
          bottom: -40%;
          left: 10%;
          width: 90%;
          height: 100%;
          background: linear-gradient(
            45deg,
            hsla(160, 60%, 40%, 0.18) 0%,
            hsla(180, 55%, 45%, 0.15) 40%,
            hsla(200, 50%, 50%, 0.1) 70%,
            transparent 100%
          );
          animation: aurora-wave-flow-3 12s ease-in-out infinite;
          animation-delay: -4s;
        }

        .aurora-glow {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 100%;
          height: 100%;
          transform: translate(-50%, -50%);
          background: radial-gradient(
            ellipse 60% 50% at center,
            hsla(200, 60%, 50%, 0.08) 0%,
            transparent 70%
          );
          animation: aurora-pulse 6s ease-in-out infinite;
        }

        /* Wave flow animations - synchronized with pulse */
        @keyframes aurora-wave-flow-1 {
          0%, 100% {
            transform: translate(0, 0) scale(1) rotate(0deg);
            opacity: 0.7;
          }
          25% {
            transform: translate(5%, 8%) scale(1.05) rotate(2deg);
            opacity: 0.9;
          }
          50% {
            transform: translate(10%, 5%) scale(1.1) rotate(0deg);
            opacity: 1;
          }
          75% {
            transform: translate(3%, -3%) scale(1.02) rotate(-2deg);
            opacity: 0.8;
          }
        }

        @keyframes aurora-wave-flow-2 {
          0%, 100% {
            transform: translate(0, 0) scale(1) rotate(0deg);
            opacity: 0.6;
          }
          30% {
            transform: translate(-8%, 5%) scale(1.08) rotate(-3deg);
            opacity: 0.85;
          }
          60% {
            transform: translate(-5%, 10%) scale(1.12) rotate(0deg);
            opacity: 1;
          }
          85% {
            transform: translate(3%, 3%) scale(1.03) rotate(2deg);
            opacity: 0.75;
          }
        }

        @keyframes aurora-wave-flow-3 {
          0%, 100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.5;
          }
          40% {
            transform: translate(-5%, -10%) scale(1.15);
            opacity: 0.8;
          }
          70% {
            transform: translate(8%, -5%) scale(1.05);
            opacity: 0.65;
          }
        }

        @keyframes aurora-pulse {
          0%, 100% {
            opacity: 0.4;
            transform: translate(-50%, -50%) scale(1);
          }
          50% {
            opacity: 0.7;
            transform: translate(-50%, -50%) scale(1.1);
          }
        }

        /* Content layer */
        .aurora-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
        }

        /* Label with aurora gradient text */
        .aurora-label {
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.02em;
          background: linear-gradient(
            90deg,
            hsl(180, 50%, 65%) 0%,
            hsl(200, 55%, 70%) 25%,
            hsl(240, 45%, 72%) 50%,
            hsl(280, 40%, 70%) 75%,
            hsl(180, 50%, 65%) 100%
          );
          background-size: 200% 100%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: aurora-text-flow 6s ease-in-out infinite;
          display: inline-block;
          margin: 0;
        }

        @keyframes aurora-text-flow {
          0%, 100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }

        .aurora-placeholder {
          font-size: 13px;
          color: hsl(0 0% 50%);
          margin: 0;
          animation: aurora-placeholder-pulse 2s ease-in-out infinite;
        }

        @keyframes aurora-placeholder-pulse {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 0.8; }
        }

        /* Thought content */
        .aurora-thought {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .aurora-topic {
          font-size: 12px;
          font-weight: 600;
          color: hsl(0 0% 80%);
          margin: 0;
          overflow-wrap: anywhere;
        }

        .aurora-text {
          font-size: 13px;
          line-height: 1.6;
          color: hsl(0 0% 65%);
          overflow-wrap: anywhere;
        }

        /* History section */
        .aurora-history {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .aurora-history-toggle {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          color: hsl(0 0% 50%);
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          transition: color 0.2s ease;
        }

        .aurora-history-toggle:hover {
          color: hsl(0 0% 70%);
        }

        .aurora-history-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
          max-height: 200px;
          overflow-y: auto;
          padding-left: 12px;
          border-left: 2px solid hsl(0 0% 20% / 0.5);
        }

        .aurora-history-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .aurora-history-topic {
          font-size: 11px;
          font-weight: 500;
          color: hsl(0 0% 55%);
          margin: 0;
          overflow-wrap: anywhere;
        }

        .aurora-history-text {
          font-size: 12px;
          line-height: 1.5;
          color: hsl(0 0% 45%);
          overflow-wrap: anywhere;
        }

        /* Sources */
        .aurora-sources {
          margin-top: 4px;
        }

        /* Responsive */
        @media (max-width: 640px) {
          .aurora-thinking-container {
            padding: 12px 16px;
            border-radius: 12px;
          }

          .aurora-label {
            font-size: 12px;
          }

          .aurora-text {
            font-size: 12px;
          }

          .aurora-history-list {
            max-height: 160px;
          }
        }
      `}</style>
    </div>
  );
}
