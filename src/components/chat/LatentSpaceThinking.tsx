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
 * 
 * A "luminous pulse" periodically propagates through, accelerating the flow
 * momentarily before returning to its meditative normal speed.
 * 
 * The animation is:
 * - CONTINUOUS: Never stops, always flowing
 * - SMOOTH: Seamless transitions, no jarring changes
 * - ORGANIC: Like ink in water, northern lights, or deep sea bioluminescence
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
      const timer = setTimeout(() => setPulseActive(false), 800);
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
    <div className="latent-space-container relative overflow-hidden rounded-2xl">
      {/* ========== LATENT SPACE GRADIENT BACKGROUND ========== */}
      <div 
        className={cn(
          "latent-gradient absolute inset-0 pointer-events-none",
          pulseActive && "latent-pulse"
        )}
        aria-hidden="true"
      >
        {/* Primary flowing gradient layer */}
        <div className="latent-layer latent-layer-1" />
        {/* Secondary counter-flow layer */}
        <div className="latent-layer latent-layer-2" />
        {/* Tertiary depth layer */}
        <div className="latent-layer latent-layer-3" />
        {/* Luminous pulse overlay */}
        <div className="latent-pulse-wave" />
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
           LATENT SPACE GRADIENT SYSTEM
           
           Philosophy: Continuous flow through color space
           The gradient IS the thinking - it never stops,
           only accelerates or decelerates.
           ============================================ */
        
        .latent-space-container {
          --flow-duration: 25s;
          --flow-duration-fast: 8s;
          --pulse-duration: 0.8s;
          
          /* Color stops in the latent space journey */
          --latent-1: rgba(20, 184, 166, 0.15);  /* Teal */
          --latent-2: rgba(34, 211, 238, 0.12);  /* Cyan */
          --latent-3: rgba(139, 92, 246, 0.10);  /* Violet */
          --latent-4: rgba(244, 114, 182, 0.08); /* Rose */
          --latent-5: rgba(251, 191, 36, 0.06);  /* Amber */
          --latent-6: rgba(52, 211, 153, 0.12);  /* Emerald */
        }

        .latent-gradient {
          background: hsl(0 0% 10%);
          transition: filter 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Pulse accelerates the entire gradient system */
        .latent-pulse .latent-layer-1 {
          animation-duration: var(--flow-duration-fast) !important;
        }
        .latent-pulse .latent-layer-2 {
          animation-duration: calc(var(--flow-duration-fast) * 1.2) !important;
        }
        .latent-pulse .latent-layer-3 {
          animation-duration: calc(var(--flow-duration-fast) * 0.8) !important;
        }
        .latent-pulse .latent-pulse-wave {
          opacity: 1;
          animation: latent-wave-propagate var(--pulse-duration) ease-out forwards;
        }

        /* ============================================
           LAYER 1: Primary Gradient Flow
           Teal → Cyan → Violet journey
           ============================================ */
        .latent-layer-1 {
          position: absolute;
          inset: -50%;
          background: 
            radial-gradient(ellipse 80% 60% at 20% 30%, var(--latent-1) 0%, transparent 70%),
            radial-gradient(ellipse 70% 50% at 80% 70%, var(--latent-2) 0%, transparent 60%),
            radial-gradient(ellipse 60% 80% at 50% 50%, var(--latent-3) 0%, transparent 50%);
          filter: blur(40px);
          animation: latent-flow-1 var(--flow-duration) ease-in-out infinite;
          will-change: transform, opacity;
        }

        @keyframes latent-flow-1 {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg) scale(1);
            opacity: 0.8;
          }
          25% {
            transform: translate(15%, 10%) rotate(5deg) scale(1.05);
            opacity: 0.9;
          }
          50% {
            transform: translate(5%, 20%) rotate(-3deg) scale(0.98);
            opacity: 0.85;
          }
          75% {
            transform: translate(-10%, 8%) rotate(2deg) scale(1.02);
            opacity: 0.88;
          }
        }

        /* ============================================
           LAYER 2: Secondary Counter-Flow
           Rose → Amber → back
           Moves opposite to layer 1 for depth
           ============================================ */
        .latent-layer-2 {
          position: absolute;
          inset: -40%;
          background: 
            radial-gradient(ellipse 90% 70% at 70% 20%, var(--latent-4) 0%, transparent 65%),
            radial-gradient(ellipse 60% 90% at 30% 80%, var(--latent-5) 0%, transparent 55%);
          filter: blur(50px);
          animation: latent-flow-2 calc(var(--flow-duration) * 1.3) ease-in-out infinite;
          animation-delay: -8s;
          will-change: transform, opacity;
        }

        @keyframes latent-flow-2 {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg) scale(1);
            opacity: 0.7;
          }
          33% {
            transform: translate(-12%, -8%) rotate(-4deg) scale(1.08);
            opacity: 0.8;
          }
          66% {
            transform: translate(8%, -15%) rotate(3deg) scale(0.95);
            opacity: 0.72;
          }
        }

        /* ============================================
           LAYER 3: Deep Ambient Glow
           Emerald core that breathes
           ============================================ */
        .latent-layer-3 {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 120%;
          height: 120%;
          transform: translate(-50%, -50%);
          background: radial-gradient(
            ellipse at center,
            var(--latent-6) 0%,
            transparent 60%
          );
          filter: blur(60px);
          animation: latent-breathe var(--flow-duration) ease-in-out infinite;
          animation-delay: -15s;
          will-change: transform, opacity;
        }

        @keyframes latent-breathe {
          0%, 100% {
            transform: translate(-50%, -50%) scale(0.9);
            opacity: 0.5;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.15);
            opacity: 0.7;
          }
        }

        /* ============================================
           LUMINOUS PULSE WAVE
           Propagates through the entire design,
           momentarily accelerating the flow
           ============================================ */
        .latent-pulse-wave {
          position: absolute;
          inset: -20%;
          background: radial-gradient(
            ellipse at center,
            rgba(255, 255, 255, 0.08) 0%,
            rgba(255, 255, 255, 0.03) 40%,
            transparent 70%
          );
          filter: blur(20px);
          opacity: 0;
          pointer-events: none;
        }

        @keyframes latent-wave-propagate {
          0% {
            transform: scale(0.5);
            opacity: 0;
          }
          30% {
            opacity: 1;
          }
          100% {
            transform: scale(2);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
