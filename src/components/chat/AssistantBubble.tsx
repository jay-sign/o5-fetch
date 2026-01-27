import { FileText, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Message, Artifact, Source, ImageSource } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { ThinkingDisplay } from './ThinkingDisplay';
import { LatentSpaceThinking } from './LatentSpaceThinking';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageActions } from './MessageActions';
import { BranchNavigator } from './BranchNavigator';

interface AssistantBubbleProps {
  message: Message;
  onOpenArtifact: (artifact: Artifact) => void;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  onRetry?: () => void;
  onContinue?: () => void;
  onNavigateBranch?: (index: number) => void;
}

const STAGE_LABELS: Record<string, string> = {
  thinking: 'Thinking',
  searching: 'Searching',
  writing: 'Writing',
  synthesizing: 'Synthesizing',
};

export function AssistantBubble({ message, onOpenArtifact, onOpenSources, onRetry, onContinue, onNavigateBranch }: AssistantBubbleProps) {
  const { 
    mode = 'chat', 
    thinking = [], 
    sources = [], 
    images = [],
    artifacts = [], 
    content, 
    isStreaming, 
    isComplete,
    isFailed,
    failedAt,
    grounding,
    siblingIds,
    siblingIndex,
  } = message;
  
  const hasArtifacts = artifacts.length > 0;
  const hasContent = content && content.length > 0;
  const isActive = !isComplete;
  
  // "Failed" can mean either: (a) hard failure (no usable output), or (b) interrupted with partial output.
  // We render (b) with the normal completed UI + a small notice, to avoid the big red error shell
  // when the user can still read the response.
  // 
  // EXPANDED PARTIAL OUTPUT DETECTION:
  // - hasContent: Response text was streamed
  // - hasArtifacts: Research artifact was created
  // - hasMeaningfulThinking: Actual thought content (not just topic headers)
  // - hasSources: Sources were discovered during research
  // - hasGrounding: Grounding/citation data was received
  const hasMeaningfulThinking = (thinking || []).some(t => t.content && t.content.trim().length > 0);
  const hasSources = sources.length > 0 || images.length > 0;
  const hasGrounding = !!(grounding?.groundingChunks?.length || grounding?.groundingSupports?.length);
  const hasPartialOutput = hasContent || hasArtifacts || hasMeaningfulThinking || hasSources || hasGrounding;
  
  const isSoftFailedComplete = !!isComplete && !!isFailed && hasPartialOutput;
  const isHardFailedComplete = !!isComplete && !!isFailed && !hasPartialOutput;
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;
  
  // Determine gradient state
  const hasStreamingArtifact = artifacts.some(a => a.isStreaming);
  const isSynthesizing = isStreaming && hasStreamingArtifact;
  const isWritingContent = isActive && hasContent && isStreaming;
  const isThinking = isActive && !isSynthesizing && !hasContent;
  
  const gradientState = isFailed 
    ? 'idle'
    : isSynthesizing 
    ? 'synthesizing' 
    : isWritingContent 
    ? 'writing' 
    : isThinking 
    ? 'thinking' 
    : 'idle';

  return (
    <div className="flex justify-start animate-ink-in">
      <div className={cn(
        "relative w-full rounded-2xl overflow-hidden",
        "transition-all duration-500 ease-out"
      )}>
        {/* ========== ACTIVE STATE: Thinking/Researching with Latent Space ========== */}
        {isActive && !hasContent && (
          <LatentSpaceThinking 
            thinking={thinking} 
            mode={mode} 
            sources={sources} 
            images={images}
            grounding={grounding}
            onOpenSources={onOpenSources}
          />
        )}

        {/* ========== ACTIVE STATE: Streaming content ========== */}
        {isActive && hasContent && (
          <div className="relative">
            <AuroraGradient state={gradientState} className="rounded-2xl" />
            <div className="relative z-10 p-5 sm:p-6 space-y-3">
              <span className="text-[13px] font-medium text-muted-foreground tracking-wide">
                Responding...
              </span>
              <MarkdownRenderer content={content} variant="default" />
            </div>
          </div>
        )}

        {/* ========== FAILED STATE (hard failure: no usable output) ========== */}
        {isHardFailedComplete && (
          <div className="p-3 sm:p-5">
            <div className={cn(
              "rounded-xl overflow-hidden",
              "bg-destructive/[0.06]"
            )}>
              <div className="px-3 sm:px-4 py-2.5 sm:py-3 flex items-start gap-2.5 sm:gap-3">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-destructive/70" strokeWidth={2.25} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] sm:text-[14px] font-medium text-foreground">
                    Generation interrupted
                  </p>
                  <p className="text-[12px] sm:text-[13px] text-muted-foreground mt-0.5">
                    Stopped while {STAGE_LABELS[failedAt || 'thinking']?.toLowerCase() || 'processing'}
                  </p>
                </div>
              </div>
              
              {/* Show any partial content we have */}
              {(hasContent || thinking.length > 0 || hasSources) && (
                <div className="border-t border-destructive/10 px-3 sm:px-4 py-2.5 sm:py-3">
                  <p className="text-[11px] sm:text-[12px] text-muted-foreground uppercase tracking-wider mb-2">Partial output</p>
                  {thinking.length > 0 && (
                    <ThinkingDisplay 
                      thinking={thinking} 
                      sources={sources}
                      images={images}
                      mode={mode}
                      grounding={grounding}
                      onOpenSources={onOpenSources}
                      variant="error"
                    />
                  )}
                  {hasContent && (
                    <div className="mt-2">
                      <MarkdownRenderer content={content} variant="compact" />
                    </div>
                  )}
                </div>
              )}
              
              {/* Retry button for failed generations */}
              <div className="border-t border-destructive/10 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 flex-wrap">
                {/* Branch navigator for failed messages */}
                {hasBranches && onNavigateBranch && (
                  <BranchNavigator
                    currentIndex={currentIndex}
                    totalBranches={totalBranches}
                    onNavigate={onNavigateBranch}
                  />
                )}
                
                {/* Continue button for partial output */}
                {hasPartialOutput && onContinue && (
                  <button
                    onClick={onContinue}
                    className={cn(
                      "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg touch-manipulation",
                      "text-[12px] sm:text-[13px] font-medium",
                      "bg-accent/50 text-accent-foreground hover:bg-accent/70 active:bg-accent/70",
                      "transition-all duration-200"
                    )}
                  >
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                    <span>Continue</span>
                  </button>
                )}
                
                {onRetry && (
                  <button
                    onClick={onRetry}
                    className={cn(
                      "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg ml-auto touch-manipulation",
                      "text-[12px] sm:text-[13px] font-medium",
                      "bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/15",
                      "transition-all duration-200"
                    )}
                  >
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========== COMPLETE STATE ========== */}
        {(isComplete && !isFailed) || isSoftFailedComplete ? (
          <div className="p-4 sm:p-5 md:p-6 space-y-4 sm:space-y-5">
            {/* Soft-fail notice (small + non-destructive) */}
            {isSoftFailedComplete && (
              <div className={cn(
                "rounded-xl border border-border/40",
                "bg-surface-1",
                "px-3 py-2 sm:px-4 sm:py-2.5",
                "flex items-start gap-2"
              )}>
                <AlertCircle className="w-4 h-4 mt-0.5 text-muted-foreground" strokeWidth={2.25} />
                <div className="min-w-0">
                  <p className="text-[12px] sm:text-[13px] font-medium text-foreground/90">
                    Generation interrupted
                  </p>
                  <p
                    className="text-[11px] sm:text-[12px] text-muted-foreground truncate"
                    title={message.errorMessage || undefined}
                  >
                    Showing partial output{failedAt ? ` • interrupted while ${STAGE_LABELS[failedAt]?.toLowerCase() || failedAt}` : ''}
                  </p>
                </div>
              </div>
            )}

            {/* Expandable thinking with integrated sources preview */}
            {thinking.length > 0 && (
              <ThinkingDisplay 
                thinking={thinking} 
                sources={sources}
                images={images}
                mode={mode}
                grounding={grounding}
                onOpenSources={onOpenSources}
              />
            )}
            
            {/* Main content - markdown rendered */}
            {hasContent && (
              <div className="max-w-none min-w-0">
                <MarkdownRenderer content={content} variant="default" />
                
                {/* Message actions - always visible */}
                <MessageActions 
                  content={content} 
                  onRetry={onRetry}
                  showRetry={!!onRetry}
                  branchNavigator={hasBranches && onNavigateBranch ? (
                    <BranchNavigator
                      currentIndex={currentIndex}
                      totalBranches={totalBranches}
                      onNavigate={onNavigateBranch}
                    />
                  ) : undefined}
                />
              </div>
            )}

            {/* Research summary */}
            {mode === 'research' && hasArtifacts && !hasContent && (
              <p className="text-secondary-foreground text-[14px] sm:text-[15px] leading-relaxed">
                Research complete. {artifacts.length === 1 ? 'A detailed analysis is ready' : `${artifacts.length} artifacts are ready`} for you.
              </p>
            )}
            
            {/* Artifact cards - show completion state correctly */}
            {hasArtifacts && (
              <div className="space-y-2">
                {artifacts.map((artifact) => {
                  const isArtifactComplete = !artifact.isStreaming;
                  return (
                    <button
                      key={artifact.id}
                      onClick={() => onOpenArtifact(artifact)}
                      className={cn(
                        "w-full max-w-[260px] sm:max-w-[280px] text-left rounded-xl overflow-hidden touch-manipulation",
                        "bg-surface-1 hover:bg-surface-hover active:bg-surface-hover",
                        "transition-all duration-200 group/artifact"
                      )}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2.5 sm:py-3">
                        <div className={cn(
                          "w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0",
                          "bg-accent/50",
                          "transition-colors duration-200"
                        )}>
                          <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent-foreground/70" strokeWidth={2.25} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] sm:text-sm font-medium text-foreground truncate">
                            {artifact.name}
                          </p>
                          <p className="text-[11px] sm:text-xs text-muted-foreground">
                            {isArtifactComplete ? 'View report' : 'Generating...'}
                          </p>
                        </div>
                        <div className="text-muted-foreground group-hover/artifact:text-secondary-foreground transition-colors duration-200 flex-shrink-0">
                          <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                          </svg>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
