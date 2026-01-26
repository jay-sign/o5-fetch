import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useMemo, useEffect, useRef } from 'react';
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

interface LatentSpaceThinkingProps {
  thinking: ThinkingStep[];
  mode: ResponseMode;
  sources?: Source[];
  images?: ImageSource[];
  grounding?: GroundingMetadata;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
}

/**
 * Latent Space Thinking Display
 * 
 * DESIGN PHILOSOPHY:
 * The thinking process exists within a continuous "latent space" of gradient colors.
 * The space itself flows through the design - a river of color that never stops.
 * We traverse the FULL color spectrum continuously.
 * 
 * A "luminous pulse" periodically propagates through, accelerating the flow
 * momentarily before returning to its meditative normal speed.
 */
export function LatentSpaceThinking({ 
  thinking, 
  mode, 
  sources = [], 
  images = [], 
  grounding, 
  onOpenSources 
}: LatentSpaceThinkingProps) {
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);
  const lastThoughtCountRef = useRef(0);
  
  const hasThoughts = thinking && thinking.length > 0;
  
  // Trigger pulse when new thoughts arrive
  useEffect(() => {
    if (thinking.length > lastThoughtCountRef.current) {
      setPulseActive(true);
      const timer = setTimeout(() => setPulseActive(false), 1200);
      lastThoughtCountRef.current = thinking.length;
      return () => clearTimeout(timer);
    }
  }, [thinking.length]);
  
  // Find thoughts with content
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
    <div className={cn(
      "latent-space-container relative overflow-hidden rounded-2xl",
      pulseActive && "latent-pulse-active"
    )}>
      {/* ========== LATENT SPACE GRADIENT BACKGROUND ========== */}
      <div className="latent-canvas" aria-hidden="true">
        {/* Rotating full-spectrum gradient */}
        <div className="latent-spectrum" />
        {/* Secondary spectrum layer - counter rotation */}
        <div className="latent-spectrum-2" />
        {/* Flowing mesh overlay */}
        <div className="latent-mesh" />
        {/* Luminous pulse wave */}
        <div className="latent-lumen" />
      </div>

      {/* ========== CONTENT ========== */}
      <div className="relative z-10 p-5 sm:p-6 space-y-2 sm:space-y-3 min-w-0">
        {/* Stage label */}
        <div className="flex items-center">
          <span className="text-[12px] sm:text-[13px] font-medium text-thinking-stage truncate">
            {currentLabel}...
          </span>
        </div>
        
        {/* Placeholder */}
        {!hasAnyContent && (
          <p className="text-[12px] sm:text-[13px] text-muted-foreground">
            Processing your request...
          </p>
        )}

        {/* Current thought content */}
        {hasContent && (
          <div className="space-y-1 animate-in fade-in duration-200 min-w-0">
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
          <div>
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
          <div>
            <SourcesPreview
              sources={mergedSources}
              images={images}
              onClick={() => onOpenSources?.(mergedSources, images, true)}
              isLive
            />
          </div>
        )}
      </div>

      {/* ========== LATENT SPACE STYLES ========== */}
      <style>{`
        /* ============================================
           LATENT SPACE - FULL SPECTRUM FLOW
           
           Philosophy: Travel through the ENTIRE color space
           continuously. The gradient never stops moving.
           ============================================ */
        
        .latent-space-container {
          --flow-speed: 12s;
          --flow-speed-fast: 4s;
          background: hsl(0 0% 8%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* ============================================
           PRIMARY SPECTRUM - Full hue rotation
           Conic gradient that rotates continuously
           ============================================ */
        .latent-spectrum {
          position: absolute;
          width: 200%;
          height: 200%;
          top: -50%;
          left: -50%;
          background: conic-gradient(
            from 0deg at 50% 50%,
            hsla(0, 70%, 50%, 0.25),
            hsla(30, 70%, 50%, 0.22),
            hsla(60, 65%, 50%, 0.20),
            hsla(90, 60%, 45%, 0.22),
            hsla(120, 55%, 40%, 0.25),
            hsla(150, 60%, 42%, 0.22),
            hsla(180, 65%, 45%, 0.20),
            hsla(210, 70%, 50%, 0.25),
            hsla(240, 65%, 55%, 0.28),
            hsla(270, 60%, 50%, 0.25),
            hsla(300, 55%, 50%, 0.22),
            hsla(330, 60%, 50%, 0.24),
            hsla(360, 70%, 50%, 0.25)
          );
          filter: blur(60px);
          animation: spectrum-rotate var(--flow-speed) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum {
          animation-duration: var(--flow-speed-fast);
        }

        @keyframes spectrum-rotate {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        /* ============================================
           SECONDARY SPECTRUM - Counter rotation
           Creates depth and complexity
           ============================================ */
        .latent-spectrum-2 {
          position: absolute;
          width: 180%;
          height: 180%;
          top: -40%;
          left: -40%;
          background: conic-gradient(
            from 180deg at 50% 50%,
            hsla(180, 80%, 50%, 0.18),
            hsla(210, 75%, 55%, 0.20),
            hsla(240, 70%, 60%, 0.22),
            hsla(270, 65%, 55%, 0.20),
            hsla(300, 70%, 50%, 0.18),
            hsla(330, 75%, 50%, 0.16),
            hsla(0, 80%, 50%, 0.18),
            hsla(30, 75%, 50%, 0.20),
            hsla(60, 70%, 50%, 0.18),
            hsla(90, 65%, 45%, 0.16),
            hsla(120, 60%, 40%, 0.18),
            hsla(150, 65%, 45%, 0.20),
            hsla(180, 80%, 50%, 0.18)
          );
          filter: blur(80px);
          animation: spectrum-counter-rotate calc(var(--flow-speed) * 1.5) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--flow-speed-fast) * 1.5);
        }

        @keyframes spectrum-counter-rotate {
          from {
            transform: rotate(360deg) scale(1);
          }
          to {
            transform: rotate(0deg) scale(1);
          }
        }

        /* ============================================
           FLOWING MESH - Adds organic movement
           Radial gradients that drift and morph
           ============================================ */
        .latent-mesh {
          position: absolute;
          inset: -30%;
          background: 
            radial-gradient(ellipse 60% 40% at 20% 30%, hsla(280, 70%, 60%, 0.3) 0%, transparent 60%),
            radial-gradient(ellipse 50% 60% at 80% 20%, hsla(200, 80%, 55%, 0.25) 0%, transparent 55%),
            radial-gradient(ellipse 70% 50% at 70% 80%, hsla(340, 65%, 55%, 0.28) 0%, transparent 50%),
            radial-gradient(ellipse 40% 70% at 10% 70%, hsla(140, 60%, 45%, 0.25) 0%, transparent 55%),
            radial-gradient(ellipse 55% 45% at 50% 50%, hsla(45, 75%, 55%, 0.22) 0%, transparent 50%);
          filter: blur(50px);
          animation: mesh-drift var(--flow-speed) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-mesh {
          animation-duration: var(--flow-speed-fast);
        }

        @keyframes mesh-drift {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }
          25% {
            transform: translate(8%, 5%) scale(1.05);
          }
          50% {
            transform: translate(-5%, 10%) scale(0.98);
          }
          75% {
            transform: translate(-8%, -3%) scale(1.02);
          }
        }

        /* ============================================
           LUMINOUS PULSE - The accelerating wave
           Propagates outward when triggered
           ============================================ */
        .latent-lumen {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 100%;
          height: 100%;
          transform: translate(-50%, -50%) scale(0.3);
          background: radial-gradient(
            circle at center,
            hsla(0, 0%, 100%, 0.4) 0%,
            hsla(0, 0%, 100%, 0.2) 30%,
            hsla(0, 0%, 100%, 0.05) 60%,
            transparent 80%
          );
          filter: blur(30px);
          opacity: 0;
          pointer-events: none;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-propagate 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes lumen-propagate {
          0% {
            transform: translate(-50%, -50%) scale(0.3);
            opacity: 0;
          }
          20% {
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.5);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
