import { FileText, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Message, Artifact, Source, ImageSource } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { ThinkingDisplay } from './ThinkingDisplay';
import { LiveThinking } from './LiveThinking';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageActions } from './MessageActions';
import { BranchNavigator } from './BranchNavigator';

interface AssistantBubbleProps {
  message: Message;
  onOpenArtifact: (artifact: Artifact) => void;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  onRetry?: () => void;
  onNavigateBranch?: (index: number) => void;
}

const STAGE_LABELS: Record<string, string> = {
  thinking: 'Thinking',
  searching: 'Searching',
  writing: 'Writing',
  synthesizing: 'Synthesizing',
};

export function AssistantBubble({ message, onOpenArtifact, onOpenSources, onRetry, onNavigateBranch }: AssistantBubbleProps) {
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
        "transition-all duration-500 ease-out",
        isActive && "bg-card/20"
      )}>
        {/* Aurora gradient during active states */}
        <AuroraGradient state={gradientState} className="rounded-2xl" />

        <div className={cn(
          "relative z-10",
          isActive ? "p-5 sm:p-6" : "p-0"
        )}>
          {/* ========== ACTIVE STATE: Thinking/Researching ========== */}
          {isActive && !hasContent && (
            <LiveThinking 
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
            <div className="space-y-3">
              <span className="text-[13px] font-medium text-muted-foreground tracking-wide">
                Responding...
              </span>
              <MarkdownRenderer content={content} variant="default" />
            </div>
          )}

          {/* ========== FAILED STATE ========== */}
          {isComplete && isFailed && (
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
                
                {/* Show partial content if any */}
                {(hasContent || thinking.length > 0) && (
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

          {isComplete && !isFailed && (
            <div className="p-4 sm:p-5 md:p-6 space-y-4 sm:space-y-5">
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
          )}
        </div>
      </div>
    </div>
  );
}
