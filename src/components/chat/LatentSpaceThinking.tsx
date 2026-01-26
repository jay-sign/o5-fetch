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
           LATENT SPACE - INFINITE COSMIC AURORA
           
           Fixes:
           - Prime-number durations prevent sync/repetition
           - Larger overscan (80%) hides all boundaries
           - Softer, larger gradients for seamless blending
           - Multiple intermediate keyframe steps for organic motion
           ============================================ */

        .latent-space-container {
          /* Prime-ish durations that never sync */
          --speed-1: 23s;
          --speed-2: 31s;
          --speed-3: 41s;
          --speed-4: 53s;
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

        /* Dark vignette */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 1;
          background:
            radial-gradient(120% 120% at 50% 45%, transparent 0%, hsla(230, 25%, 6%, 0.6) 50%, hsla(230, 25%, 6%, 0.9) 100%);
        }

        /* Shared layer styles - LARGE overscan to hide boundaries */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          inset: -80%;
          width: 260%;
          height: 260%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean + cyan aurora */
        .latent-spectrum {
          z-index: 0;
          background:
            radial-gradient(ellipse 80% 70% at 20% 25%, hsla(195, 85%, 40%, 0.28) 0%, transparent 70%),
            radial-gradient(ellipse 70% 80% at 75% 60%, hsla(175, 80%, 38%, 0.24) 0%, transparent 68%),
            radial-gradient(ellipse 90% 60% at 50% 85%, hsla(210, 90%, 35%, 0.22) 0%, transparent 65%),
            radial-gradient(ellipse 60% 90% at 30% 50%, hsla(185, 75%, 42%, 0.20) 0%, transparent 72%),
            radial-gradient(ellipse 85% 75% at 80% 20%, hsla(220, 85%, 38%, 0.18) 0%, transparent 68%);
          filter: blur(35px);
          animation: drift-1 var(--speed-1) linear infinite;
        }

        /* Layer 2: Emerald + teal */
        .latent-spectrum-2 {
          z-index: 0;
          background:
            radial-gradient(ellipse 75% 85% at 70% 30%, hsla(155, 80%, 36%, 0.24) 0%, transparent 68%),
            radial-gradient(ellipse 85% 65% at 25% 70%, hsla(165, 85%, 40%, 0.22) 0%, transparent 70%),
            radial-gradient(ellipse 65% 80% at 80% 75%, hsla(180, 75%, 38%, 0.20) 0%, transparent 66%),
            radial-gradient(ellipse 80% 70% at 40% 35%, hsla(145, 80%, 34%, 0.18) 0%, transparent 72%),
            radial-gradient(ellipse 70% 75% at 60% 55%, hsla(170, 90%, 36%, 0.16) 0%, transparent 68%);
          filter: blur(40px);
          animation: drift-2 var(--speed-2) linear infinite;
        }

        /* Layer 3: Violet + indigo */
        .latent-mesh {
          z-index: 0;
          background:
            radial-gradient(ellipse 90% 80% at 45% 40%, hsla(240, 70%, 45%, 0.18) 0%, transparent 70%),
            radial-gradient(ellipse 70% 90% at 75% 65%, hsla(260, 75%, 42%, 0.16) 0%, transparent 68%),
            radial-gradient(ellipse 80% 70% at 20% 80%, hsla(225, 80%, 40%, 0.14) 0%, transparent 72%),
            radial-gradient(ellipse 75% 85% at 85% 30%, hsla(250, 70%, 48%, 0.12) 0%, transparent 66%),
            radial-gradient(ellipse 85% 75% at 35% 60%, hsla(235, 85%, 38%, 0.14) 0%, transparent 70%);
          filter: blur(45px);
          animation: drift-3 var(--speed-3) linear infinite;
        }

        /* Organic, multi-step keyframes - closed loops */
        @keyframes drift-1 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          14% { transform: translate3d(-15%, -10%, 0) rotate(50deg) scale(1.02); }
          28% { transform: translate3d(-25%, 5%, 0) rotate(100deg) scale(0.98); }
          42% { transform: translate3d(-10%, 15%, 0) rotate(150deg) scale(1.03); }
          57% { transform: translate3d(10%, 10%, 0) rotate(210deg) scale(0.97); }
          71% { transform: translate3d(20%, -5%, 0) rotate(260deg) scale(1.01); }
          85% { transform: translate3d(10%, -15%, 0) rotate(310deg) scale(0.99); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg) scale(1); }
        }

        @keyframes drift-2 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          16% { transform: translate3d(12%, -18%, 0) rotate(-55deg) scale(1.03); }
          33% { transform: translate3d(22%, -8%, 0) rotate(-115deg) scale(0.97); }
          50% { transform: translate3d(8%, 12%, 0) rotate(-180deg) scale(1.02); }
          66% { transform: translate3d(-10%, 18%, 0) rotate(-240deg) scale(0.98); }
          83% { transform: translate3d(-18%, 5%, 0) rotate(-300deg) scale(1.01); }
          100% { transform: translate3d(0%, 0%, 0) rotate(-360deg) scale(1); }
        }

        @keyframes drift-3 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); }
          12% { transform: translate3d(-8%, 14%, 0) rotate(45deg) scale(0.98); }
          25% { transform: translate3d(-20%, 8%, 0) rotate(90deg) scale(1.02); }
          37% { transform: translate3d(-15%, -10%, 0) rotate(135deg) scale(0.99); }
          50% { transform: translate3d(5%, -18%, 0) rotate(180deg) scale(1.03); }
          62% { transform: translate3d(18%, -12%, 0) rotate(225deg) scale(0.97); }
          75% { transform: translate3d(22%, 5%, 0) rotate(270deg) scale(1.01); }
          87% { transform: translate3d(10%, 15%, 0) rotate(315deg) scale(0.98); }
          100% { transform: translate3d(0%, 0%, 0) rotate(360deg) scale(1); }
        }

        /* Luminous pulse */
        .latent-lumen {
          position: absolute;
          inset: -50%;
          z-index: 2;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(180, 50%, 55%, 0.12) 0%,
            transparent 55%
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
          .latent-mesh { filter: blur(35px); opacity: 0.6; }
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
