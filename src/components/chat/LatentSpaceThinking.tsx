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
           LATENT SPACE - DYNAMIC COSMIC AURORA
           
           Features:
           - Multiple animation types (drift, breathe, shimmer)
           - Variable speed with acceleration/deceleration
           - Responsive sizing with clamp() values
           - 4 layers with varied motion styles
           ============================================ */

        .latent-space-container {
          --speed-1: 12s;
          --speed-2: 17s;
          --speed-3: 23s;
          --speed-4: 31s;
          --breathe: 8s;
          --shimmer: 5s;
          background: hsl(230 20% 4%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Responsive vignette - adapts to container size */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -10%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 90% 85% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 20%, 4%, 0.3) 45%, hsla(230, 20%, 4%, 0.75) 65%, hsl(230, 20%, 4%) 100%);
        }

        /* Shared layer styles - responsive overscan */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -60%;
          width: 220%;
          height: 220%;
          will-change: transform, opacity;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Flowing currents - drift + breathe */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 40% 30% at 20% 25%, hsla(200, 85%, 40%, 0.32) 0%, hsla(200, 85%, 40%, 0.08) 50%, transparent 75%),
            radial-gradient(ellipse 30% 40% at 70% 30%, hsla(180, 90%, 38%, 0.28) 0%, hsla(180, 90%, 38%, 0.06) 55%, transparent 80%),
            radial-gradient(ellipse 45% 25% at 45% 65%, hsla(165, 85%, 35%, 0.26) 0%, hsla(165, 85%, 35%, 0.05) 55%, transparent 85%),
            radial-gradient(ellipse 25% 35% at 80% 60%, hsla(195, 88%, 42%, 0.24) 0%, hsla(195, 88%, 42%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 35% 28% at 15% 70%, hsla(210, 82%, 45%, 0.22) 0%, hsla(210, 82%, 45%, 0.04) 50%, transparent 75%);
          filter: blur(clamp(20px, 4vw, 35px));
          animation: 
            drift-flow var(--speed-1) cubic-bezier(0.4, 0, 0.6, 1) infinite,
            breathe-1 var(--breathe) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - wave + shimmer */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 32% 45% at 65% 25%, hsla(155, 88%, 38%, 0.30) 0%, hsla(155, 88%, 38%, 0.07) 50%, transparent 80%),
            radial-gradient(ellipse 40% 28% at 25% 70%, hsla(175, 90%, 40%, 0.26) 0%, hsla(175, 90%, 40%, 0.05) 55%, transparent 85%),
            radial-gradient(ellipse 28% 38% at 75% 55%, hsla(140, 85%, 35%, 0.24) 0%, hsla(140, 85%, 35%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 35% 22% at 40% 40%, hsla(190, 88%, 42%, 0.22) 0%, hsla(190, 88%, 42%, 0.04) 55%, transparent 80%),
            radial-gradient(ellipse 22% 32% at 55% 80%, hsla(168, 85%, 36%, 0.20) 0%, hsla(168, 85%, 36%, 0.03) 50%, transparent 75%);
          filter: blur(clamp(22px, 4.5vw, 40px));
          animation: 
            wave-drift var(--speed-2) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite,
            shimmer var(--shimmer) ease-in-out infinite alternate;
        }

        /* Layer 3: Violet wisps - spiral + pulse */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 38% 32% at 30% 35%, hsla(250, 78%, 50%, 0.22) 0%, hsla(250, 78%, 50%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 28% 40% at 70% 65%, hsla(270, 82%, 45%, 0.20) 0%, hsla(270, 82%, 45%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 32% 24% at 20% 60%, hsla(235, 80%, 48%, 0.18) 0%, hsla(235, 80%, 48%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 24% 34% at 50% 20%, hsla(260, 75%, 42%, 0.16) 0%, hsla(260, 75%, 42%, 0.03) 55%, transparent 80%),
            radial-gradient(ellipse 30% 26% at 85% 40%, hsla(280, 72%, 40%, 0.14) 0%, hsla(280, 72%, 40%, 0.02) 50%, transparent 75%);
          filter: blur(clamp(25px, 5vw, 45px));
          animation: 
            spiral-drift var(--speed-3) cubic-bezier(0.33, 0, 0.67, 1) infinite,
            breathe-2 calc(var(--breathe) * 1.3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula - slow undulate */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 50% 40% at 35% 45%, hsla(215, 75%, 30%, 0.18) 0%, hsla(215, 75%, 30%, 0.04) 55%, transparent 90%),
            radial-gradient(ellipse 40% 50% at 65% 55%, hsla(185, 70%, 32%, 0.16) 0%, hsla(185, 70%, 32%, 0.03) 60%, transparent 95%),
            radial-gradient(ellipse 45% 35% at 50% 25%, hsla(240, 65%, 35%, 0.14) 0%, hsla(240, 65%, 35%, 0.02) 55%, transparent 90%),
            radial-gradient(ellipse 35% 45% at 25% 75%, hsla(160, 62%, 28%, 0.12) 0%, hsla(160, 62%, 28%, 0.02) 60%, transparent 95%);
          filter: blur(clamp(35px, 7vw, 60px));
          animation: 
            undulate var(--speed-4) cubic-bezier(0.37, 0, 0.63, 1) infinite;
        }

        /* ANIMATION KEYFRAMES - Varied motion types */
        
        /* Flowing drift with variable speed */
        @keyframes drift-flow {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-6%, -10%, 0) rotate(72deg) scale(1.02); }
          40% { transform: translate3d(-14%, -6%, 0) rotate(144deg) scale(0.98); }
          60% { transform: translate3d(-10%, -14%, 0) rotate(216deg) scale(1.01); }
          80% { transform: translate3d(-4%, -8%, 0) rotate(288deg) scale(0.99); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        /* Wave-like horizontal drift */
        @keyframes wave-drift {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) skewX(0deg); }
          25% { transform: translate3d(8%, -5%, 0) rotate(-60deg) skewX(2deg); }
          50% { transform: translate3d(4%, -12%, 0) rotate(-120deg) skewX(-1deg); }
          75% { transform: translate3d(10%, -4%, 0) rotate(-180deg) skewX(1.5deg); }
          100% { transform: translate3d(0, 0, 0) rotate(-240deg) skewX(0deg); }
        }

        /* Spiral inward/outward motion */
        @keyframes spiral-drift {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          16.67% { transform: translate3d(-4%, 6%, 0) rotate(60deg) scale(1.03); }
          33.33% { transform: translate3d(-8%, 4%, 0) rotate(120deg) scale(0.97); }
          50% { transform: translate3d(-5%, 10%, 0) rotate(180deg) scale(1.02); }
          66.67% { transform: translate3d(-2%, 7%, 0) rotate(240deg) scale(0.98); }
          83.33% { transform: translate3d(-6%, 3%, 0) rotate(300deg) scale(1.01); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        /* Slow undulating motion for nebula */
        @keyframes undulate {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(3%, 4%, 0) rotate(-30deg) scale(1.04); }
          50% { transform: translate3d(6%, 2%, 0) rotate(-60deg) scale(0.96); }
          75% { transform: translate3d(2%, 5%, 0) rotate(-90deg) scale(1.02); }
          100% { transform: translate3d(0, 0, 0) rotate(-120deg) scale(1); }
        }

        /* Breathing opacity pulses - creates depth */
        @keyframes breathe-1 {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.75; }
        }

        @keyframes breathe-2 {
          0%, 100% { opacity: 0.9; }
          50% { opacity: 0.65; }
        }

        /* Shimmer effect - subtle brightness wave */
        @keyframes shimmer {
          0% { filter: blur(clamp(22px, 4.5vw, 40px)) brightness(1); }
          100% { filter: blur(clamp(22px, 4.5vw, 40px)) brightness(1.15); }
        }

        /* Luminous pulse - responds to new thoughts */
        .latent-lumen {
          position: absolute;
          inset: -40%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 55%, 55%, 0.15) 0%,
            hsla(190, 55%, 55%, 0.05) 35%,
            transparent 65%
          );
          filter: blur(clamp(30px, 6vw, 50px));
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.55;
          transform: scale(1.5);
        }

        /* Responsive adjustments */
        @media (max-width: 640px) {
          .latent-space-container {
            --speed-1: 10s;
            --speed-2: 14s;
            --speed-3: 19s;
            --speed-4: 26s;
          }
          .latent-spectrum { filter: blur(18px); }
          .latent-spectrum-2 { filter: blur(20px); }
          .latent-mesh { filter: blur(24px); opacity: 0.8; }
          .latent-nebula { filter: blur(35px); opacity: 0.7; }
        }

        /* Small container optimization */
        @container (max-height: 200px) {
          .latent-mesh, .latent-nebula {
            display: none;
          }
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
