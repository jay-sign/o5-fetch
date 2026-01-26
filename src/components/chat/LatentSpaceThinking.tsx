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
          --speed-4: 18s;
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

        /* Deep vignette to mask edges and keep composition dark */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -20%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 80% 70% at 50% 50%, transparent 0%, transparent 30%, hsla(230, 20%, 4%, 0.4) 50%, hsla(230, 20%, 4%, 0.85) 70%, hsl(230, 20%, 4%) 100%);
        }

        /* Shared layer styles - GPU accelerated, LARGE overscan */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -60%;
          width: 220%;
          height: 220%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Flowing aurora ribbons */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 50% 20% at 20% 30%, hsla(200, 85%, 35%, 0.32) 0%, hsla(200, 85%, 35%, 0.1) 50%, transparent 80%),
            radial-gradient(ellipse 40% 15% at 70% 25%, hsla(180, 90%, 32%, 0.30) 0%, hsla(180, 90%, 32%, 0.08) 55%, transparent 85%),
            radial-gradient(ellipse 55% 18% at 45% 65%, hsla(165, 80%, 30%, 0.28) 0%, hsla(165, 80%, 30%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 35% 22% at 80% 50%, hsla(220, 85%, 40%, 0.26) 0%, hsla(220, 85%, 40%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 45% 16% at 15% 70%, hsla(195, 88%, 35%, 0.24) 0%, hsla(195, 88%, 35%, 0.04) 50%, transparent 80%);
          filter: blur(30px);
          animation: wave-flow-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Undulating teal waves */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 45% 25% at 65% 20%, hsla(155, 85%, 32%, 0.30) 0%, hsla(155, 85%, 32%, 0.08) 50%, transparent 80%),
            radial-gradient(ellipse 50% 18% at 25% 75%, hsla(175, 88%, 35%, 0.28) 0%, hsla(175, 88%, 35%, 0.06) 55%, transparent 85%),
            radial-gradient(ellipse 38% 28% at 75% 55%, hsla(140, 80%, 28%, 0.26) 0%, hsla(140, 80%, 28%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 42% 14% at 40% 35%, hsla(190, 85%, 38%, 0.24) 0%, hsla(190, 85%, 38%, 0.04) 45%, transparent 75%),
            radial-gradient(ellipse 35% 20% at 55% 80%, hsla(168, 82%, 30%, 0.22) 0%, hsla(168, 82%, 30%, 0.03) 50%, transparent 80%);
          filter: blur(35px);
          animation: wave-flow-2 var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Violet aurora curtains */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 48% 22% at 30% 25%, hsla(250, 75%, 45%, 0.22) 0%, hsla(250, 75%, 45%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 40% 30% at 70% 65%, hsla(270, 80%, 40%, 0.20) 0%, hsla(270, 80%, 40%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 44% 16% at 20% 60%, hsla(235, 78%, 42%, 0.18) 0%, hsla(235, 78%, 42%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 36% 24% at 50% 15%, hsla(260, 72%, 38%, 0.16) 0%, hsla(260, 72%, 38%, 0.02) 45%, transparent 75%),
            radial-gradient(ellipse 42% 18% at 85% 40%, hsla(280, 70%, 35%, 0.14) 0%, hsla(280, 70%, 35%, 0.02) 50%, transparent 80%);
          filter: blur(40px);
          animation: wave-flow-3 var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula pulses */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 55% 30% at 35% 40%, hsla(215, 70%, 25%, 0.18) 0%, hsla(215, 70%, 25%, 0.04) 55%, transparent 90%),
            radial-gradient(ellipse 45% 35% at 65% 60%, hsla(185, 65%, 28%, 0.16) 0%, hsla(185, 65%, 28%, 0.03) 60%, transparent 95%),
            radial-gradient(ellipse 50% 25% at 50% 20%, hsla(240, 60%, 30%, 0.14) 0%, hsla(240, 60%, 30%, 0.02) 55%, transparent 90%),
            radial-gradient(ellipse 40% 32% at 25% 75%, hsla(160, 58%, 25%, 0.12) 0%, hsla(160, 58%, 25%, 0.02) 60%, transparent 95%);
          filter: blur(50px);
          animation: wave-flow-4 var(--speed-4) ease-in-out infinite;
        }

        /* Wave-like flowing keyframes - no spinning, organic curves */
        @keyframes wave-flow-1 {
          0% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          20% { transform: translate3d(8%, -12%, 0) scaleX(1.08) scaleY(0.95); }
          40% { transform: translate3d(-5%, -8%, 0) scaleX(0.96) scaleY(1.06); }
          60% { transform: translate3d(-12%, 6%, 0) scaleX(1.04) scaleY(0.98); }
          80% { transform: translate3d(6%, 10%, 0) scaleX(0.94) scaleY(1.04); }
          100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
        }

        @keyframes wave-flow-2 {
          0% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          16% { transform: translate3d(-10%, 8%, 0) scaleX(0.94) scaleY(1.08); }
          33% { transform: translate3d(6%, 14%, 0) scaleX(1.06) scaleY(0.96); }
          50% { transform: translate3d(12%, -4%, 0) scaleX(0.98) scaleY(1.04); }
          66% { transform: translate3d(-4%, -12%, 0) scaleX(1.04) scaleY(0.94); }
          83% { transform: translate3d(-8%, 4%, 0) scaleX(0.96) scaleY(1.02); }
          100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
        }

        @keyframes wave-flow-3 {
          0% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          14% { transform: translate3d(6%, 10%, 0) scaleX(1.06) scaleY(0.96); }
          28% { transform: translate3d(-8%, 4%, 0) scaleX(0.95) scaleY(1.05); }
          42% { transform: translate3d(-4%, -10%, 0) scaleX(1.03) scaleY(0.97); }
          57% { transform: translate3d(10%, -6%, 0) scaleX(0.97) scaleY(1.06); }
          71% { transform: translate3d(4%, 8%, 0) scaleX(1.04) scaleY(0.95); }
          85% { transform: translate3d(-6%, 2%, 0) scaleX(0.96) scaleY(1.02); }
          100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
        }

        @keyframes wave-flow-4 {
          0% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          25% { transform: translate3d(-6%, -8%, 0) scaleX(1.05) scaleY(0.97); }
          50% { transform: translate3d(8%, 6%, 0) scaleX(0.96) scaleY(1.04); }
          75% { transform: translate3d(4%, -4%, 0) scaleX(1.02) scaleY(0.98); }
          100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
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
