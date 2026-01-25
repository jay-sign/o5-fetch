import { useState, useRef, useEffect } from 'react';
import { Loader2, Trash2, Pin, FolderInput, Pencil, MoreHorizontal, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, ConversationStatus, QueuedMessage, Project } from '@/types/conversation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  isCollapsed: boolean;
  status: ConversationStatus;
  queuedMessages: QueuedMessage[];
  projects: Project[];
  onSelect: () => void;
  onDelete: () => void;
  onRename: (newTitle: string) => void;
  onTogglePin: () => void;
  onMoveToProject: (projectId: string | null) => void;
}

export function ConversationItem({
  conversation,
  isActive,
  isCollapsed,
  status,
  queuedMessages,
  projects,
  onSelect,
  onDelete,
  onRename,
  onTogglePin,
  onMoveToProject,
}: ConversationItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const isGenerating = status === 'generating';
  const isQueued = status === 'queued';
  const displayTitle = conversation.customTitle || conversation.title;

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleStartEdit = () => {
    setEditValue(displayTitle);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== displayTitle) {
      onRename(trimmed);
    }
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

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

  const getStatusIndicator = () => {
    if (isGenerating) {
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
    
    if (isQueued) {
      const queuedCount = queuedMessages.filter(m => m.status === 'queued').length;
      return (
        <span className="text-[9px] text-foreground/25 uppercase tracking-wider font-medium">
          {queuedCount} queued
        </span>
      );
    }
    
    return null;
  };

  if (isCollapsed) {
    return (
      <button
        onClick={onSelect}
        className={cn(
          "w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200 group/collapsed",
          isActive 
            ? "bg-sidebar-accent ring-1 ring-border" 
            : "hover:bg-sidebar-accent/60",
          isGenerating && "ring-1 ring-primary/30"
        )}
        title={displayTitle}
      >
        {isGenerating ? (
          <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
        ) : (
          <div className={cn(
            "w-2 h-2 rounded-full transition-all duration-200",
            isActive 
              ? "bg-foreground/70" 
              : "bg-muted-foreground/50 group-hover/collapsed:bg-muted-foreground",
            conversation.isPinned && !isActive && "bg-primary/40"
          )} />
        )}
      </button>
    );
  }

  return (
    <div
      className={cn(
        "group relative rounded-lg transition-all duration-200",
        isActive ? "bg-sidebar-accent" : "hover:bg-sidebar-accent/60",
        isGenerating && "ring-1 ring-sidebar-border",
        isQueued && "ring-1 ring-amber-500/10"
      )}
    >
      <button
        onClick={onSelect}
        className="w-full text-left px-2.5 py-2 rounded-lg"
      >
        {isEditing ? (
          <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
            <input
              ref={inputRef}
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={handleSaveEdit}
              className="flex-1 bg-secondary border border-sidebar-border rounded px-1.5 py-0.5 text-[13px] text-foreground/85 outline-none focus:border-ring/50"
            />
            <button 
              onClick={handleSaveEdit}
              className="p-0.5 rounded hover:bg-sidebar-accent text-muted-foreground hover:text-foreground/70"
            >
              <Check className="w-3 h-3" />
            </button>
            <button 
              onClick={handleCancelEdit}
              className="p-0.5 rounded hover:bg-sidebar-accent text-muted-foreground hover:text-foreground/70"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              {conversation.isPinned && (
                <Pin className="w-2.5 h-2.5 text-primary/50 flex-shrink-0" strokeWidth={2} />
              )}
              <p className="text-[13px] text-foreground/70 line-clamp-1 pr-5 tracking-[-0.01em]">
                {displayTitle}
              </p>
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-muted-foreground/70 tabular-nums">
                {formatTime(conversation.updatedAt)}
              </span>
              {getStatusIndicator()}
            </div>
          </>
        )}
      </button>

      {!isEditing && !isGenerating && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md
                       opacity-0 group-hover:opacity-100
                       text-muted-foreground hover:text-foreground/85
                       hover:bg-sidebar-accent transition-all duration-200"
              onClick={e => e.stopPropagation()}
            >
              <MoreHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            align="end" 
            className="w-48 bg-popover border-sidebar-border"
            onClick={e => e.stopPropagation()}
          >
            <DropdownMenuItem onClick={handleStartEdit} className="text-foreground/80">
              <Pencil className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onTogglePin} className="text-foreground/80">
              <Pin className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
              {conversation.isPinned ? 'Unpin' : 'Pin to top'}
            </DropdownMenuItem>
            
            {projects.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="text-foreground/80">
                  <FolderInput className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
                  Move to project
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="bg-popover border-sidebar-border">
                  {conversation.projectId && (
                    <DropdownMenuItem 
                      onClick={() => onMoveToProject(null)}
                      className="text-foreground/80"
                    >
                      Remove from project
                    </DropdownMenuItem>
                  )}
                  {projects.map(project => (
                    <DropdownMenuItem
                      key={project.id}
                      onClick={() => onMoveToProject(project.id)}
                      className="text-foreground/80"
                    >
                      {project.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            
            <DropdownMenuSeparator className="bg-sidebar-border" />
            <DropdownMenuItem 
              onClick={onDelete} 
              className="text-destructive/70 focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
