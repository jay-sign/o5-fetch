import { FileText, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Message, Artifact, Source, ImageSource } from '@/types/conversation';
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

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-2xl">
        {/* ========== ACTIVE STATE: Thinking/Researching ========== */}
        {isActive && !hasContent && (
          <div className="py-4">
            <LiveThinking 
              thinking={thinking} 
              mode={mode} 
              sources={sources} 
              images={images}
              grounding={grounding}
              onOpenSources={onOpenSources}
            />
          </div>
        )}

        {/* ========== ACTIVE STATE: Streaming content ========== */}
        {isActive && hasContent && (
          <div className="py-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-foreground/40 animate-pulse" />
              <span className="text-[13px] text-muted-foreground">Responding</span>
            </div>
            <MarkdownRenderer content={content} variant="default" />
          </div>
        )}

        {/* ========== FAILED STATE ========== */}
        {isComplete && isFailed && (
          <div className="py-4">
            <div className="rounded-xl bg-destructive/[0.06] border border-destructive/20 overflow-hidden">
              <div className="px-4 py-3 flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4 text-destructive/70" strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-medium text-foreground/80">
                    Generation interrupted
                  </p>
                  <p className="text-[13px] text-muted-foreground mt-0.5">
                    Stopped while {STAGE_LABELS[failedAt || 'thinking']?.toLowerCase() || 'processing'}
                  </p>
                </div>
              </div>
              
              {/* Partial content */}
              {(hasContent || thinking.length > 0) && (
                <div className="border-t border-destructive/10 px-4 py-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2">Partial output</p>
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
              
              {/* Actions */}
              <div className="border-t border-destructive/10 px-4 py-3 flex items-center gap-2">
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
                      "flex items-center gap-2 px-3 py-1.5 rounded-lg ml-auto",
                      "text-[13px] font-medium",
                      "bg-destructive/10 text-destructive hover:bg-destructive/15",
                      "transition-colors duration-150"
                    )}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
        {isComplete && !isFailed && (
          <div className="py-4 space-y-4 group">
            {/* Expandable thinking */}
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
            
            {/* Main content */}
            {hasContent && (
              <div>
                <MarkdownRenderer content={content} variant="default" />
                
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
              <p className="text-muted-foreground text-[15px]">
                Research complete. {artifacts.length === 1 ? 'A detailed analysis is ready' : `${artifacts.length} artifacts are ready`} for you.
              </p>
            )}
            
            {/* Artifact cards */}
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
                        "bg-muted/30 hover:bg-muted/50",
                        "border border-border/50 hover:border-border",
                        "transition-colors duration-150 group/card"
                      )}
                    >
                      <div className="flex items-center gap-3 px-4 py-3">
                        <div className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center",
                          "bg-emerald-500/10 border border-emerald-500/20"
                        )}>
                          <FileText className="w-4 h-4 text-emerald-400/80" strokeWidth={1.5} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-medium text-foreground/80 truncate">
                            {artifact.name}
                          </p>
                          <p className={cn(
                            "text-[12px]",
                            isArtifactComplete ? "text-emerald-400/70" : "text-muted-foreground"
                          )}>
                            {isArtifactComplete ? 'Ready to view' : 'Generating...'}
                          </p>
                        </div>
                        <div className="text-muted-foreground group-hover/card:text-foreground/50 transition-colors">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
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
  );
}
