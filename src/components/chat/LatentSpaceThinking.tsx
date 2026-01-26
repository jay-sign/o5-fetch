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
           LATENT SPACE - ELEGANT COSMIC AURORA
           
           Philosophy: Organic, flowing movement like
           real auroras - gentle waves, not rotations.
           Uses bezier easing for natural acceleration.
           ============================================ */

        .latent-space-container {
          --flow-1: 28s;
          --flow-2: 37s;
          --flow-3: 47s;
          --flow-4: 61s;
          background: hsl(225 25% 4%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Deep vignette for dark composition */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -20%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 85% 75% at 50% 50%, 
              transparent 0%, 
              transparent 25%, 
              hsla(225, 25%, 4%, 0.3) 40%, 
              hsla(225, 25%, 4%, 0.7) 60%, 
              hsl(225, 25%, 4%) 100%);
        }

        /* Shared elegant layer styles */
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

        /* Layer 1: Deep ocean aurora - graceful undulation */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 50% 30% at 20% 25%, hsla(195, 90%, 40%, 0.30) 0%, hsla(195, 90%, 40%, 0.08) 50%, transparent 80%),
            radial-gradient(ellipse 35% 45% at 70% 20%, hsla(175, 85%, 35%, 0.28) 0%, hsla(175, 85%, 35%, 0.06) 55%, transparent 85%),
            radial-gradient(ellipse 45% 25% at 45% 65%, hsla(160, 80%, 32%, 0.26) 0%, hsla(160, 80%, 32%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 30% 40% at 85% 50%, hsla(185, 88%, 38%, 0.24) 0%, hsla(185, 88%, 38%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 40% 35% at 15% 70%, hsla(200, 82%, 36%, 0.22) 0%, hsla(200, 82%, 36%, 0.03) 50%, transparent 80%);
          filter: blur(40px);
          animation: aurora-wave-1 var(--flow-1) cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        /* Layer 2: Teal ribbons - flowing streams */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 40% 50% at 75% 30%, hsla(165, 88%, 35%, 0.28) 0%, hsla(165, 88%, 35%, 0.07) 50%, transparent 80%),
            radial-gradient(ellipse 55% 30% at 25% 70%, hsla(155, 85%, 32%, 0.26) 0%, hsla(155, 85%, 32%, 0.05) 55%, transparent 85%),
            radial-gradient(ellipse 30% 45% at 60% 55%, hsla(170, 82%, 30%, 0.24) 0%, hsla(170, 82%, 30%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 45% 35% at 35% 35%, hsla(180, 86%, 34%, 0.22) 0%, hsla(180, 86%, 34%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 35% 40% at 90% 75%, hsla(150, 80%, 28%, 0.20) 0%, hsla(150, 80%, 28%, 0.03) 50%, transparent 80%);
          filter: blur(45px);
          animation: aurora-wave-2 var(--flow-2) cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        /* Layer 3: Violet cosmic wisps - ethereal drift */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 45% 35% at 40% 40%, hsla(245, 75%, 48%, 0.22) 0%, hsla(245, 75%, 48%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 35% 50% at 80% 60%, hsla(265, 80%, 42%, 0.20) 0%, hsla(265, 80%, 42%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 50% 30% at 20% 55%, hsla(230, 78%, 45%, 0.18) 0%, hsla(230, 78%, 45%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 30% 40% at 65% 25%, hsla(255, 72%, 40%, 0.16) 0%, hsla(255, 72%, 40%, 0.03) 55%, transparent 85%),
            radial-gradient(ellipse 40% 45% at 10% 80%, hsla(275, 70%, 38%, 0.14) 0%, hsla(275, 70%, 38%, 0.02) 50%, transparent 80%);
          filter: blur(50px);
          animation: aurora-wave-3 var(--flow-3) cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        /* Layer 4: Deep nebula glow - slow majestic movement */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 60% 45% at 35% 50%, hsla(210, 70%, 28%, 0.18) 0%, hsla(210, 70%, 28%, 0.04) 55%, transparent 90%),
            radial-gradient(ellipse 45% 55% at 75% 45%, hsla(190, 65%, 30%, 0.16) 0%, hsla(190, 65%, 30%, 0.03) 60%, transparent 90%),
            radial-gradient(ellipse 55% 40% at 50% 25%, hsla(235, 60%, 32%, 0.14) 0%, hsla(235, 60%, 32%, 0.02) 55%, transparent 90%),
            radial-gradient(ellipse 40% 50% at 20% 75%, hsla(170, 58%, 26%, 0.12) 0%, hsla(170, 58%, 26%, 0.02) 60%, transparent 90%);
          filter: blur(65px);
          animation: aurora-wave-4 var(--flow-4) cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        /* Elegant wave motions - like real aurora undulations */
        @keyframes aurora-wave-1 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) scale(1); 
          }
          20% { 
            transform: translate3d(-8%, -5%, 0) scale(1.02); 
          }
          40% { 
            transform: translate3d(-12%, 3%, 0) scale(0.98); 
          }
          60% { 
            transform: translate3d(-5%, -8%, 0) scale(1.03); 
          }
          80% { 
            transform: translate3d(-10%, 2%, 0) scale(0.99); 
          }
        }

        @keyframes aurora-wave-2 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) scale(1); 
          }
          15% { 
            transform: translate3d(6%, -6%, 0) scale(0.97); 
          }
          35% { 
            transform: translate3d(10%, 4%, 0) scale(1.04); 
          }
          55% { 
            transform: translate3d(4%, -10%, 0) scale(0.98); 
          }
          75% { 
            transform: translate3d(8%, -2%, 0) scale(1.02); 
          }
        }

        @keyframes aurora-wave-3 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) scale(1); 
          }
          25% { 
            transform: translate3d(-5%, 7%, 0) scale(1.03); 
          }
          50% { 
            transform: translate3d(-9%, -4%, 0) scale(0.97); 
          }
          75% { 
            transform: translate3d(-3%, 9%, 0) scale(1.01); 
          }
        }

        @keyframes aurora-wave-4 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) scale(1); 
          }
          30% { 
            transform: translate3d(4%, 5%, 0) scale(1.05); 
          }
          60% { 
            transform: translate3d(7%, -3%, 0) scale(0.96); 
          }
        }

        /* Luminous pulse - gentle bloom */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(180, 60%, 55%, 0.15) 0%,
            hsla(180, 60%, 55%, 0.05) 35%,
            transparent 65%
          );
          filter: blur(55px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 900ms ease-out, transform 1300ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.45;
          transform: scale(1.5);
        }

        /* Mobile: reduce blur for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(28px); }
          .latent-spectrum-2 { filter: blur(32px); }
          .latent-mesh { filter: blur(36px); opacity: 0.7; }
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
