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
           LATENT SPACE - OPTIMIZED AURORA FLOW
           
           Fixes:
           - Multiple colors visible simultaneously (higher opacity)
           - Faster movement (shorter durations)
           - GPU-optimized (transform instead of background-position)
           - Reduced blur for performance
           - Seamless looping with no jumps
           ============================================ */

        .latent-space-container {
          /* Different cycle lengths per layer => effectively non-repeating */
          --speed-1: 8.8s;
          --speed-2: 12.6s;
          --speed-3: 17.4s;
          background: hsl(230 25% 6%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Dark vignette to keep the composition deep while allowing color to pop */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 1;
          background:
            radial-gradient(120% 120% at 50% 45%, transparent 0%, hsla(230, 25%, 6%, 0.65) 55%, hsla(230, 25%, 6%, 0.92) 100%);
        }

        /* Shared layer styles - GPU accelerated */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          /* Smaller overscan = less GPU work, still no edges */
          inset: -55%;
          width: 210%;
          height: 210%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean blues + teal aurora (multiple colors visible at once) */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 58% 46% at 16% 26%, hsla(210, 90%, 46%, 0.30) 0%, transparent 66%),
            radial-gradient(ellipse 46% 54% at 76% 58%, hsla(182, 92%, 46%, 0.28) 0%, transparent 64%),
            radial-gradient(ellipse 54% 42% at 52% 80%, hsla(155, 88%, 42%, 0.26) 0%, transparent 62%),
            radial-gradient(ellipse 44% 50% at 46% 18%, hsla(225, 92%, 52%, 0.24) 0%, transparent 62%),
            radial-gradient(ellipse 42% 48% at 18% 66%, hsla(195, 92%, 48%, 0.22) 0%, transparent 60%),
            radial-gradient(ellipse 40% 46% at 84% 38%, hsla(255, 88%, 56%, 0.18) 0%, transparent 58%);
          filter: blur(22px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Emerald + indigo + cyan (cosmic aurora palette, still dark) */
        .latent-spectrum-2 {
          z-index: 0;
          background:
            radial-gradient(ellipse 46% 60% at 70% 22%, hsla(165, 88%, 44%, 0.22) 0%, transparent 64%),
            radial-gradient(ellipse 54% 44% at 22% 72%, hsla(185, 92%, 48%, 0.20) 0%, transparent 62%),
            radial-gradient(ellipse 44% 52% at 84% 54%, hsla(235, 88%, 54%, 0.18) 0%, transparent 60%),
            radial-gradient(ellipse 50% 40% at 34% 44%, hsla(150, 82%, 40%, 0.16) 0%, transparent 58%),
            radial-gradient(ellipse 42% 46% at 58% 78%, hsla(212, 92%, 48%, 0.16) 0%, transparent 60%);
          filter: blur(24px);
          animation: drift-2 var(--speed-2) linear infinite;
          animation-delay: -6.2s;
        }

        /* Layer 3: Deep cobalt + violet accents (kept subtle to avoid brightness) */
        .latent-mesh {
          z-index: 0;
          background:
            radial-gradient(ellipse 52% 44% at 40% 40%, hsla(220, 92%, 46%, 0.16) 0%, transparent 60%),
            radial-gradient(ellipse 46% 56% at 72% 78%, hsla(160, 85%, 40%, 0.13) 0%, transparent 58%),
            radial-gradient(ellipse 54% 40% at 16% 56%, hsla(200, 90%, 44%, 0.12) 0%, transparent 60%),
            radial-gradient(ellipse 40% 48% at 84% 32%, hsla(250, 88%, 54%, 0.10) 0%, transparent 58%);
          filter: blur(28px);
          animation: drift-3 var(--speed-3) linear infinite;
          animation-delay: -9.7s;
        }

        /* Smooth infinite loops using transform (GPU accelerated) */
        /* Closed-loop motion: 0% and 100% are the same transform => no visible cut */
        @keyframes drift-1 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          25% { transform: translate3d(-26%, -18%, 0) rotate(90deg); }
          50% { transform: translate3d(-56%, -40%, 0) rotate(180deg); }
          75% { transform: translate3d(-18%, -54%, 0) rotate(270deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          25% { transform: translate3d(18%, -28%, 0) rotate(-90deg); }
          50% { transform: translate3d(44%, -62%, 0) rotate(-180deg); }
          75% { transform: translate3d(56%, -22%, 0) rotate(-270deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(-360deg); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          25% { transform: translate3d(-26%, 18%, 0) rotate(90deg); }
          50% { transform: translate3d(-52%, 58%, 0) rotate(180deg); }
          75% { transform: translate3d(-8%, 30%, 0) rotate(270deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 2;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(190, 60%, 60%, 0.15) 0%,
            transparent 60%
          );
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
        }

        .latent-lumen {
          transition:
            opacity 700ms ease,
            transform 1000ms ease;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.38;
          transform: scale(1.35);
        }

        /* IMPORTANT: Do NOT change animation-duration on pulse.
           That can restart animations and create visible "cuts".
           Pulse is purely a bloom overlay (latent-lumen). */

        /* Mobile tuning: reduce blur further to avoid lag */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(18px); }
          .latent-spectrum-2 { filter: blur(20px); }
          .latent-mesh { filter: blur(22px); opacity: 0.55; }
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
