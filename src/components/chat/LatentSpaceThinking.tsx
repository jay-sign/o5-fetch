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
    <div 
      className={cn(
        "latent-space-container relative overflow-hidden rounded-2xl",
        pulseActive && "latent-pulse-active"
      )}
      style={{ containerType: 'size' }}
    >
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
           LATENT SPACE - DENSE COSMIC AURORA
           
           - More frequent patterns via denser gradients
           - Faster base speed with dynamic pulsing
           - Responsive sizing for small containers
           - Complex orbital motion (not simple spinning)
           ============================================ */

        .latent-space-container {
          --speed-1: 12s;
          --speed-2: 17s;
          --speed-3: 23s;
          --speed-4: 31s;
          --speed-fast: 0.5;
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

        /* Deep vignette - responsive sizing */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -10%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 20%, 4%, 0.35) 45%, hsla(230, 20%, 4%, 0.8) 65%, hsl(230, 20%, 4%) 100%);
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
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
          transition: animation-duration 1.5s ease-out;
        }

        /* Layer 1: Dense ocean currents - MANY blobs */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 22% 18% at 10% 15%, hsla(200, 88%, 38%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 18% 24% at 30% 10%, hsla(185, 85%, 35%, 0.28) 0%, transparent 60%),
            radial-gradient(ellipse 20% 16% at 55% 20%, hsla(195, 90%, 40%, 0.30) 0%, transparent 65%),
            radial-gradient(ellipse 16% 22% at 80% 12%, hsla(175, 82%, 32%, 0.26) 0%, transparent 60%),
            radial-gradient(ellipse 24% 20% at 20% 45%, hsla(210, 85%, 42%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 18% 26% at 45% 40%, hsla(190, 88%, 36%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 22% 18% at 70% 50%, hsla(180, 84%, 34%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 20% 24% at 90% 45%, hsla(205, 86%, 38%, 0.24) 0%, transparent 60%),
            radial-gradient(ellipse 26% 20% at 15% 75%, hsla(195, 90%, 40%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 18% 22% at 40% 80%, hsla(185, 85%, 35%, 0.26) 0%, transparent 60%),
            radial-gradient(ellipse 22% 18% at 65% 85%, hsla(200, 88%, 38%, 0.24) 0%, transparent 65%),
            radial-gradient(ellipse 20% 26% at 85% 78%, hsla(175, 82%, 32%, 0.22) 0%, transparent 60%);
          filter: blur(28px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Aurora ribbons - flowing patterns */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 20% 28% at 25% 18%, hsla(155, 88%, 35%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 26% 18% at 50% 25%, hsla(170, 85%, 38%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 18% 24% at 75% 15%, hsla(145, 82%, 32%, 0.26) 0%, transparent 60%),
            radial-gradient(ellipse 22% 20% at 12% 50%, hsla(165, 86%, 36%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 24% 22% at 38% 55%, hsla(150, 90%, 34%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 20% 26% at 62% 48%, hsla(175, 84%, 38%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 18% 20% at 88% 55%, hsla(160, 88%, 35%, 0.24) 0%, transparent 60%),
            radial-gradient(ellipse 26% 24% at 20% 82%, hsla(170, 85%, 38%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 22% 18% at 48% 88%, hsla(155, 82%, 32%, 0.24) 0%, transparent 60%),
            radial-gradient(ellipse 20% 22% at 78% 80%, hsla(145, 86%, 36%, 0.22) 0%, transparent 65%);
          filter: blur(32px);
          animation: drift-2 var(--speed-2) linear infinite;
        }

        /* Layer 3: Cosmic violet wisps */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 24% 20% at 18% 22%, hsla(250, 78%, 48%, 0.22) 0%, transparent 60%),
            radial-gradient(ellipse 18% 26% at 45% 18%, hsla(265, 75%, 45%, 0.20) 0%, transparent 65%),
            radial-gradient(ellipse 22% 22% at 72% 25%, hsla(240, 72%, 42%, 0.18) 0%, transparent 60%),
            radial-gradient(ellipse 20% 24% at 28% 55%, hsla(255, 76%, 46%, 0.20) 0%, transparent 65%),
            radial-gradient(ellipse 26% 20% at 55% 50%, hsla(270, 80%, 44%, 0.22) 0%, transparent 60%),
            radial-gradient(ellipse 18% 22% at 82% 58%, hsla(245, 74%, 40%, 0.18) 0%, transparent 65%),
            radial-gradient(ellipse 22% 26% at 15% 85%, hsla(260, 78%, 48%, 0.20) 0%, transparent 60%),
            radial-gradient(ellipse 24% 20% at 50% 82%, hsla(275, 75%, 45%, 0.18) 0%, transparent 65%),
            radial-gradient(ellipse 20% 24% at 80% 88%, hsla(250, 72%, 42%, 0.16) 0%, transparent 60%);
          filter: blur(38px);
          animation: drift-3 var(--speed-3) linear infinite;
        }

        /* Layer 4: Deep nebula - slow underlying glow */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 35% 30% at 25% 35%, hsla(215, 72%, 28%, 0.18) 0%, transparent 75%),
            radial-gradient(ellipse 30% 35% at 60% 45%, hsla(185, 68%, 30%, 0.16) 0%, transparent 80%),
            radial-gradient(ellipse 35% 28% at 40% 70%, hsla(240, 65%, 32%, 0.14) 0%, transparent 75%),
            radial-gradient(ellipse 28% 32% at 75% 75%, hsla(160, 62%, 28%, 0.12) 0%, transparent 80%);
          filter: blur(50px);
          animation: drift-4 var(--speed-4) linear infinite;
        }

        /* Complex orbital keyframes - NOT simple spinning */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-6%, -10%, 0) rotate(72deg) scale(1.02); }
          40% { transform: translate3d(-12%, -5%, 0) rotate(144deg) scale(0.99); }
          60% { transform: translate3d(-8%, -12%, 0) rotate(216deg) scale(1.01); }
          80% { transform: translate3d(-4%, -8%, 0) rotate(288deg) scale(0.98); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(8%, -5%, 0) rotate(-72deg) scale(0.98); }
          40% { transform: translate3d(4%, -10%, 0) rotate(-144deg) scale(1.02); }
          60% { transform: translate3d(10%, -3%, 0) rotate(-216deg) scale(0.99); }
          80% { transform: translate3d(6%, -8%, 0) rotate(-288deg) scale(1.01); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-4%, 6%, 0) rotate(72deg) scale(1.01); }
          40% { transform: translate3d(-8%, 3%, 0) rotate(144deg) scale(0.98); }
          60% { transform: translate3d(-3%, 8%, 0) rotate(216deg) scale(1.02); }
          80% { transform: translate3d(-6%, 5%, 0) rotate(288deg) scale(0.99); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(3%, 4%, 0) rotate(-45deg) scale(1.02); }
          50% { transform: translate3d(6%, 2%, 0) rotate(-90deg) scale(1); }
          75% { transform: translate3d(2%, 5%, 0) rotate(-135deg) scale(0.98); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
        }

        /* Luminous pulse - ACCELERATES animation when active */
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
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.55;
          transform: scale(1.5);
        }

        /* Speed boost on pulse - creates fast/slow dynamic */
        .latent-pulse-active .latent-spectrum {
          animation-duration: calc(var(--speed-1) * var(--speed-fast));
        }
        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--speed-2) * var(--speed-fast));
        }
        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--speed-3) * var(--speed-fast));
        }
        .latent-pulse-active .latent-nebula {
          animation-duration: calc(var(--speed-4) * var(--speed-fast));
        }

        /* ========== RESPONSIVE: Small containers ========== */
        @container (max-height: 120px) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula {
            inset: -40%;
            width: 180%;
            height: 180%;
          }
          .latent-spectrum { filter: blur(18px); }
          .latent-spectrum-2 { filter: blur(22px); }
          .latent-mesh { filter: blur(26px); opacity: 0.8; }
          .latent-nebula { filter: blur(35px); opacity: 0.6; }
        }

        /* Mobile performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(20px); }
          .latent-spectrum-2 { filter: blur(24px); }
          .latent-mesh { filter: blur(28px); opacity: 0.75; }
          .latent-nebula { filter: blur(40px); opacity: 0.55; }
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
