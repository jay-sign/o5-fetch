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
      {/* ========== ORGANIC AURORA BACKGROUND ========== */}
      <div className="latent-canvas" aria-hidden="true">
        {/* 5 aurora layers with different speeds and directions */}
        <div className="latent-glow" />
        <div className="latent-nebula" />
        <div className="latent-mesh" />
        <div className="latent-spectrum-2" />
        <div className="latent-spectrum" />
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
           INFINITE ORGANIC AURORA
           
           Key improvements:
           - Larger overscan (inset: -80%) to hide all edges
           - Asymmetric, organic gradient shapes
           - 5 animation layers with prime-number durations
           - Bezier easing for natural motion
           - Varied gradient sizes and positions
           ============================================ */

        .latent-space-container {
          /* Prime-number durations = virtually never repeats */
          --t1: 23s;
          --t2: 31s;
          --t3: 37s;
          --t4: 43s;
          --t5: 29s;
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

        /* Deep vignette for dark composition */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 10;
          background:
            radial-gradient(ellipse 140% 100% at 50% 50%, transparent 0%, hsla(230, 25%, 5%, 0.5) 40%, hsla(230, 25%, 5%, 0.85) 70%, hsla(230, 25%, 5%, 0.98) 100%);
        }

        /* Shared layer styles */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula,
        .latent-glow {
          position: absolute;
          /* MASSIVE overscan to completely hide edges */
          inset: -80%;
          width: 260%;
          height: 260%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean auroras - large organic blobs */
        .latent-spectrum {
          background:
            radial-gradient(ellipse 70% 50% at 15% 20%, hsla(200, 85%, 35%, 0.28) 0%, transparent 60%),
            radial-gradient(ellipse 55% 70% at 80% 75%, hsla(175, 80%, 32%, 0.26) 0%, transparent 55%),
            radial-gradient(ellipse 80% 45% at 45% 85%, hsla(220, 75%, 38%, 0.24) 0%, transparent 58%),
            radial-gradient(ellipse 45% 65% at 70% 25%, hsla(190, 82%, 36%, 0.22) 0%, transparent 52%),
            radial-gradient(ellipse 60% 40% at 25% 60%, hsla(165, 78%, 30%, 0.20) 0%, transparent 50%);
          filter: blur(35px);
          animation: aurora-drift-1 var(--t1) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }

        /* Layer 2: Emerald mist - counter-flowing */
        .latent-spectrum-2 {
          background:
            radial-gradient(ellipse 65% 55% at 75% 30%, hsla(155, 72%, 28%, 0.25) 0%, transparent 55%),
            radial-gradient(ellipse 50% 75% at 20% 70%, hsla(185, 78%, 34%, 0.23) 0%, transparent 52%),
            radial-gradient(ellipse 75% 50% at 55% 15%, hsla(170, 70%, 30%, 0.21) 0%, transparent 55%),
            radial-gradient(ellipse 55% 60% at 35% 45%, hsla(195, 75%, 32%, 0.19) 0%, transparent 50%),
            radial-gradient(ellipse 70% 45% at 85% 60%, hsla(160, 68%, 28%, 0.18) 0%, transparent 48%);
          filter: blur(40px);
          animation: aurora-drift-2 var(--t2) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }

        /* Layer 3: Violet depths - slow majestic movement */
        .latent-mesh {
          background:
            radial-gradient(ellipse 60% 80% at 30% 25%, hsla(245, 65%, 35%, 0.22) 0%, transparent 55%),
            radial-gradient(ellipse 75% 55% at 70% 80%, hsla(225, 70%, 32%, 0.20) 0%, transparent 52%),
            radial-gradient(ellipse 55% 65% at 85% 35%, hsla(260, 60%, 38%, 0.18) 0%, transparent 50%),
            radial-gradient(ellipse 70% 50% at 15% 75%, hsla(235, 68%, 30%, 0.16) 0%, transparent 48%),
            radial-gradient(ellipse 50% 70% at 50% 50%, hsla(215, 72%, 34%, 0.15) 0%, transparent 52%);
          filter: blur(45px);
          animation: aurora-drift-3 var(--t3) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }

        /* Layer 4: Nebula wisps - fast ethereal streaks */
        .latent-nebula {
          background:
            radial-gradient(ellipse 40% 90% at 25% 50%, hsla(180, 75%, 35%, 0.18) 0%, transparent 50%),
            radial-gradient(ellipse 85% 35% at 60% 20%, hsla(210, 70%, 38%, 0.16) 0%, transparent 48%),
            radial-gradient(ellipse 45% 80% at 80% 65%, hsla(150, 65%, 30%, 0.15) 0%, transparent 45%),
            radial-gradient(ellipse 90% 40% at 40% 85%, hsla(240, 60%, 35%, 0.14) 0%, transparent 50%);
          filter: blur(50px);
          animation: aurora-drift-4 var(--t4) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }

        /* Layer 5: Cosmic glow - ultra-slow deep background */
        .latent-glow {
          background:
            radial-gradient(ellipse 100% 60% at 50% 40%, hsla(200, 60%, 25%, 0.20) 0%, transparent 60%),
            radial-gradient(ellipse 70% 100% at 30% 70%, hsla(170, 55%, 22%, 0.18) 0%, transparent 55%),
            radial-gradient(ellipse 80% 70% at 75% 30%, hsla(230, 58%, 28%, 0.16) 0%, transparent 52%);
          filter: blur(60px);
          animation: aurora-drift-5 var(--t5) cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }

        /* Organic looping animations with multi-axis movement */
        @keyframes aurora-drift-1 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(-15%, 10%, 0) rotate(25deg) scale(1.05); }
          40% { transform: translate3d(-30%, -8%, 0) rotate(60deg) scale(0.98); }
          60% { transform: translate3d(-10%, -20%, 0) rotate(100deg) scale(1.03); }
          80% { transform: translate3d(12%, -5%, 0) rotate(140deg) scale(0.97); }
        }

        @keyframes aurora-drift-2 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(18%, -12%, 0) rotate(-40deg) scale(1.04); }
          50% { transform: translate3d(8%, -25%, 0) rotate(-90deg) scale(0.96); }
          75% { transform: translate3d(-14%, -10%, 0) rotate(-150deg) scale(1.02); }
        }

        @keyframes aurora-drift-3 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          33% { transform: translate3d(-20%, 15%, 0) rotate(50deg) scale(1.06); }
          66% { transform: translate3d(15%, -18%, 0) rotate(120deg) scale(0.95); }
        }

        @keyframes aurora-drift-4 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          20% { transform: translate3d(12%, 8%, 0) rotate(-30deg) scale(0.98); }
          45% { transform: translate3d(-18%, 20%, 0) rotate(-80deg) scale(1.04); }
          70% { transform: translate3d(-8%, -15%, 0) rotate(-140deg) scale(1.01); }
          90% { transform: translate3d(10%, -8%, 0) rotate(-180deg) scale(0.97); }
        }

        @keyframes aurora-drift-5 {
          0%, 100% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          50% { transform: translate3d(-12%, -12%, 0) rotate(180deg) scale(1.08); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -60%;
          z-index: 5;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 55%, 50%, 0.12) 0%,
            hsla(200, 60%, 40%, 0.08) 30%,
            transparent 60%
          );
          filter: blur(50px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 800ms ease, transform 1200ms ease;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.35;
          transform: scale(1.4);
        }

        /* Mobile: reduce blur for performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(25px); }
          .latent-spectrum-2 { filter: blur(30px); }
          .latent-mesh { filter: blur(35px); }
          .latent-nebula { filter: blur(40px); opacity: 0.7; }
          .latent-glow { filter: blur(45px); opacity: 0.6; }
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-glow,
          .latent-lumen {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
