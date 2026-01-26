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
           LATENT SPACE - OPTIMIZED AURORA FLOW
           
           Fixes:
           - Multiple colors visible simultaneously (higher opacity)
           - Faster movement (shorter durations)
           - GPU-optimized (transform instead of background-position)
           - Reduced blur for performance
           - Seamless looping with no jumps
           ============================================ */

        .latent-space-container {
          --speed: 12s;
          --speed-fast: 4s;
          background: hsl(230 25% 6%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Shared layer styles - GPU accelerated */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
        }

        /* Layer 1: Cyan + Violet aurora - HIGH VISIBILITY */
        .latent-spectrum {
          background: 
            radial-gradient(ellipse 50% 40% at 20% 30%, hsla(185, 80%, 45%, 0.35) 0%, transparent 70%),
            radial-gradient(ellipse 45% 50% at 75% 60%, hsla(270, 70%, 50%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 55% 35% at 50% 80%, hsla(200, 75%, 40%, 0.28) 0%, transparent 60%);
          filter: blur(30px);
          animation: drift-1 var(--speed) linear infinite;
        }

        /* Layer 2: Emerald + Magenta - OVERLAPPING */
        .latent-spectrum-2 {
          background: 
            radial-gradient(ellipse 40% 55% at 65% 25%, hsla(155, 70%, 40%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 50% 40% at 25% 70%, hsla(320, 65%, 50%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 35% 45% at 80% 50%, hsla(175, 75%, 45%, 0.25) 0%, transparent 55%);
          filter: blur(35px);
          animation: drift-2 var(--speed) linear infinite;
          animation-delay: -4s;
        }

        /* Layer 3: Deep Blue + Rose blooms */
        .latent-mesh {
          background: 
            radial-gradient(ellipse 45% 40% at 40% 40%, hsla(220, 80%, 45%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 40% 50% at 70% 75%, hsla(340, 60%, 50%, 0.28) 0%, transparent 55%),
            radial-gradient(ellipse 50% 35% at 15% 55%, hsla(250, 70%, 45%, 0.25) 0%, transparent 60%);
          filter: blur(40px);
          animation: drift-3 var(--speed) linear infinite;
          animation-delay: -8s;
        }

        /* Smooth infinite loops using transform (GPU accelerated) */
        @keyframes drift-1 {
          0% { transform: translate(0%, 0%) rotate(0deg); }
          100% { transform: translate(-33.33%, -33.33%) rotate(360deg); }
        }

        @keyframes drift-2 {
          0% { transform: translate(0%, 0%) rotate(0deg); }
          100% { transform: translate(33.33%, -33.33%) rotate(-360deg); }
        }

        @keyframes drift-3 {
          0% { transform: translate(0%, 0%) rotate(0deg); }
          100% { transform: translate(-33.33%, 33.33%) rotate(360deg); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 60%, 60%, 0.15) 0%,
            transparent 60%
          );
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
        }

        .latent-pulse-active .latent-lumen {
          animation: pulse-glow 1s ease-out forwards;
        }

        @keyframes pulse-glow {
          0% { opacity: 0; transform: scale(0.8); }
          30% { opacity: 1; }
          100% { opacity: 0; transform: scale(1.5); }
        }

        /* Speed up on pulse */
        .latent-pulse-active .latent-spectrum,
        .latent-pulse-active .latent-spectrum-2,
        .latent-pulse-active .latent-mesh {
          animation-duration: var(--speed-fast);
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
