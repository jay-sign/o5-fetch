import { useState, useMemo } from 'react';
import { Clock, Plus, PanelLeftClose, PanelLeft, Loader2, Pause, X, Search, Pin, FolderOpen, ChevronDown, ChevronRight, FolderPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, QueuedMessage, ConversationStatus, Project } from '@/types/conversation';
import { AuthButton } from '@/components/auth/AuthButton';
import { ChatItemMenu } from './ChatItemMenu';
import { RenameDialog } from './RenameDialog';
import { ProjectDialog } from './ProjectDialog';
import { ProjectItemMenu } from './ProjectItemMenu';
import { RenameProjectDialog } from './RenameProjectDialog';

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
  // New props for organization
  projects?: Project[];
  onRenameConversation?: (id: string, newTitle: string) => void;
  onTogglePin?: (id: string) => void;
  onMoveToProject?: (conversationId: string, projectId: string | null) => void;
  onCreateProject?: (name: string, color: string) => void;
  onDeleteProject?: (projectId: string) => void;
  onRenameProject?: (projectId: string, newName: string, newColor: string) => void;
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
  projects = [],
  onRenameConversation,
  onTogglePin,
  onMoveToProject,
  onCreateProject,
  onDeleteProject,
  onRenameProject,
}: ChatSidebarProps) {
  // Dialog states
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ id: string; projectId: string | null } | null>(null);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [renameProjectTarget, setRenameProjectTarget] = useState<{ id: string; name: string; color: string } | null>(null);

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

  // Organize conversations into groups
  const { pinnedConversations, projectGroups, ungroupedConversations } = useMemo(() => {
    const pinned: Conversation[] = [];
    const byProject: Record<string, Conversation[]> = {};
    const ungrouped: Conversation[] = [];

    for (const conv of conversations) {
      if (conv.isPinned) {
        pinned.push(conv);
      } else if (conv.projectId) {
        if (!byProject[conv.projectId]) byProject[conv.projectId] = [];
        byProject[conv.projectId].push(conv);
      } else {
        ungrouped.push(conv);
      }
    }

    // Sort each group by updatedAt
    pinned.sort((a, b) => b.updatedAt - a.updatedAt);
    ungrouped.sort((a, b) => b.updatedAt - a.updatedAt);
    for (const pid of Object.keys(byProject)) {
      byProject[pid].sort((a, b) => b.updatedAt - a.updatedAt);
    }

    return {
      pinnedConversations: pinned,
      projectGroups: byProject,
      ungroupedConversations: ungrouped,
    };
  }, [conversations]);

  const toggleProjectCollapse = (projectId: string) => {
    setCollapsedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  // Render a single conversation item
  const renderConversationItem = (conversation: Conversation, isNested = false) => {
    const isActive = conversation.id === activeConversationId;
    const status = getConversationStatus(conversation.id);
    const isGenerating = status === 'generating';
    const isQueued = status === 'queued';
    const queuedMessages = getQueuedMessages(conversation.id);
    const displayTitle = conversation.customTitle || conversation.title;
    
    return (
      <div key={conversation.id} className="space-y-0.5">
        <div
          className={cn(
            "group relative rounded-lg transition-all duration-200",
            isActive ? "bg-white/[0.06]" : "hover:bg-white/[0.03]",
            isGenerating && "ring-1 ring-white/[0.08]",
            isQueued && "ring-1 ring-amber-500/10",
            // Visual nesting for project items
            isNested && "ml-4 border-l-2 border-white/[0.04] pl-0"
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
                <div className="flex items-center gap-1.5 pr-6">
                  {conversation.isPinned && (
                    <Pin className="w-2.5 h-2.5 text-foreground/30 flex-shrink-0" strokeWidth={1.5} />
                  )}
                  <p className="text-[13px] text-foreground/70 line-clamp-1 tracking-[-0.01em]">
                    {displayTitle}
                  </p>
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

          {!isCollapsed && (
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
              <ChatItemMenu
                isPinned={!!conversation.isPinned}
                disabled={isGenerating}
                onPin={() => onTogglePin?.(conversation.id)}
                onRename={() => setRenameTarget({ id: conversation.id, title: displayTitle })}
                onMoveToProject={() => setMoveTarget({ id: conversation.id, projectId: conversation.projectId || null })}
                onDelete={() => onDeleteConversation(conversation.id)}
              />
            </div>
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
  };

  return (
    <>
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

        {/* New Chat Button */}
        <div className="p-3">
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
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {/* Pinned Section */}
          {!isCollapsed && pinnedConversations.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center gap-2 px-2 py-2.5 mb-1">
                <Pin className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                  Pinned
                </span>
              </div>
              <div className="space-y-0.5">
                {pinnedConversations.map(conv => renderConversationItem(conv, false))}
              </div>
            </div>
          )}

          {/* Projects Section - Dedicated area for all projects */}
          {!isCollapsed && projects.length > 0 && (
            <div className="mb-3">
              <button
                onClick={() => setProjectsExpanded(prev => !prev)}
                className="w-full flex items-center gap-2 px-2 py-2.5 mb-1 hover:bg-white/[0.03] rounded-md transition-colors"
              >
                {projectsExpanded ? (
                  <ChevronDown className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                ) : (
                  <ChevronRight className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                )}
                <FolderOpen className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium flex-1 text-left">
                  Projects
                </span>
                <span className="text-[10px] text-foreground/25 tabular-nums">
                  {projects.length}
                </span>
              </button>

              {projectsExpanded && (
                <div className="space-y-1">
                  {/* List all projects with their options */}
                  {projects.map(project => {
                    const projectConvs = projectGroups[project.id] || [];
                    const isProjectCollapsed = collapsedProjects.has(project.id);

                    return (
                      <div key={project.id} className="ml-2">
                        {/* Project header with menu */}
                        <div className="group flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors">
                          <button
                            onClick={() => toggleProjectCollapse(project.id)}
                            className="flex items-center gap-1.5 flex-1 text-left"
                          >
                            {isProjectCollapsed ? (
                              <ChevronRight className="w-2.5 h-2.5 text-foreground/25" strokeWidth={1.5} />
                            ) : (
                              <ChevronDown className="w-2.5 h-2.5 text-foreground/25" strokeWidth={1.5} />
                            )}
                            <div 
                              className="w-2.5 h-2.5 rounded-sm flex-shrink-0" 
                              style={{ backgroundColor: project.color }} 
                            />
                            <span className="text-[12px] text-foreground/60 flex-1 truncate">
                              {project.name}
                            </span>
                          </button>
                          <span className="text-[10px] text-foreground/20 tabular-nums mr-1">
                            {projectConvs.length}
                          </span>
                          <ProjectItemMenu
                            onRename={() => setRenameProjectTarget({ 
                              id: project.id, 
                              name: project.name, 
                              color: project.color || '#ef4444' 
                            })}
                            onDelete={() => onDeleteProject?.(project.id)}
                          />
                        </div>

                        {/* Project's conversations */}
                        {!isProjectCollapsed && projectConvs.length > 0 && (
                          <div className="space-y-0.5 ml-3 mt-0.5">
                            {projectConvs.map(conv => renderConversationItem(conv, true))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* New Project button inside Projects section */}
                  <button
                    onClick={() => setShowCreateProject(true)}
                    className={cn(
                      "w-full flex items-center gap-2 ml-2 px-2 py-1.5 rounded-md",
                      "text-foreground/40 hover:text-foreground/60",
                      "hover:bg-white/[0.04]",
                      "transition-colors"
                    )}
                  >
                    <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span className="text-[12px]">New project</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Show New Project button even when no projects exist */}
          {!isCollapsed && projects.length === 0 && (
            <div className="mb-3">
              <div className="flex items-center gap-2 px-2 py-2.5 mb-1">
                <FolderOpen className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                  Projects
                </span>
              </div>
              <button
                onClick={() => setShowCreateProject(true)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 rounded-lg",
                  "text-foreground/40 hover:text-foreground/60",
                  "hover:bg-white/[0.04]",
                  "border border-dashed border-white/[0.08] hover:border-white/[0.12]",
                  "transition-colors"
                )}
              >
                <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span className="text-[12px]">Create your first project</span>
              </button>
            </div>
          )}

          {/* Ungrouped / History Section */}
          {!isCollapsed && ungroupedConversations.length > 0 && (
            <div>
              <div className="flex items-center gap-2 px-2 py-2.5 mb-1">
                <Clock className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
                <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                  History
                </span>
              </div>
              <div className="space-y-0.5">
                {ungroupedConversations.map(conv => renderConversationItem(conv, false))}
              </div>
            </div>
          )}

          {/* Collapsed view - just show dots */}
          {isCollapsed && conversations.length > 0 && (
            <div className="space-y-0.5">
              {conversations.map(conv => renderConversationItem(conv, false))}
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

      {/* Rename Dialog */}
      <RenameDialog
        isOpen={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        currentName={renameTarget?.title || ''}
        onRename={(newName) => {
          if (renameTarget && onRenameConversation) {
            onRenameConversation(renameTarget.id, newName);
          }
        }}
      />

      {/* Move to Project Dialog */}
      <ProjectDialog
        isOpen={!!moveTarget}
        onClose={() => setMoveTarget(null)}
        projects={projects}
        currentProjectId={moveTarget?.projectId}
        mode="move"
        onCreateProject={(name, color) => onCreateProject?.(name, color)}
        onSelectProject={(projectId) => {
          if (moveTarget && onMoveToProject) {
            onMoveToProject(moveTarget.id, projectId);
          }
        }}
        onDeleteProject={onDeleteProject}
      />

      {/* Create Project Dialog */}
      <ProjectDialog
        isOpen={showCreateProject}
        onClose={() => setShowCreateProject(false)}
        projects={projects}
        mode="create"
        onCreateProject={(name, color) => onCreateProject?.(name, color)}
        onSelectProject={() => {}}
      />

      {/* Rename Project Dialog */}
      <RenameProjectDialog
        isOpen={!!renameProjectTarget}
        onClose={() => setRenameProjectTarget(null)}
        currentName={renameProjectTarget?.name || ''}
        currentColor={renameProjectTarget?.color || '#ef4444'}
        onRename={(newName, newColor) => {
          if (renameProjectTarget && onRenameProject) {
            onRenameProject(renameProjectTarget.id, newName, newColor);
          }
        }}
      />
    </>
  );
}
