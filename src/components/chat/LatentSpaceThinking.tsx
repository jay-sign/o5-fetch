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
           LATENT SPACE - OPTIMIZED MULTI-COLOR AURORA
           
           Fixes applied:
           - Multiple colors visible simultaneously (wider gradient stops)
           - Faster flow (8s/12s/16s cycles)
           - GPU-accelerated transforms instead of background-position
           - Reduced blur for performance
           - contain: strict for paint isolation
           ============================================ */

        .latent-space-container {
          --flow-1: 8s;
          --flow-2: 12s;
          --flow-3: 16s;
          --flow-fast-mult: 0.4;
          background: hsl(230 35% 4%);
          isolation: isolate;
          contain: layout style;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          contain: strict;
        }

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          inset: -20%;
          width: 140%;
          height: 140%;
          mix-blend-mode: screen;
          will-change: transform;
          backface-visibility: hidden;
        }

        /* Layer 1: Wide multi-color bands - violet/teal/cyan/magenta */
        .latent-spectrum {
          background: 
            radial-gradient(ellipse 80% 60% at 20% 30%, hsla(280, 85%, 45%, 0.35) 0%, transparent 50%),
            radial-gradient(ellipse 70% 50% at 70% 60%, hsla(185, 90%, 40%, 0.35) 0%, transparent 50%),
            radial-gradient(ellipse 60% 70% at 40% 80%, hsla(320, 80%, 45%, 0.3) 0%, transparent 50%),
            radial-gradient(ellipse 50% 40% at 80% 20%, hsla(210, 85%, 50%, 0.3) 0%, transparent 50%);
          filter: blur(30px);
          opacity: 0.9;
          animation: drift-1 var(--flow-1) linear infinite;
        }

        /* Layer 2: Complementary colors - emerald/indigo/rose */
        .latent-spectrum-2 {
          background: 
            radial-gradient(ellipse 70% 80% at 75% 25%, hsla(160, 80%, 38%, 0.32) 0%, transparent 50%),
            radial-gradient(ellipse 60% 50% at 25% 70%, hsla(245, 75%, 50%, 0.32) 0%, transparent 50%),
            radial-gradient(ellipse 50% 60% at 60% 50%, hsla(340, 75%, 45%, 0.28) 0%, transparent 50%);
          filter: blur(35px);
          opacity: 0.85;
          animation: drift-2 var(--flow-2) linear infinite;
        }

        /* Layer 3: Accent blooms - gold/purple/ocean */
        .latent-mesh {
          background: 
            radial-gradient(ellipse 55% 45% at 30% 40%, hsla(45, 85%, 50%, 0.25) 0%, transparent 45%),
            radial-gradient(ellipse 45% 55% at 65% 35%, hsla(270, 70%, 45%, 0.25) 0%, transparent 45%),
            radial-gradient(ellipse 50% 50% at 50% 75%, hsla(200, 85%, 45%, 0.22) 0%, transparent 45%);
          filter: blur(40px);
          opacity: 0.75;
          animation: drift-3 var(--flow-3) linear infinite;
        }

        /* Smooth circular orbits using transform (GPU accelerated) */
        @keyframes drift-1 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(5%, 5%, 0) rotate(0deg); }
          100% { transform: translate3d(5%, 5%, 0) rotate(-360deg); }
        }

        /* Luminous pulse wave */
        .latent-lumen {
          position: absolute;
          inset: -10%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(195, 80%, 60%, 0.15) 0%,
            hsla(220, 70%, 50%, 0.08) 40%,
            transparent 70%
          );
          filter: blur(40px);
          opacity: 0;
          mix-blend-mode: screen;
          pointer-events: none;
          will-change: transform, opacity;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-wave 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes lumen-wave {
          0% { opacity: 0; transform: scale(0.7); }
          30% { opacity: 1; }
          100% { opacity: 0; transform: scale(1.8); }
        }

        /* Pulse accelerates rotation */
        .latent-pulse-active .latent-spectrum {
          animation-duration: calc(var(--flow-1) * var(--flow-fast-mult));
        }
        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--flow-2) * var(--flow-fast-mult));
        }
        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--flow-3) * var(--flow-fast-mult));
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
