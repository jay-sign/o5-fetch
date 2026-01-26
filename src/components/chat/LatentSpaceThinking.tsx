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
        {/* Rotating full-spectrum gradient */}
        <div className="latent-spectrum" />
        {/* Secondary spectrum layer - counter rotation */}
        <div className="latent-spectrum-2" />
        {/* Flowing mesh overlay */}
        <div className="latent-mesh" />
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
           LATENT SPACE - ORGANIC AURORA FLOW
           
           Fixes:
           - Organic nebula shapes (no visible boundaries)
           - Massive overscan (200%) ensures edges never visible
           - 5 layers with prime-ratio durations for infinite variety
           - Ultra-soft gradients that blend into each other
           - Multi-axis orbital paths for realistic cosmic motion
           ============================================ */

        .latent-space-container {
          /* Prime-ratio durations = mathematically non-repeating */
          --orbit-1: 19s;
          --orbit-2: 23s;
          --orbit-3: 29s;
          --orbit-4: 31s;
          --orbit-5: 37s;
          background: hsl(230 25% 5%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Soft vignette - keeps composition dark while colors pop */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 10;
          background:
            radial-gradient(ellipse 140% 100% at 50% 50%, transparent 0%, hsla(230, 25%, 5%, 0.5) 50%, hsla(230, 25%, 5%, 0.85) 100%);
        }

        /* Shared nebula layer styles - MASSIVE overscan hides all edges */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
          transform-origin: center center;
        }

        /* Layer 1: Deep ocean nebula - soft organic blobs */
        .latent-spectrum {
          z-index: 1;
          background:
            radial-gradient(ellipse 35% 25% at 15% 20%, hsla(200, 85%, 35%, 0.28) 0%, hsla(200, 85%, 35%, 0.05) 50%, transparent 70%),
            radial-gradient(ellipse 28% 35% at 75% 65%, hsla(180, 80%, 32%, 0.25) 0%, hsla(180, 80%, 32%, 0.04) 55%, transparent 75%),
            radial-gradient(ellipse 40% 30% at 45% 85%, hsla(165, 75%, 30%, 0.22) 0%, hsla(165, 75%, 30%, 0.03) 50%, transparent 70%),
            radial-gradient(ellipse 32% 28% at 85% 25%, hsla(220, 80%, 40%, 0.20) 0%, hsla(220, 80%, 40%, 0.03) 55%, transparent 75%),
            radial-gradient(ellipse 25% 40% at 25% 55%, hsla(190, 85%, 38%, 0.18) 0%, hsla(190, 85%, 38%, 0.02) 50%, transparent 70%);
          filter: blur(50px);
          animation: nebula-orbit-1 var(--orbit-1) ease-in-out infinite;
        }

        /* Layer 2: Emerald aurora wisps */
        .latent-spectrum-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 30% 45% at 65% 30%, hsla(155, 75%, 35%, 0.24) 0%, hsla(155, 75%, 35%, 0.04) 50%, transparent 70%),
            radial-gradient(ellipse 45% 25% at 20% 70%, hsla(175, 80%, 33%, 0.22) 0%, hsla(175, 80%, 33%, 0.03) 55%, transparent 75%),
            radial-gradient(ellipse 28% 38% at 80% 80%, hsla(145, 70%, 32%, 0.20) 0%, hsla(145, 70%, 32%, 0.03) 50%, transparent 70%),
            radial-gradient(ellipse 35% 30% at 40% 25%, hsla(185, 80%, 36%, 0.18) 0%, hsla(185, 80%, 36%, 0.02) 55%, transparent 75%),
            radial-gradient(ellipse 22% 35% at 90% 50%, hsla(160, 75%, 34%, 0.16) 0%, hsla(160, 75%, 34%, 0.02) 50%, transparent 70%);
          filter: blur(55px);
          animation: nebula-orbit-2 var(--orbit-2) ease-in-out infinite;
        }

        /* Layer 3: Deep violet cosmic dust */
        .latent-mesh {
          z-index: 3;
          background:
            radial-gradient(ellipse 38% 32% at 55% 45%, hsla(250, 70%, 45%, 0.20) 0%, hsla(250, 70%, 45%, 0.03) 50%, transparent 70%),
            radial-gradient(ellipse 25% 40% at 15% 80%, hsla(230, 75%, 42%, 0.18) 0%, hsla(230, 75%, 42%, 0.02) 55%, transparent 75%),
            radial-gradient(ellipse 42% 28% at 85% 15%, hsla(270, 65%, 48%, 0.16) 0%, hsla(270, 65%, 48%, 0.02) 50%, transparent 70%),
            radial-gradient(ellipse 30% 35% at 35% 60%, hsla(240, 70%, 44%, 0.14) 0%, hsla(240, 70%, 44%, 0.02) 55%, transparent 75%),
            radial-gradient(ellipse 28% 30% at 70% 35%, hsla(260, 72%, 46%, 0.12) 0%, hsla(260, 72%, 46%, 0.01) 50%, transparent 70%);
          filter: blur(60px);
          animation: nebula-orbit-3 var(--orbit-3) ease-in-out infinite;
        }

        /* Organic orbital paths - figure-8 and elliptical motions */
        @keyframes nebula-orbit-1 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(8%, -6%, 0) rotate(15deg) scale(1.05); }
          50% { transform: translate3d(-5%, 8%, 0) rotate(-10deg) scale(0.98); }
          75% { transform: translate3d(-8%, -4%, 0) rotate(5deg) scale(1.02); }
        }

        @keyframes nebula-orbit-2 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-7%, 5%, 0) rotate(-12deg) scale(1.03); }
          40% { transform: translate3d(6%, 8%, 0) rotate(8deg) scale(0.97); }
          60% { transform: translate3d(9%, -5%, 0) rotate(-5deg) scale(1.04); }
          80% { transform: translate3d(-4%, -7%, 0) rotate(10deg) scale(0.99); }
        }

        @keyframes nebula-orbit-3 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          16.67% { transform: translate3d(5%, 7%, 0) rotate(-8deg) scale(1.02); }
          33.33% { transform: translate3d(-8%, 4%, 0) rotate(12deg) scale(0.96); }
          50% { transform: translate3d(-6%, -6%, 0) rotate(-15deg) scale(1.05); }
          66.67% { transform: translate3d(7%, -8%, 0) rotate(6deg) scale(0.98); }
          83.33% { transform: translate3d(4%, 5%, 0) rotate(-4deg) scale(1.01); }
        }

        /* Luminous pulse - gentle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 5;
          background: radial-gradient(
            ellipse 60% 50% at 50% 50%,
            hsla(190, 60%, 50%, 0.12) 0%,
            hsla(190, 60%, 50%, 0.02) 40%,
            transparent 70%
          );
          filter: blur(60px);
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
          .latent-spectrum { filter: blur(35px); }
          .latent-spectrum-2 { filter: blur(40px); }
          .latent-mesh { filter: blur(45px); opacity: 0.7; }
          .latent-lumen { filter: blur(45px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
