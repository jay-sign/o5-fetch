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
        {/* Space 1: Warm spectrum (reds, oranges, yellows) */}
        <div className="latent-space-1" />
        {/* Space 2: Cool spectrum (cyans, blues, indigos) */}
        <div className="latent-space-2" />
        {/* Space 3: Vivid spectrum (magentas, purples, violets) */}
        <div className="latent-space-3" />
        {/* Space 4: Nature spectrum (greens, teals, emeralds) */}
        <div className="latent-space-4" />
        {/* Fusion layer - blends intersections */}
        <div className="latent-fusion" />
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
           LATENT SPACE - MULTI-DIMENSIONAL TRAVERSE
           
           Philosophy: 4 distinct gradient "spaces" that
           traverse through the viewport and fuse together.
           Each space moves in its own direction, creating
           complex interference patterns as they blend.
           ============================================ */
        
        .latent-space-container {
          --traverse-speed: 18s;
          --traverse-speed-fast: 5s;
          background: hsl(220 15% 6%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* ============================================
           SPACE 1: Warm Spectrum (Reds → Oranges → Yellows)
           Traverses: Left to Right, Top to Bottom
           ============================================ */
        .latent-space-1 {
          position: absolute;
          width: 400%;
          height: 400%;
          top: -150%;
          left: -150%;
          background: 
            linear-gradient(135deg, 
              hsla(0, 85%, 55%, 0.35) 0%,
              hsla(15, 90%, 52%, 0.32) 15%,
              hsla(30, 88%, 50%, 0.30) 30%,
              hsla(45, 85%, 55%, 0.28) 45%,
              hsla(60, 80%, 50%, 0.25) 60%,
              transparent 75%
            ),
            radial-gradient(ellipse 80% 60% at 30% 40%, hsla(10, 90%, 50%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 60% 80% at 70% 60%, hsla(40, 85%, 55%, 0.35) 0%, transparent 50%);
          filter: blur(60px);
          animation: traverse-warm var(--traverse-speed) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-space-1 {
          animation-duration: var(--traverse-speed-fast);
        }

        @keyframes traverse-warm {
          0% {
            transform: translate(-25%, -25%);
          }
          25% {
            transform: translate(25%, -10%);
          }
          50% {
            transform: translate(25%, 25%);
          }
          75% {
            transform: translate(-10%, 25%);
          }
          100% {
            transform: translate(-25%, -25%);
          }
        }

        /* ============================================
           SPACE 2: Cool Spectrum (Cyans → Blues → Indigos)
           Traverses: Right to Left, Bottom to Top
           ============================================ */
        .latent-space-2 {
          position: absolute;
          width: 400%;
          height: 400%;
          top: -150%;
          left: -150%;
          background: 
            linear-gradient(225deg,
              hsla(180, 80%, 45%, 0.32) 0%,
              hsla(195, 85%, 50%, 0.30) 15%,
              hsla(210, 90%, 55%, 0.32) 30%,
              hsla(225, 85%, 55%, 0.30) 45%,
              hsla(240, 80%, 60%, 0.28) 60%,
              transparent 75%
            ),
            radial-gradient(ellipse 70% 90% at 60% 30%, hsla(200, 85%, 55%, 0.38) 0%, transparent 50%),
            radial-gradient(ellipse 90% 70% at 40% 70%, hsla(230, 80%, 55%, 0.35) 0%, transparent 50%);
          filter: blur(65px);
          animation: traverse-cool calc(var(--traverse-speed) * 1.15) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-space-2 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.15);
        }

        @keyframes traverse-cool {
          0% {
            transform: translate(25%, 25%);
          }
          25% {
            transform: translate(-15%, 20%);
          }
          50% {
            transform: translate(-25%, -25%);
          }
          75% {
            transform: translate(20%, -15%);
          }
          100% {
            transform: translate(25%, 25%);
          }
        }

        /* ============================================
           SPACE 3: Vivid Spectrum (Magentas → Purples → Violets)
           Traverses: Diagonal sweep
           ============================================ */
        .latent-space-3 {
          position: absolute;
          width: 350%;
          height: 350%;
          top: -125%;
          left: -125%;
          background: 
            linear-gradient(315deg,
              hsla(280, 75%, 50%, 0.30) 0%,
              hsla(295, 80%, 55%, 0.28) 15%,
              hsla(310, 85%, 52%, 0.30) 30%,
              hsla(325, 80%, 50%, 0.28) 45%,
              hsla(340, 75%, 55%, 0.26) 60%,
              transparent 75%
            ),
            radial-gradient(ellipse 85% 65% at 25% 50%, hsla(290, 80%, 55%, 0.36) 0%, transparent 50%),
            radial-gradient(ellipse 65% 85% at 75% 50%, hsla(320, 75%, 52%, 0.32) 0%, transparent 50%);
          filter: blur(55px);
          animation: traverse-vivid calc(var(--traverse-speed) * 0.9) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-space-3 {
          animation-duration: calc(var(--traverse-speed-fast) * 0.9);
        }

        @keyframes traverse-vivid {
          0% {
            transform: translate(-20%, 20%);
          }
          33% {
            transform: translate(20%, -20%);
          }
          66% {
            transform: translate(15%, 15%);
          }
          100% {
            transform: translate(-20%, 20%);
          }
        }

        /* ============================================
           SPACE 4: Nature Spectrum (Greens → Teals → Emeralds)
           Traverses: Circular sweep pattern
           ============================================ */
        .latent-space-4 {
          position: absolute;
          width: 380%;
          height: 380%;
          top: -140%;
          left: -140%;
          background: 
            linear-gradient(45deg,
              hsla(120, 60%, 40%, 0.28) 0%,
              hsla(140, 65%, 42%, 0.26) 15%,
              hsla(160, 70%, 45%, 0.28) 30%,
              hsla(175, 75%, 42%, 0.26) 45%,
              hsla(185, 70%, 45%, 0.24) 60%,
              transparent 75%
            ),
            radial-gradient(ellipse 75% 75% at 50% 35%, hsla(150, 70%, 45%, 0.34) 0%, transparent 50%),
            radial-gradient(ellipse 70% 80% at 50% 65%, hsla(170, 65%, 42%, 0.30) 0%, transparent 50%);
          filter: blur(70px);
          animation: traverse-nature calc(var(--traverse-speed) * 1.3) linear infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-space-4 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.3);
        }

        @keyframes traverse-nature {
          0% {
            transform: translate(0%, -20%);
          }
          25% {
            transform: translate(20%, 0%);
          }
          50% {
            transform: translate(0%, 20%);
          }
          75% {
            transform: translate(-20%, 0%);
          }
          100% {
            transform: translate(0%, -20%);
          }
        }

        /* ============================================
           FUSION LAYER - Blends all spaces together
           Creates interference patterns at intersections
           ============================================ */
        .latent-fusion {
          position: absolute;
          inset: 0;
          background: 
            radial-gradient(ellipse 120% 80% at 50% 50%, 
              hsla(0, 0%, 100%, 0.03) 0%, 
              transparent 70%
            );
          mix-blend-mode: soft-light;
          filter: blur(20px);
        }

        /* ============================================
           LUMINOUS PULSE - Propagating acceleration wave
           ============================================ */
        .latent-lumen {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 150%;
          height: 150%;
          transform: translate(-50%, -50%) scale(0.2);
          background: radial-gradient(
            circle at center,
            hsla(0, 0%, 100%, 0.5) 0%,
            hsla(0, 0%, 100%, 0.25) 25%,
            hsla(0, 0%, 100%, 0.08) 50%,
            transparent 70%
          );
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-propagate 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes lumen-propagate {
          0% {
            transform: translate(-50%, -50%) scale(0.2);
            opacity: 0;
          }
          15% {
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(3);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
