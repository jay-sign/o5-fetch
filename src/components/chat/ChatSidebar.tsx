import { useState } from 'react';
import { Clock, Plus, PanelLeftClose, PanelLeft, Search, FolderPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, QueuedMessage, ConversationStatus, Project, ProjectIcon, ProjectColor } from '@/types/conversation';
import { AuthButton } from '@/components/auth/AuthButton';
import { ConversationItem, ProjectSection, CreateProjectDialog } from './sidebar';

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
  onCreateProject: (name: string, icon?: ProjectIcon, color?: ProjectColor, customColor?: string) => string;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
  onUpdateProject: (projectId: string, updates: Partial<Pick<Project, 'icon' | 'color' | 'customColor'>>) => void;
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
  onUpdateProject,
}: ChatSidebarProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  // Get queued messages for a conversation
  const getQueuedMessages = (conversationId: string) => {
    return messageQueue.filter(m => m.conversationId === conversationId);
  };

  // Separate conversations by category
  const pinnedConversations = conversations.filter(c => c.isPinned && !c.projectId);
  const projectConversations = (projectId: string) => 
    conversations.filter(c => c.projectId === projectId);
  const unorganizedConversations = conversations.filter(c => !c.isPinned && !c.projectId);

  // For collapsed view, show limited recent conversations
  const recentConversations = conversations.slice(0, 5);
  const remainingCount = Math.max(0, conversations.length - 5);

  return (
    <aside
      className={cn(
        "h-full border-r border-border flex flex-col transition-all duration-200 ease-out",
        "bg-sidebar",
        "z-20 relative",
        isMobile ? "w-72" : isCollapsed ? "w-[52px]" : "w-72"
      )}
    >
      {/* Header */}
      <div className="h-14 px-4 border-b border-sidebar-border flex items-center justify-between">
        {!isCollapsed && (
          <span className="font-serif text-[22px] leading-none font-normal tracking-tight text-foreground select-none">
            o5 <span className="text-muted-foreground">Fetch</span>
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
                "p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
              )}
              title="Search (⌘K)"
            >
              <Search className="w-4 h-4" strokeWidth={2.25} />
            </button>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
          >
            {isCollapsed ? (
              <PanelLeft className="w-4 h-4" strokeWidth={2.25} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={2.25} />
            )}
          </button>
        </div>
      </div>

      {/* New Chat & Project Buttons */}
      <div className={cn(isCollapsed ? "px-2 py-2.5 flex justify-center" : "p-3 space-y-2")}>
        <button
          onClick={onNewChat}
          title={isCollapsed ? "New Chat" : undefined}
          className={cn(
            "flex items-center rounded-xl transition-all duration-150",
            "bg-sidebar-accent hover:bg-foreground/15 active:scale-[0.98]",
            "border border-sidebar-border hover:border-foreground/25",
            "text-foreground/85 hover:text-foreground",
            isCollapsed
              ? "w-8 h-8 justify-center rounded-lg p-0"
              : "w-full gap-2.5 px-3.5 py-2.5"
          )}
        >
          <Plus className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} />
          {!isCollapsed && <span className="text-sm font-medium">New Chat</span>}
        </button>
        
        {!isCollapsed && (
          <button
            onClick={() => setIsCreateDialogOpen(true)}
            className={cn(
              "w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl",
              "hover:bg-sidebar-accent",
              "text-muted-foreground hover:text-foreground"
            )}
          >
            <FolderPlus className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} />
            <span className="text-sm font-medium">New Project</span>
          </button>
        )}
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
        
        {/* Pinned Section */}
        {!isCollapsed && pinnedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2 mb-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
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
        {!isCollapsed && projects.length > 0 && (
          <div>
            <div className="flex items-center px-2 py-2 mb-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                Projects
              </span>
            </div>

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
                  onUpdateProject={(updates) => onUpdateProject(project.id, updates)}
                />
              ))}
            </div>
          </div>
        )}

        {/* History Section (unorganized) */}
        {!isCollapsed && unorganizedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 px-2 py-2 mb-1">
              <Clock className="w-3 h-3 text-muted-foreground" strokeWidth={2.25} />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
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

        {/* Collapsed view - compact recent items */}
        {isCollapsed && conversations.length > 0 && (
          <div className="flex flex-col items-center gap-1 pt-1">
            {recentConversations.map((conversation, index) => (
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
            {remainingCount > 0 && (
              <button
                onClick={onToggleCollapse}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-medium text-muted-foreground hover:text-foreground hover:bg-sidebar-accent mt-1"
                title={`${remainingCount} more conversations`}
              >
                +{remainingCount}
              </button>
            )}
          </div>
        )}
        {conversations.length === 0 && !isCollapsed && (
          <div className="text-center py-12 px-4">
            <p className="text-[13px] text-muted-foreground">
              No conversations yet
            </p>
          </div>
        )}
      </div>

      {/* Auth Button at bottom */}
      <div className="p-3 border-t border-sidebar-border">
        <AuthButton isCollapsed={isCollapsed} />
      </div>

      {/* Create Project Dialog */}
      <CreateProjectDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onCreateProject={onCreateProject}
      />
    </aside>
  );
}
