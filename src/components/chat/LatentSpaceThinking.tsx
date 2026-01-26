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
        {/* Layer 5: Fast shimmer - creates speed variation */}
        <div className="latent-fast" />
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
           - Denser, more frequent patterns
           - Variable speed (easing creates speed changes)
           - Responsive sizing with min-height
           - Complex multi-layer composition
           ============================================ */

        .latent-space-container {
          --speed-1: 8s;
          --speed-2: 11s;
          --speed-3: 14s;
          --speed-4: 19s;
          --speed-5: 6s;
          background: hsl(230 22% 5%);
          isolation: isolate;
          contain: layout style paint;
          min-height: 120px;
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
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 22%, 5%, 0.3) 40%, hsla(230, 22%, 5%, 0.7) 60%, hsl(230, 22%, 5%) 85%);
        }

        /* Shared layer styles - responsive overscan */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-fast {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Dense deep ocean currents - variable speed via ease-in-out */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 22% 18% at 12% 15%, hsla(200, 88%, 38%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 18% 22% at 88% 20%, hsla(180, 92%, 35%, 0.30) 0%, transparent 60%),
            radial-gradient(ellipse 25% 15% at 45% 75%, hsla(165, 85%, 32%, 0.28) 0%, transparent 70%),
            radial-gradient(ellipse 15% 20% at 25% 50%, hsla(220, 90%, 42%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 20% 16% at 75% 60%, hsla(195, 88%, 38%, 0.24) 0%, transparent 60%),
            radial-gradient(ellipse 16% 22% at 55% 30%, hsla(210, 85%, 40%, 0.22) 0%, transparent 65%),
            radial-gradient(ellipse 18% 14% at 35% 85%, hsla(188, 90%, 36%, 0.26) 0%, transparent 60%),
            radial-gradient(ellipse 14% 18% at 65% 10%, hsla(205, 86%, 44%, 0.24) 0%, transparent 65%);
          filter: blur(28px);
          animation: drift-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - faster, denser */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 20% 28% at 70% 18%, hsla(155, 88%, 35%, 0.30) 0%, transparent 65%),
            radial-gradient(ellipse 26% 16% at 18% 72%, hsla(175, 90%, 38%, 0.28) 0%, transparent 70%),
            radial-gradient(ellipse 16% 24% at 82% 52%, hsla(140, 85%, 30%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 22% 14% at 42% 38%, hsla(190, 88%, 40%, 0.24) 0%, transparent 60%),
            radial-gradient(ellipse 14% 20% at 58% 82%, hsla(168, 86%, 33%, 0.22) 0%, transparent 65%),
            radial-gradient(ellipse 18% 16% at 30% 25%, hsla(148, 90%, 36%, 0.28) 0%, transparent 60%),
            radial-gradient(ellipse 15% 22% at 85% 85%, hsla(162, 84%, 32%, 0.24) 0%, transparent 65%);
          filter: blur(32px);
          animation: drift-2 var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Cosmic violet wisps - medium speed */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 24% 20% at 32% 28%, hsla(250, 78%, 48%, 0.24) 0%, transparent 65%),
            radial-gradient(ellipse 18% 26% at 72% 68%, hsla(270, 82%, 44%, 0.22) 0%, transparent 70%),
            radial-gradient(ellipse 20% 15% at 15% 55%, hsla(235, 80%, 45%, 0.20) 0%, transparent 65%),
            radial-gradient(ellipse 15% 22% at 52% 12%, hsla(260, 75%, 42%, 0.18) 0%, transparent 60%),
            radial-gradient(ellipse 18% 18% at 88% 38%, hsla(280, 72%, 38%, 0.16) 0%, transparent 65%),
            radial-gradient(ellipse 22% 16% at 45% 65%, hsla(245, 78%, 46%, 0.20) 0%, transparent 60%);
          filter: blur(36px);
          animation: drift-3 var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula glow - slowest, ambient */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 35% 28% at 28% 42%, hsla(215, 72%, 28%, 0.20) 0%, transparent 75%),
            radial-gradient(ellipse 28% 35% at 72% 58%, hsla(185, 68%, 30%, 0.18) 0%, transparent 80%),
            radial-gradient(ellipse 32% 24% at 48% 18%, hsla(240, 65%, 32%, 0.16) 0%, transparent 75%),
            radial-gradient(ellipse 24% 32% at 18% 78%, hsla(160, 62%, 28%, 0.14) 0%, transparent 80%);
          filter: blur(45px);
          animation: drift-4 var(--speed-4) ease-in-out infinite;
        }

        /* Layer 5: Fast shimmer layer - creates speed variation feel */
        .latent-fast {
          z-index: 3;
          background:
            radial-gradient(ellipse 12% 10% at 25% 35%, hsla(190, 95%, 50%, 0.18) 0%, transparent 55%),
            radial-gradient(ellipse 10% 12% at 75% 25%, hsla(170, 92%, 45%, 0.16) 0%, transparent 50%),
            radial-gradient(ellipse 14% 8% at 50% 70%, hsla(210, 90%, 52%, 0.14) 0%, transparent 55%),
            radial-gradient(ellipse 8% 14% at 85% 65%, hsla(155, 88%, 42%, 0.12) 0%, transparent 50%),
            radial-gradient(ellipse 11% 9% at 15% 80%, hsla(200, 94%, 48%, 0.15) 0%, transparent 55%);
          filter: blur(20px);
          animation: drift-fast var(--speed-5) ease-in-out infinite;
        }

        /* Variable speed keyframes - ease-in-out creates natural acceleration/deceleration */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-12%, -18%, 0) rotate(90deg) scale(1.03); }
          50% { transform: translate3d(-20%, -10%, 0) rotate(180deg) scale(1); }
          75% { transform: translate3d(-8%, -20%, 0) rotate(270deg) scale(0.97); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(15%, -8%, 0) rotate(-90deg) scale(0.97); }
          50% { transform: translate3d(8%, -18%, 0) rotate(-180deg) scale(1.03); }
          75% { transform: translate3d(18%, -5%, 0) rotate(-270deg) scale(1); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-8%, 12%, 0) rotate(90deg) scale(1.02); }
          50% { transform: translate3d(-15%, 6%, 0) rotate(180deg) scale(0.98); }
          75% { transform: translate3d(-5%, 15%, 0) rotate(270deg) scale(1.02); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(6%, 8%, 0) rotate(-45deg) scale(1.04); }
          50% { transform: translate3d(10%, 4%, 0) rotate(-90deg) scale(1); }
          75% { transform: translate3d(4%, 10%, 0) rotate(-135deg) scale(0.96); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
        }

        /* Fast layer - quicker movement for speed variation */
        @keyframes drift-fast {
          0% { transform: translate3d(0, 0, 0) rotate(0deg); }
          20% { transform: translate3d(-25%, -15%, 0) rotate(72deg); }
          40% { transform: translate3d(-10%, -30%, 0) rotate(144deg); }
          60% { transform: translate3d(-30%, -8%, 0) rotate(216deg); }
          80% { transform: translate3d(-15%, -25%, 0) rotate(288deg); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg); }
        }

        /* Luminous pulse - brightness bloom */
        .latent-lumen {
          position: absolute;
          inset: -60%;
          z-index: 5;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 55%, 55%, 0.15) 0%,
            hsla(185, 55%, 55%, 0.05) 35%,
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

        /* Responsive: Small containers */
        @media (max-width: 640px) {
          .latent-space-container {
            min-height: 100px;
          }
          .latent-spectrum { filter: blur(20px); }
          .latent-spectrum-2 { filter: blur(24px); }
          .latent-mesh { filter: blur(28px); opacity: 0.75; }
          .latent-nebula { filter: blur(35px); opacity: 0.65; }
          .latent-fast { filter: blur(16px); opacity: 0.8; }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-fast,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
