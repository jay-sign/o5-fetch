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
          --speed-1: 23s;
          --speed-2: 31s;
          --speed-3: 41s;
          --speed-4: 53s;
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
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Ocean blues & teals - large sweeping forms */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 55% 40% at 10% 15%, hsla(195, 90%, 40%, 0.26) 0%, hsla(195, 90%, 40%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 40% 55% at 85% 20%, hsla(175, 85%, 35%, 0.24) 0%, hsla(175, 85%, 35%, 0.05) 55%, transparent 85%),
            radial-gradient(ellipse 50% 35% at 50% 80%, hsla(210, 88%, 42%, 0.22) 0%, hsla(210, 88%, 42%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 35% 50% at 25% 50%, hsla(185, 82%, 38%, 0.20) 0%, hsla(185, 82%, 38%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 45% 30% at 70% 60%, hsla(200, 80%, 36%, 0.18) 0%, hsla(200, 80%, 36%, 0.03) 50%, transparent 80%);
          filter: blur(40px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Emerald & cyan auroras - ribbon-like */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 45% 60% at 80% 15%, hsla(160, 88%, 35%, 0.24) 0%, hsla(160, 88%, 35%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 55% 35% at 15% 70%, hsla(170, 85%, 38%, 0.22) 0%, hsla(170, 85%, 38%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 35% 50% at 60% 40%, hsla(180, 90%, 40%, 0.20) 0%, hsla(180, 90%, 40%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 50% 40% at 30% 25%, hsla(150, 80%, 32%, 0.18) 0%, hsla(150, 80%, 32%, 0.03) 55%, transparent 85%),
            radial-gradient(ellipse 40% 55% at 90% 75%, hsla(165, 82%, 36%, 0.16) 0%, hsla(165, 82%, 36%, 0.03) 50%, transparent 80%);
          filter: blur(45px);
          animation: drift-2 var(--speed-2) linear infinite;
        }

        /* Layer 3: Violet, magenta & rose - cosmic accent colors */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 50% 45% at 20% 25%, hsla(270, 75%, 45%, 0.20) 0%, hsla(270, 75%, 45%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 40% 55% at 75% 65%, hsla(300, 70%, 40%, 0.18) 0%, hsla(300, 70%, 40%, 0.03) 55%, transparent 85%),
            radial-gradient(ellipse 55% 35% at 45% 85%, hsla(330, 65%, 42%, 0.16) 0%, hsla(330, 65%, 42%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 35% 50% at 90% 30%, hsla(255, 72%, 48%, 0.14) 0%, hsla(255, 72%, 48%, 0.02) 55%, transparent 85%),
            radial-gradient(ellipse 45% 40% at 10% 60%, hsla(285, 68%, 38%, 0.12) 0%, hsla(285, 68%, 38%, 0.02) 50%, transparent 80%);
          filter: blur(50px);
          animation: drift-3 var(--speed-3) linear infinite;
        }

        /* Layer 4: Deep nebula with gold & warm accents - slowest, largest */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 65% 50% at 35% 40%, hsla(220, 70%, 28%, 0.16) 0%, hsla(220, 70%, 28%, 0.03) 55%, transparent 90%),
            radial-gradient(ellipse 50% 65% at 70% 55%, hsla(190, 65%, 30%, 0.14) 0%, hsla(190, 65%, 30%, 0.02) 60%, transparent 90%),
            radial-gradient(ellipse 55% 45% at 20% 75%, hsla(35, 60%, 35%, 0.12) 0%, hsla(35, 60%, 35%, 0.02) 55%, transparent 85%),
            radial-gradient(ellipse 45% 55% at 85% 20%, hsla(250, 55%, 32%, 0.10) 0%, hsla(250, 55%, 32%, 0.02) 60%, transparent 90%),
            radial-gradient(ellipse 60% 40% at 55% 10%, hsla(45, 55%, 40%, 0.08) 0%, hsla(45, 55%, 40%, 0.01) 55%, transparent 85%);
          filter: blur(70px);
          animation: drift-4 var(--speed-4) linear infinite;
        }

        /* Closed-loop keyframes - start === end for seamless loops */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-8%, -12%, 0) rotate(90deg) scale(1.02); }
          50% { transform: translate3d(-15%, -8%, 0) rotate(180deg) scale(1); }
          75% { transform: translate3d(-6%, -14%, 0) rotate(270deg) scale(0.98); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(10%, -6%, 0) rotate(-90deg) scale(0.98); }
          50% { transform: translate3d(5%, -12%, 0) rotate(-180deg) scale(1.02); }
          75% { transform: translate3d(12%, -4%, 0) rotate(-270deg) scale(1); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-5%, 8%, 0) rotate(90deg) scale(1.01); }
          50% { transform: translate3d(-10%, 5%, 0) rotate(180deg) scale(0.99); }
          75% { transform: translate3d(-3%, 10%, 0) rotate(270deg) scale(1.01); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(4%, 6%, 0) rotate(-45deg) scale(1.03); }
          50% { transform: translate3d(8%, 3%, 0) rotate(-90deg) scale(1); }
          75% { transform: translate3d(3%, 7%, 0) rotate(-135deg) scale(0.97); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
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
