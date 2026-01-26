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
        {/* Layer 1: Deep ocean currents - horizontal */}
        <div className="latent-river" />
        {/* Layer 2: Aurora ribbons - vertical */}
        <div className="latent-river-2" />
        {/* Layer 3: Cosmic violet wisps - diagonal */}
        <div className="latent-river-3" />
        {/* Layer 4: Nebula orbits - circular */}
        <div className="latent-river-4" />
        {/* Layer 5: Deep space glow - breathing */}
        <div className="latent-river-5" />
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
           LATENT SPACE - ORGANIC COSMIC AURORA
           
           Features:
           - 5 distinct layers with unique motion paths
           - Variable speed (ease-in-out creates natural acceleration)
           - Complex overlapping gradients for unique patterns
           - Responsive scaling for any container size
           ============================================ */

        .latent-space-container {
          --speed-1: 19s;
          --speed-2: 29s;
          --speed-3: 37s;
          --speed-4: 47s;
          --speed-5: 61s;
          background: rgb(6, 7, 10);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Deep vignette to mask edges */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -30%;
          pointer-events: none;
          z-index: 6;
          background:
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 20%, 5%, 0.5) 45%, hsla(230, 20%, 5%, 0.9) 65%, rgb(6, 7, 10) 100%);
        }

        /* Shared layer styles - massive overscan for seamless edges */
        .latent-river,
        .latent-river-2,
        .latent-river-3,
        .latent-river-4,
        .latent-river-5 {
          position: absolute;
          inset: -120%;
          width: 340%;
          height: 340%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean currents - horizontal flow with scale breathing */
        .latent-river {
          z-index: 1;
          background:
            radial-gradient(60% 30% at 20% 30%, hsla(200, 85%, 40%, 0.35) 0%, transparent 60%),
            radial-gradient(50% 40% at 70% 60%, hsla(185, 90%, 38%, 0.30) 0%, transparent 55%),
            radial-gradient(45% 35% at 40% 80%, hsla(210, 80%, 35%, 0.28) 0%, transparent 50%),
            radial-gradient(35% 50% at 85% 25%, hsla(195, 85%, 42%, 0.25) 0%, transparent 55%),
            radial-gradient(55% 25% at 15% 65%, hsla(220, 75%, 38%, 0.22) 0%, transparent 50%),
            radial-gradient(40% 45% at 60% 15%, hsla(175, 80%, 35%, 0.20) 0%, transparent 55%);
          filter: blur(40px);
          animation: flow-horizontal var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - vertical drift with gentle sway */
        .latent-river-2 {
          z-index: 2;
          background:
            radial-gradient(35% 55% at 30% 40%, hsla(160, 85%, 35%, 0.32) 0%, transparent 55%),
            radial-gradient(55% 35% at 75% 70%, hsla(145, 80%, 32%, 0.28) 0%, transparent 50%),
            radial-gradient(40% 60% at 55% 20%, hsla(170, 90%, 38%, 0.26) 0%, transparent 55%),
            radial-gradient(60% 40% at 20% 75%, hsla(155, 75%, 30%, 0.24) 0%, transparent 50%),
            radial-gradient(45% 50% at 80% 35%, hsla(140, 85%, 35%, 0.22) 0%, transparent 55%),
            radial-gradient(50% 30% at 45% 55%, hsla(165, 80%, 33%, 0.20) 0%, transparent 50%);
          filter: blur(45px);
          animation: flow-vertical var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Cosmic violet wisps - diagonal sweep */
        .latent-river-3 {
          z-index: 3;
          background:
            radial-gradient(45% 55% at 25% 35%, hsla(260, 70%, 45%, 0.28) 0%, transparent 55%),
            radial-gradient(55% 45% at 70% 65%, hsla(280, 65%, 40%, 0.24) 0%, transparent 50%),
            radial-gradient(50% 40% at 50% 80%, hsla(240, 75%, 42%, 0.22) 0%, transparent 55%),
            radial-gradient(40% 55% at 85% 20%, hsla(270, 70%, 38%, 0.20) 0%, transparent 50%),
            radial-gradient(60% 35% at 15% 55%, hsla(250, 65%, 40%, 0.18) 0%, transparent 55%),
            radial-gradient(35% 50% at 60% 40%, hsla(290, 60%, 35%, 0.16) 0%, transparent 50%);
          filter: blur(50px);
          animation: flow-diagonal var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Nebula orbits - circular motion */
        .latent-river-4 {
          z-index: 4;
          background:
            radial-gradient(50% 50% at 35% 45%, hsla(190, 80%, 35%, 0.24) 0%, transparent 55%),
            radial-gradient(45% 55% at 65% 55%, hsla(205, 75%, 40%, 0.22) 0%, transparent 50%),
            radial-gradient(55% 45% at 45% 25%, hsla(175, 85%, 32%, 0.20) 0%, transparent 55%),
            radial-gradient(40% 50% at 75% 75%, hsla(215, 70%, 38%, 0.18) 0%, transparent 50%),
            radial-gradient(50% 40% at 25% 70%, hsla(185, 80%, 36%, 0.16) 0%, transparent 55%);
          filter: blur(55px);
          animation: flow-orbit var(--speed-4) ease-in-out infinite;
        }

        /* Layer 5: Deep space glow - slow breathing pulse */
        .latent-river-5 {
          z-index: 0;
          background:
            radial-gradient(70% 70% at 40% 50%, hsla(220, 60%, 25%, 0.20) 0%, transparent 60%),
            radial-gradient(60% 60% at 60% 40%, hsla(200, 55%, 28%, 0.18) 0%, transparent 55%),
            radial-gradient(55% 65% at 30% 70%, hsla(180, 65%, 22%, 0.16) 0%, transparent 55%),
            radial-gradient(65% 55% at 70% 30%, hsla(240, 50%, 30%, 0.14) 0%, transparent 60%);
          filter: blur(65px);
          animation: flow-breathe var(--speed-5) ease-in-out infinite;
        }

        /* Keyframes with natural acceleration (ease-in-out) for fast/slow feel */
        @keyframes flow-horizontal {
          0%, 100% { transform: translate3d(0%, 0%, 0) scaleX(1); }
          25% { transform: translate3d(-15%, 5%, 0) scaleX(1.05); }
          50% { transform: translate3d(-25%, 0%, 0) scaleX(1); }
          75% { transform: translate3d(-10%, -5%, 0) scaleX(0.95); }
        }

        @keyframes flow-vertical {
          0%, 100% { transform: translate3d(0%, 0%, 0) scaleY(1); }
          25% { transform: translate3d(5%, -12%, 0) scaleY(1.04); }
          50% { transform: translate3d(0%, -20%, 0) scaleY(1); }
          75% { transform: translate3d(-5%, -8%, 0) scaleY(0.96); }
        }

        @keyframes flow-diagonal {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          25% { transform: translate3d(-10%, -8%, 0) rotate(3deg); }
          50% { transform: translate3d(-18%, -15%, 0) rotate(0deg); }
          75% { transform: translate3d(-8%, -5%, 0) rotate(-3deg); }
        }

        @keyframes flow-orbit {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          25% { transform: translate3d(-8%, -12%, 0) rotate(90deg); }
          50% { transform: translate3d(-15%, -8%, 0) rotate(180deg); }
          75% { transform: translate3d(-6%, -14%, 0) rotate(270deg); }
        }

        @keyframes flow-breathe {
          0%, 100% { transform: scale(1) translate3d(0%, 0%, 0); }
          25% { transform: scale(1.08) translate3d(-3%, -3%, 0); }
          50% { transform: scale(1.15) translate3d(-5%, 0%, 0); }
          75% { transform: scale(1.05) translate3d(-2%, 3%, 0); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -60%;
          z-index: 5;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 60%, 50%, 0.15) 0%,
            hsla(185, 60%, 50%, 0.05) 35%,
            transparent 65%
          );
          filter: blur(50px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.6;
          transform: scale(1.5);
        }

        /* Responsive: Reduce complexity on smaller containers/screens */
        @media (max-width: 640px) {
          .latent-river { filter: blur(30px); }
          .latent-river-2 { filter: blur(35px); }
          .latent-river-3 { filter: blur(40px); opacity: 0.7; }
          .latent-river-4 { filter: blur(45px); opacity: 0.6; }
          .latent-river-5 { display: none; }
        }

        /* Small container optimization - scale patterns appropriately */
        .latent-space-container:has(.relative.z-10) {
          --speed-1: 15s;
          --speed-2: 23s;
          --speed-3: 31s;
          --speed-4: 41s;
          --speed-5: 53s;
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-river,
          .latent-river-2,
          .latent-river-3,
          .latent-river-4,
          .latent-river-5,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
