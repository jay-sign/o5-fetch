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
    <div 
      className={cn(
        "latent-space-container relative overflow-hidden rounded-2xl",
        pulseActive && "latent-pulse-active"
      )}
      style={{ containerType: 'size' }}
    >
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
           LATENT SPACE - DENSE COSMIC AURORA V2
           
           - Figure-8 and orbital paths (no simple spinning)
           - Multiple wave frequencies for interference patterns
           - Dynamic speed via pulse acceleration
           - Responsive container queries
           ============================================ */

        .latent-space-container {
          --speed-1: 8s;
          --speed-2: 11s;
          --speed-3: 15s;
          --speed-4: 19s;
          --speed-fast: 0.4;
          background: hsl(230 25% 3%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Soft vignette */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -15%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 85% 75% at 50% 50%, transparent 0%, transparent 30%, hsla(230, 25%, 3%, 0.4) 50%, hsla(230, 25%, 3%, 0.85) 70%, hsl(230, 25%, 3%) 100%);
        }

        /* Shared layer styles */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -50%;
          width: 200%;
          height: 200%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
          transition: animation-duration 1.2s ease-out;
        }

        /* Layer 1: Cyan-blue currents - 16 blobs */
        .latent-spectrum {
          z-index: 1;
          background:
            radial-gradient(ellipse 18% 14% at 8% 12%, hsla(195, 90%, 42%, 0.38) 0%, transparent 70%),
            radial-gradient(ellipse 14% 18% at 22% 8%, hsla(185, 88%, 38%, 0.34) 0%, transparent 65%),
            radial-gradient(ellipse 16% 12% at 38% 15%, hsla(200, 92%, 44%, 0.36) 0%, transparent 70%),
            radial-gradient(ellipse 12% 16% at 55% 10%, hsla(190, 86%, 40%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 18% 14% at 72% 18%, hsla(205, 90%, 42%, 0.35) 0%, transparent 70%),
            radial-gradient(ellipse 14% 18% at 88% 12%, hsla(180, 84%, 36%, 0.30) 0%, transparent 65%),
            radial-gradient(ellipse 20% 16% at 15% 42%, hsla(195, 88%, 40%, 0.34) 0%, transparent 70%),
            radial-gradient(ellipse 16% 20% at 35% 38%, hsla(200, 92%, 44%, 0.36) 0%, transparent 65%),
            radial-gradient(ellipse 18% 14% at 52% 45%, hsla(185, 86%, 38%, 0.32) 0%, transparent 70%),
            radial-gradient(ellipse 14% 18% at 70% 40%, hsla(210, 90%, 42%, 0.34) 0%, transparent 65%),
            radial-gradient(ellipse 16% 14% at 85% 48%, hsla(190, 84%, 36%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 18% 16% at 10% 75%, hsla(200, 90%, 42%, 0.32) 0%, transparent 70%),
            radial-gradient(ellipse 14% 20% at 28% 82%, hsla(195, 88%, 40%, 0.34) 0%, transparent 65%),
            radial-gradient(ellipse 16% 14% at 48% 78%, hsla(185, 86%, 38%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 18% 16% at 68% 85%, hsla(205, 90%, 42%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 14% 18% at 88% 80%, hsla(195, 84%, 36%, 0.28) 0%, transparent 70%);
          filter: blur(20px);
          animation: orbit-1 var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Emerald-teal ribbons - 14 blobs */
        .latent-spectrum-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 16% 22% at 18% 15%, hsla(155, 90%, 38%, 0.36) 0%, transparent 65%),
            radial-gradient(ellipse 22% 16% at 42% 20%, hsla(165, 88%, 42%, 0.34) 0%, transparent 70%),
            radial-gradient(ellipse 18% 20% at 68% 12%, hsla(150, 86%, 36%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 20% 18% at 88% 22%, hsla(170, 90%, 40%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 16% 24% at 8% 48%, hsla(160, 88%, 38%, 0.34) 0%, transparent 65%),
            radial-gradient(ellipse 22% 18% at 32% 52%, hsla(155, 92%, 42%, 0.36) 0%, transparent 70%),
            radial-gradient(ellipse 18% 22% at 58% 45%, hsla(165, 86%, 36%, 0.32) 0%, transparent 65%),
            radial-gradient(ellipse 20% 16% at 82% 55%, hsla(150, 88%, 40%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 24% 20% at 15% 78%, hsla(170, 90%, 38%, 0.32) 0%, transparent 70%),
            radial-gradient(ellipse 18% 24% at 38% 85%, hsla(160, 88%, 42%, 0.34) 0%, transparent 65%),
            radial-gradient(ellipse 22% 18% at 62% 80%, hsla(155, 86%, 36%, 0.30) 0%, transparent 70%),
            radial-gradient(ellipse 20% 22% at 85% 88%, hsla(165, 84%, 34%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 16% 18% at 50% 50%, hsla(158, 90%, 40%, 0.35) 0%, transparent 70%),
            radial-gradient(ellipse 18% 16% at 25% 60%, hsla(162, 88%, 38%, 0.33) 0%, transparent 65%);
          filter: blur(24px);
          animation: wave-2 var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Violet-purple wisps - 12 blobs */
        .latent-mesh {
          z-index: 3;
          background:
            radial-gradient(ellipse 20% 16% at 15% 18%, hsla(255, 80%, 52%, 0.28) 0%, transparent 65%),
            radial-gradient(ellipse 16% 22% at 40% 15%, hsla(270, 78%, 48%, 0.26) 0%, transparent 70%),
            radial-gradient(ellipse 18% 18% at 65% 22%, hsla(245, 82%, 50%, 0.24) 0%, transparent 65%),
            radial-gradient(ellipse 22% 20% at 88% 18%, hsla(260, 76%, 46%, 0.22) 0%, transparent 70%),
            radial-gradient(ellipse 18% 24% at 22% 52%, hsla(265, 80%, 50%, 0.26) 0%, transparent 65%),
            radial-gradient(ellipse 24% 18% at 48% 48%, hsla(275, 84%, 48%, 0.28) 0%, transparent 70%),
            radial-gradient(ellipse 20% 22% at 75% 55%, hsla(250, 78%, 46%, 0.24) 0%, transparent 65%),
            radial-gradient(ellipse 16% 20% at 12% 82%, hsla(268, 82%, 52%, 0.26) 0%, transparent 70%),
            radial-gradient(ellipse 22% 18% at 42% 88%, hsla(258, 80%, 48%, 0.24) 0%, transparent 65%),
            radial-gradient(ellipse 18% 24% at 72% 85%, hsla(272, 76%, 44%, 0.22) 0%, transparent 70%),
            radial-gradient(ellipse 20% 20% at 92% 78%, hsla(262, 74%, 42%, 0.20) 0%, transparent 65%),
            radial-gradient(ellipse 16% 16% at 55% 65%, hsla(266, 82%, 50%, 0.25) 0%, transparent 70%);
          filter: blur(30px);
          animation: figure8 var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula base */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 40% 35% at 25% 30%, hsla(220, 75%, 25%, 0.22) 0%, transparent 80%),
            radial-gradient(ellipse 35% 40% at 65% 40%, hsla(190, 70%, 28%, 0.20) 0%, transparent 85%),
            radial-gradient(ellipse 45% 35% at 45% 70%, hsla(250, 68%, 30%, 0.18) 0%, transparent 80%),
            radial-gradient(ellipse 35% 45% at 80% 75%, hsla(170, 65%, 26%, 0.16) 0%, transparent 85%),
            radial-gradient(ellipse 30% 30% at 15% 65%, hsla(210, 72%, 28%, 0.18) 0%, transparent 80%);
          filter: blur(45px);
          animation: drift-slow var(--speed-4) ease-in-out infinite;
        }

        /* Orbital path - figure-8 like with breathing scale */
        @keyframes orbit-1 {
          0% { transform: translate3d(0%, 0%, 0) scale(1); }
          25% { transform: translate3d(8%, -6%, 0) scale(1.04); }
          50% { transform: translate3d(0%, -10%, 0) scale(1); }
          75% { transform: translate3d(-8%, -6%, 0) scale(0.96); }
          100% { transform: translate3d(0%, 0%, 0) scale(1); }
        }

        /* Wave motion - horizontal sweep with vertical oscillation */
        @keyframes wave-2 {
          0% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
          20% { transform: translate3d(-6%, 4%, 0) rotate(3deg); }
          40% { transform: translate3d(-10%, 0%, 0) rotate(-2deg); }
          60% { transform: translate3d(-6%, -4%, 0) rotate(3deg); }
          80% { transform: translate3d(-3%, 2%, 0) rotate(-1deg); }
          100% { transform: translate3d(0%, 0%, 0) rotate(0deg); }
        }

        /* Figure-8 infinity pattern */
        @keyframes figure8 {
          0% { transform: translate3d(0%, 0%, 0) scale(1); }
          12.5% { transform: translate3d(6%, -4%, 0) scale(1.02); }
          25% { transform: translate3d(10%, 0%, 0) scale(1); }
          37.5% { transform: translate3d(6%, 4%, 0) scale(0.98); }
          50% { transform: translate3d(0%, 0%, 0) scale(1); }
          62.5% { transform: translate3d(-6%, -4%, 0) scale(1.02); }
          75% { transform: translate3d(-10%, 0%, 0) scale(1); }
          87.5% { transform: translate3d(-6%, 4%, 0) scale(0.98); }
          100% { transform: translate3d(0%, 0%, 0) scale(1); }
        }

        /* Slow drift for nebula base */
        @keyframes drift-slow {
          0% { transform: translate3d(0%, 0%, 0) scale(1); }
          33% { transform: translate3d(3%, -2%, 0) scale(1.03); }
          66% { transform: translate3d(-2%, 3%, 0) scale(0.97); }
          100% { transform: translate3d(0%, 0%, 0) scale(1); }
        }

        /* Luminous pulse overlay */
        .latent-lumen {
          position: absolute;
          inset: -30%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 60%, 60%, 0.18) 0%,
            hsla(185, 60%, 60%, 0.06) 40%,
            transparent 70%
          );
          filter: blur(35px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 500ms ease-out, transform 800ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.6;
          transform: scale(1.4);
        }

        /* Speed boost on pulse */
        .latent-pulse-active .latent-spectrum {
          animation-duration: calc(var(--speed-1) * var(--speed-fast));
        }
        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--speed-2) * var(--speed-fast));
        }
        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--speed-3) * var(--speed-fast));
        }
        .latent-pulse-active .latent-nebula {
          animation-duration: calc(var(--speed-4) * var(--speed-fast));
        }

        /* ========== RESPONSIVE: Small containers ========== */
        @container (max-height: 100px) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula {
            inset: -30%;
            width: 160%;
            height: 160%;
          }
          .latent-spectrum { filter: blur(14px); }
          .latent-spectrum-2 { filter: blur(16px); }
          .latent-mesh { filter: blur(20px); opacity: 0.7; }
          .latent-nebula { filter: blur(30px); opacity: 0.5; }
        }

        /* Mobile performance */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(16px); }
          .latent-spectrum-2 { filter: blur(18px); }
          .latent-mesh { filter: blur(22px); opacity: 0.65; }
          .latent-nebula { filter: blur(35px); opacity: 0.5; }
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
