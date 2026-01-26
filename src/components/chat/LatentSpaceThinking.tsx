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
        {/* Layer 1: Deep ocean blues & teals (immediate) */}
        <div className="latent-spectrum" />
        {/* Layer 2: Emerald greens & jade (delayed 2s) */}
        <div className="latent-spectrum-2" />
        {/* Layer 3: Cosmic violets & magentas (delayed 4s) */}
        <div className="latent-mesh" />
        {/* Layer 4: Gold & amber accents (delayed 6s) */}
        <div className="latent-nebula" />
        {/* Layer 5: Rose cosmic dust (delayed 8s) */}
        <div className="latent-rose" />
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
           
           Color Waves:
           - Layer 1: Deep ocean blues & teals (immediate)
           - Layer 2: Emerald greens & jade (delay 2s)
           - Layer 3: Cosmic violets & magentas (delay 4s)
           - Layer 4: Deep nebula with gold accents (delay 6s)
           - Layer 5: Rose cosmic dust (delay 8s)
           ============================================ */

        .latent-space-container {
          --speed-1: 8s;
          --speed-2: 11s;
          --speed-3: 14s;
          --speed-4: 19s;
          --speed-5: 17s;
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
          z-index: 6;
          background:
            radial-gradient(ellipse 95% 90% at 50% 50%, transparent 0%, transparent 55%, hsla(230, 20%, 4%, 0.12) 70%, hsla(230, 20%, 4%, 0.35) 85%, hsl(230, 20%, 4%) 100%);
        }

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-rose {
          position: absolute;
          inset: -80%;
          width: 260%;
          height: 260%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean blues & teals - immediate */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 35% 25% at 15% 20%, hsla(200, 85%, 35%, 0.28) 0%, hsla(200, 85%, 35%, 0.1) 40%, transparent 70%),
            radial-gradient(ellipse 25% 35% at 75% 25%, hsla(180, 90%, 32%, 0.26) 0%, hsla(180, 90%, 32%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 40% 20% at 50% 70%, hsla(195, 80%, 38%, 0.24) 0%, hsla(195, 80%, 38%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 20% 30% at 25% 60%, hsla(210, 85%, 40%, 0.22) 0%, hsla(210, 85%, 40%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 30% 25% at 85% 65%, hsla(185, 88%, 35%, 0.20) 0%, hsla(185, 88%, 35%, 0.04) 50%, transparent 80%);
          filter: blur(35px);
          animation: wave-flow-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Emerald greens & jade - delayed entry */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 28% 40% at 70% 20%, hsla(145, 85%, 28%, 0.26) 0%, hsla(145, 85%, 28%, 0.08) 45%, transparent 75%),
            radial-gradient(ellipse 35% 22% at 20% 75%, hsla(160, 88%, 30%, 0.24) 0%, hsla(160, 88%, 30%, 0.06) 50%, transparent 80%),
            radial-gradient(ellipse 22% 32% at 80% 55%, hsla(130, 80%, 25%, 0.22) 0%, hsla(130, 80%, 25%, 0.05) 45%, transparent 75%),
            radial-gradient(ellipse 30% 18% at 45% 40%, hsla(155, 85%, 32%, 0.20) 0%, hsla(155, 85%, 32%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 18% 26% at 60% 80%, hsla(170, 82%, 28%, 0.18) 0%, hsla(170, 82%, 28%, 0.03) 45%, transparent 75%);
          filter: blur(40px);
          animation: serpentine-1 var(--speed-2) ease-in-out infinite;
          animation-delay: 2s;
          opacity: 0;
          animation-fill-mode: backwards;
        }

        /* Layer 3: Cosmic violets & magentas - delayed entry */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 32% 28% at 35% 30%, hsla(280, 75%, 45%, 0.20) 0%, hsla(280, 75%, 45%, 0.06) 45%, transparent 75%),
            radial-gradient(ellipse 24% 36% at 75% 70%, hsla(300, 80%, 40%, 0.18) 0%, hsla(300, 80%, 40%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 28% 20% at 15% 55%, hsla(260, 78%, 42%, 0.16) 0%, hsla(260, 78%, 42%, 0.04) 45%, transparent 75%),
            radial-gradient(ellipse 20% 30% at 55% 15%, hsla(320, 72%, 38%, 0.14) 0%, hsla(320, 72%, 38%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 26% 22% at 90% 40%, hsla(290, 70%, 35%, 0.12) 0%, hsla(290, 70%, 35%, 0.02) 45%, transparent 75%);
          filter: blur(45px);
          animation: aurora-breathe var(--speed-3) ease-in-out infinite;
          animation-delay: 4s;
          opacity: 0;
          animation-fill-mode: backwards;
        }

        /* Layer 4: Deep nebula with gold/amber accents - delayed entry */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 45% 35% at 30% 45%, hsla(35, 80%, 40%, 0.16) 0%, hsla(35, 80%, 40%, 0.04) 50%, transparent 85%),
            radial-gradient(ellipse 35% 45% at 70% 55%, hsla(45, 85%, 45%, 0.14) 0%, hsla(45, 85%, 45%, 0.03) 55%, transparent 90%),
            radial-gradient(ellipse 40% 30% at 50% 20%, hsla(25, 75%, 35%, 0.12) 0%, hsla(25, 75%, 35%, 0.02) 50%, transparent 85%),
            radial-gradient(ellipse 30% 40% at 20% 80%, hsla(50, 70%, 42%, 0.10) 0%, hsla(50, 70%, 42%, 0.02) 55%, transparent 90%);
          filter: blur(55px);
          animation: nebula-drift var(--speed-4) ease-in-out infinite;
          animation-delay: 6s;
          opacity: 0;
          animation-fill-mode: backwards;
        }

        /* Layer 5: Rose cosmic dust - delayed entry */
        .latent-rose {
          z-index: 1;
          background:
            radial-gradient(ellipse 30% 35% at 65% 30%, hsla(340, 75%, 45%, 0.16) 0%, hsla(340, 75%, 45%, 0.04) 45%, transparent 75%),
            radial-gradient(ellipse 25% 30% at 25% 65%, hsla(350, 80%, 50%, 0.14) 0%, hsla(350, 80%, 50%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 35% 25% at 80% 75%, hsla(330, 70%, 40%, 0.12) 0%, hsla(330, 70%, 40%, 0.02) 45%, transparent 75%),
            radial-gradient(ellipse 20% 28% at 45% 85%, hsla(355, 75%, 48%, 0.10) 0%, hsla(355, 75%, 48%, 0.02) 50%, transparent 80%);
          filter: blur(50px);
          animation: rose-wave var(--speed-5) ease-in-out infinite;
          animation-delay: 8s;
          opacity: 0;
          animation-fill-mode: backwards;
        }

        /* Fade in layers after their delay */
        @keyframes layer-fade-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }

        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-rose {
          animation: layer-fade-in 3s ease-out forwards, var(--motion);
        }

        .latent-spectrum-2 { --motion: serpentine-1 var(--speed-2) ease-in-out infinite; animation-delay: 2s; }
        .latent-mesh { --motion: aurora-breathe var(--speed-3) ease-in-out infinite; animation-delay: 4s; }
        .latent-nebula { --motion: nebula-drift var(--speed-4) ease-in-out infinite; animation-delay: 6s; }
        .latent-rose { --motion: rose-wave var(--speed-5) ease-in-out infinite; animation-delay: 8s; }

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
          20% { transform: translate3d(-10%, 18%, 0) scale(1.10); }
          40% { transform: translate3d(12%, 5%, 0) scale(0.92); }
          60% { transform: translate3d(5%, -15%, 0) scale(1.06); }
          80% { transform: translate3d(-8%, -8%, 0) scale(0.96); }
        }

        /* Nebula drift - diagonal wave motion */
        @keyframes nebula-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
          25% { transform: translate3d(-15%, 10%, 0) scale(1.08) rotate(3deg); }
          50% { transform: translate3d(10%, -12%, 0) scale(0.94) rotate(-2deg); }
          75% { transform: translate3d(8%, 8%, 0) scale(1.04) rotate(2deg); }
        }

        /* Rose wave - gentle flowing motion */
        @keyframes rose-wave {
          0%, 100% { transform: translate3d(0, 0, 0) scaleX(1) scaleY(1); }
          20% { transform: translate3d(15%, -10%, 0) scaleX(1.06) scaleY(0.94); }
          40% { transform: translate3d(-8%, -18%, 0) scaleX(0.94) scaleY(1.08); }
          60% { transform: translate3d(-20%, 5%, 0) scaleX(1.04) scaleY(0.96); }
          80% { transform: translate3d(10%, 15%, 0) scaleX(0.98) scaleY(1.04); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 5;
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
          .latent-nebula { filter: blur(40px); opacity: 0.6; }
          .latent-rose { filter: blur(35px); opacity: 0.6; }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-rose,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
