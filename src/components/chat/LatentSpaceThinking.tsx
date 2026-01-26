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
        {/* Layer 5: Deep green phase */}
        <div className="latent-emerald" />
        {/* Layer 6: Cosmic fire phase */}
        <div className="latent-cosmic" />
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
           LATENT SPACE - INFINITE COSMIC AURORA
           
           Fixes:
           - Larger overscan (inset -80%) to hide all edges
           - More complex, varied gradient shapes
           - Softer falloffs for seamless blending
           - 4 distinct layers with prime durations
           - Closed-loop keyframes for no cuts
           ============================================ */

        .latent-space-container {
          --speed-1: 8s;
          --speed-2: 11s;
          --speed-3: 14s;
          --speed-4: 19s;
          --phase-1: 12s;
          --phase-2: 17s;
          --phase-3: 23s;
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

        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -30%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 95% 90% at 50% 50%, transparent 0%, transparent 50%, hsla(230, 20%, 4%, 0.15) 70%, hsla(230, 20%, 4%, 0.4) 85%, hsl(230, 20%, 4%) 100%);
        }

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-emerald,
        .latent-cosmic {
          position: absolute;
          inset: -80%;
          width: 260%;
          height: 260%;
          will-change: transform, opacity;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Wave flow - blues, teals, and warm pink accents */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 35% 25% at 15% 20%, hsla(200, 85%, 35%, 0.28) 0%, hsla(200, 85%, 35%, 0.1) 40%, transparent 70%),
            radial-gradient(ellipse 25% 35% at 75% 25%, hsla(180, 90%, 32%, 0.26) 0%, hsla(180, 90%, 32%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 40% 20% at 50% 70%, hsla(320, 75%, 45%, 0.24) 0%, hsla(320, 75%, 45%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 20% 30% at 25% 60%, hsla(220, 85%, 40%, 0.22) 0%, hsla(220, 85%, 40%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 30% 25% at 85% 65%, hsla(340, 80%, 50%, 0.20) 0%, hsla(340, 80%, 50%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 22% 28% at 40% 35%, hsla(210, 82%, 38%, 0.18) 0%, hsla(210, 82%, 38%, 0.03) 45%, transparent 75%),
            radial-gradient(ellipse 28% 22% at 60% 45%, hsla(290, 70%, 48%, 0.20) 0%, hsla(290, 70%, 48%, 0.04) 45%, transparent 75%);
          filter: blur(35px);
          animation: wave-flow-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Serpentine drift - greens, cyans, and magenta ribbons */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 28% 40% at 70% 20%, hsla(155, 85%, 32%, 0.25) 0%, hsla(155, 85%, 32%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 35% 22% at 20% 75%, hsla(175, 88%, 35%, 0.23) 0%, hsla(175, 88%, 35%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 22% 32% at 80% 55%, hsla(300, 72%, 45%, 0.21) 0%, hsla(300, 72%, 45%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 30% 18% at 45% 40%, hsla(190, 85%, 38%, 0.19) 0%, hsla(190, 85%, 38%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 18% 26% at 60% 80%, hsla(168, 82%, 30%, 0.17) 0%, hsla(168, 82%, 30%, 0.03) 45%, transparent 75%),
            radial-gradient(ellipse 25% 30% at 35% 15%, hsla(350, 78%, 52%, 0.18) 0%, hsla(350, 78%, 52%, 0.04) 45%, transparent 75%),
            radial-gradient(ellipse 32% 24% at 90% 35%, hsla(45, 85%, 55%, 0.15) 0%, hsla(45, 85%, 55%, 0.03) 50%, transparent 80%);
          filter: blur(40px);
          animation: serpentine-1 var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Aurora breathe - violets, purples, and coral wisps */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 32% 28% at 35% 30%, hsla(250, 75%, 45%, 0.18) 0%, hsla(250, 75%, 45%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 24% 36% at 75% 70%, hsla(270, 80%, 40%, 0.16) 0%, hsla(270, 80%, 40%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 28% 20% at 15% 55%, hsla(15, 85%, 50%, 0.16) 0%, hsla(15, 85%, 50%, 0.03) 45%, transparent 75%),
            radial-gradient(ellipse 20% 30% at 55% 15%, hsla(260, 72%, 38%, 0.12) 0%, hsla(260, 72%, 38%, 0.02) 50%, transparent 80%),
            radial-gradient(ellipse 26% 22% at 90% 40%, hsla(280, 70%, 35%, 0.10) 0%, hsla(280, 70%, 35%, 0.02) 45%, transparent 75%),
            radial-gradient(ellipse 22% 28% at 50% 85%, hsla(330, 75%, 48%, 0.14) 0%, hsla(330, 75%, 48%, 0.03) 45%, transparent 75%),
            radial-gradient(ellipse 30% 20% at 25% 25%, hsla(200, 80%, 50%, 0.12) 0%, hsla(200, 80%, 50%, 0.02) 50%, transparent 80%);
          filter: blur(45px);
          animation: aurora-breathe var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Nebula drift - deep blues, emeralds, and golden highlights */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 45% 35% at 30% 45%, hsla(215, 70%, 25%, 0.15) 0%, hsla(215, 70%, 25%, 0.04) 50%, transparent 85%),
            radial-gradient(ellipse 35% 45% at 70% 55%, hsla(185, 65%, 28%, 0.13) 0%, hsla(185, 65%, 28%, 0.03) 55%, transparent 90%),
            radial-gradient(ellipse 40% 30% at 50% 20%, hsla(140, 65%, 32%, 0.12) 0%, hsla(140, 65%, 32%, 0.02) 50%, transparent 85%),
            radial-gradient(ellipse 30% 40% at 20% 80%, hsla(160, 58%, 25%, 0.09) 0%, hsla(160, 58%, 25%, 0.02) 55%, transparent 90%),
            radial-gradient(ellipse 25% 35% at 85% 25%, hsla(35, 80%, 50%, 0.10) 0%, hsla(35, 80%, 50%, 0.02) 50%, transparent 85%),
            radial-gradient(ellipse 38% 28% at 65% 75%, hsla(310, 65%, 42%, 0.11) 0%, hsla(310, 65%, 42%, 0.02) 50%, transparent 85%);
          filter: blur(60px);
          animation: nebula-drift var(--speed-4) ease-in-out infinite;
        }

        /* Layer 5: Deep emerald/forest phase - fades in and out */
        .latent-emerald {
          z-index: 1;
          background:
            radial-gradient(ellipse 40% 35% at 25% 30%, hsla(145, 75%, 22%, 0.30) 0%, hsla(145, 75%, 22%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 35% 45% at 70% 65%, hsla(130, 80%, 18%, 0.28) 0%, hsla(130, 80%, 18%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 30% 28% at 50% 50%, hsla(160, 70%, 25%, 0.25) 0%, hsla(160, 70%, 25%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 25% 38% at 85% 35%, hsla(120, 65%, 20%, 0.22) 0%, hsla(120, 65%, 20%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 32% 22% at 15% 75%, hsla(150, 72%, 28%, 0.20) 0%, hsla(150, 72%, 28%, 0.04) 45%, transparent 75%);
          filter: blur(45px);
          animation: 
            wave-flow-1 var(--speed-2) ease-in-out infinite,
            phase-fade-1 var(--phase-1) ease-in-out infinite;
        }

        /* Layer 6: Cosmic fire/nebula phase - alternates with emerald */
        .latent-cosmic {
          z-index: 1;
          background:
            radial-gradient(ellipse 38% 32% at 75% 25%, hsla(280, 85%, 35%, 0.28) 0%, hsla(280, 85%, 35%, 0.07) 45%, transparent 75%),
            radial-gradient(ellipse 30% 40% at 20% 70%, hsla(310, 80%, 40%, 0.25) 0%, hsla(310, 80%, 40%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 35% 25% at 55% 45%, hsla(350, 75%, 45%, 0.22) 0%, hsla(350, 75%, 45%, 0.04) 45%, transparent 75%),
            radial-gradient(ellipse 28% 35% at 40% 20%, hsla(25, 90%, 50%, 0.20) 0%, hsla(25, 90%, 50%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 32% 28% at 85% 80%, hsla(265, 78%, 42%, 0.18) 0%, hsla(265, 78%, 42%, 0.03) 45%, transparent 75%);
          filter: blur(48px);
          animation: 
            serpentine-1 var(--speed-3) ease-in-out infinite,
            phase-fade-2 var(--phase-2) ease-in-out infinite;
        }

        /* Phase fade animations - colors cycle in and out */
        @keyframes phase-fade-1 {
          0%, 100% { opacity: 0.15; }
          25% { opacity: 0.9; }
          50% { opacity: 0.7; }
          75% { opacity: 0.2; }
        }

        @keyframes phase-fade-2 {
          0%, 100% { opacity: 0.8; }
          25% { opacity: 0.2; }
          50% { opacity: 0.1; }
          75% { opacity: 0.95; }
        }

        @keyframes phase-fade-3 {
          0%, 100% { opacity: 0.5; }
          33% { opacity: 0.95; }
          66% { opacity: 0.15; }
        }

        /* Wave flow - dramatic horizontal undulating motion */
        @keyframes wave-flow-1 {
          0%, 100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          15% { transform: translate3d(-20%, 12%, 0) scaleX(1.12) scaleY(0.90); }
          35% { transform: translate3d(-35%, -5%, 0) scaleX(0.92) scaleY(1.08); }
          50% { transform: translate3d(-18%, -18%, 0) scaleX(1.06) scaleY(0.96); }
          70% { transform: translate3d(8%, -8%, 0) scaleX(0.94) scaleY(1.10); }
          85% { transform: translate3d(15%, 10%, 0) scaleX(1.08) scaleY(0.94); }
        }

        /* Serpentine - dramatic S-curve path with strong skew */
        @keyframes serpentine-1 {
          0%, 100% { transform: translate3d(0, 0, 0) skewX(0deg) skewY(0deg); }
          12% { transform: translate3d(18%, -12%, 0) skewX(6deg) skewY(-4deg); }
          28% { transform: translate3d(25%, 8%, 0) skewX(-4deg) skewY(7deg); }
          45% { transform: translate3d(5%, 20%, 0) skewX(5deg) skewY(-5deg); }
          62% { transform: translate3d(-18%, 10%, 0) skewX(-6deg) skewY(6deg); }
          78% { transform: translate3d(-22%, -15%, 0) skewX(4deg) skewY(-4deg); }
          90% { transform: translate3d(-8%, -20%, 0) skewX(-3deg) skewY(3deg); }
        }

        /* Aurora breathe - vertical pulse with scale */
        @keyframes aurora-breathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          25% { transform: translate3d(-8%, 15%, 0) scale(1.08); }
          50% { transform: translate3d(10%, 5%, 0) scale(0.94); }
          75% { transform: translate3d(5%, -12%, 0) scale(1.04); }
        }

        /* Nebula drift - diagonal wave motion */
        @keyframes nebula-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
          33% { transform: translate3d(-12%, 8%, 0) scale(1.06) rotate(2deg); }
          66% { transform: translate3d(8%, -10%, 0) scale(0.95) rotate(-2deg); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 50%, 50%, 0.12) 0%,
            hsla(190, 50%, 50%, 0.04) 30%,
            transparent 60%
          );
          filter: blur(50px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 800ms ease-out, transform 1200ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.5;
          transform: scale(1.4);
        }

        /* Mobile: reduce blur for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(25px); }
          .latent-spectrum-2 { filter: blur(30px); }
          .latent-mesh { filter: blur(35px); opacity: 0.7; }
          .latent-nebula { filter: blur(45px); opacity: 0.6; }
          .latent-emerald { filter: blur(35px); }
          .latent-cosmic { filter: blur(38px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-emerald,
          .latent-cosmic,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
