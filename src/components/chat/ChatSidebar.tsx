import { useState, useRef, useEffect } from 'react';
import { Clock, Plus, PanelLeftClose, PanelLeft, Search, FolderPlus, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, QueuedMessage, ConversationStatus, Project } from '@/types/conversation';
import { AuthButton } from '@/components/auth/AuthButton';
import { ConversationItem } from './sidebar/ConversationItem';
import { ProjectSection } from './sidebar/ProjectSection';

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
  // Organization
  projects: Project[];
  onRenameConversation: (id: string, newTitle: string) => void;
  onTogglePinConversation: (id: string) => void;
  onMoveConversationToProject: (conversationId: string, projectId: string | null) => void;
  onCreateProject: (name: string) => string;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export function ChatSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  isCollapsed,
  onToggleCollapse,
  messageQueue,
  getConversationStatus,
  onOpenSearch,
  isMobile = false,
  projects,
  onRenameConversation,
  onTogglePinConversation,
  onMoveConversationToProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
}: ChatSidebarProps) {
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const projectInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCreatingProject && projectInputRef.current) {
      projectInputRef.current.focus();
    }
  }, [isCreatingProject]);

  const handleCreateProject = () => {
    const trimmed = newProjectName.trim();
    if (trimmed) {
      onCreateProject(trimmed);
      setNewProjectName('');
      setIsCreatingProject(false);
    }
  };

  const handleCancelCreateProject = () => {
    setNewProjectName('');
    setIsCreatingProject(false);
  };

  const handleProjectKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCreateProject();
    } else if (e.key === 'Escape') {
      handleCancelCreateProject();
    }
  };

  // Get queued messages for a conversation
  const getQueuedMessages = (conversationId: string) => {
    return messageQueue.filter(m => m.conversationId === conversationId);
  };

  // Separate conversations by category
  const pinnedConversations = conversations.filter(c => c.isPinned && !c.projectId);
  const projectConversations = (projectId: string) => 
    conversations.filter(c => c.projectId === projectId);
  const unorganizedConversations = conversations.filter(c => !c.isPinned && !c.projectId);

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
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
        
        {/* Pinned Section */}
        {!isCollapsed && pinnedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2 mb-1">
              <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                Pinned
              </span>
            </div>
            <div className="space-y-0.5">
              {pinnedConversations.map(conversation => (
                <ConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  isActive={conversation.id === activeConversationId}
                  isCollapsed={isCollapsed}
                  status={getConversationStatus(conversation.id)}
                  queuedMessages={getQueuedMessages(conversation.id)}
                  projects={projects}
                  onSelect={() => onSelectConversation(conversation.id)}
                  onDelete={() => onDeleteConversation(conversation.id)}
                  onRename={(newTitle) => onRenameConversation(conversation.id, newTitle)}
                  onTogglePin={() => onTogglePinConversation(conversation.id)}
                  onMoveToProject={(projectId) => onMoveConversationToProject(conversation.id, projectId)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Projects Section */}
        {!isCollapsed && (projects.length > 0 || isCreatingProject) && (
          <div>
            <div className="flex items-center justify-between px-2 py-2 mb-1">
              <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                Projects
              </span>
              <button
                onClick={() => setIsCreatingProject(true)}
                className="p-1 rounded text-foreground/30 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
                title="New project"
              >
                <FolderPlus className="w-3 h-3" strokeWidth={1.5} />
              </button>
            </div>

            {/* New Project Input */}
            {isCreatingProject && (
              <div className="flex items-center gap-1 px-2 py-1 mb-1">
                <input
                  ref={projectInputRef}
                  value={newProjectName}
                  onChange={e => setNewProjectName(e.target.value)}
                  onKeyDown={handleProjectKeyDown}
                  placeholder="Project name..."
                  className="flex-1 bg-white/[0.08] border border-white/[0.12] rounded px-2 py-1 text-[11px] text-foreground/70 placeholder:text-foreground/30 outline-none focus:border-primary/40"
                />
                <button 
                  onClick={handleCreateProject}
                  className="p-1 rounded hover:bg-white/[0.08] text-foreground/40 hover:text-foreground/60"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button 
                  onClick={handleCancelCreateProject}
                  className="p-1 rounded hover:bg-white/[0.08] text-foreground/40 hover:text-foreground/60"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="space-y-1">
              {projects.map(project => (
                <ProjectSection
                  key={project.id}
                  project={project}
                  conversations={projectConversations(project.id)}
                  activeConversationId={activeConversationId}
                  projects={projects}
                  getConversationStatus={getConversationStatus}
                  getQueuedMessages={getQueuedMessages}
                  onSelectConversation={onSelectConversation}
                  onDeleteConversation={onDeleteConversation}
                  onRenameConversation={onRenameConversation}
                  onTogglePinConversation={onTogglePinConversation}
                  onMoveConversationToProject={onMoveConversationToProject}
                  onRenameProject={(newName) => onRenameProject(project.id, newName)}
                  onDeleteProject={() => onDeleteProject(project.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* History Section (unorganized) */}
        {!isCollapsed && unorganizedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2 mb-1">
              <Clock className="w-3 h-3 text-foreground/30" strokeWidth={1.5} />
              <span className="text-[10px] text-foreground/30 uppercase tracking-[0.08em] font-medium">
                History
              </span>
            </div>
            <div className="space-y-0.5">
              {unorganizedConversations.map(conversation => (
                <ConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  isActive={conversation.id === activeConversationId}
                  isCollapsed={isCollapsed}
                  status={getConversationStatus(conversation.id)}
                  queuedMessages={getQueuedMessages(conversation.id)}
                  projects={projects}
                  onSelect={() => onSelectConversation(conversation.id)}
                  onDelete={() => onDeleteConversation(conversation.id)}
                  onRename={(newTitle) => onRenameConversation(conversation.id, newTitle)}
                  onTogglePin={() => onTogglePinConversation(conversation.id)}
                  onMoveToProject={(projectId) => onMoveConversationToProject(conversation.id, projectId)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Collapsed view - just dots */}
        {isCollapsed && conversations.length > 0 && (
          <div className="space-y-0.5">
            {conversations.map(conversation => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === activeConversationId}
                isCollapsed={isCollapsed}
                status={getConversationStatus(conversation.id)}
                queuedMessages={getQueuedMessages(conversation.id)}
                projects={projects}
                onSelect={() => onSelectConversation(conversation.id)}
                onDelete={() => onDeleteConversation(conversation.id)}
                onRename={(newTitle) => onRenameConversation(conversation.id, newTitle)}
                onTogglePin={() => onTogglePinConversation(conversation.id)}
                onMoveToProject={(projectId) => onMoveConversationToProject(conversation.id, projectId)}
              />
            ))}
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

      {/* Create Project Button (when no projects exist) */}
      {!isCollapsed && projects.length === 0 && !isCreatingProject && (
        <div className="px-3 pb-2">
          <button
            onClick={() => setIsCreatingProject(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.04] transition-colors text-[12px]"
          >
            <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Create project</span>
          </button>
        </div>
      )}

      {/* Auth Button at bottom */}
      <div className="p-3 border-t border-white/[0.06]">
        <AuthButton isCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}
