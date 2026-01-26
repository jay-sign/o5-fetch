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
           LATENT SPACE - INFINITE COSMIC AURORA (FINAL)
           
           Design principles:
           - Closed-loop keyframes (0% = 100%) for seamless flow
           - Prime-number durations for non-repeating patterns
           - GPU-accelerated transforms only
           - Responsive scaling with fluid sizing
           - Performance isolation with contain property
           ============================================ */

        .latent-space-container {
          --speed-1: 7s;
          --speed-2: 11s;
          --speed-3: 13s;
          --speed-4: 17s;
          background: hsl(230 20% 4%);
          isolation: isolate;
          contain: layout style paint;
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Dark vignette to hide edges and focus center */
        .latent-canvas::after {
          content: "";
          position: absolute;
          inset: -10%;
          pointer-events: none;
          z-index: 5;
          background:
            radial-gradient(ellipse 75% 65% at 50% 50%, transparent 0%, transparent 25%, hsla(230, 20%, 4%, 0.35) 45%, hsla(230, 20%, 4%, 0.8) 65%, hsl(230, 20%, 4%) 100%);
        }

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-nebula {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          will-change: transform;
          backface-visibility: hidden;
          transform: translateZ(0);
          transform-origin: center center;
        }

        /* Layer 1: Ocean currents - flowing waves */
        .latent-spectrum {
          z-index: 1;
          background:
            radial-gradient(ellipse 30% 22% at 20% 25%, hsla(195, 90%, 38%, 0.32) 0%, hsla(195, 90%, 38%, 0.08) 50%, transparent 80%),
            radial-gradient(ellipse 25% 30% at 70% 20%, hsla(175, 85%, 35%, 0.28) 0%, hsla(175, 85%, 35%, 0.06) 55%, transparent 85%),
            radial-gradient(ellipse 35% 18% at 45% 75%, hsla(160, 80%, 32%, 0.26) 0%, hsla(160, 80%, 32%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 22% 28% at 85% 60%, hsla(210, 88%, 42%, 0.24) 0%, hsla(210, 88%, 42%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 28% 24% at 15% 70%, hsla(185, 82%, 36%, 0.22) 0%, hsla(185, 82%, 36%, 0.03) 50%, transparent 80%);
          filter: blur(32px);
          animation: flow-wave var(--speed-1) ease-in-out infinite;
        }

        /* Layer 2: Aurora ribbons - serpentine movement */
        .latent-spectrum-2 {
          z-index: 2;
          background:
            radial-gradient(ellipse 26% 35% at 65% 30%, hsla(150, 88%, 35%, 0.28) 0%, hsla(150, 88%, 35%, 0.07) 50%, transparent 80%),
            radial-gradient(ellipse 32% 20% at 25% 65%, hsla(170, 85%, 38%, 0.25) 0%, hsla(170, 85%, 38%, 0.05) 55%, transparent 85%),
            radial-gradient(ellipse 20% 30% at 75% 70%, hsla(135, 80%, 30%, 0.23) 0%, hsla(135, 80%, 30%, 0.04) 50%, transparent 80%),
            radial-gradient(ellipse 28% 16% at 40% 35%, hsla(188, 82%, 40%, 0.21) 0%, hsla(188, 82%, 40%, 0.03) 55%, transparent 85%),
            radial-gradient(ellipse 18% 24% at 55% 85%, hsla(165, 78%, 33%, 0.19) 0%, hsla(165, 78%, 33%, 0.02) 50%, transparent 80%);
          filter: blur(38px);
          animation: flow-serpent var(--speed-2) ease-in-out infinite;
        }

        /* Layer 3: Violet wisps - breathing pulse */
        .latent-mesh {
          z-index: 3;
          background:
            radial-gradient(ellipse 28% 25% at 30% 35%, hsla(255, 75%, 48%, 0.20) 0%, hsla(255, 75%, 48%, 0.05) 50%, transparent 80%),
            radial-gradient(ellipse 22% 32% at 70% 65%, hsla(275, 80%, 45%, 0.18) 0%, hsla(275, 80%, 45%, 0.04) 55%, transparent 85%),
            radial-gradient(ellipse 26% 18% at 20% 60%, hsla(240, 78%, 45%, 0.16) 0%, hsla(240, 78%, 45%, 0.03) 50%, transparent 80%),
            radial-gradient(ellipse 18% 28% at 50% 20%, hsla(265, 72%, 42%, 0.14) 0%, hsla(265, 72%, 42%, 0.02) 55%, transparent 85%),
            radial-gradient(ellipse 24% 20% at 85% 45%, hsla(285, 70%, 40%, 0.12) 0%, hsla(285, 70%, 40%, 0.02) 50%, transparent 80%);
          filter: blur(42px);
          animation: flow-breathe var(--speed-3) ease-in-out infinite;
        }

        /* Layer 4: Deep nebula - slow diagonal drift */
        .latent-nebula {
          z-index: 0;
          background:
            radial-gradient(ellipse 40% 32% at 35% 45%, hsla(220, 70%, 28%, 0.18) 0%, hsla(220, 70%, 28%, 0.04) 55%, transparent 90%),
            radial-gradient(ellipse 32% 40% at 65% 55%, hsla(190, 65%, 30%, 0.15) 0%, hsla(190, 65%, 30%, 0.03) 60%, transparent 92%),
            radial-gradient(ellipse 36% 28% at 50% 25%, hsla(245, 60%, 32%, 0.13) 0%, hsla(245, 60%, 32%, 0.02) 55%, transparent 90%),
            radial-gradient(ellipse 28% 36% at 25% 75%, hsla(165, 58%, 28%, 0.11) 0%, hsla(165, 58%, 28%, 0.02) 60%, transparent 92%);
          filter: blur(55px);
          animation: flow-nebula var(--speed-4) ease-in-out infinite;
        }

        /* ========== CLOSED-LOOP KEYFRAMES ========== */
        
        /* Wave flow - horizontal undulation */
        @keyframes flow-wave {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          25% { transform: translate3d(-12%, 6%, 0) scale(1.03); }
          50% { transform: translate3d(-20%, -3%, 0) scale(0.98); }
          75% { transform: translate3d(-8%, -8%, 0) scale(1.02); }
        }

        /* Serpentine - S-curve with skew */
        @keyframes flow-serpent {
          0%, 100% { transform: translate3d(0, 0, 0) skew(0deg, 0deg); }
          20% { transform: translate3d(10%, -6%, 0) skew(2deg, -1deg); }
          40% { transform: translate3d(6%, 10%, 0) skew(-1deg, 3deg); }
          60% { transform: translate3d(-8%, 5%, 0) skew(3deg, -2deg); }
          80% { transform: translate3d(-4%, -10%, 0) skew(-2deg, 1deg); }
        }

        /* Breathing - scale pulse with drift */
        @keyframes flow-breathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          33% { transform: translate3d(-6%, 12%, 0) scale(1.06); }
          66% { transform: translate3d(8%, -8%, 0) scale(0.95); }
        }

        /* Nebula drift - slow diagonal wave */
        @keyframes flow-nebula {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
          50% { transform: translate3d(-10%, 6%, 0) scale(1.04) rotate(1.5deg); }
        }

        /* ========== LUMINOUS PULSE ========== */
        .latent-lumen {
          position: absolute;
          inset: -40%;
          z-index: 4;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 55%, 55%, 0.15) 0%,
            hsla(185, 55%, 55%, 0.05) 35%,
            transparent 65%
          );
          filter: blur(45px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 600ms ease-out, transform 900ms ease-out;
          transform: scale(1);
        }

        .latent-pulse-active .latent-lumen {
          opacity: 0.45;
          transform: scale(1.3);
        }

        /* ========== RESPONSIVE OPTIMIZATIONS ========== */
        
        /* Tablet */
        @media (max-width: 768px) {
          .latent-spectrum { filter: blur(28px); }
          .latent-spectrum-2 { filter: blur(32px); }
          .latent-mesh { filter: blur(36px); opacity: 0.85; }
          .latent-nebula { filter: blur(45px); opacity: 0.75; }
        }

        /* Mobile */
        @media (max-width: 640px) {
          .latent-space-container {
            --speed-1: 9s;
            --speed-2: 13s;
            --speed-3: 16s;
            --speed-4: 20s;
          }
          .latent-spectrum { filter: blur(22px); }
          .latent-spectrum-2 { filter: blur(26px); }
          .latent-mesh { filter: blur(30px); opacity: 0.7; }
          .latent-nebula { filter: blur(38px); opacity: 0.6; }
          .latent-lumen { filter: blur(35px); }
        }

        /* Small mobile */
        @media (max-width: 400px) {
          .latent-mesh { opacity: 0.5; }
          .latent-nebula { opacity: 0.4; }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          .latent-spectrum,
          .latent-spectrum-2,
          .latent-mesh,
          .latent-nebula,
          .latent-lumen {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
}
