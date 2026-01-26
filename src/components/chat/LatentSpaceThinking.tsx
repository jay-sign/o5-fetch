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
           LATENT SPACE - ORGANIC AURORA FLOW
           
           Fixes:
           - No visible boundaries (massive overscan + soft edge gradients)
           - Unique organic patterns (irregular shapes, varied sizes)
           - Non-repeating feel (prime durations + staggered delays)
           - GPU-optimized transforms
           ============================================ */

        .latent-space-container {
          /* Prime-number durations ensure patterns rarely align */
          --dur-1: 23s;
          --dur-2: 31s;
          --dur-3: 37s;
          --dur-4: 43s;
          background: hsl(220 30% 4%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Soft edge fade - eliminates ALL boundaries */
        .latent-canvas::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 5;
          pointer-events: none;
          background: 
            linear-gradient(to right, hsl(220 30% 4%) 0%, transparent 8%, transparent 92%, hsl(220 30% 4%) 100%),
            linear-gradient(to bottom, hsl(220 30% 4%) 0%, transparent 10%, transparent 90%, hsl(220 30% 4%) 100%);
        }

        /* Dark center vignette */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 4;
          background: radial-gradient(
            ellipse 140% 100% at 50% 50%,
            transparent 0%,
            transparent 30%,
            hsla(220, 30%, 4%, 0.4) 60%,
            hsla(220, 30%, 4%, 0.85) 100%
          );
        }

        /* Shared layer styles */
        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-lumen {
          position: absolute;
          /* Massive overscan - shapes never reach edges */
          inset: -120%;
          width: 340%;
          height: 340%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
        }

        /* Layer 1: Deep ocean currents - asymmetric organic blobs */
        .latent-spectrum {
          z-index: 1;
          background:
            /* Large flowing aurora band */
            radial-gradient(ellipse 80% 25% at 15% 35%, hsla(195, 85%, 40%, 0.28) 0%, transparent 70%),
            /* Scattered teal nebula */
            radial-gradient(ellipse 35% 55% at 70% 25%, hsla(175, 80%, 38%, 0.24) 0%, transparent 65%),
            /* Deep indigo pocket */
            radial-gradient(ellipse 45% 30% at 55% 70%, hsla(235, 75%, 45%, 0.22) 0%, transparent 60%),
            /* Cyan wisp - elongated */
            radial-gradient(ellipse 20% 70% at 85% 55%, hsla(190, 90%, 42%, 0.20) 0%, transparent 55%),
            /* Cobalt undertone */
            radial-gradient(ellipse 60% 40% at 30% 80%, hsla(215, 80%, 38%, 0.18) 0%, transparent 65%);
          filter: blur(35px);
          opacity: 0.9;
          animation: organic-drift-1 var(--dur-1) ease-in-out infinite;
        }

        /* Layer 2: Emerald aurora waves - different rhythm */
        .latent-spectrum-2 {
          z-index: 1;
          background:
            /* Wide emerald sweep */
            radial-gradient(ellipse 70% 35% at 80% 40%, hsla(155, 75%, 35%, 0.24) 0%, transparent 65%),
            /* Violet accent */
            radial-gradient(ellipse 40% 50% at 25% 60%, hsla(260, 70%, 48%, 0.20) 0%, transparent 60%),
            /* Teal ribbon */
            radial-gradient(ellipse 25% 80% at 45% 20%, hsla(180, 85%, 36%, 0.22) 0%, transparent 55%),
            /* Deep blue anchor */
            radial-gradient(ellipse 55% 35% at 65% 85%, hsla(210, 80%, 40%, 0.18) 0%, transparent 60%),
            /* Cyan glow */
            radial-gradient(ellipse 30% 45% at 10% 30%, hsla(185, 80%, 44%, 0.16) 0%, transparent 55%);
          filter: blur(40px);
          opacity: 0.85;
          animation: organic-drift-2 var(--dur-2) ease-in-out infinite;
          animation-delay: -8s;
        }

        /* Layer 3: Cosmic violet undertones */
        .latent-mesh {
          z-index: 1;
          background:
            /* Soft violet cloud */
            radial-gradient(ellipse 50% 60% at 35% 45%, hsla(250, 65%, 50%, 0.18) 0%, transparent 60%),
            /* Jade accent */
            radial-gradient(ellipse 65% 30% at 75% 30%, hsla(165, 70%, 38%, 0.16) 0%, transparent 55%),
            /* Deep sapphire */
            radial-gradient(ellipse 40% 55% at 20% 75%, hsla(220, 85%, 42%, 0.15) 0%, transparent 55%),
            /* Aurora green wisp */
            radial-gradient(ellipse 30% 70% at 90% 65%, hsla(145, 75%, 35%, 0.14) 0%, transparent 50%);
          filter: blur(45px);
          opacity: 0.8;
          animation: organic-drift-3 var(--dur-3) ease-in-out infinite;
          animation-delay: -15s;
        }

        /* Luminous pulse layer */
        .latent-lumen {
          z-index: 3;
          background: radial-gradient(
            ellipse 60% 50% at 50% 50%,
            hsla(185, 60%, 55%, 0.12) 0%,
            hsla(200, 50%, 45%, 0.06) 40%,
            transparent 70%
          );
          filter: blur(50px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 800ms ease-out, transform 1200ms ease-out;
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.5;
          transform: scale(1.4) rotate(5deg);
        }

        /* Organic motion - figure-8 / lissajous-like paths */
        @keyframes organic-drift-1 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); 
          }
          25% { 
            transform: translate3d(-15%, -20%, 0) rotate(45deg) scale(1.05); 
          }
          50% { 
            transform: translate3d(-8%, -35%, 0) rotate(90deg) scale(0.95); 
          }
          75% { 
            transform: translate3d(-25%, -15%, 0) rotate(135deg) scale(1.02); 
          }
        }

        @keyframes organic-drift-2 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); 
          }
          20% { 
            transform: translate3d(18%, -12%, 0) rotate(-30deg) scale(1.03); 
          }
          45% { 
            transform: translate3d(10%, -28%, 0) rotate(-75deg) scale(0.97); 
          }
          70% { 
            transform: translate3d(22%, -8%, 0) rotate(-120deg) scale(1.04); 
          }
        }

        @keyframes organic-drift-3 {
          0%, 100% { 
            transform: translate3d(0%, 0%, 0) rotate(0deg) scale(1); 
          }
          30% { 
            transform: translate3d(-12%, 15%, 0) rotate(60deg) scale(1.06); 
          }
          60% { 
            transform: translate3d(-20%, 25%, 0) rotate(120deg) scale(0.94); 
          }
          85% { 
            transform: translate3d(-5%, 10%, 0) rotate(160deg) scale(1.01); 
          }
        }

        /* Mobile optimization */
        @media (max-width: 640px) {
          .latent-spectrum { filter: blur(28px); }
          .latent-spectrum-2 { filter: blur(32px); }
          .latent-mesh { filter: blur(36px); opacity: 0.6; }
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
