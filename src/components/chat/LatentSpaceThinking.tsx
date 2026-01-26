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
        {/* Layer 1: Deep ocean currents */}
        <div className="latent-spectrum" />
        {/* Layer 2: Aurora ribbons */}
        <div className="latent-spectrum-2" />
        {/* Layer 3: Cosmic violet wisps */}
        <div className="latent-mesh" />
        {/* Layer 4: Deep nebula glow */}
        <div className="latent-nebula" />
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
           LATENT SPACE - INFINITE COSMIC AURORA V2
           
           Enhancements:
           - Richer, more varied color palette
           - Higher base opacity for constant color presence
           - Stronger pulse effect
           - Reduced vignette for less "void"
           - More gradient shapes for unique patterns
           ============================================ */

        .latent-space-container {
          --speed-1: 19s;
          --speed-2: 29s;
          --speed-3: 37s;
          --speed-4: 47s;
          background: hsl(225 25% 5%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Lighter vignette - allows more color through */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -10%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 40%, hsla(225, 25%, 5%, 0.3) 55%, hsla(225, 25%, 5%, 0.7) 75%, hsl(225, 25%, 5%) 100%);
        }

        /* Shared layer styles - larger overscan */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -90%;
          width: 280%;
          height: 280%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean & teal currents - HIGHER OPACITY */
        .latent-spectrum {
          z-index: 1;
          background:
            radial-gradient(ellipse 40% 30% at 10% 15%, hsla(200, 90%, 40%, 0.45) 0%, hsla(200, 90%, 40%, 0.15) 35%, transparent 65%),
            radial-gradient(ellipse 30% 40% at 80% 20%, hsla(175, 95%, 38%, 0.42) 0%, hsla(175, 95%, 38%, 0.12) 40%, transparent 70%),
            radial-gradient(ellipse 45% 25% at 45% 75%, hsla(190, 88%, 42%, 0.40) 0%, hsla(190, 88%, 42%, 0.10) 45%, transparent 75%),
            radial-gradient(ellipse 25% 35% at 20% 55%, hsla(210, 92%, 45%, 0.38) 0%, hsla(210, 92%, 45%, 0.08) 40%, transparent 70%),
            radial-gradient(ellipse 35% 28% at 90% 60%, hsla(185, 90%, 40%, 0.36) 0%, hsla(185, 90%, 40%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 28% 32% at 35% 30%, hsla(195, 85%, 38%, 0.34) 0%, hsla(195, 85%, 38%, 0.06) 40%, transparent 70%),
            radial-gradient(ellipse 32% 26% at 65% 45%, hsla(180, 88%, 36%, 0.32) 0%, hsla(180, 88%, 36%, 0.06) 45%, transparent 75%);
          filter: blur(30px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Emerald & green aurora ribbons */
        .latent-spectrum-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 32% 45% at 75% 15%, hsla(150, 90%, 35%, 0.42) 0%, hsla(150, 90%, 35%, 0.12) 40%, transparent 70%),
            radial-gradient(ellipse 40% 28% at 15% 80%, hsla(165, 92%, 38%, 0.40) 0%, hsla(165, 92%, 38%, 0.10) 45%, transparent 75%),
            radial-gradient(ellipse 28% 38% at 85% 50%, hsla(135, 85%, 32%, 0.38) 0%, hsla(135, 85%, 32%, 0.08) 40%, transparent 70%),
            radial-gradient(ellipse 35% 22% at 40% 35%, hsla(170, 88%, 40%, 0.36) 0%, hsla(170, 88%, 40%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 22% 30% at 55% 85%, hsla(155, 85%, 34%, 0.34) 0%, hsla(155, 85%, 34%, 0.06) 40%, transparent 70%),
            radial-gradient(ellipse 30% 35% at 25% 25%, hsla(145, 82%, 36%, 0.32) 0%, hsla(145, 82%, 36%, 0.06) 45%, transparent 75%),
            radial-gradient(ellipse 26% 28% at 70% 70%, hsla(160, 86%, 38%, 0.30) 0%, hsla(160, 86%, 38%, 0.05) 40%, transparent 70%);
          filter: blur(35px);
          animation: drift-2 var(--speed-2) linear infinite;
        }

        /* Layer 3: Violet & indigo cosmic wisps */
        .latent-mesh {
          z-index: 3;
          background:
            radial-gradient(ellipse 38% 32% at 30% 25%, hsla(255, 80%, 50%, 0.35) 0%, hsla(255, 80%, 50%, 0.10) 40%, transparent 70%),
            radial-gradient(ellipse 28% 42% at 80% 75%, hsla(275, 85%, 45%, 0.33) 0%, hsla(275, 85%, 45%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 34% 24% at 10% 50%, hsla(240, 78%, 48%, 0.31) 0%, hsla(240, 78%, 48%, 0.06) 40%, transparent 70%),
            radial-gradient(ellipse 24% 36% at 50% 10%, hsla(265, 75%, 42%, 0.29) 0%, hsla(265, 75%, 42%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 30% 26% at 95% 35%, hsla(285, 72%, 40%, 0.27) 0%, hsla(285, 72%, 40%, 0.05) 40%, transparent 70%),
            radial-gradient(ellipse 26% 30% at 60% 60%, hsla(250, 76%, 46%, 0.25) 0%, hsla(250, 76%, 46%, 0.04) 45%, transparent 75%);
          filter: blur(40px);
          animation: drift-3 var(--speed-3) linear infinite;
        }

        /* Layer 4: Deep nebula base glow - ALWAYS VISIBLE */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 55% 45% at 25% 40%, hsla(220, 75%, 30%, 0.35) 0%, hsla(220, 75%, 30%, 0.12) 45%, transparent 80%),
            radial-gradient(ellipse 45% 55% at 75% 60%, hsla(180, 70%, 32%, 0.32) 0%, hsla(180, 70%, 32%, 0.10) 50%, transparent 85%),
            radial-gradient(ellipse 50% 40% at 50% 15%, hsla(245, 65%, 35%, 0.30) 0%, hsla(245, 65%, 35%, 0.08) 45%, transparent 80%),
            radial-gradient(ellipse 40% 50% at 15% 85%, hsla(155, 62%, 28%, 0.28) 0%, hsla(155, 62%, 28%, 0.06) 50%, transparent 85%),
            radial-gradient(ellipse 48% 38% at 85% 20%, hsla(195, 68%, 30%, 0.26) 0%, hsla(195, 68%, 30%, 0.05) 45%, transparent 80%),
            radial-gradient(ellipse 38% 45% at 40% 70%, hsla(270, 60%, 32%, 0.24) 0%, hsla(270, 60%, 32%, 0.04) 50%, transparent 85%);
          filter: blur(55px);
          animation: drift-4 var(--speed-4) linear infinite;
        }

        /* Closed-loop keyframes with varied intermediate states */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-10%, -15%, 0) rotate(72deg) scale(1.03); }
          40% { transform: translate3d(-18%, -8%, 0) rotate(144deg) scale(0.98); }
          60% { transform: translate3d(-12%, -18%, 0) rotate(216deg) scale(1.02); }
          80% { transform: translate3d(-5%, -12%, 0) rotate(288deg) scale(0.99); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(12%, -8%, 0) rotate(-72deg) scale(0.97); }
          40% { transform: translate3d(8%, -16%, 0) rotate(-144deg) scale(1.04); }
          60% { transform: translate3d(15%, -6%, 0) rotate(-216deg) scale(0.98); }
          80% { transform: translate3d(6%, -14%, 0) rotate(-288deg) scale(1.02); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-8%, 10%, 0) rotate(72deg) scale(1.02); }
          40% { transform: translate3d(-14%, 6%, 0) rotate(144deg) scale(0.97); }
          60% { transform: translate3d(-6%, 14%, 0) rotate(216deg) scale(1.03); }
          80% { transform: translate3d(-12%, 8%, 0) rotate(288deg) scale(0.98); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(6%, 8%, 0) rotate(-45deg) scale(1.04); }
          50% { transform: translate3d(10%, 4%, 0) rotate(-90deg) scale(0.97); }
          75% { transform: translate3d(4%, 10%, 0) rotate(-135deg) scale(1.02); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
        }

        /* Stronger luminous pulse */
        .latent-lumen {
          position: absolute;
          inset: -40%;
          z-index: 6;
          background: 
            radial-gradient(circle at 40% 40%, hsla(180, 60%, 55%, 0.20) 0%, transparent 50%),
            radial-gradient(circle at 60% 60%, hsla(220, 55%, 50%, 0.18) 0%, transparent 45%),
            radial-gradient(circle at 50% 50%, hsla(150, 50%, 45%, 0.15) 0%, transparent 55%);
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 1000ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.7;
          transform: scale(1.5);
        }

        /* Mobile: reduce blur for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(22px); }
          .latent-spectrum-2 { filter: blur(26px); }
          .latent-mesh { filter: blur(30px); opacity: 0.8; }
          .latent-nebula { filter: blur(40px); opacity: 0.7; }
          .latent-lumen { filter: blur(30px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
