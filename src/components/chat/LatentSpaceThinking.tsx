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
 * Multiple complex gradient SPACES that fuse together in real-time.
 * Each space is a rich field of colors. We TRAVERSE through them,
 * not rotate. The fusion of spaces creates emergent color combinations.
 * 
 * 4 Gradient Spaces:
 * 1. Warm Space - Ember/solar journey (reds, oranges, golds)
 * 2. Cool Space - Ocean/sky depth (blues, cyans, teals)  
 * 3. Mystic Space - Ethereal realm (violets, magentas, pinks)
 * 4. Earth Space - Living growth (greens, emeralds, limes)
 * 
 * These spaces are fused via blend modes, creating complex
 * emergent gradients as we traverse through each independently.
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
      const timer = setTimeout(() => setPulseActive(false), 1500);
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
      {/* ========== FUSED GRADIENT SPACES ========== */}
      <div className="latent-canvas" aria-hidden="true">
        {/* Space 1: Warm - Ember/Solar */}
        <div className="gradient-space space-warm" />
        
        {/* Space 2: Cool - Ocean/Sky */}
        <div className="gradient-space space-cool" />
        
        {/* Space 3: Mystic - Ethereal */}
        <div className="gradient-space space-mystic" />
        
        {/* Space 4: Earth - Growth */}
        <div className="gradient-space space-earth" />
        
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

      {/* ========== LATENT SPACE FUSION STYLES ========== */}
      <style>{`
        /* ============================================
           LATENT SPACE FUSION SYSTEM
           
           4 gradient spaces, each traversing independently.
           They FUSE together via blend modes to create
           emergent, complex color combinations.
           
           No rotation - pure TRAVERSAL through each space.
           ============================================ */
        
        .latent-space-container {
          --traverse-normal: 20s;
          --traverse-fast: 6s;
          background: hsl(0 0% 6%);
        }

        .latent-canvas {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          background: hsl(0 0% 6%);
        }

        /* Base gradient space - massive for smooth traversal */
        .gradient-space {
          position: absolute;
          width: 400%;
          height: 400%;
          filter: blur(80px);
          opacity: 0.85;
          mix-blend-mode: screen;
          will-change: transform;
        }

        /* ============================================
           SPACE 1: WARM - Ember/Solar Journey
           Reds, Oranges, Golds, Ambers
           Traverses: Right to Left, slight upward
           ============================================ */
        .space-warm {
          top: -150%;
          left: -150%;
          background: 
            radial-gradient(ellipse 35% 40% at 15% 20%, hsla(0, 85%, 55%, 0.7) 0%, transparent 70%),
            radial-gradient(ellipse 40% 35% at 45% 35%, hsla(20, 90%, 50%, 0.6) 0%, transparent 65%),
            radial-gradient(ellipse 30% 45% at 75% 25%, hsla(35, 95%, 55%, 0.65) 0%, transparent 60%),
            radial-gradient(ellipse 45% 30% at 25% 65%, hsla(45, 85%, 50%, 0.55) 0%, transparent 70%),
            radial-gradient(ellipse 35% 50% at 85% 70%, hsla(15, 80%, 45%, 0.6) 0%, transparent 65%),
            radial-gradient(ellipse 50% 35% at 55% 80%, hsla(5, 90%, 50%, 0.5) 0%, transparent 60%),
            radial-gradient(ellipse 40% 40% at 35% 45%, hsla(25, 85%, 55%, 0.45) 0%, transparent 70%);
          animation: traverse-warm var(--traverse-normal) ease-in-out infinite alternate;
        }

        .latent-pulse-active .space-warm {
          animation-duration: var(--traverse-fast);
        }

        @keyframes traverse-warm {
          0% {
            transform: translate(0%, 0%) scale(1);
          }
          100% {
            transform: translate(60%, -30%) scale(1.1);
          }
        }

        /* ============================================
           SPACE 2: COOL - Ocean/Sky Depth
           Blues, Cyans, Teals, Azure
           Traverses: Left to Right, downward flow
           ============================================ */
        .space-cool {
          top: -150%;
          left: -150%;
          background: 
            radial-gradient(ellipse 40% 35% at 20% 30%, hsla(200, 90%, 50%, 0.65) 0%, transparent 65%),
            radial-gradient(ellipse 35% 45% at 60% 20%, hsla(185, 85%, 45%, 0.6) 0%, transparent 70%),
            radial-gradient(ellipse 45% 40% at 40% 55%, hsla(210, 80%, 55%, 0.55) 0%, transparent 60%),
            radial-gradient(ellipse 30% 50% at 80% 45%, hsla(195, 90%, 50%, 0.6) 0%, transparent 65%),
            radial-gradient(ellipse 50% 35% at 25% 75%, hsla(175, 85%, 40%, 0.5) 0%, transparent 70%),
            radial-gradient(ellipse 40% 45% at 70% 80%, hsla(220, 75%, 60%, 0.55) 0%, transparent 60%),
            radial-gradient(ellipse 35% 40% at 50% 40%, hsla(190, 80%, 48%, 0.45) 0%, transparent 65%);
          animation: traverse-cool var(--traverse-normal) ease-in-out infinite alternate;
          animation-delay: -5s;
        }

        .latent-pulse-active .space-cool {
          animation-duration: var(--traverse-fast);
        }

        @keyframes traverse-cool {
          0% {
            transform: translate(50%, -20%) scale(1.05);
          }
          100% {
            transform: translate(-20%, 40%) scale(0.95);
          }
        }

        /* ============================================
           SPACE 3: MYSTIC - Ethereal Realm
           Violets, Magentas, Pinks, Purples
           Traverses: Diagonal, top-right to bottom-left
           ============================================ */
        .space-mystic {
          top: -150%;
          left: -150%;
          background: 
            radial-gradient(ellipse 35% 45% at 25% 25%, hsla(280, 80%, 55%, 0.6) 0%, transparent 65%),
            radial-gradient(ellipse 45% 35% at 70% 35%, hsla(300, 85%, 50%, 0.55) 0%, transparent 70%),
            radial-gradient(ellipse 40% 40% at 45% 60%, hsla(320, 75%, 55%, 0.5) 0%, transparent 60%),
            radial-gradient(ellipse 50% 30% at 15% 70%, hsla(260, 90%, 60%, 0.55) 0%, transparent 65%),
            radial-gradient(ellipse 30% 50% at 85% 65%, hsla(290, 80%, 48%, 0.6) 0%, transparent 70%),
            radial-gradient(ellipse 45% 40% at 55% 25%, hsla(310, 70%, 52%, 0.45) 0%, transparent 60%),
            radial-gradient(ellipse 35% 35% at 35% 85%, hsla(270, 85%, 55%, 0.5) 0%, transparent 65%);
          animation: traverse-mystic var(--traverse-normal) ease-in-out infinite alternate;
          animation-delay: -10s;
        }

        .latent-pulse-active .space-mystic {
          animation-duration: var(--traverse-fast);
        }

        @keyframes traverse-mystic {
          0% {
            transform: translate(40%, -40%) scale(1);
          }
          100% {
            transform: translate(-30%, 50%) scale(1.08);
          }
        }

        /* ============================================
           SPACE 4: EARTH - Living Growth
           Greens, Emeralds, Limes, Teals
           Traverses: Bottom to Top, slight right drift
           ============================================ */
        .space-earth {
          top: -150%;
          left: -150%;
          background: 
            radial-gradient(ellipse 40% 40% at 30% 35%, hsla(140, 70%, 40%, 0.55) 0%, transparent 65%),
            radial-gradient(ellipse 35% 50% at 65% 25%, hsla(120, 75%, 35%, 0.5) 0%, transparent 70%),
            radial-gradient(ellipse 45% 35% at 50% 65%, hsla(160, 80%, 42%, 0.55) 0%, transparent 60%),
            radial-gradient(ellipse 30% 45% at 20% 75%, hsla(100, 70%, 45%, 0.5) 0%, transparent 65%),
            radial-gradient(ellipse 50% 40% at 80% 55%, hsla(150, 75%, 38%, 0.55) 0%, transparent 70%),
            radial-gradient(ellipse 40% 35% at 40% 20%, hsla(130, 65%, 42%, 0.45) 0%, transparent 60%),
            radial-gradient(ellipse 35% 45% at 75% 85%, hsla(170, 80%, 40%, 0.5) 0%, transparent 65%);
          animation: traverse-earth var(--traverse-normal) ease-in-out infinite alternate;
          animation-delay: -15s;
        }

        .latent-pulse-active .space-earth {
          animation-duration: var(--traverse-fast);
        }

        @keyframes traverse-earth {
          0% {
            transform: translate(-10%, 55%) scale(0.98);
          }
          100% {
            transform: translate(35%, -35%) scale(1.05);
          }
        }

        /* ============================================
           LUMINOUS PULSE - Accelerating Wave
           When triggered, all spaces speed up and
           a white wave propagates through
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
          mix-blend-mode: overlay;
          pointer-events: none;
        }

        .latent-pulse-active .latent-lumen {
          animation: lumen-propagate 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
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
