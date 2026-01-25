import { useState, useRef, useEffect } from 'react';
import { ChevronRight, FolderOpen, Pencil, Trash2, Check, X, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, ConversationStatus, QueuedMessage, Project } from '@/types/conversation';
import { ConversationItem } from './ConversationItem';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ProjectSectionProps {
  project: Project;
  conversations: Conversation[];
  activeConversationId: string | null;
  projects: Project[];
  getConversationStatus: (id: string) => ConversationStatus;
  getQueuedMessages: (id: string) => QueuedMessage[];
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onTogglePinConversation: (id: string) => void;
  onMoveConversationToProject: (conversationId: string, projectId: string | null) => void;
  onRenameProject: (newName: string) => void;
  onDeleteProject: () => void;
}

export function ProjectSection({
  project,
  conversations,
  activeConversationId,
  projects,
  getConversationStatus,
  getQueuedMessages,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  onTogglePinConversation,
  onMoveConversationToProject,
  onRenameProject,
  onDeleteProject,
}: ProjectSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleStartEdit = () => {
    setEditValue(project.name);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== project.name) {
      onRenameProject(trimmed);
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

  // Filter out current project from move options
  const otherProjects = projects.filter(p => p.id !== project.id);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="group flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-white/[0.03] transition-colors">
        <CollapsibleTrigger className="flex items-center gap-2 flex-1 min-w-0">
          <ChevronRight 
            className={cn(
              "w-3 h-3 text-foreground/30 transition-transform flex-shrink-0",
              isOpen && "rotate-90"
            )} 
            strokeWidth={1.5} 
          />
          <FolderOpen className="w-3.5 h-3.5 text-primary/50 flex-shrink-0" strokeWidth={1.5} />
          
          {isEditing ? (
            <div className="flex items-center gap-1 flex-1" onClick={e => e.stopPropagation()}>
              <input
                ref={inputRef}
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleSaveEdit}
                className="flex-1 bg-white/[0.08] border border-white/[0.12] rounded px-1.5 py-0.5 text-[11px] text-foreground/70 outline-none focus:border-primary/40"
              />
              <button 
                onClick={handleSaveEdit}
                className="p-0.5 rounded hover:bg-white/[0.08] text-foreground/40 hover:text-foreground/60"
              >
                <Check className="w-3 h-3" />
              </button>
              <button 
                onClick={handleCancelEdit}
                className="p-0.5 rounded hover:bg-white/[0.08] text-foreground/40 hover:text-foreground/60"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-foreground/50 uppercase tracking-[0.06em] font-medium truncate">
              {project.name}
            </span>
          )}
        </CollapsibleTrigger>

        {!isEditing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="p-1 rounded-md opacity-0 group-hover:opacity-100
                         text-muted-foreground/30 hover:text-foreground/60
                         hover:bg-white/[0.06] transition-all duration-200"
                onClick={e => e.stopPropagation()}
              >
                <MoreHorizontal className="w-3 h-3" strokeWidth={1.5} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent 
              align="end" 
              className="w-40 bg-[#1a1a1a] border-white/[0.08]"
            >
              <DropdownMenuItem onClick={handleStartEdit} className="text-foreground/70">
                <Pencil className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={onDeleteProject} 
                className="text-destructive/70 focus:text-destructive focus:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} />
                Delete project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        
        <span className="text-[10px] text-foreground/25 tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
          {conversations.length}
        </span>
      </div>

      <CollapsibleContent>
        <div className="pl-3 space-y-0.5">
          {conversations.map(conversation => (
            <ConversationItem
              key={conversation.id}
              conversation={conversation}
              isActive={conversation.id === activeConversationId}
              isCollapsed={false}
              status={getConversationStatus(conversation.id)}
              queuedMessages={getQueuedMessages(conversation.id)}
              projects={otherProjects}
              onSelect={() => onSelectConversation(conversation.id)}
              onDelete={() => onDeleteConversation(conversation.id)}
              onRename={(newTitle) => onRenameConversation(conversation.id, newTitle)}
              onTogglePin={() => onTogglePinConversation(conversation.id)}
              onMoveToProject={(projectId) => onMoveConversationToProject(conversation.id, projectId)}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
