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
           LATENT SPACE - COSMIC AURORA FUSION
           
           Philosophy: Multiple gradient "spaces" traverse
           independently and fuse in real-time. Each space
           has its own color palette and movement vector.
           Colors are vibrant but controlled for readability.
           ============================================ */
        
        .latent-space-container {
          --traverse-speed: 18s;
          --traverse-speed-fast: 6s;
          background: hsl(240 15% 6%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          /* Blend all spaces together */
          mix-blend-mode: normal;
        }

        /* ============================================
           SPACE 1 - Deep Cosmic (Violet → Indigo → Cyan)
           Traverses diagonally from top-left to bottom-right
           ============================================ */
        .latent-spectrum {
          position: absolute;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 80% 60% at 20% 30%, hsla(280, 65%, 35%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 70% 80% at 60% 70%, hsla(220, 70%, 40%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 90% 50% at 80% 20%, hsla(190, 75%, 38%, 0.4) 0%, transparent 55%),
            radial-gradient(ellipse 60% 90% at 30% 80%, hsla(260, 60%, 32%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 100% 70% at 50% 50%, hsla(200, 65%, 35%, 0.35) 0%, transparent 60%);
          filter: blur(40px);
          animation: space1-traverse var(--traverse-speed) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum {
          animation-duration: var(--traverse-speed-fast);
        }

        @keyframes space1-traverse {
          0%, 100% {
            transform: translate(0%, 0%);
          }
          25% {
            transform: translate(15%, 10%);
          }
          50% {
            transform: translate(25%, 20%);
          }
          75% {
            transform: translate(10%, 15%);
          }
        }

        /* ============================================
           SPACE 2 - Aurora Borealis (Emerald → Teal → Aqua)
           Traverses from bottom-right to top-left
           ============================================ */
        .latent-spectrum-2 {
          position: absolute;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 70% 90% at 70% 60%, hsla(160, 60%, 32%, 0.45) 0%, transparent 50%),
            radial-gradient(ellipse 90% 60% at 25% 40%, hsla(175, 65%, 35%, 0.4) 0%, transparent 45%),
            radial-gradient(ellipse 60% 80% at 80% 25%, hsla(185, 55%, 38%, 0.5) 0%, transparent 55%),
            radial-gradient(ellipse 80% 70% at 40% 75%, hsla(150, 50%, 30%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 75% 85% at 55% 45%, hsla(170, 60%, 33%, 0.35) 0%, transparent 55%);
          filter: blur(45px);
          animation: space2-traverse calc(var(--traverse-speed) * 1.3) ease-in-out infinite;
          animation-delay: -3s;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.3);
        }

        @keyframes space2-traverse {
          0%, 100% {
            transform: translate(20%, 15%);
          }
          25% {
            transform: translate(5%, 25%);
          }
          50% {
            transform: translate(-10%, 10%);
          }
          75% {
            transform: translate(10%, -5%);
          }
        }

        /* ============================================
           SPACE 3 - Nebula Warmth (Magenta → Rose → Coral)
           Traverses horizontally with vertical drift
           ============================================ */
        .latent-mesh {
          position: absolute;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 85% 55% at 35% 55%, hsla(320, 55%, 38%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 65% 75% at 75% 30%, hsla(340, 50%, 40%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 75% 65% at 20% 70%, hsla(350, 45%, 42%, 0.35) 0%, transparent 50%),
            radial-gradient(ellipse 55% 85% at 60% 80%, hsla(330, 50%, 35%, 0.4) 0%, transparent 55%),
            radial-gradient(ellipse 90% 50% at 45% 35%, hsla(310, 55%, 36%, 0.3) 0%, transparent 55%);
          filter: blur(50px);
          animation: space3-traverse calc(var(--traverse-speed) * 0.9) ease-in-out infinite;
          animation-delay: -7s;
          will-change: transform;
        }

        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--traverse-speed-fast) * 0.9);
        }

        @keyframes space3-traverse {
          0%, 100% {
            transform: translate(-5%, 10%);
          }
          25% {
            transform: translate(20%, 5%);
          }
          50% {
            transform: translate(30%, 15%);
          }
          75% {
            transform: translate(10%, 20%);
          }
        }

        /* ============================================
           SPACE 4 - Deep Space (Amber → Gold → Orange)
           Subtle warm accents traversing in waves
           ============================================ */
        .latent-space-container::before {
          content: '';
          position: absolute;
          inset: 0;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 60% 70% at 65% 45%, hsla(35, 60%, 38%, 0.3) 0%, transparent 45%),
            radial-gradient(ellipse 80% 50% at 30% 65%, hsla(45, 55%, 40%, 0.25) 0%, transparent 50%),
            radial-gradient(ellipse 50% 80% at 75% 75%, hsla(25, 50%, 35%, 0.35) 0%, transparent 50%),
            radial-gradient(ellipse 70% 60% at 40% 25%, hsla(40, 55%, 36%, 0.28) 0%, transparent 55%);
          filter: blur(55px);
          animation: space4-traverse calc(var(--traverse-speed) * 1.1) ease-in-out infinite;
          animation-delay: -11s;
          pointer-events: none;
          z-index: 0;
        }

        .latent-pulse-active::before {
          animation-duration: calc(var(--traverse-speed-fast) * 1.1) !important;
        }

        @keyframes space4-traverse {
          0%, 100% {
            transform: translate(15%, -5%);
          }
          25% {
            transform: translate(-5%, 15%);
          }
          50% {
            transform: translate(-15%, 25%);
          }
          75% {
            transform: translate(5%, 10%);
          }
        }

        /* ============================================
           LUMINOUS PULSE - The accelerating wave
           Propagates outward when triggered, briefly
           intensifying all color spaces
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
            hsla(200, 80%, 85%, 0.5) 0%,
            hsla(180, 70%, 70%, 0.3) 20%,
            hsla(280, 60%, 60%, 0.15) 40%,
            transparent 70%
          );
          filter: blur(25px);
          opacity: 0;
          pointer-events: none;
          mix-blend-mode: screen;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-propagate 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes lumen-propagate {
          0% {
            transform: translate(-50%, -50%) scale(0.2);
            opacity: 0;
          }
          15% {
            opacity: 0.9;
          }
          100% {
            transform: translate(-50%, -50%) scale(2);
            opacity: 0;
          }
        }

        /* Subtle vignette for depth */
        .latent-canvas::after {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse 70% 60% at 50% 50%,
            transparent 0%,
            hsla(240, 20%, 5%, 0.4) 100%
          );
          pointer-events: none;
        }
      `}</style>
    </div>
  );
}
