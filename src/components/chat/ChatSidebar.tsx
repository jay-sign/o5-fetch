import { Clock, Plus, Trash2, PanelLeftClose, PanelLeft, Loader2, Pause, X, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, QueuedMessage, ConversationStatus } from '@/types/conversation';

interface ChatSidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewChat: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  generatingConversationId: string | null;
  messageQueue: QueuedMessage[];
  getConversationStatus: (id: string) => ConversationStatus;
  onPauseQueued?: (queueId: string) => void;
  onResumeQueued?: (queueId: string) => void;
  onCancelQueued?: (queueId: string) => void;
  onOpenSearch?: () => void;
  isMobile?: boolean;
}

export function ChatSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  isCollapsed,
  onToggleCollapse,
  generatingConversationId,
  messageQueue,
  getConversationStatus,
  onPauseQueued,
  onResumeQueued,
  onCancelQueued,
  onOpenSearch,
  isMobile = false,
}: ChatSidebarProps) {
  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  // Get status indicator for conversation
  const getStatusIndicator = (conversationId: string) => {
    const status = getConversationStatus(conversationId);
    
    if (status === 'generating') {
      return (
        <span className="flex items-center gap-1.5">
          <Loader2 className="w-2.5 h-2.5 animate-spin text-foreground/35" />
          {!isCollapsed && (
            <span className="text-[9px] text-foreground/30 uppercase tracking-wider font-medium">
              generating
            </span>
          )}
        </span>
      );
    }
    
    if (status === 'queued') {
      const queuedCount = messageQueue.filter(m => m.conversationId === conversationId && m.status === 'queued').length;
      return (
        <span className="text-[9px] text-foreground/25 uppercase tracking-wider font-medium">
          {queuedCount} queued
        </span>
      );
    }
    
    return null;
  };

  // Get queued messages for a conversation
  const getQueuedMessages = (conversationId: string) => {
    return messageQueue.filter(m => m.conversationId === conversationId);
  };

  return (
    <aside
      className={cn(
        "h-full border-r border-white/[0.06] flex flex-col transition-all duration-300 ease-out",
        "bg-[#0a0a0a] z-20 relative",
        isMobile ? "w-64" : isCollapsed ? "w-14" : "w-60"
      )}
    >
      {/* Header - compact on mobile */}
      <div className="h-12 sm:h-14 px-3 border-b border-white/[0.05] flex items-center justify-between bg-[#0a0a0a]">
        {!isCollapsed && (
          <span className="font-serif text-[14px] sm:text-base tracking-tight text-foreground/70">
            o5 <span className="text-foreground/40">Fetch</span>
          </span>
        )}
        <div className={cn(
          "flex items-center gap-1",
          isCollapsed && "mx-auto"
        )}>
          {/* Search button - icon only, hidden when collapsed */}
          {onOpenSearch && !isCollapsed && (
            <button
              onClick={onOpenSearch}
              className={cn(
                "p-1.5 rounded-md text-foreground/30 hover:text-foreground/60 hover:bg-white/[0.04] transition-colors"
              )}
              title="Search (⌘K)"
            >
              <Search className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md text-foreground/30 hover:text-foreground/60 hover:bg-white/[0.04] transition-colors"
          >
            {isCollapsed ? (
              <PanelLeft className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* New Chat Button - compact */}
      <div className="p-2 sm:p-2.5 bg-[#0a0a0a]">
        <button
          onClick={onNewChat}
          className={cn(
            "w-full flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg",
            "bg-white/[0.04] active:bg-white/[0.07]",
            "border border-white/[0.06] active:border-white/[0.1]",
            "text-foreground/60 active:text-foreground/80",
            "transition-all duration-200",
            isCollapsed && "justify-center px-2"
          )}
        >
          <Plus className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
          {!isCollapsed && <span className="text-[12px] sm:text-[13px] font-medium tracking-[-0.01em]">New</span>}
        </button>
      </div>

      {/* Conversations List - compact */}
      <div className="flex-1 overflow-y-auto px-2 sm:px-2.5 pb-4 bg-[#0a0a0a]">
        {!isCollapsed && conversations.length > 0 && (
          <div className="flex items-center gap-1.5 px-1.5 py-1.5 sm:py-2 mb-0.5">
            <Clock className="w-2.5 h-2.5 text-foreground/25" strokeWidth={2} />
            <span className="text-[8px] sm:text-[9px] text-foreground/25 uppercase tracking-[0.1em] font-medium">
              History
            </span>
          </div>
        )}

        <div className="space-y-0.5">
          {conversations.map((conversation) => {
            const isActive = conversation.id === activeConversationId;
            const status = getConversationStatus(conversation.id);
            const isGenerating = status === 'generating';
            const isQueued = status === 'queued';
            const queuedMessages = getQueuedMessages(conversation.id);
            
            return (
              <div key={conversation.id} className="space-y-0.5">
                <div
                  className={cn(
                    "group relative rounded-lg transition-all duration-200",
                    isActive ? "bg-white/[0.06]" : "active:bg-white/[0.03]",
                    isGenerating && "ring-1 ring-white/[0.08]",
                    isQueued && "ring-1 ring-amber-500/10"
                  )}
                >
                  <button
                    onClick={() => onSelectConversation(conversation.id)}
                    className={cn(
                      "w-full text-left px-2 py-2 sm:px-2.5 rounded-lg",
                      isCollapsed && "px-2 flex justify-center"
                    )}
                  >
                    {isCollapsed ? (
                      <div className={cn(
                        "w-1.5 h-1.5 rounded-full transition-colors",
                        isActive 
                          ? "bg-foreground/50" 
                          : isGenerating 
                            ? "bg-foreground/40 animate-pulse" 
                            : "bg-foreground/20"
                      )} />
                    ) : (
                      <>
                        <p className="text-[12px] sm:text-[13px] text-foreground/70 line-clamp-1 pr-5 tracking-[-0.01em]">
                          {conversation.title}
                        </p>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="text-[9px] sm:text-[10px] text-foreground/30 tabular-nums">
                            {formatTime(conversation.updatedAt)}
                          </span>
                          {getStatusIndicator(conversation.id)}
                        </div>
                      </>
                    )}
                  </button>

                  {!isCollapsed && !isGenerating && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conversation.id);
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md
                               opacity-0 group-hover:opacity-100
                               text-muted-foreground/30 hover:text-destructive/60
                               hover:bg-destructive/5 transition-all duration-200"
                    >
                      <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                {/* Show queued messages for this conversation */}
                {!isCollapsed && queuedMessages.length > 0 && (
                  <div className="pl-4 space-y-0.5">
                    {queuedMessages.map((qm) => (
                      <div 
                        key={qm.id}
                        className={cn(
                          "flex items-center gap-1.5 px-2 py-1 rounded text-[11px]",
                          qm.status === 'paused' 
                            ? "bg-muted/10 text-muted-foreground/35" 
                            : "bg-amber-500/5 text-amber-600/50"
                        )}
                      >
                        <span className="flex-1 truncate">{qm.content}</span>
                        <div className="flex items-center gap-0.5">
                          {qm.status === 'queued' && onPauseQueued && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onPauseQueued(qm.id);
                              }}
                              className="p-0.5 rounded hover:bg-muted/20 text-muted-foreground/40"
                              title="Pause"
                            >
                              <Pause className="w-2.5 h-2.5" />
                            </button>
                          )}
                          {qm.status === 'paused' && onResumeQueued && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onResumeQueued(qm.id);
                              }}
                              className="p-0.5 rounded hover:bg-muted/20 text-muted-foreground/40"
                              title="Resume"
                            >
                              <span className="text-[9px]">▶</span>
                            </button>
                          )}
                          {onCancelQueued && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onCancelQueued(qm.id);
                              }}
                              className="p-0.5 rounded hover:bg-destructive/10 text-muted-foreground/40 hover:text-destructive/50"
                              title="Cancel"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {conversations.length === 0 && !isCollapsed && (
          <div className="text-center py-10 px-3">
            <p className="text-[12px] text-muted-foreground/30 tracking-[-0.01em]">
              No conversations yet
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
