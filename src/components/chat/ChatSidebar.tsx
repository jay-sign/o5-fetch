import { useState, useRef, useEffect } from 'react';
import { 
  Clock, Plus, Trash2, PanelLeftClose, PanelLeft, Loader2, Pause, X, Search,
  Pin, PinOff, FolderPlus, Folder, FolderOpen, ChevronRight, MoreHorizontal,
  Pencil, Check
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, QueuedMessage, ConversationStatus, ConversationFolder } from '@/types/conversation';
import { AuthButton } from '@/components/auth/AuthButton';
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

interface ChatSidebarProps {
  conversations: Conversation[];
  folders: ConversationFolder[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onPinConversation: (id: string, isPinned: boolean) => void;
  onMoveToFolder: (conversationId: string, folderId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: string, newName: string) => void;
  onDeleteFolder: (id: string) => void;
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

// Inline editable text component
function EditableTitle({ 
  value, 
  onSave, 
  className 
}: { 
  value: string; 
  onSave: (newValue: string) => void;
  className?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== value) {
      onSave(trimmed);
    } else {
      setEditValue(value);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditValue(value);
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1 flex-1 min-w-0">
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className={cn(
            "flex-1 min-w-0 bg-white/10 border border-white/20 rounded px-1.5 py-0.5",
            "text-[13px] text-foreground/90 outline-none focus:border-white/40",
            className
          )}
        />
        <button
          onClick={handleSave}
          className="p-0.5 text-foreground/50 hover:text-foreground/80"
        >
          <Check className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <span 
      className={cn("truncate", className)}
      onDoubleClick={() => setIsEditing(true)}
    >
      {value}
    </span>
  );
}

export function ChatSidebar({
  conversations,
  folders,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  onPinConversation,
  onMoveToFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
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
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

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

  const toggleFolder = (folderId: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const handleCreateFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim());
      setNewFolderName('');
      setIsCreatingFolder(false);
    }
  };

  // Sort conversations: pinned first, then by updatedAt
  const sortedConversations = [...conversations].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return b.updatedAt - a.updatedAt;
  });

  // Group by folder
  const pinnedConversations = sortedConversations.filter(c => c.isPinned && !c.folderId);
  const unfiledConversations = sortedConversations.filter(c => !c.isPinned && !c.folderId);
  const getConversationsInFolder = (folderId: string) => 
    sortedConversations.filter(c => c.folderId === folderId);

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

  const getQueuedMessages = (conversationId: string) => {
    return messageQueue.filter(m => m.conversationId === conversationId);
  };

  const renderConversationItem = (conversation: Conversation) => {
    const isActive = conversation.id === activeConversationId;
    const status = getConversationStatus(conversation.id);
    const isGenerating = status === 'generating';
    const isQueued = status === 'queued';
    const queuedMessages = getQueuedMessages(conversation.id);
    const isEditing = editingConversationId === conversation.id;
    
    return (
      <div key={conversation.id} className="space-y-0.5">
        <div
          className={cn(
            "group relative rounded-lg transition-all duration-200",
            isActive ? "bg-white/[0.06]" : "hover:bg-white/[0.03]",
            isGenerating && "ring-1 ring-white/[0.08]",
            isQueued && "ring-1 ring-amber-500/10"
          )}
        >
          <button
            onClick={() => onSelectConversation(conversation.id)}
            className={cn(
              "w-full text-left px-2.5 py-2 rounded-lg",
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
                <div className="flex items-center gap-1.5 pr-12">
                  {conversation.isPinned && (
                    <Pin className="w-3 h-3 text-foreground/40 flex-shrink-0" />
                  )}
                  {isEditing ? (
                    <EditableTitle
                      value={conversation.title}
                      onSave={(newTitle) => {
                        onRenameConversation(conversation.id, newTitle);
                        setEditingConversationId(null);
                      }}
                      className="flex-1"
                    />
                  ) : (
                    <p className="text-[13px] text-foreground/70 line-clamp-1 tracking-[-0.01em]">
                      {conversation.title}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-[10px] text-foreground/30 tabular-nums">
                    {formatTime(conversation.updatedAt)}
                  </span>
                  {getStatusIndicator(conversation.id)}
                </div>
              </>
            )}
          </button>

          {/* Actions dropdown */}
          {!isCollapsed && !isGenerating && !isEditing && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md
                           opacity-0 group-hover:opacity-100
                           text-muted-foreground/40 hover:text-foreground/60
                           hover:bg-white/[0.06] transition-all duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="end" 
                className="w-48 bg-[#1a1a1a] border-white/10"
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenuItem onClick={() => setEditingConversationId(conversation.id)}>
                  <Pencil className="w-3.5 h-3.5 mr-2" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onPinConversation(conversation.id, !conversation.isPinned)}>
                  {conversation.isPinned ? (
                    <>
                      <PinOff className="w-3.5 h-3.5 mr-2" />
                      Unpin
                    </>
                  ) : (
                    <>
                      <Pin className="w-3.5 h-3.5 mr-2" />
                      Pin
                    </>
                  )}
                </DropdownMenuItem>
                {folders.length > 0 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Folder className="w-3.5 h-3.5 mr-2" />
                      Move to
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="bg-[#1a1a1a] border-white/10">
                      {conversation.folderId && (
                        <DropdownMenuItem onClick={() => onMoveToFolder(conversation.id, null)}>
                          Remove from folder
                        </DropdownMenuItem>
                      )}
                      {folders.map(folder => (
                        <DropdownMenuItem 
                          key={folder.id}
                          onClick={() => onMoveToFolder(conversation.id, folder.id)}
                          disabled={conversation.folderId === folder.id}
                        >
                          <Folder className="w-3.5 h-3.5 mr-2" />
                          {folder.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}
                <DropdownMenuSeparator className="bg-white/10" />
                <DropdownMenuItem 
                  onClick={() => onDeleteConversation(conversation.id)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Queued messages */}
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
  };

  return (
    <aside
      className={cn(
        "h-full border-r border-white/[0.06] flex flex-col transition-all duration-200 ease-out",
        "bg-[#111111]",
        "z-20 relative",
        isMobile ? "w-72" : isCollapsed ? "w-14" : "w-72"
      )}
    >
      {/* Header */}
      <div className="h-14 px-3.5 border-b border-white/[0.06] flex items-center justify-between">
        {!isCollapsed && (
          <span className="font-serif text-base tracking-tight text-foreground/80">
            o5 <span className="text-foreground/45">Fetch</span>
          </span>
        )}
        <div className={cn(
          "flex items-center gap-1",
          isCollapsed && "mx-auto"
        )}>
          {onOpenSearch && !isCollapsed && (
            <button
              onClick={onOpenSearch}
              className={cn(
                "p-2 rounded-lg text-foreground/35 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
              )}
              title="Search (⌘K)"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg text-foreground/35 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
          >
            {isCollapsed ? (
              <PanelLeft className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* New Chat & New Folder */}
      <div className="p-3 space-y-2">
        <button
          onClick={onNewChat}
          className={cn(
            "w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl",
            "bg-white/[0.05] hover:bg-white/[0.08]",
            "border border-white/[0.08] hover:border-white/[0.12]",
            "text-foreground/70 hover:text-foreground/90",
            "transition-all duration-200",
            "shadow-sm shadow-black/20",
            isCollapsed && "justify-center px-2.5"
          )}
        >
          <Plus className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} />
          {!isCollapsed && <span className="text-[13px] font-medium tracking-[-0.01em]">New</span>}
        </button>

        {!isCollapsed && (
          isCreatingFolder ? (
            <div className="flex items-center gap-2">
              <input
                ref={folderInputRef}
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateFolder();
                  if (e.key === 'Escape') {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                  }
                }}
                placeholder="Project name..."
                className="flex-1 bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-2
                         text-[13px] text-foreground/80 placeholder:text-foreground/30
                         outline-none focus:border-white/20"
                autoFocus
              />
              <button
                onClick={handleCreateFolder}
                className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.08] text-foreground/60"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsCreatingFolder(true)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg
                       text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]
                       transition-colors text-[12px]"
            >
              <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
              New Project
            </button>
          )
        )}
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
        {/* Pinned Section */}
        {!isCollapsed && pinnedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2.5 mb-1">
              <Pin className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
              <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                Pinned
              </span>
            </div>
            <div className="space-y-0.5">
              {pinnedConversations.map(renderConversationItem)}
            </div>
          </div>
        )}

        {/* Folders */}
        {!isCollapsed && folders.map(folder => {
          const folderConversations = getConversationsInFolder(folder.id);
          const isExpanded = expandedFolders.has(folder.id);
          const isEditingThisFolder = editingFolderId === folder.id;
          
          return (
            <div key={folder.id}>
              <div className="group flex items-center gap-1 px-2 py-2 rounded-lg hover:bg-white/[0.03]">
                <button
                  onClick={() => toggleFolder(folder.id)}
                  className="flex items-center gap-2 flex-1 min-w-0"
                >
                  <ChevronRight 
                    className={cn(
                      "w-3 h-3 text-foreground/30 transition-transform",
                      isExpanded && "rotate-90"
                    )} 
                  />
                  {isExpanded ? (
                    <FolderOpen className="w-3.5 h-3.5 text-foreground/40" />
                  ) : (
                    <Folder className="w-3.5 h-3.5 text-foreground/40" />
                  )}
                  {isEditingThisFolder ? (
                    <EditableTitle
                      value={folder.name}
                      onSave={(newName) => {
                        onRenameFolder(folder.id, newName);
                        setEditingFolderId(null);
                      }}
                      className="text-[11px] text-foreground/50"
                    />
                  ) : (
                    <span className="text-[11px] text-foreground/50 uppercase tracking-[0.06em] truncate">
                      {folder.name}
                    </span>
                  )}
                  <span className="text-[10px] text-foreground/25">
                    {folderConversations.length}
                  </span>
                </button>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-1 rounded opacity-0 group-hover:opacity-100 text-foreground/30 hover:text-foreground/60">
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-[#1a1a1a] border-white/10">
                    <DropdownMenuItem onClick={() => setEditingFolderId(folder.id)}>
                      <Pencil className="w-3.5 h-3.5 mr-2" />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => onDeleteFolder(folder.id)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              
              {isExpanded && (
                <div className="ml-4 mt-1 space-y-0.5">
                  {folderConversations.length === 0 ? (
                    <p className="text-[11px] text-foreground/20 px-2 py-2">
                      No chats in this project
                    </p>
                  ) : (
                    folderConversations.map(renderConversationItem)
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Unfiled conversations */}
        {!isCollapsed && unfiledConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2.5 mb-1">
              <Clock className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
              <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                History
              </span>
            </div>
            <div className="space-y-0.5">
              {unfiledConversations.map(renderConversationItem)}
            </div>
          </div>
        )}

        {/* Collapsed view */}
        {isCollapsed && (
          <div className="space-y-0.5">
            {sortedConversations.map(renderConversationItem)}
          </div>
        )}

        {conversations.length === 0 && !isCollapsed && (
          <div className="text-center py-12 px-4">
            <p className="text-[13px] text-foreground/30">
              No conversations yet
            </p>
          </div>
        )}
      </div>

      {/* Auth Button at bottom */}
      <div className="p-3 border-t border-white/[0.06]">
        <AuthButton isCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}
