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
        {/* Field 1: Warm spectrum (reds → oranges → yellows → greens) */}
        <div className="latent-field-1" />
        {/* Field 2: Cool spectrum (cyans → blues → indigos) */}
        <div className="latent-field-2" />
        {/* Field 3: Magenta spectrum (violets → magentas → pinks) */}
        <div className="latent-field-3" />
        {/* Field 4: Accent spectrum (teals → emeralds → limes → gold) */}
        <div className="latent-field-4" />
        {/* Fusion layer for blending */}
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
           LATENT SPACE - MULTI-FIELD FUSION SYSTEM
           
           Philosophy: 4 independent gradient "fields" each
           containing full spectrum colors. They traverse
           through the space on different trajectories and
           fuse together in real-time through blending.
           
           No rotation - pure translation/traversal motion.
           ============================================ */
        
        .latent-space-container {
          --traverse-speed: 18s;
          --traverse-speed-fast: 5s;
          background: hsl(0 0% 6%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          /* Blend all layers together */
          isolation: isolate;
        }

        /* ============================================
           FIELD 1 - Warm spectrum, diagonal traverse
           Reds → Oranges → Yellows → Greens
           ============================================ */
        .latent-field-1 {
          position: absolute;
          width: 300%;
          height: 300%;
          top: -100%;
          left: -100%;
          background: 
            radial-gradient(ellipse 50% 40% at 20% 25%, hsla(0, 85%, 55%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 60% 50% at 45% 60%, hsla(30, 90%, 55%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 45% 55% at 75% 35%, hsla(55, 80%, 50%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 55% 45% at 30% 80%, hsla(90, 70%, 45%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 50% 60% at 85% 75%, hsla(120, 65%, 40%, 0.4) 0%, transparent 50%);
          filter: blur(40px);
          mix-blend-mode: screen;
          animation: field-traverse-1 var(--traverse-speed) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-field-1 {
          animation-duration: var(--traverse-speed-fast);
        }

        @keyframes field-traverse-1 {
          0%, 100% {
            transform: translate(0%, 0%);
          }
          25% {
            transform: translate(15%, 10%);
          }
          50% {
            transform: translate(25%, -5%);
          }
          75% {
            transform: translate(10%, -12%);
          }
        }

        /* ============================================
           FIELD 2 - Cool spectrum, horizontal traverse
           Cyans → Blues → Indigos
           ============================================ */
        .latent-field-2 {
          position: absolute;
          width: 280%;
          height: 280%;
          top: -90%;
          left: -90%;
          background: 
            radial-gradient(ellipse 55% 50% at 70% 30%, hsla(180, 85%, 50%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 50% 45% at 25% 55%, hsla(200, 90%, 55%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 60% 55% at 55% 80%, hsla(220, 80%, 55%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 45% 50% at 80% 60%, hsla(240, 75%, 55%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 55% 45% at 40% 25%, hsla(260, 70%, 50%, 0.4) 0%, transparent 50%);
          filter: blur(45px);
          mix-blend-mode: screen;
          animation: field-traverse-2 calc(var(--traverse-speed) * 1.3) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-field-2 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.3);
        }

        @keyframes field-traverse-2 {
          0%, 100% {
            transform: translate(0%, 0%);
          }
          20% {
            transform: translate(-20%, 8%);
          }
          40% {
            transform: translate(-12%, 18%);
          }
          60% {
            transform: translate(8%, 15%);
          }
          80% {
            transform: translate(15%, 5%);
          }
        }

        /* ============================================
           FIELD 3 - Magenta spectrum, vertical traverse
           Violets → Magentas → Pinks → Rose
           ============================================ */
        .latent-field-3 {
          position: absolute;
          width: 260%;
          height: 260%;
          top: -80%;
          left: -80%;
          background: 
            radial-gradient(ellipse 50% 55% at 35% 70%, hsla(280, 80%, 55%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 55% 50% at 65% 25%, hsla(300, 85%, 55%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 45% 60% at 20% 40%, hsla(320, 80%, 55%, 0.5) 0%, transparent 50%),
            radial-gradient(ellipse 60% 45% at 80% 55%, hsla(340, 85%, 55%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 50% 50% at 50% 85%, hsla(350, 75%, 55%, 0.4) 0%, transparent 50%);
          filter: blur(50px);
          mix-blend-mode: screen;
          animation: field-traverse-3 calc(var(--traverse-speed) * 0.9) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-field-3 {
          animation-duration: calc(var(--traverse-speed-fast) * 0.9);
        }

        @keyframes field-traverse-3 {
          0%, 100% {
            transform: translate(0%, 0%);
          }
          33% {
            transform: translate(8%, -20%);
          }
          66% {
            transform: translate(-10%, -15%);
          }
        }

        /* ============================================
           FIELD 4 - Accent spectrum, orbital traverse
           Teals → Emeralds → Limes → Gold accents
           ============================================ */
        .latent-field-4 {
          position: absolute;
          width: 240%;
          height: 240%;
          top: -70%;
          left: -70%;
          background: 
            radial-gradient(ellipse 45% 50% at 60% 40%, hsla(160, 75%, 45%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 55% 45% at 30% 65%, hsla(140, 80%, 40%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 50% 55% at 75% 75%, hsla(80, 75%, 50%, 0.45) 0%, transparent 45%),
            radial-gradient(ellipse 60% 50% at 45% 20%, hsla(45, 90%, 55%, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse 45% 45% at 85% 30%, hsla(25, 85%, 55%, 0.35) 0%, transparent 45%);
          filter: blur(35px);
          mix-blend-mode: screen;
          animation: field-traverse-4 calc(var(--traverse-speed) * 1.1) ease-in-out infinite;
          will-change: transform;
        }

        .latent-pulse-active .latent-field-4 {
          animation-duration: calc(var(--traverse-speed-fast) * 1.1);
        }

        @keyframes field-traverse-4 {
          0%, 100% {
            transform: translate(0%, 0%);
          }
          25% {
            transform: translate(-15%, -8%);
          }
          50% {
            transform: translate(-8%, 12%);
          }
          75% {
            transform: translate(12%, 8%);
          }
        }

        /* ============================================
           FUSION LAYER - Helps blend all fields
           Creates depth and smooths transitions
           ============================================ */
        .latent-fusion {
          position: absolute;
          inset: -20%;
          background: 
            radial-gradient(ellipse 80% 60% at 50% 50%, hsla(0, 0%, 100%, 0.08) 0%, transparent 60%),
            radial-gradient(ellipse 60% 80% at 30% 70%, hsla(0, 0%, 100%, 0.05) 0%, transparent 50%),
            radial-gradient(ellipse 70% 50% at 70% 30%, hsla(0, 0%, 100%, 0.06) 0%, transparent 55%);
          filter: blur(30px);
          mix-blend-mode: overlay;
          animation: fusion-breathe calc(var(--traverse-speed) * 0.6) ease-in-out infinite;
        }

        .latent-pulse-active .latent-fusion {
          animation-duration: calc(var(--traverse-speed-fast) * 0.6);
        }

        @keyframes fusion-breathe {
          0%, 100% {
            opacity: 0.7;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.05);
          }
        }

        /* ============================================
           LUMINOUS PULSE - Accelerating wave
           Propagates outward when triggered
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
          filter: blur(25px);
          opacity: 0;
          mix-blend-mode: overlay;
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
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.5);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
