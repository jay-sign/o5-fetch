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
           LATENT SPACE - TRUE CONTINUOUS AURORA FLOW
           
           Fixes:
           - No “slideshow”: remove keyframe corners; only loop-safe background drift
           - No harsh brightness: keep luminance low; pulse is subtle + brief
           - Many colors at once: multi-stop repeating aurora bands + nebula blooms
           ============================================ */

        .latent-space-container {
          --flow-1: 26s;
          --flow-2: 34s;
          --flow-3: 46s;
          --flow-fast-mult: 0.38;
          background: hsl(230 35% 4%);
          isolation: isolate;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          /* keep it vibrant but never bright */
          filter: brightness(0.72) saturate(1.18);
          animation: latent-breathe 12s ease-in-out infinite;
        }

        .latent-pulse-active .latent-canvas {
          animation-duration: 3.2s;
          filter: brightness(0.78) saturate(1.25);
        }

        @keyframes latent-breathe {
          0%, 100% { filter: brightness(0.70) saturate(1.15); }
          50% { filter: brightness(0.74) saturate(1.22); }
        }

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh {
          position: absolute;
          inset: -45%;
          mix-blend-mode: screen;
          will-change: background-position;
          filter: blur(50px);
          opacity: 0.85;
        }

        /* Layer 1: Deep blue/teal/violet aurora bands */
        .latent-spectrum {
          background-image:
            repeating-linear-gradient(
              120deg,
              hsla(210, 85%, 34%, 0.16) 0%,
              hsla(195, 80%, 34%, 0.14) 10%,
              hsla(175, 78%, 30%, 0.14) 20%,
              hsla(155, 70%, 28%, 0.12) 30%,
              hsla(240, 78%, 32%, 0.14) 40%,
              hsla(265, 70%, 34%, 0.14) 50%,
              hsla(300, 65%, 34%, 0.12) 60%,
              hsla(220, 82%, 32%, 0.16) 70%
            ),
            radial-gradient(circle at 28% 40%, hsla(185, 85%, 36%, 0.16) 0%, transparent 55%),
            radial-gradient(circle at 72% 58%, hsla(275, 75%, 34%, 0.14) 0%, transparent 60%);
          background-size: 720px 720px, 960px 960px, 960px 960px;
          background-repeat: repeat;
          animation: aurora-drift-1 var(--flow-1) linear infinite;
        }

        /* Layer 2: Emerald/cyan/sapphire ribbons */
        .latent-spectrum-2 {
          opacity: 0.75;
          filter: blur(60px);
          background-image:
            repeating-linear-gradient(
              65deg,
              hsla(165, 75%, 28%, 0.14) 0%,
              hsla(155, 70%, 26%, 0.12) 12%,
              hsla(190, 85%, 34%, 0.14) 24%,
              hsla(205, 80%, 34%, 0.12) 36%,
              hsla(235, 75%, 32%, 0.14) 48%,
              hsla(255, 70%, 32%, 0.12) 60%,
              hsla(175, 78%, 30%, 0.14) 72%
            ),
            radial-gradient(circle at 55% 35%, hsla(200, 85%, 36%, 0.14) 0%, transparent 55%),
            radial-gradient(circle at 35% 70%, hsla(150, 70%, 30%, 0.12) 0%, transparent 60%);
          background-size: 840px 840px, 980px 980px, 980px 980px;
          background-repeat: repeat;
          animation: aurora-drift-2 var(--flow-2) linear infinite;
        }

        /* Layer 3: Nebula blooms (magenta/violet/indigo) */
        .latent-mesh {
          opacity: 0.65;
          filter: blur(70px);
          background-image:
            radial-gradient(circle at 25% 35%, hsla(300, 70%, 34%, 0.14) 0%, transparent 55%),
            radial-gradient(circle at 70% 30%, hsla(330, 60%, 34%, 0.12) 0%, transparent 60%),
            radial-gradient(circle at 50% 75%, hsla(260, 75%, 34%, 0.12) 0%, transparent 62%),
            radial-gradient(circle at 80% 65%, hsla(215, 82%, 34%, 0.12) 0%, transparent 58%);
          background-size: 920px 920px, 880px 880px, 960px 960px, 900px 900px;
          background-repeat: repeat;
          animation: aurora-drift-3 var(--flow-3) linear infinite;
        }

        /* Continuous, loop-safe drift: end positions are exact 1-tile offsets */
        @keyframes aurora-drift-1 {
          from { background-position: 0 0, 0 0, 0 0; }
          to { background-position: 720px -720px, 960px 960px, -960px 960px; }
        }

        @keyframes aurora-drift-2 {
          from { background-position: 0 0, 0 0, 0 0; }
          to { background-position: -840px 840px, 980px -980px, -980px -980px; }
        }

        @keyframes aurora-drift-3 {
          from { background-position: 0 0, 0 0, 0 0, 0 0; }
          to { background-position: 920px 920px, -880px 880px, 960px -960px, -900px -900px; }
        }

        /* Luminous pulse wave: brief bloom + speed-up */
        .latent-lumen {
          position: absolute;
          inset: -25%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(195, 70%, 70%, 0.12) 0%,
            hsla(220, 60%, 60%, 0.08) 35%,
            transparent 70%
          );
          filter: blur(55px);
          opacity: 0;
          mix-blend-mode: screen;
          pointer-events: none;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-wave 1.05s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes lumen-wave {
          0% { opacity: 0; transform: scale(0.65); }
          25% { opacity: 1; }
          100% { opacity: 0; transform: scale(2.2); }
        }

        /* Pulse also accelerates drift (smoothly, no jumps) */
        .latent-pulse-active .latent-spectrum {
          animation-duration: calc(var(--flow-1) * var(--flow-fast-mult));
        }
        .latent-pulse-active .latent-spectrum-2 {
          animation-duration: calc(var(--flow-2) * var(--flow-fast-mult));
        }
        .latent-pulse-active .latent-mesh {
          animation-duration: calc(var(--flow-3) * var(--flow-fast-mult));
        }

        @media (prefers-reduced-motion: reduce) {
          .latent-canvas,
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
