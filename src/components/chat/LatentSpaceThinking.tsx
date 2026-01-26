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
           LATENT SPACE - CONTINUOUS COSMIC FLOW
           
           Multiple color orbs floating independently,
           always overlapping, always blending, never stopping.
           Smooth sine-wave motion paths.
           ============================================ */
        
        .latent-space-container {
          --flow: 30s;
          --flow-fast: 10s;
          background: hsl(225 30% 5%);
          isolation: isolate;
        }

        .latent-canvas {
          position: absolute;
          inset: -50%;
          width: 200%;
          height: 200%;
          overflow: hidden;
          pointer-events: none;
          mix-blend-mode: screen;
        }

        /* ============================================
           COSMIC ORBS - Independent floating color masses
           Each moves on its own smooth path
           ============================================ */
        
        /* Orb 1: Deep Violet */
        .latent-spectrum {
          position: absolute;
          width: 70%;
          height: 70%;
          top: 15%;
          left: 10%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(270, 70%, 35%, 0.8) 0%,
            hsla(280, 65%, 30%, 0.5) 30%,
            hsla(290, 60%, 25%, 0.2) 60%,
            transparent 80%
          );
          filter: blur(60px);
          animation: orbit-1 var(--flow) linear infinite;
          will-change: transform;
        }

        /* Orb 2: Deep Teal */
        .latent-spectrum-2 {
          position: absolute;
          width: 65%;
          height: 65%;
          top: 25%;
          left: 30%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(185, 75%, 30%, 0.75) 0%,
            hsla(175, 70%, 28%, 0.45) 35%,
            hsla(165, 65%, 25%, 0.2) 60%,
            transparent 80%
          );
          filter: blur(55px);
          animation: orbit-2 calc(var(--flow) * 1.2) linear infinite;
          will-change: transform;
        }

        /* Orb 3: Deep Magenta */
        .latent-mesh {
          position: absolute;
          width: 60%;
          height: 60%;
          top: 20%;
          left: 25%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(320, 65%, 35%, 0.7) 0%,
            hsla(330, 60%, 30%, 0.4) 35%,
            hsla(340, 55%, 25%, 0.15) 60%,
            transparent 80%
          );
          filter: blur(50px);
          animation: orbit-3 calc(var(--flow) * 0.85) linear infinite;
          will-change: transform;
        }

        /* Orb 4: Deep Indigo-Blue */
        .latent-lumen {
          position: absolute;
          width: 75%;
          height: 75%;
          top: 10%;
          left: 15%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(230, 70%, 32%, 0.7) 0%,
            hsla(240, 65%, 28%, 0.4) 35%,
            hsla(250, 60%, 24%, 0.15) 60%,
            transparent 80%
          );
          filter: blur(65px);
          animation: orbit-4 calc(var(--flow) * 1.4) linear infinite;
          will-change: transform;
          opacity: 1;
          pointer-events: none;
        }

        /* Additional orbs via pseudo-elements */
        
        /* Orb 5: Deep Emerald */
        .latent-canvas::before {
          content: '';
          position: absolute;
          width: 55%;
          height: 55%;
          top: 30%;
          left: 20%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(155, 65%, 28%, 0.65) 0%,
            hsla(145, 60%, 25%, 0.35) 35%,
            hsla(135, 55%, 22%, 0.12) 60%,
            transparent 80%
          );
          filter: blur(45px);
          animation: orbit-5 calc(var(--flow) * 1.1) linear infinite;
          will-change: transform;
        }

        /* Orb 6: Deep Rose */
        .latent-canvas::after {
          content: '';
          position: absolute;
          width: 50%;
          height: 50%;
          top: 25%;
          left: 35%;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(350, 60%, 35%, 0.6) 0%,
            hsla(355, 55%, 30%, 0.3) 35%,
            hsla(0, 50%, 25%, 0.1) 60%,
            transparent 80%
          );
          filter: blur(50px);
          animation: orbit-6 calc(var(--flow) * 0.95) linear infinite;
          will-change: transform;
        }

        /* ============================================
           SMOOTH ORBITAL PATHS
           Continuous figure-8 and circular motions
           ============================================ */
        
        @keyframes orbit-1 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(40%, 20%); }
          50% { transform: translate(60%, 50%); }
          75% { transform: translate(30%, 70%); }
          100% { transform: translate(0%, 0%); }
        }

        @keyframes orbit-2 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(-35%, 40%); }
          50% { transform: translate(-20%, 60%); }
          75% { transform: translate(25%, 35%); }
          100% { transform: translate(0%, 0%); }
        }

        @keyframes orbit-3 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(50%, -30%); }
          50% { transform: translate(20%, 40%); }
          75% { transform: translate(-30%, 20%); }
          100% { transform: translate(0%, 0%); }
        }

        @keyframes orbit-4 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(-40%, -25%); }
          50% { transform: translate(30%, 35%); }
          75% { transform: translate(50%, -15%); }
          100% { transform: translate(0%, 0%); }
        }

        @keyframes orbit-5 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(45%, 50%); }
          50% { transform: translate(-25%, 30%); }
          75% { transform: translate(-50%, -20%); }
          100% { transform: translate(0%, 0%); }
        }

        @keyframes orbit-6 {
          0% { transform: translate(0%, 0%); }
          25% { transform: translate(-30%, 45%); }
          50% { transform: translate(40%, 25%); }
          75% { transform: translate(20%, -35%); }
          100% { transform: translate(0%, 0%); }
        }

        /* ============================================
           PULSE ACCELERATION
           All orbs speed up when pulse is active
           ============================================ */
        .latent-pulse-active .latent-spectrum { animation-duration: var(--flow-fast); }
        .latent-pulse-active .latent-spectrum-2 { animation-duration: calc(var(--flow-fast) * 1.2); }
        .latent-pulse-active .latent-mesh { animation-duration: calc(var(--flow-fast) * 0.85); }
        .latent-pulse-active .latent-lumen { animation-duration: calc(var(--flow-fast) * 1.4); }
        .latent-pulse-active .latent-canvas::before { animation-duration: calc(var(--flow-fast) * 1.1); }
        .latent-pulse-active .latent-canvas::after { animation-duration: calc(var(--flow-fast) * 0.95); }

        /* ============================================
           LUMINOUS WAVE - Pulse overlay effect
           ============================================ */
        .latent-space-container::after {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(
            circle at 50% 50%,
            hsla(200, 50%, 70%, 0.25) 0%,
            hsla(220, 40%, 60%, 0.1) 40%,
            transparent 70%
          );
          filter: blur(30px);
          opacity: 0;
          pointer-events: none;
          z-index: 5;
        }

        .latent-pulse-active .latent-space-container::after,
        .latent-pulse-active::after {
          animation: pulse-wave 1s ease-out forwards;
        }

        @keyframes pulse-wave {
          0% { opacity: 0; transform: scale(0.5); }
          30% { opacity: 1; }
          100% { opacity: 0; transform: scale(2); }
        }
      `}</style>
    </div>
  );
}
