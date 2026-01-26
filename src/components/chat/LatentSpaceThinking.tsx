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
      {/* ========== FLOWING COSMIC RIVERS ========== */}
      <div className="latent-canvas" aria-hidden="true">
        {/* River 1: Deep ocean - horizontal sweep */}
        <div className="latent-river" />
        {/* River 2: Aurora ribbons - vertical wave */}
        <div className="latent-river-2" />
        {/* River 3: Cosmic violet - diagonal drift */}
        <div className="latent-river-3" />
        {/* River 4: Deep teal - circular orbit */}
        <div className="latent-river-4" />
        {/* River 5: Nebula glow - slow breathe */}
        <div className="latent-river-5" />
        {/* Thought pulse ripple */}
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
           LATENT SPACE - FLOWING COSMIC RIVERS
           
           Philosophy: Multiple "rivers" of color flowing
           at different speeds and directions, creating
           organic interference patterns that never repeat.
           ============================================ */

        .latent-space-container {
          --river-1: 19s;
          --river-2: 29s;
          --river-3: 37s;
          --river-4: 47s;
          --river-5: 61s;
          background: hsl(225 25% 3%);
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
          inset: -10%;
          pointer-events: none;
          z-index: 10;
          background:
            radial-gradient(ellipse 90% 80% at 50% 50%, transparent 0%, transparent 25%, hsla(225, 25%, 3%, 0.5) 45%, hsla(225, 25%, 3%, 0.9) 70%, hsl(225, 25%, 3%) 100%);
        }

        /* Shared layer styles */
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

        /* River 1: Deep ocean currents - horizontal sweep */
        .latent-river {
          z-index: 1;
          background:
            radial-gradient(ellipse 60% 30% at 20% 30%, hsla(200, 90%, 40%, 0.35) 0%, transparent 60%),
            radial-gradient(ellipse 50% 40% at 70% 60%, hsla(185, 85%, 35%, 0.30) 0%, transparent 55%),
            radial-gradient(ellipse 45% 35% at 40% 80%, hsla(195, 80%, 38%, 0.25) 0%, transparent 50%),
            radial-gradient(ellipse 55% 25% at 85% 25%, hsla(210, 88%, 42%, 0.28) 0%, transparent 55%);
          filter: blur(40px);
          animation: flow-horizontal var(--river-1) ease-in-out infinite;
        }

        /* River 2: Aurora ribbons - vertical wave */
        .latent-river-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 35% 55% at 30% 40%, hsla(160, 85%, 35%, 0.32) 0%, transparent 55%),
            radial-gradient(ellipse 40% 50% at 75% 55%, hsla(145, 80%, 32%, 0.28) 0%, transparent 50%),
            radial-gradient(ellipse 30% 60% at 50% 20%, hsla(170, 75%, 38%, 0.24) 0%, transparent 55%),
            radial-gradient(ellipse 45% 40% at 15% 75%, hsla(155, 82%, 36%, 0.26) 0%, transparent 50%);
          filter: blur(45px);
          animation: flow-vertical var(--river-2) ease-in-out infinite;
        }

        /* River 3: Cosmic violet - diagonal drift */
        .latent-river-3 {
          z-index: 3;
          background:
            radial-gradient(ellipse 50% 45% at 25% 35%, hsla(255, 75%, 50%, 0.22) 0%, transparent 50%),
            radial-gradient(ellipse 40% 55% at 70% 65%, hsla(270, 70%, 45%, 0.20) 0%, transparent 55%),
            radial-gradient(ellipse 55% 35% at 55% 20%, hsla(240, 65%, 48%, 0.18) 0%, transparent 50%),
            radial-gradient(ellipse 35% 50% at 85% 80%, hsla(280, 60%, 42%, 0.16) 0%, transparent 55%);
          filter: blur(50px);
          animation: flow-diagonal var(--river-3) ease-in-out infinite;
        }

        /* River 4: Deep teal - circular orbit */
        .latent-river-4 {
          z-index: 2;
          background:
            radial-gradient(ellipse 65% 40% at 35% 50%, hsla(180, 70%, 30%, 0.24) 0%, transparent 55%),
            radial-gradient(ellipse 45% 60% at 65% 40%, hsla(175, 65%, 32%, 0.20) 0%, transparent 50%),
            radial-gradient(ellipse 50% 45% at 20% 70%, hsla(190, 75%, 35%, 0.18) 0%, transparent 55%);
          filter: blur(55px);
          animation: flow-orbit var(--river-4) linear infinite;
        }

        /* River 5: Nebula glow - slow breathe */
        .latent-river-5 {
          z-index: 1;
          background:
            radial-gradient(ellipse 80% 60% at 50% 50%, hsla(220, 60%, 28%, 0.20) 0%, transparent 60%),
            radial-gradient(ellipse 60% 80% at 30% 30%, hsla(200, 55%, 25%, 0.15) 0%, transparent 55%),
            radial-gradient(ellipse 70% 50% at 70% 70%, hsla(245, 50%, 30%, 0.12) 0%, transparent 50%);
          filter: blur(70px);
          animation: flow-breathe var(--river-5) ease-in-out infinite;
        }

        /* Flowing animations - each with unique motion path */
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
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        @keyframes flow-breathe {
          0%, 100% { transform: scale(1) translate3d(0%, 0%, 0); opacity: 0.8; }
          50% { transform: scale(1.08) translate3d(-5%, -3%, 0); opacity: 1; }
        }

        /* Thought pulse - ripple effect on new thoughts */
        .latent-lumen {
          position: absolute;
          inset: -30%;
          z-index: 8;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(180, 60%, 55%, 0.15) 0%,
            hsla(180, 60%, 55%, 0.05) 25%,
            transparent 50%
          );
          filter: blur(30px);
          opacity: 0;
          pointer-events: none;
          transform: scale(0.8);
          transition: opacity 600ms cubic-bezier(0.4, 0, 0.2, 1), transform 800ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .latent-pulse-active .latent-lumen {
          opacity: 1;
          transform: scale(1.5);
        }

        /* Intensify colors during pulse */
        .latent-pulse-active .latent-river,
        .latent-pulse-active .latent-river-2 {
          filter: blur(35px) brightness(1.15);
          transition: filter 400ms ease-out;
        }

        /* Mobile optimization */
        @media (max-width: 640px) {
          .latent-river { filter: blur(30px); }
          .latent-river-2 { filter: blur(35px); }
          .latent-river-3 { filter: blur(40px); opacity: 0.7; }
          .latent-river-4 { filter: blur(45px); opacity: 0.6; }
          .latent-river-5 { display: none; }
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
