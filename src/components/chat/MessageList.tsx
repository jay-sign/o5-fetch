import { memo, useRef, useEffect, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import type { Message, Artifact, Source, ImageSource } from '@/types/conversation';
import { UserBubble } from './UserBubble';
import { AssistantBubble } from './AssistantBubble';

interface MessageListProps {
  messages: Message[];
  onOpenArtifact: (artifact: Artifact) => void;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  onRetry?: (messageId: string) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onNavigateBranch?: (messageId: string, branchIndex: number) => void;
  onSelectFollowUp?: (prompt: string) => void;
}

// Memoized message component to prevent re-renders
const MemoizedMessage = memo(function MemoizedMessage({
  message,
  onOpenArtifact,
  onOpenSources,
  onRetry,
  onEdit,
  onNavigateBranch,
  onSelectFollowUp,
}: {
  message: Message;
  onOpenArtifact: (artifact: Artifact) => void;
  onOpenSources?: (sources: Source[], images: ImageSource[], isLive?: boolean) => void;
  onRetry?: () => void;
  onEdit?: (newContent: string) => void;
  onNavigateBranch?: (index: number) => void;
  onSelectFollowUp?: (prompt: string) => void;
}) {
  if (message.role === 'user') {
    return (
      <UserBubble 
        message={message} 
        onEdit={onEdit}
        onNavigateBranch={onNavigateBranch}
      />
    );
  }
  return (
    <AssistantBubble 
      message={message} 
      onOpenArtifact={onOpenArtifact}
      onOpenSources={onOpenSources}
      onRetry={onRetry}
      onNavigateBranch={onNavigateBranch}
      onSelectFollowUp={onSelectFollowUp}
    />
  );
}, (prev, next) => {
  // Custom comparison for performance
  const pMsg = prev.message;
  const nMsg = next.message;
  
  // ALWAYS re-render if not complete - this catches all streaming/thinking states
  if (!nMsg.isComplete) return false;
  
  // Re-render if completion state just changed (transition from incomplete to complete)
  if (!pMsg.isComplete && nMsg.isComplete) return false;
  
  // Re-render if branching state changed
  if (pMsg.siblingIndex !== nMsg.siblingIndex) return false;
  if (pMsg.siblingIds?.length !== nMsg.siblingIds?.length) return false;
  
  // For completed messages, shallow compare key fields including artifacts
  const pArtifacts = pMsg.artifacts || [];
  const nArtifacts = nMsg.artifacts || [];
  
  return (
    pMsg.id === nMsg.id &&
    pMsg.content === nMsg.content &&
    pArtifacts.length === nArtifacts.length &&
    pArtifacts.every((a, i) => 
      a.id === nArtifacts[i]?.id && 
      a.isStreaming === nArtifacts[i]?.isStreaming
    )
  );
});

export function MessageList({ 
  messages, 
  onOpenArtifact, 
  onOpenSources, 
  onRetry,
  onEditMessage,
  onNavigateBranch,
  onSelectFollowUp,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const lastMessageCountRef = useRef(messages.length);
  
  // Detect if user has scrolled up
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
    setShouldAutoScroll(isNearBottom);
  }, []);
  
  // Auto-scroll only on new messages (not every chunk during streaming)
  useEffect(() => {
    const newMessageAdded = messages.length > lastMessageCountRef.current;
    lastMessageCountRef.current = messages.length;
    
    if (shouldAutoScroll && newMessageAdded) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, shouldAutoScroll]);
  
  // Faster scroll during streaming - use instant scroll for responsiveness
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (shouldAutoScroll && lastMessage?.isStreaming) {
      // Use instant scroll for streaming to feel more responsive
      endRef.current?.scrollIntoView({ behavior: 'instant' });
    }
  }, [messages, shouldAutoScroll]);

  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      className="h-full overflow-y-auto"
    >
      <div className={cn(
        "max-w-3xl mx-auto py-6 sm:py-10 space-y-6 sm:space-y-8",
        "px-4 sm:px-6"
      )}>
        {messages.map((message, index) => (
          <MemoizedMessage
            key={message.id}
            message={message}
            onOpenArtifact={onOpenArtifact}
            onOpenSources={onOpenSources}
            onRetry={onRetry ? () => onRetry(message.id) : undefined}
            onEdit={onEditMessage ? (content) => onEditMessage(message.id, content) : undefined}
            onNavigateBranch={onNavigateBranch ? (index) => onNavigateBranch(message.id, index) : undefined}
            onSelectFollowUp={index === messages.length - 1 ? onSelectFollowUp : undefined}
          />
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}
