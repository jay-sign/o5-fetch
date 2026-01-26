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
           LATENT SPACE - INFINITE COSMIC FLOW
           
           Many color orbs in continuous sine-wave motion.
           Breathing pulse that fluctuates all colors.
           No cuts, no corners - pure fluid motion.
           ============================================ */
        
        .latent-space-container {
          --cycle: 60s;
          --cycle-fast: 20s;
          --pulse: 4s;
          --pulse-fast: 1.5s;
          background: hsl(230 35% 4%);
          isolation: isolate;
        }

        .latent-canvas {
          position: absolute;
          inset: -100%;
          width: 300%;
          height: 300%;
          overflow: hidden;
          pointer-events: none;
        }

        /* ============================================
           BREATHING PULSE - Fluctuates all colors
           ============================================ */
        .latent-canvas {
          animation: cosmic-breathe var(--pulse) ease-in-out infinite;
        }
        
        .latent-pulse-active .latent-canvas {
          animation: cosmic-breathe var(--pulse-fast) ease-in-out infinite;
        }

        @keyframes cosmic-breathe {
          0%, 100% { filter: brightness(1) saturate(1); }
          50% { filter: brightness(1.3) saturate(1.2); }
        }

        /* ============================================
           COLOR ORBS - Many overlapping gradients
           Each on unique smooth orbital path
           ============================================ */

        .latent-spectrum,
        .latent-spectrum-2,
        .latent-mesh,
        .latent-lumen {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          mix-blend-mode: screen;
          will-change: transform;
        }

        /* Orb 1: Violet */
        .latent-spectrum {
          width: 45%;
          height: 45%;
          top: 20%;
          left: 15%;
          background: radial-gradient(circle, hsla(270, 70%, 40%, 0.9) 0%, transparent 70%);
          animation: float-1 var(--cycle) ease-in-out infinite;
        }

        /* Orb 2: Teal */
        .latent-spectrum-2 {
          width: 50%;
          height: 50%;
          top: 30%;
          left: 35%;
          background: radial-gradient(circle, hsla(180, 75%, 35%, 0.85) 0%, transparent 70%);
          animation: float-2 calc(var(--cycle) * 0.8) ease-in-out infinite;
        }

        /* Orb 3: Magenta */
        .latent-mesh {
          width: 40%;
          height: 40%;
          top: 25%;
          left: 50%;
          background: radial-gradient(circle, hsla(320, 65%, 42%, 0.85) 0%, transparent 70%);
          animation: float-3 calc(var(--cycle) * 1.1) ease-in-out infinite;
        }

        /* Orb 4: Indigo */
        .latent-lumen {
          width: 55%;
          height: 55%;
          top: 15%;
          left: 25%;
          background: radial-gradient(circle, hsla(235, 70%, 38%, 0.8) 0%, transparent 70%);
          animation: float-4 calc(var(--cycle) * 0.9) ease-in-out infinite;
          opacity: 1;
          pointer-events: none;
        }

        /* Additional orbs via pseudo-elements on spectrum layers */
        
        .latent-spectrum::before,
        .latent-spectrum::after,
        .latent-spectrum-2::before,
        .latent-spectrum-2::after,
        .latent-mesh::before,
        .latent-mesh::after,
        .latent-lumen::before,
        .latent-lumen::after {
          content: '';
          position: absolute;
          border-radius: 50%;
          filter: blur(70px);
        }

        /* Orb 5: Emerald */
        .latent-spectrum::before {
          width: 90%;
          height: 90%;
          top: 80%;
          left: 120%;
          background: radial-gradient(circle, hsla(155, 65%, 35%, 0.8) 0%, transparent 70%);
          animation: float-5 calc(var(--cycle) * 1.2) ease-in-out infinite;
        }

        /* Orb 6: Rose */
        .latent-spectrum::after {
          width: 80%;
          height: 80%;
          top: -50%;
          left: 180%;
          background: radial-gradient(circle, hsla(350, 60%, 45%, 0.75) 0%, transparent 70%);
          animation: float-6 calc(var(--cycle) * 0.75) ease-in-out infinite;
        }

        /* Orb 7: Cyan */
        .latent-spectrum-2::before {
          width: 85%;
          height: 85%;
          top: 100%;
          left: -30%;
          background: radial-gradient(circle, hsla(195, 80%, 40%, 0.8) 0%, transparent 70%);
          animation: float-7 calc(var(--cycle) * 1.05) ease-in-out infinite;
        }

        /* Orb 8: Purple */
        .latent-spectrum-2::after {
          width: 75%;
          height: 75%;
          top: -80%;
          left: 80%;
          background: radial-gradient(circle, hsla(285, 60%, 45%, 0.75) 0%, transparent 70%);
          animation: float-8 calc(var(--cycle) * 0.85) ease-in-out infinite;
        }

        /* Orb 9: Ocean Blue */
        .latent-mesh::before {
          width: 95%;
          height: 95%;
          top: 60%;
          left: -100%;
          background: radial-gradient(circle, hsla(210, 75%, 38%, 0.8) 0%, transparent 70%);
          animation: float-9 calc(var(--cycle) * 1.15) ease-in-out infinite;
        }

        /* Orb 10: Coral */
        .latent-mesh::after {
          width: 70%;
          height: 70%;
          top: -60%;
          left: -50%;
          background: radial-gradient(circle, hsla(15, 65%, 50%, 0.7) 0%, transparent 70%);
          animation: float-10 calc(var(--cycle) * 0.95) ease-in-out infinite;
        }

        /* Orb 11: Deep Sea */
        .latent-lumen::before {
          width: 85%;
          height: 85%;
          top: 90%;
          left: 100%;
          background: radial-gradient(circle, hsla(200, 70%, 32%, 0.8) 0%, transparent 70%);
          animation: float-11 calc(var(--cycle) * 1.25) ease-in-out infinite;
        }

        /* Orb 12: Lavender */
        .latent-lumen::after {
          width: 80%;
          height: 80%;
          top: -40%;
          left: -80%;
          background: radial-gradient(circle, hsla(260, 55%, 50%, 0.7) 0%, transparent 70%);
          animation: float-12 calc(var(--cycle) * 0.7) ease-in-out infinite;
        }

        /* ============================================
           SMOOTH SINE-WAVE ORBITAL PATHS
           Many keyframes = no visible corners
           ============================================ */

        @keyframes float-1 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(15%, 8%); }
          20% { transform: translate(30%, 20%); }
          30% { transform: translate(40%, 35%); }
          40% { transform: translate(45%, 50%); }
          50% { transform: translate(40%, 60%); }
          60% { transform: translate(28%, 50%); }
          70% { transform: translate(15%, 35%); }
          80% { transform: translate(5%, 18%); }
          90% { transform: translate(-5%, 5%); }
        }

        @keyframes float-2 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-12%, 15%); }
          20% { transform: translate(-25%, 28%); }
          30% { transform: translate(-35%, 38%); }
          40% { transform: translate(-40%, 45%); }
          50% { transform: translate(-38%, 48%); }
          60% { transform: translate(-28%, 40%); }
          70% { transform: translate(-15%, 28%); }
          80% { transform: translate(-5%, 12%); }
          90% { transform: translate(5%, 3%); }
        }

        @keyframes float-3 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(18%, -10%); }
          20% { transform: translate(32%, -18%); }
          30% { transform: translate(40%, -22%); }
          40% { transform: translate(42%, -18%); }
          50% { transform: translate(35%, -8%); }
          60% { transform: translate(22%, 5%); }
          70% { transform: translate(8%, 12%); }
          80% { transform: translate(-5%, 10%); }
          90% { transform: translate(-8%, 4%); }
        }

        @keyframes float-4 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-8%, -15%); }
          20% { transform: translate(-18%, -28%); }
          30% { transform: translate(-25%, -35%); }
          40% { transform: translate(-28%, -38%); }
          50% { transform: translate(-25%, -32%); }
          60% { transform: translate(-15%, -20%); }
          70% { transform: translate(-5%, -8%); }
          80% { transform: translate(8%, 5%); }
          90% { transform: translate(5%, 2%); }
        }

        @keyframes float-5 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(12%, 18%); }
          20% { transform: translate(28%, 32%); }
          30% { transform: translate(42%, 40%); }
          40% { transform: translate(50%, 42%); }
          50% { transform: translate(48%, 35%); }
          60% { transform: translate(38%, 22%); }
          70% { transform: translate(22%, 10%); }
          80% { transform: translate(8%, -5%); }
          90% { transform: translate(-5%, -2%); }
        }

        @keyframes float-6 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-15%, 12%); }
          20% { transform: translate(-28%, 25%); }
          30% { transform: translate(-38%, 35%); }
          40% { transform: translate(-42%, 42%); }
          50% { transform: translate(-40%, 45%); }
          60% { transform: translate(-30%, 38%); }
          70% { transform: translate(-18%, 25%); }
          80% { transform: translate(-5%, 10%); }
          90% { transform: translate(5%, 2%); }
        }

        @keyframes float-7 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(20%, -8%); }
          20% { transform: translate(38%, -15%); }
          30% { transform: translate(48%, -18%); }
          40% { transform: translate(52%, -15%); }
          50% { transform: translate(48%, -5%); }
          60% { transform: translate(35%, 8%); }
          70% { transform: translate(20%, 15%); }
          80% { transform: translate(5%, 12%); }
          90% { transform: translate(-5%, 5%); }
        }

        @keyframes float-8 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-10%, -18%); }
          20% { transform: translate(-22%, -32%); }
          30% { transform: translate(-32%, -42%); }
          40% { transform: translate(-38%, -45%); }
          50% { transform: translate(-35%, -40%); }
          60% { transform: translate(-25%, -28%); }
          70% { transform: translate(-12%, -15%); }
          80% { transform: translate(2%, -5%); }
          90% { transform: translate(5%, 2%); }
        }

        @keyframes float-9 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(15%, 15%); }
          20% { transform: translate(32%, 28%); }
          30% { transform: translate(45%, 38%); }
          40% { transform: translate(52%, 42%); }
          50% { transform: translate(50%, 38%); }
          60% { transform: translate(40%, 28%); }
          70% { transform: translate(25%, 15%); }
          80% { transform: translate(10%, 5%); }
          90% { transform: translate(-2%, -2%); }
        }

        @keyframes float-10 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-18%, 10%); }
          20% { transform: translate(-32%, 22%); }
          30% { transform: translate(-42%, 32%); }
          40% { transform: translate(-45%, 38%); }
          50% { transform: translate(-42%, 40%); }
          60% { transform: translate(-32%, 32%); }
          70% { transform: translate(-18%, 20%); }
          80% { transform: translate(-5%, 8%); }
          90% { transform: translate(5%, 2%); }
        }

        @keyframes float-11 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(8%, -20%); }
          20% { transform: translate(18%, -38%); }
          30% { transform: translate(28%, -48%); }
          40% { transform: translate(35%, -52%); }
          50% { transform: translate(38%, -48%); }
          60% { transform: translate(32%, -35%); }
          70% { transform: translate(22%, -20%); }
          80% { transform: translate(10%, -8%); }
          90% { transform: translate(2%, 2%); }
        }

        @keyframes float-12 {
          0%, 100% { transform: translate(0%, 0%); }
          10% { transform: translate(-12%, -12%); }
          20% { transform: translate(-25%, -25%); }
          30% { transform: translate(-35%, -35%); }
          40% { transform: translate(-42%, -40%); }
          50% { transform: translate(-45%, -38%); }
          60% { transform: translate(-38%, -28%); }
          70% { transform: translate(-25%, -15%); }
          80% { transform: translate(-10%, -5%); }
          90% { transform: translate(2%, 2%); }
        }

        /* ============================================
           PULSE ACCELERATION
           ============================================ */
        .latent-pulse-active .latent-spectrum { animation-duration: calc(var(--cycle-fast)); }
        .latent-pulse-active .latent-spectrum-2 { animation-duration: calc(var(--cycle-fast) * 0.8); }
        .latent-pulse-active .latent-mesh { animation-duration: calc(var(--cycle-fast) * 1.1); }
        .latent-pulse-active .latent-lumen { animation-duration: calc(var(--cycle-fast) * 0.9); }
        
        .latent-pulse-active .latent-spectrum::before { animation-duration: calc(var(--cycle-fast) * 1.2); }
        .latent-pulse-active .latent-spectrum::after { animation-duration: calc(var(--cycle-fast) * 0.75); }
        .latent-pulse-active .latent-spectrum-2::before { animation-duration: calc(var(--cycle-fast) * 1.05); }
        .latent-pulse-active .latent-spectrum-2::after { animation-duration: calc(var(--cycle-fast) * 0.85); }
        .latent-pulse-active .latent-mesh::before { animation-duration: calc(var(--cycle-fast) * 1.15); }
        .latent-pulse-active .latent-mesh::after { animation-duration: calc(var(--cycle-fast) * 0.95); }
        .latent-pulse-active .latent-lumen::before { animation-duration: calc(var(--cycle-fast) * 1.25); }
        .latent-pulse-active .latent-lumen::after { animation-duration: calc(var(--cycle-fast) * 0.7); }
      `}</style>
    </div>
  );
}
