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
           
           - Faster, more frequent patterns
           - Dynamic speed variation (ease-in-out)
           - Responsive to small container sizes
           ============================================ */

        .latent-space-container {
          --speed-1: 8s;
          --speed-2: 11s;
          --speed-3: 14s;
          --speed-4: 19s;
          background: hsl(230 20% 4%);
          isolation: isolate;
          contain: layout style paint;
          min-height: 80px;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Deep vignette - responsive to container size */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -10%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 90% 85% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 20%, 4%, 0.3) 45%, hsla(230, 20%, 4%, 0.75) 65%, hsl(230, 20%, 4%) 100%);
        }

        /* Shared layer styles - smaller overscan for small containers */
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

        /* Layer 1: Deep ocean currents - MORE gradients, faster */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 30% 22% at 12% 18%, hsla(200, 88%, 38%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 22% 28% at 78% 22%, hsla(180, 92%, 35%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 35% 18% at 45% 65%, hsla(165, 85%, 32%, 0.28) 0%, transparent 68%),
            radial-gradient(ellipse 18% 25% at 22% 55%, hsla(220, 88%, 42%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 25% 20% at 88% 58%, hsla(195, 90%, 38%, 0.24) 0%, transparent 70%),
            radial-gradient(ellipse 20% 24% at 38% 32%, hsla(210, 85%, 40%, 0.22) 0%, transparent 65%),
            radial-gradient(ellipse 28% 16% at 65% 85%, hsla(185, 88%, 36%, 0.20) 0%, transparent 68%),
            radial-gradient(ellipse 16% 22% at 8% 78%, hsla(205, 82%, 44%, 0.18) 0%, transparent 62%);
          filter: blur(28px);
          animation: drift-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - counter-rotate */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 24% 35% at 72% 18%, hsla(155, 88%, 34%, 0.30) 0%, transparent 68%),
            radial-gradient(ellipse 32% 20% at 18% 72%, hsla(175, 90%, 38%, 0.28) 0%, transparent 72%),
            radial-gradient(ellipse 20% 28% at 82% 52%, hsla(140, 85%, 30%, 0.26) 0%, transparent 68%),
            radial-gradient(ellipse 26% 15% at 42% 38%, hsla(190, 88%, 40%, 0.24) 0%, transparent 70%),
            radial-gradient(ellipse 15% 22% at 58% 78%, hsla(168, 85%, 32%, 0.22) 0%, transparent 65%),
            radial-gradient(ellipse 22% 18% at 28% 28%, hsla(145, 82%, 36%, 0.20) 0%, transparent 68%),
            radial-gradient(ellipse 18% 26% at 92% 35%, hsla(182, 86%, 34%, 0.18) 0%, transparent 62%);
          filter: blur(32px);
          animation: drift-2 var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Cosmic violet wisps */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 28% 24% at 32% 28%, hsla(250, 78%, 48%, 0.22) 0%, transparent 68%),
            radial-gradient(ellipse 22% 32% at 72% 68%, hsla(270, 82%, 42%, 0.20) 0%, transparent 72%),
            radial-gradient(ellipse 25% 18% at 12% 52%, hsla(235, 80%, 45%, 0.18) 0%, transparent 65%),
            radial-gradient(ellipse 18% 26% at 52% 12%, hsla(260, 75%, 40%, 0.16) 0%, transparent 68%),
            radial-gradient(ellipse 24% 20% at 88% 38%, hsla(280, 72%, 38%, 0.14) 0%, transparent 65%),
            radial-gradient(ellipse 16% 24% at 45% 82%, hsla(245, 78%, 46%, 0.12) 0%, transparent 62%);
          filter: blur(36px);
          animation: drift-3 var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula glow - slowest, largest forms */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 40% 32% at 28% 42%, hsla(215, 72%, 28%, 0.18) 0%, transparent 80%),
            radial-gradient(ellipse 32% 40% at 72% 52%, hsla(185, 68%, 30%, 0.16) 0%, transparent 82%),
            radial-gradient(ellipse 36% 26% at 48% 18%, hsla(240, 65%, 32%, 0.14) 0%, transparent 78%),
            radial-gradient(ellipse 28% 36% at 18% 78%, hsla(160, 62%, 28%, 0.12) 0%, transparent 80%);
          filter: blur(48px);
          animation: drift-4 var(--speed-4) ease-in-out infinite;
        }

        /* Dynamic keyframes with speed variation via ease-in-out + scale pulses */
        @keyframes drift-1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-10%, -15%, 0) rotate(90deg) scale(1.04); }
          50% { transform: translate3d(-18%, -10%, 0) rotate(180deg) scale(1); }
          75% { transform: translate3d(-8%, -18%, 0) rotate(270deg) scale(0.96); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(12%, -8%, 0) rotate(-90deg) scale(0.96); }
          50% { transform: translate3d(8%, -16%, 0) rotate(-180deg) scale(1.04); }
          75% { transform: translate3d(15%, -5%, 0) rotate(-270deg) scale(1); }
          100% { transform: translate3d(0, 0, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(-7%, 10%, 0) rotate(90deg) scale(1.03); }
          50% { transform: translate3d(-12%, 6%, 0) rotate(180deg) scale(0.97); }
          75% { transform: translate3d(-5%, 12%, 0) rotate(270deg) scale(1.02); }
          100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(5%, 8%, 0) rotate(-45deg) scale(1.05); }
          50% { transform: translate3d(10%, 4%, 0) rotate(-90deg) scale(1); }
          75% { transform: translate3d(4%, 9%, 0) rotate(-135deg) scale(0.95); }
          100% { transform: translate3d(0, 0, 0) rotate(-180deg) scale(1); }
        }

        /* Luminous pulse */
        .latent-lumen {
          position: absolute;
          inset: -40%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 55%, 55%, 0.15) 0%,
            hsla(190, 55%, 55%, 0.05) 35%,
            transparent 55%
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

        /* Small container optimization - tighter patterns */
        @container (max-height: 150px) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula {
            inset: -40%;
            width: 180%;
            height: 180%;
          }
        }

        /* Mobile: reduce blur for performance, tighten patterns */
        @media (max-width: 640px) {
          .latent-space-container {
            --speed-1: 6s;
            --speed-2: 9s;
            --speed-3: 12s;
            --speed-4: 16s;
          }
          .latent-spectrum { filter: blur(20px); }
          .latent-spectrum-2 { filter: blur(24px); }
          .latent-mesh { filter: blur(28px); opacity: 0.75; }
          .latent-nebula { filter: blur(38px); opacity: 0.65; }
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula {
            inset: -50%;
            width: 200%;
            height: 200%;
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
