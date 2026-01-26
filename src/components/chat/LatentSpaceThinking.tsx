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
           - Faster, more frequent pattern movement
           - Varied animations: wave, drift, flow, swell
           - Dynamic speed via breathing animation
           - Complex multi-layer composition
           ============================================ */

        .latent-space-container {
          --drift-1: 12s;
          --drift-2: 17s;
          --drift-3: 23s;
          --drift-4: 29s;
          --breath: 8s;
          background: hsl(230 20% 4%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          /* Breathing animation for dynamic speed */
          animation: cosmic-breath var(--breath) ease-in-out infinite;
        }

        /* Deep vignette */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -20%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 80% 70% at 50% 50%, transparent 0%, transparent 30%, hsla(230, 20%, 4%, 0.4) 50%, hsla(230, 20%, 4%, 0.85) 70%, hsl(230, 20%, 4%) 100%);
        }

        /* Shared layer styles */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -90%;
          width: 280%;
          height: 280%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Ocean currents - wave motion */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 40% 30% at 20% 25%, hsla(200, 85%, 38%, 0.32) 0%, hsla(200, 85%, 38%, 0.08) 45%, transparent 70%),
            radial-gradient(ellipse 30% 40% at 70% 30%, hsla(180, 90%, 35%, 0.28) 0%, hsla(180, 90%, 35%, 0.06) 50%, transparent 75%),
            radial-gradient(ellipse 45% 25% at 45% 75%, hsla(165, 80%, 32%, 0.26) 0%, hsla(165, 80%, 32%, 0.05) 55%, transparent 80%),
            radial-gradient(ellipse 25% 35% at 80% 60%, hsla(220, 85%, 42%, 0.24) 0%, hsla(220, 85%, 42%, 0.04) 50%, transparent 75%),
            radial-gradient(ellipse 35% 28% at 15% 65%, hsla(195, 88%, 38%, 0.22) 0%, hsla(195, 88%, 38%, 0.03) 55%, transparent 80%);
          filter: blur(32px);
          animation: wave-drift var(--drift-1) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - flowing motion */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            radial-gradient(ellipse 32% 45% at 65% 25%, hsla(155, 85%, 35%, 0.28) 0%, hsla(155, 85%, 35%, 0.07) 50%, transparent 75%),
            radial-gradient(ellipse 40% 28% at 25% 70%, hsla(175, 88%, 38%, 0.26) 0%, hsla(175, 88%, 38%, 0.05) 55%, transparent 80%),
            radial-gradient(ellipse 28% 38% at 85% 50%, hsla(140, 80%, 30%, 0.24) 0%, hsla(140, 80%, 30%, 0.04) 50%, transparent 75%),
            radial-gradient(ellipse 35% 22% at 50% 45%, hsla(190, 85%, 40%, 0.22) 0%, hsla(190, 85%, 40%, 0.03) 55%, transparent 80%),
            radial-gradient(ellipse 22% 32% at 55% 85%, hsla(168, 82%, 32%, 0.20) 0%, hsla(168, 82%, 32%, 0.02) 50%, transparent 75%);
          filter: blur(38px);
          animation: flow-drift var(--drift-2) ease-in-out infinite reverse;
        }

        /* Layer 3: Violet wisps - figure-8 motion */
        .latent-mesh {
          z-index: 2;
          background:
            radial-gradient(ellipse 38% 32% at 40% 35%, hsla(250, 75%, 48%, 0.22) 0%, hsla(250, 75%, 48%, 0.05) 50%, transparent 75%),
            radial-gradient(ellipse 28% 42% at 70% 65%, hsla(270, 80%, 42%, 0.20) 0%, hsla(270, 80%, 42%, 0.04) 55%, transparent 80%),
            radial-gradient(ellipse 32% 24% at 20% 55%, hsla(235, 78%, 45%, 0.18) 0%, hsla(235, 78%, 45%, 0.03) 50%, transparent 75%),
            radial-gradient(ellipse 24% 35% at 60% 20%, hsla(260, 72%, 40%, 0.16) 0%, hsla(260, 72%, 40%, 0.02) 55%, transparent 80%),
            radial-gradient(ellipse 30% 26% at 85% 45%, hsla(280, 70%, 38%, 0.14) 0%, hsla(280, 70%, 38%, 0.02) 50%, transparent 75%);
          filter: blur(42px);
          animation: figure8-drift var(--drift-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula - slow swell */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 50% 40% at 35% 50%, hsla(215, 70%, 28%, 0.18) 0%, hsla(215, 70%, 28%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 40% 50% at 65% 50%, hsla(185, 65%, 30%, 0.16) 0%, hsla(185, 65%, 30%, 0.03) 60%, transparent 90%),
            radial-gradient(ellipse 45% 35% at 50% 25%, hsla(240, 60%, 32%, 0.14) 0%, hsla(240, 60%, 32%, 0.02) 55%, transparent 85%),
            radial-gradient(ellipse 35% 45% at 25% 75%, hsla(160, 58%, 28%, 0.12) 0%, hsla(160, 58%, 28%, 0.02) 60%, transparent 90%);
          filter: blur(55px);
          animation: nebula-swell var(--drift-4) ease-in-out infinite;
        }

        /* Wave motion - horizontal oscillation with vertical drift */
        @keyframes wave-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          25% { transform: translate3d(-12%, 8%, 0) scale(1.03); }
          50% { transform: translate3d(0, -10%, 0) scale(0.98); }
          75% { transform: translate3d(10%, 6%, 0) scale(1.02); }
        }

        /* Flow motion - diagonal sweeping */
        @keyframes flow-drift {
          0%, 100% { transform: translate3d(0, 0, 0) skewX(0deg); }
          25% { transform: translate3d(15%, -8%, 0) skewX(2deg); }
          50% { transform: translate3d(-8%, -15%, 0) skewX(-1deg); }
          75% { transform: translate3d(-12%, 5%, 0) skewX(1deg); }
        }

        /* Figure-8 motion - complex path */
        @keyframes figure8-drift {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          12.5% { transform: translate3d(8%, -10%, 0) rotate(15deg); }
          25% { transform: translate3d(12%, 0, 0) rotate(0deg); }
          37.5% { transform: translate3d(6%, 10%, 0) rotate(-15deg); }
          50% { transform: translate3d(0, 0, 0) rotate(0deg); }
          62.5% { transform: translate3d(-8%, -8%, 0) rotate(-12deg); }
          75% { transform: translate3d(-10%, 0, 0) rotate(0deg); }
          87.5% { transform: translate3d(-5%, 8%, 0) rotate(12deg); }
        }

        /* Nebula swell - slow pulsing expansion */
        @keyframes nebula-swell {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          33% { transform: translate3d(-5%, 3%, 0) scale(1.06); }
          66% { transform: translate3d(4%, -4%, 0) scale(0.95); }
        }

        /* Breathing animation - speeds up and slows down all layers */
        @keyframes cosmic-breath {
          0%, 100% { transform: scale(1); }
          30% { transform: scale(1.015); }
          50% { transform: scale(0.99); }
          70% { transform: scale(1.02); }
        }

        /* Luminous pulse */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 55%, 55%, 0.15) 0%,
            hsla(190, 55%, 55%, 0.05) 35%,
            transparent 60%
          );
          filter: blur(45px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.55;
          transform: scale(1.5);
        }

        /* Accelerate on pulse */
        .latent-pulse-active .latent-spectrum,
        .latent-pulse-active .latent-spectrum-2,
        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--drift-1) * 0.6), calc(var(--drift-2) * 0.6), calc(var(--drift-3) * 0.6);
        }

        /* Mobile: reduce blur for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(24px); }
          .latent-spectrum-2 { filter: blur(28px); }
          .latent-mesh { filter: blur(32px); opacity: 0.75; }
          .latent-nebula { filter: blur(40px); opacity: 0.65; }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-canvas,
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
