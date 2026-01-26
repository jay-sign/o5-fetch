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
           LATENT SPACE - COSMIC AURORA TRAVERSAL
           
           Philosophy: Flow THROUGH an infinite cosmic space
           of deep, vibrant aurora colors. No rotation - 
           pure traversal through dimensions of color.
           ============================================ */
        
        .latent-space-container {
          --traverse-speed: 20s;
          --traverse-speed-fast: 6s;
          background: hsl(220 25% 6%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* ============================================
           LAYER 1: Deep Space Nebula
           Slow diagonal traverse through cosmic purples and blues
           ============================================ */
        .latent-spectrum {
          position: absolute;
          width: 400%;
          height: 400%;
          top: -150%;
          left: -150%;
          background: 
            radial-gradient(ellipse 80% 60% at 20% 30%, hsla(280, 75%, 35%, 0.6) 0%, transparent 50%),
            radial-gradient(ellipse 70% 80% at 70% 20%, hsla(220, 80%, 30%, 0.55) 0%, transparent 45%),
            radial-gradient(ellipse 90% 70% at 40% 70%, hsla(260, 70%, 28%, 0.5) 0%, transparent 55%),
            radial-gradient(ellipse 60% 90% at 80% 60%, hsla(200, 85%, 25%, 0.6) 0%, transparent 50%),
            radial-gradient(ellipse 75% 55% at 10% 80%, hsla(240, 65%, 32%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 85% 75% at 60% 10%, hsla(190, 75%, 28%, 0.5) 0%, transparent 50%);
          filter: blur(40px);
          animation: nebula-traverse var(--traverse-speed) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum {
          animation-duration: var(--traverse-speed-fast);
        }

        @keyframes nebula-traverse {
          0% { transform: translate(0%, 0%) scale(1); }
          25% { transform: translate(-30%, -20%) scale(1.1); }
          50% { transform: translate(-50%, -40%) scale(0.95); }
          75% { transform: translate(-20%, -60%) scale(1.05); }
          100% { transform: translate(0%, 0%) scale(1); }
        }

        /* ============================================
           LAYER 2: Aurora Borealis Flow
           Flowing teals, cyans, and emeralds
           ============================================ */
        .latent-spectrum-2 {
          position: absolute;
          width: 350%;
          height: 350%;
          top: -125%;
          left: -125%;
          background: 
            radial-gradient(ellipse 60% 80% at 30% 40%, hsla(175, 80%, 32%, 0.55) 0%, transparent 50%),
            radial-gradient(ellipse 75% 65% at 75% 30%, hsla(160, 75%, 28%, 0.5) 0%, transparent 45%),
            radial-gradient(ellipse 80% 90% at 50% 80%, hsla(185, 70%, 30%, 0.6) 0%, transparent 55%),
            radial-gradient(ellipse 70% 70% at 15% 60%, hsla(145, 65%, 25%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 65% 85% at 85% 70%, hsla(195, 80%, 28%, 0.55) 0%, transparent 45%),
            radial-gradient(ellipse 90% 60% at 45% 15%, hsla(170, 70%, 26%, 0.45) 0%, transparent 50%);
          filter: blur(50px);
          animation: aurora-traverse calc(var(--traverse-speed) * 1.3) ease-in-out infinite reverse;
          will-change: transform;
        }

        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.3);
        }

        @keyframes aurora-traverse {
          0% { transform: translate(0%, 0%) scale(1); }
          20% { transform: translate(25%, -15%) scale(1.08); }
          40% { transform: translate(45%, -35%) scale(0.92); }
          60% { transform: translate(35%, -55%) scale(1.12); }
          80% { transform: translate(15%, -30%) scale(0.98); }
          100% { transform: translate(0%, 0%) scale(1); }
        }

        /* ============================================
           LAYER 3: Cosmic Magenta & Rose Drift
           Deep pinks and magentas flowing through
           ============================================ */
        .latent-mesh {
          position: absolute;
          width: 380%;
          height: 380%;
          top: -140%;
          left: -140%;
          background: 
            radial-gradient(ellipse 70% 75% at 25% 35%, hsla(320, 70%, 32%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 85% 65% at 70% 25%, hsla(340, 65%, 28%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 75% 85% at 45% 75%, hsla(300, 60%, 30%, 0.55) 0%, transparent 50%),
            radial-gradient(ellipse 60% 70% at 85% 55%, hsla(330, 75%, 26%, 0.5) 0%, transparent 45%),
            radial-gradient(ellipse 80% 60% at 10% 70%, hsla(350, 55%, 32%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 65% 80% at 55% 20%, hsla(310, 65%, 28%, 0.5) 0%, transparent 55%);
          filter: blur(55px);
          animation: magenta-drift calc(var(--traverse-speed) * 0.9) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--traverse-speed-fast) * 0.9);
        }

        @keyframes magenta-drift {
          0% { transform: translate(0%, 0%) scale(1); }
          30% { transform: translate(-35%, 20%) scale(1.06); }
          50% { transform: translate(-55%, -10%) scale(0.94); }
          70% { transform: translate(-25%, -40%) scale(1.1); }
          100% { transform: translate(0%, 0%) scale(1); }
        }

        /* ============================================
           LAYER 4: Deep Ocean Indigo Layer
           Additional depth with indigos and deep blues
           ============================================ */
        .latent-canvas::before {
          content: '';
          position: absolute;
          width: 320%;
          height: 320%;
          top: -110%;
          left: -110%;
          background: 
            radial-gradient(ellipse 65% 70% at 35% 45%, hsla(235, 75%, 28%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 80% 60% at 65% 35%, hsla(250, 65%, 25%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 70% 80% at 50% 70%, hsla(225, 70%, 30%, 0.55) 0%, transparent 50%),
            radial-gradient(ellipse 55% 75% at 20% 55%, hsla(210, 80%, 26%, 0.5) 0%, transparent 45%),
            radial-gradient(ellipse 75% 65% at 80% 65%, hsla(245, 60%, 32%, 0.4) 0%, transparent 50%);
          filter: blur(45px);
          animation: indigo-flow calc(var(--traverse-speed) * 1.1) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-canvas::before {
          animation-duration: calc(var(--traverse-speed-fast) * 1.1);
        }

        @keyframes indigo-flow {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(20%, 30%) scale(1.05); }
          50% { transform: translate(40%, 10%) scale(0.96); }
          75% { transform: translate(15%, -25%) scale(1.08); }
          100% { transform: translate(0%, 0%); }
        }

        /* ============================================
           LAYER 5: Emerald Whisper
           Subtle greens weaving through
           ============================================ */
        .latent-canvas::after {
          content: '';
          position: absolute;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 75% 65% at 40% 50%, hsla(155, 70%, 25%, 0.4) 0%, transparent 45%),
            radial-gradient(ellipse 60% 75% at 70% 40%, hsla(140, 65%, 22%, 0.35) 0%, transparent 40%),
            radial-gradient(ellipse 80% 55% at 25% 65%, hsla(165, 60%, 28%, 0.45) 0%, transparent 50%),
            radial-gradient(ellipse 65% 80% at 75% 75%, hsla(130, 55%, 24%, 0.4) 0%, transparent 45%);
          filter: blur(60px);
          animation: emerald-weave calc(var(--traverse-speed) * 1.5) ease-in-out infinite reverse;
          will-change: transform;
        }

        .latent-pulse-active .latent-canvas::after {
          animation-duration: calc(var(--traverse-speed-fast) * 1.5);
        }

        @keyframes emerald-weave {
          0% { transform: translate(0%, 0%) scale(1); }
          20% { transform: translate(-20%, 25%) scale(1.04); }
          40% { transform: translate(-40%, 5%) scale(0.97); }
          60% { transform: translate(-30%, -20%) scale(1.06); }
          80% { transform: translate(-10%, -35%) scale(0.99); }
          100% { transform: translate(0%, 0%) scale(1); }
        }

        /* ============================================
           LUMINOUS PULSE - Accelerating Wave
           Propagates and temporarily speeds all layers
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
            hsla(200, 60%, 70%, 0.35) 0%,
            hsla(220, 50%, 60%, 0.2) 25%,
            hsla(180, 40%, 50%, 0.1) 50%,
            transparent 70%
          );
          filter: blur(40px);
          opacity: 0;
          pointer-events: none;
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
            opacity: 0.8;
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
