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
        {/* Layer 1: Deep ocean blues + teal */}
        <div className="latent-spectrum" />
        {/* Layer 2: Emerald + cyan counter-flow */}
        <div className="latent-spectrum-2" />
        {/* Layer 3: Cobalt + violet accents */}
        <div className="latent-mesh" />
        {/* Layer 4: Nebula depth (slow, adds uniqueness) */}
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
           LATENT SPACE - OPTIMIZED AURORA FLOW
           
           Fixes:
           - Multiple colors visible simultaneously (higher opacity)
           - Faster movement (shorter durations)
           - GPU-optimized (transform instead of background-position)
           - Reduced blur for performance
           - Seamless looping with no jumps
           ============================================ */

        .latent-space-container {
          /* Prime-ratio cycle lengths => layers almost never sync up */
          --speed-1: 11s;
          --speed-2: 17s;
          --speed-3: 23s;
          --speed-4: 31s;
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

        /* Dark vignette to keep composition deep while colors pop */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(120% 120% at 50% 45%, transparent 0%, hsla(230, 25%, 6%, 0.55) 50%, hsla(230, 25%, 6%, 0.88) 100%);
        }

        /* Shared layer styles - GPU accelerated */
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

        /* Layer 1: Deep ocean blues + teal aurora */
        .latent-spectrum {
          z-index: 1;
          background:
            radial-gradient(ellipse 62% 48% at 14% 24%, hsla(208, 92%, 48%, 0.32) 0%, transparent 68%),
            radial-gradient(ellipse 48% 56% at 78% 56%, hsla(178, 94%, 46%, 0.28) 0%, transparent 66%),
            radial-gradient(ellipse 56% 44% at 54% 82%, hsla(152, 90%, 44%, 0.26) 0%, transparent 64%),
            radial-gradient(ellipse 46% 52% at 42% 16%, hsla(222, 94%, 52%, 0.24) 0%, transparent 62%),
            radial-gradient(ellipse 44% 50% at 16% 68%, hsla(192, 94%, 50%, 0.22) 0%, transparent 60%),
            radial-gradient(ellipse 42% 48% at 86% 36%, hsla(252, 90%, 58%, 0.18) 0%, transparent 58%);
          filter: blur(20px);
          animation: drift-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Emerald + indigo + cyan */
        .latent-spectrum-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 48% 62% at 72% 20%, hsla(162, 90%, 46%, 0.24) 0%, transparent 66%),
            radial-gradient(ellipse 56% 46% at 20% 74%, hsla(188, 94%, 50%, 0.22) 0%, transparent 64%),
            radial-gradient(ellipse 46% 54% at 86% 52%, hsla(232, 90%, 56%, 0.20) 0%, transparent 62%),
            radial-gradient(ellipse 52% 42% at 32% 42%, hsla(148, 86%, 42%, 0.18) 0%, transparent 60%),
            radial-gradient(ellipse 44% 48% at 56% 80%, hsla(210, 94%, 50%, 0.16) 0%, transparent 58%);
          filter: blur(22px);
          animation: drift-2 var(--speed-2) ease-in-out infinite;
          animation-delay: -7.3s;
        }

        /* Layer 3: Deep cobalt + violet accents */
        .latent-mesh {
          z-index: 3;
          background:
            radial-gradient(ellipse 54% 46% at 38% 38%, hsla(218, 94%, 48%, 0.18) 0%, transparent 62%),
            radial-gradient(ellipse 48% 58% at 74% 76%, hsla(158, 88%, 42%, 0.15) 0%, transparent 60%),
            radial-gradient(ellipse 56% 42% at 14% 54%, hsla(198, 92%, 46%, 0.14) 0%, transparent 62%),
            radial-gradient(ellipse 42% 50% at 82% 30%, hsla(248, 90%, 56%, 0.12) 0%, transparent 58%);
          filter: blur(26px);
          animation: drift-3 var(--speed-3) ease-in-out infinite;
          animation-delay: -11.7s;
        }

        /* Layer 4: Slow nebula depth (unique patterns) */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 68% 52% at 28% 32%, hsla(215, 88%, 42%, 0.12) 0%, transparent 70%),
            radial-gradient(ellipse 52% 66% at 76% 68%, hsla(168, 84%, 38%, 0.10) 0%, transparent 68%),
            radial-gradient(ellipse 58% 48% at 62% 18%, hsla(242, 86%, 50%, 0.09) 0%, transparent 66%),
            radial-gradient(ellipse 46% 54% at 18% 78%, hsla(188, 90%, 44%, 0.08) 0%, transparent 64%);
          filter: blur(32px);
          animation: drift-4 var(--speed-4) ease-in-out infinite;
          animation-delay: -19.3s;
        }

        /* Asymmetric organic paths (irregular keyframe spacing) */
        @keyframes drift-1 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          18% { transform: translate3d(-22%, -14%, 0) rotate(65deg); }
          42% { transform: translate3d(-48%, -36%, 0) rotate(152deg); }
          67% { transform: translate3d(-28%, -52%, 0) rotate(243deg); }
          85% { transform: translate3d(-8%, -22%, 0) rotate(310deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          22% { transform: translate3d(16%, -24%, 0) rotate(-79deg); }
          48% { transform: translate3d(38%, -56%, 0) rotate(-172deg); }
          72% { transform: translate3d(52%, -28%, 0) rotate(-259deg); }
          88% { transform: translate3d(18%, -8%, 0) rotate(-318deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(-360deg); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          15% { transform: translate3d(-18%, 14%, 0) rotate(54deg); }
          38% { transform: translate3d(-42%, 48%, 0) rotate(137deg); }
          62% { transform: translate3d(-56%, 26%, 0) rotate(223deg); }
          82% { transform: translate3d(-24%, 8%, 0) rotate(295deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        @keyframes drift-4 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          28% { transform: translate3d(12%, 18%, 0) rotate(101deg); }
          54% { transform: translate3d(-14%, 42%, 0) rotate(194deg); }
          78% { transform: translate3d(-32%, 16%, 0) rotate(281deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg); }
        }

        /* Luminous pulse - subtle brightness wave */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 6;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(188, 65%, 55%, 0.12) 0%,
            transparent 58%
          );
          filter: blur(36px);
          opacity: 0;
          pointer-events: none;
          transition:
            opacity 700ms ease,
            transform 1000ms ease;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.35;
          transform: scale(1.3);
        }

        /* Mobile tuning: reduce blur + hide nebula layer */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(16px); }
          .latent-spectrum-2 { filter: blur(18px); }
          .latent-mesh { filter: blur(20px); }
          .latent-nebula { opacity: 0.4; filter: blur(24px); }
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
