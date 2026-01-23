import { FileText, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Message, Artifact, Source, ImageSource } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { ThinkingDisplay } from './ThinkingDisplay';
import { LiveThinking } from './LiveThinking';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageActions } from './MessageActions';
import { BranchNavigator } from './BranchNavigator';
import { FollowUpSuggestions } from './FollowUpSuggestions';

interface AssistantBubbleProps {
  message: Message;
  onOpenArtifact: (artifact: Artifact) => void;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  onRetry?: () => void;
  onNavigateBranch?: (index: number) => void;
  onSelectFollowUp?: (prompt: string) => void;
}

const STAGE_LABELS: Record<string, string> = {
  thinking: 'Thinking',
  searching: 'Searching',
  writing: 'Writing',
  synthesizing: 'Synthesizing',
};

export function AssistantBubble({ message, onOpenArtifact, onOpenSources, onRetry, onNavigateBranch, onSelectFollowUp }: AssistantBubbleProps) {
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
        "relative w-full max-w-2xl rounded-2xl overflow-hidden",
        "transition-all duration-500 ease-out",
        isActive && "bg-card/15"
      )}>
        {/* Aurora gradient during active states */}
        <AuroraGradient state={gradientState} className="rounded-2xl" />

        <div className={cn(
          "relative z-10",
          isActive ? "p-5" : "p-0"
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
              <span className="text-[13px] font-medium text-foreground/50 tracking-wide">
                Responding...
              </span>
              <MarkdownRenderer content={content} variant="default" />
            </div>
          )}

          {/* ========== FAILED STATE ========== */}
          {isComplete && isFailed && (
            <div className="p-5">
              <div className={cn(
                "rounded-xl overflow-hidden",
                "bg-gradient-to-br from-red-500/[0.08] to-orange-500/[0.04]",
                "border border-red-500/15"
              )}>
                <div className="px-4 py-3 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <AlertCircle className="w-4 h-4 text-red-400/70" strokeWidth={1.5} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium text-foreground/70">
                      Generation interrupted
                    </p>
                    <p className="text-[13px] text-foreground/40 mt-0.5">
                      Stopped while {STAGE_LABELS[failedAt || 'thinking']?.toLowerCase() || 'processing'}
                    </p>
                  </div>
                </div>
                
                {/* Show partial content if any */}
                {(hasContent || thinking.length > 0) && (
                  <div className="border-t border-red-500/10 px-4 py-3">
                    <p className="text-[12px] text-foreground/30 uppercase tracking-wider mb-2">Partial output</p>
                    {thinking.length > 0 && (
                      <ThinkingDisplay 
                        thinking={thinking} 
                        sources={sources}
                        mode={mode}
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
                <div className="border-t border-red-500/10 px-4 py-3 flex items-center gap-2">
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
                        "flex items-center gap-2 px-3 py-2 rounded-lg ml-auto",
                        "text-[13px] font-medium",
                        "bg-red-500/10 text-red-400 hover:bg-red-500/20",
                        "transition-all duration-200"
                      )}
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Retry generation</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {isComplete && !isFailed && (
            <div className="p-5 space-y-5 group">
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
                <div className="max-w-none">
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
                <p className="text-foreground/60 text-[15px] leading-relaxed">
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
                          "w-full max-w-sm text-left rounded-xl overflow-hidden",
                          "bg-gradient-to-br from-card/60 to-card/40",
                          "border border-white/[0.06]",
                          "hover:from-card/70 hover:to-card/50 hover:border-white/[0.1]",
                          "transition-all duration-300 group",
                          "shadow-lg shadow-black/20"
                        )}
                      >
                        <div className="flex items-center gap-4 px-4 py-4">
                          <div className={cn(
                            "w-11 h-11 rounded-xl flex items-center justify-center",
                            isArtifactComplete 
                              ? "bg-gradient-to-br from-emerald-500/20 to-teal-500/15"
                              : "bg-gradient-to-br from-emerald-500/15 to-teal-500/10",
                            "border",
                            isArtifactComplete 
                              ? "border-emerald-500/20" 
                              : "border-emerald-500/10",
                            "group-hover:from-emerald-500/25 group-hover:to-teal-500/20",
                            "transition-all duration-300"
                          )}>
                            <FileText className={cn(
                              "w-5 h-5 strokeWidth={1.5}",
                              isArtifactComplete 
                                ? "text-emerald-400/80" 
                                : "text-emerald-400/70"
                            )} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] font-medium text-foreground/75 truncate tracking-[-0.01em]">
                              {artifact.name}
                            </p>
                            <p className={cn(
                              "text-[12px]",
                              isArtifactComplete 
                                ? "text-emerald-400/60" 
                                : "text-muted-foreground/45"
                            )}>
                              {isArtifactComplete ? 'Ready to view' : 'Generating...'}
                            </p>
                          </div>
                          <div className="text-muted-foreground/30 group-hover:text-emerald-400/60 transition-colors duration-300">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                            </svg>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              
              {/* Follow-up suggestions after completed research with artifacts */}
              {mode === 'research' && hasArtifacts && onSelectFollowUp && (
                <FollowUpSuggestions
                  researchTopic={artifacts[0]?.name || 'Research'}
                  researchContent={artifacts[0]?.content || content || ''}
                  onSelectPrompt={onSelectFollowUp}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
