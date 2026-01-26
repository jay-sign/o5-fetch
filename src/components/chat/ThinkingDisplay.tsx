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
 * Design: Aurora gradient aesthetic matching LiveThinking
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
    <div className="thinking-display-container mb-4">
      {/* Toggle row with sources */}
      <div className="flex items-center gap-2 flex-wrap">
        {hasThoughts && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className={cn(
              "thinking-toggle-button",
              isError && "thinking-toggle-error"
            )}
          >
            <span className="thinking-toggle-label">
              {isExpanded ? 'Hide' : 'View'} {summaryLabel}
            </span>
            <span className="thinking-toggle-count">
              ({thoughtsWithContent.length})
            </span>
            {isExpanded ? (
              <ChevronUp className="w-3 h-3 flex-shrink-0 opacity-60" strokeWidth={2.25} />
            ) : (
              <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" strokeWidth={2.25} />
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

      {/* Expanded content with aurora styling */}
      {isExpanded && hasThoughts && (
        <div className={cn(
          "thinking-expanded-container",
          "animate-in fade-in slide-in-from-top-1 duration-200",
          isError && "thinking-expanded-error"
        )}>
          {/* Aurora background for expanded state */}
          <div className="thinking-aurora-bg">
            <div className="thinking-aurora-wave-1" />
            <div className="thinking-aurora-wave-2" />
          </div>
          
          <div className="thinking-expanded-content">
            {thoughtsWithContent.map((step, i) => (
              <div key={i} className="thinking-step">
                {step.topic && (
                  <p className="thinking-step-topic">{step.topic}</p>
                )}
                <div className="thinking-step-text">
                  <MarkdownRenderer 
                    content={step.content} 
                    variant="compact"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        .thinking-display-container {
          position: relative;
        }

        .thinking-toggle-button {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 20px;
          background: linear-gradient(
            135deg,
            hsl(0 0% 13% / 0.9) 0%,
            hsl(0 0% 11% / 0.9) 100%
          );
          border: 1px solid hsl(0 0% 20% / 0.3);
          cursor: pointer;
          transition: all 0.2s ease;
          flex-shrink: 0;
        }

        .thinking-toggle-button:hover {
          background: linear-gradient(
            135deg,
            hsl(200 30% 18% / 0.9) 0%,
            hsl(240 20% 16% / 0.9) 100%
          );
          border-color: hsl(200 40% 35% / 0.3);
        }

        .thinking-toggle-error {
          background: hsl(0 40% 15% / 0.9);
          border-color: hsl(0 50% 40% / 0.3);
        }

        .thinking-toggle-error:hover {
          background: hsl(0 45% 18% / 0.9);
        }

        .thinking-toggle-label {
          font-size: 11px;
          font-weight: 500;
          background: linear-gradient(
            90deg,
            hsl(180, 40%, 60%) 0%,
            hsl(220, 45%, 65%) 50%,
            hsl(260, 35%, 62%) 100%
          );
          background-size: 200% 100%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: thinking-text-shimmer 4s ease-in-out infinite;
        }

        @keyframes thinking-text-shimmer {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }

        .thinking-toggle-count {
          font-size: 11px;
          color: hsl(0 0% 45%);
          font-variant-numeric: tabular-nums;
        }

        /* Expanded container */
        .thinking-expanded-container {
          position: relative;
          margin-top: 12px;
          padding: 14px 16px;
          border-radius: 12px;
          overflow: hidden;
          background: hsl(0 0% 10% / 0.5);
          backdrop-filter: blur(8px);
        }

        .thinking-expanded-error {
          background: hsl(0 30% 12% / 0.5);
        }

        /* Aurora background for expanded */
        .thinking-aurora-bg {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          opacity: 0.6;
        }

        .thinking-aurora-wave-1 {
          position: absolute;
          top: -50%;
          left: -30%;
          width: 80%;
          height: 150%;
          border-radius: 50%;
          filter: blur(50px);
          background: radial-gradient(
            ellipse at center,
            hsla(180, 50%, 40%, 0.15) 0%,
            hsla(200, 45%, 45%, 0.1) 40%,
            transparent 70%
          );
          animation: thinking-aurora-drift-1 12s ease-in-out infinite;
        }

        .thinking-aurora-wave-2 {
          position: absolute;
          top: -30%;
          right: -40%;
          width: 70%;
          height: 130%;
          border-radius: 50%;
          filter: blur(50px);
          background: radial-gradient(
            ellipse at center,
            hsla(260, 45%, 50%, 0.12) 0%,
            hsla(280, 40%, 45%, 0.08) 40%,
            transparent 70%
          );
          animation: thinking-aurora-drift-2 15s ease-in-out infinite;
          animation-delay: -5s;
        }

        @keyframes thinking-aurora-drift-1 {
          0%, 100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.6;
          }
          50% {
            transform: translate(10%, 8%) scale(1.1);
            opacity: 0.9;
          }
        }

        @keyframes thinking-aurora-drift-2 {
          0%, 100% {
            transform: translate(0, 0) scale(1);
            opacity: 0.5;
          }
          50% {
            transform: translate(-8%, 5%) scale(1.15);
            opacity: 0.8;
          }
        }

        .thinking-expanded-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .thinking-step {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding-left: 12px;
          border-left: 2px solid hsl(200 40% 40% / 0.3);
          min-width: 0;
        }

        .thinking-step-topic {
          font-size: 12px;
          font-weight: 600;
          color: hsl(0 0% 82%);
          margin: 0;
          overflow-wrap: anywhere;
        }

        .thinking-step-text {
          font-size: 13px;
          line-height: 1.6;
          color: hsl(0 0% 60%);
          overflow-wrap: anywhere;
        }

        /* Responsive */
        @media (max-width: 640px) {
          .thinking-toggle-button {
            padding: 5px 10px;
          }

          .thinking-toggle-label,
          .thinking-toggle-count {
            font-size: 10px;
          }

          .thinking-expanded-container {
            padding: 12px 14px;
          }

          .thinking-step-topic {
            font-size: 11px;
          }

          .thinking-step-text {
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
