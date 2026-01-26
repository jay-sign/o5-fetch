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
        {/* Layer 5: Star-like accents */}
        <div className="latent-stars" />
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
           - Complex multi-shape patterns (circles, ellipses, varied sizes)
           - Dynamic speed with pulse acceleration
           - Responsive sizing with min-height
           - Infinite non-repeating via prime durations
           ============================================ */

        .latent-space-container {
          --speed-base: 1;
          --speed-1: calc(19s / var(--speed-base));
          --speed-2: calc(29s / var(--speed-base));
          --speed-3: calc(37s / var(--speed-base));
          --speed-4: calc(47s / var(--speed-base));
          --speed-5: calc(61s / var(--speed-base));
          background: hsl(230 22% 5%);
          isolation: isolate;
          contain: layout style paint;
          min-height: 120px;
        }

        /* Responsive minimum heights */
        @media (max-width: 640px) {
          .latent-space-container {
            min-height: 100px;
          }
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
          inset: -30%;
          pointer-events: none;
          z-index: 6;
          background:
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 22%, 5%, 0.3) 45%, hsla(230, 22%, 5%, 0.7) 65%, hsl(230, 22%, 5%) 100%);
        }

        /* Shared layer styles - responsive overscan */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-stars {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean currents with varied shapes */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(circle 18% at 12% 25%, hsla(200, 88%, 38%, 0.35) 0%, transparent 70%),
            radial-gradient(ellipse 45% 25% at 75% 20%, hsla(185, 90%, 35%, 0.30) 0%, transparent 65%),
            radial-gradient(circle 12% at 88% 45%, hsla(210, 85%, 42%, 0.28) 0%, transparent 70%),
            radial-gradient(ellipse 30% 50% at 25% 70%, hsla(195, 82%, 36%, 0.32) 0%, transparent 60%),
            radial-gradient(circle 22% at 55% 85%, hsla(175, 88%, 32%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 50% 20% at 40% 35%, hsla(220, 80%, 40%, 0.24) 0%, transparent 70%),
            radial-gradient(circle 15% at 68% 58%, hsla(190, 86%, 38%, 0.30) 0%, transparent 65%);
          filter: blur(32px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Aurora ribbons - elongated streaks */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 60% 15% at 20% 30%, hsla(155, 88%, 35%, 0.32) 0%, transparent 70%),
            radial-gradient(ellipse 15% 55% at 80% 60%, hsla(170, 85%, 32%, 0.28) 0%, transparent 65%),
            radial-gradient(circle 20% at 45% 15%, hsla(145, 82%, 30%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 55% 18% at 65% 80%, hsla(180, 90%, 34%, 0.26) 0%, transparent 65%),
            radial-gradient(circle 16% at 10% 75%, hsla(162, 86%, 36%, 0.32) 0%, transparent 70%),
            radial-gradient(ellipse 25% 45% at 90% 25%, hsla(140, 80%, 28%, 0.24) 0%, transparent 60%),
            radial-gradient(circle 14% at 35% 55%, hsla(188, 84%, 38%, 0.28) 0%, transparent 65%);
          filter: blur(36px);
          animation: drift-2 var(--speed-2) linear infinite;
        }

        /* Layer 3: Cosmic violet wisps - organic shapes */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 40% 30% at 30% 40%, hsla(255, 78%, 48%, 0.22) 0%, transparent 65%),
            radial-gradient(circle 18% at 70% 25%, hsla(275, 82%, 42%, 0.20) 0%, transparent 70%),
            radial-gradient(ellipse 25% 45% at 15% 65%, hsla(240, 75%, 45%, 0.18) 0%, transparent 60%),
            radial-gradient(circle 22% at 85% 70%, hsla(265, 80%, 40%, 0.16) 0%, transparent 65%),
            radial-gradient(ellipse 50% 22% at 50% 20%, hsla(285, 72%, 38%, 0.14) 0%, transparent 70%),
            radial-gradient(circle 12% at 40% 80%, hsla(250, 76%, 44%, 0.20) 0%, transparent 65%);
          filter: blur(42px);
          animation: drift-3 var(--speed-3) linear infinite;
        }

        /* Layer 4: Deep nebula - large slow forms */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 55% 45% at 25% 50%, hsla(215, 72%, 28%, 0.18) 0%, transparent 80%),
            radial-gradient(circle 35% at 75% 40%, hsla(190, 68%, 30%, 0.15) 0%, transparent 75%),
            radial-gradient(ellipse 45% 55% at 50% 75%, hsla(245, 65%, 32%, 0.14) 0%, transparent 80%),
            radial-gradient(circle 28% at 15% 25%, hsla(165, 70%, 26%, 0.12) 0%, transparent 75%);
          filter: blur(55px);
          animation: drift-4 var(--speed-4) linear infinite;
        }

        /* Layer 5: Tiny star-like accents */
        .latent-stars {
          z-index: 3;
          background:
            radial-gradient(circle 3% at 15% 20%, hsla(200, 100%, 70%, 0.4) 0%, transparent 100%),
            radial-gradient(circle 2% at 45% 35%, hsla(180, 100%, 65%, 0.35) 0%, transparent 100%),
            radial-gradient(circle 2.5% at 78% 28%, hsla(220, 100%, 72%, 0.3) 0%, transparent 100%),
            radial-gradient(circle 1.5% at 32% 72%, hsla(160, 100%, 68%, 0.38) 0%, transparent 100%),
            radial-gradient(circle 2% at 88% 65%, hsla(270, 100%, 75%, 0.32) 0%, transparent 100%),
            radial-gradient(circle 3% at 58% 82%, hsla(190, 100%, 70%, 0.28) 0%, transparent 100%),
            radial-gradient(circle 1.8% at 8% 55%, hsla(240, 100%, 72%, 0.36) 0%, transparent 100%),
            radial-gradient(circle 2.2% at 68% 48%, hsla(175, 100%, 66%, 0.3) 0%, transparent 100%);
          filter: blur(8px);
          animation: drift-5 var(--speed-5) linear infinite, twinkle 4s ease-in-out infinite;
          opacity: 0.7;
        }

        /* Closed-loop keyframes with varied paths */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-12%, -8%, 0) rotate(72deg) scale(1.03); }
          40% { transform: translate3d(-18%, -15%, 0) rotate(144deg) scale(0.98); }
          60% { transform: translate3d(-10%, -20%, 0) rotate(216deg) scale(1.02); }
          80% { transform: translate3d(-5%, -10%, 0) rotate(288deg) scale(0.99); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(15%, -10%, 0) rotate(-90deg) scale(0.97); }
          50% { transform: translate3d(8%, -18%, 0) rotate(-180deg) scale(1.04); }
          75% { transform: translate3d(18%, -6%, 0) rotate(-270deg) scale(0.98); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          33% { transform: translate3d(-8%, 12%, 0) rotate(120deg) scale(1.02); }
          66% { transform: translate3d(-15%, 6%, 0) rotate(240deg) scale(0.97); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          50% { transform: translate3d(10%, 8%, 0) rotate(-90deg) scale(1.05); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
        }

        @keyframes drift-5 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg); }
          100% { transform: translate3d(-25%, -20%, 0) rotate(180deg); }
        }

        @keyframes twinkle {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 0.4; }
        }

        /* Luminous pulse - speeds up animation temporarily */
        .latent-lumen {
          position: absolute;
          inset: -60%;
          z-index: 5;
          background: 
            radial-gradient(circle at 30% 40%, hsla(180, 60%, 55%, 0.15) 0%, transparent 50%),
            radial-gradient(circle at 70% 60%, hsla(200, 55%, 50%, 0.12) 0%, transparent 45%);
          filter: blur(45px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.6;
          transform: scale(1.5);
        }

        /* Speed boost during pulse */
        .latent-pulse-active {
          --speed-base: 2.5;
        }

        .latent-pulse-active .latent-spectrum,
        .latent-pulse-active .latent-spectrum-2,
        .latent-pulse-active .latent-mesh,
        .latent-pulse-active .latent-nebula,
        .latent-pulse-active .latent-stars {
          transition: none;
        }

        /* Mobile: reduce complexity for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(24px); }
          .latent-spectrum-2 { filter: blur(28px); }
          .latent-mesh { filter: blur(32px); opacity: 0.6; }
          .latent-nebula { filter: blur(40px); opacity: 0.5; }
          .latent-stars { filter: blur(6px); opacity: 0.5; }
          
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-stars {
            inset: -70%;
            width: 240%;
            height: 240%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-stars,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
