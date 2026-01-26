import { useState, useRef, useEffect } from 'react';
import { 
  ChevronRight, Pencil, Trash2, Check, X, MoreHorizontal, Settings2,
  Folder, Briefcase, Rocket, Star, Heart, 
  Zap, Target, Compass, Gem, Crown,
  Flame, Leaf, Moon, Sun, Cloud,
  Book, Code, Palette, Music, Camera,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, ConversationStatus, QueuedMessage, Project, ProjectIcon, ProjectColor } from '@/types/conversation';
import { ConversationItem } from './ConversationItem';
import { ProjectSettingsDialog } from './ProjectSettingsDialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
  onUpdateProject: (updates: Partial<Pick<Project, 'icon' | 'color' | 'customColor'>>) => void;
}

const ICON_MAP: Record<ProjectIcon, typeof Folder> = {
  folder: Folder,
  briefcase: Briefcase,
  rocket: Rocket,
  star: Star,
  heart: Heart,
  zap: Zap,
  target: Target,
  compass: Compass,
  gem: Gem,
  crown: Crown,
  flame: Flame,
  leaf: Leaf,
  moon: Moon,
  sun: Sun,
  cloud: Cloud,
  book: Book,
  code: Code,
  palette: Palette,
  music: Music,
  camera: Camera,
};

const PRESET_COLORS: Record<Exclude<ProjectColor, 'custom'>, { text: string; bg: string }> = {
  slate: { text: 'text-slate-400', bg: 'bg-slate-500/20' },
  red: { text: 'text-red-400', bg: 'bg-red-500/20' },
  orange: { text: 'text-orange-400', bg: 'bg-orange-500/20' },
  amber: { text: 'text-amber-400', bg: 'bg-amber-500/20' },
  lime: { text: 'text-lime-400', bg: 'bg-lime-500/20' },
  emerald: { text: 'text-emerald-400', bg: 'bg-emerald-500/20' },
  teal: { text: 'text-teal-400', bg: 'bg-teal-500/20' },
  cyan: { text: 'text-cyan-400', bg: 'bg-cyan-500/20' },
  blue: { text: 'text-blue-400', bg: 'bg-blue-500/20' },
  violet: { text: 'text-violet-400', bg: 'bg-violet-500/20' },
  purple: { text: 'text-purple-400', bg: 'bg-purple-500/20' },
  pink: { text: 'text-pink-400', bg: 'bg-pink-500/20' },
  rose: { text: 'text-rose-400', bg: 'bg-rose-500/20' },
};

function getColorStyles(color?: ProjectColor, customColor?: string) {
  if (color === 'custom' && customColor) {
    return { 
      text: '', 
      bg: '', 
      style: { 
        backgroundColor: `${customColor}20`,
        color: customColor 
      } 
    };
  }
  const preset = PRESET_COLORS[(color as Exclude<ProjectColor, 'custom'>) || 'blue'] || PRESET_COLORS.blue;
  return { ...preset, style: undefined };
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
  onUpdateProject,
}: ProjectSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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

  // Get icon and color
  const iconName = project.icon || 'folder';
  const IconComponent = ICON_MAP[iconName] || Folder;
  const colorStyles = getColorStyles(project.color, project.customColor);

  return (
    <>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="group flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-sidebar-accent/60 transition-colors duration-150">
          <CollapsibleTrigger className="flex items-center gap-2 flex-1 min-w-0">
            <ChevronRight 
              className={cn(
                "w-3 h-3 text-muted-foreground flex-shrink-0",
                "transition-transform duration-150",
                isOpen && "rotate-90"
              )} 
              strokeWidth={2.25} 
            />
            
            {/* Project Icon */}
            <div
              className={cn(
                "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0",
                colorStyles.bg
              )}
              style={colorStyles.style ? { backgroundColor: colorStyles.style.backgroundColor } : undefined}
            >
            <IconComponent 
                className={cn("w-3.5 h-3.5", colorStyles.text)} 
                strokeWidth={2.25}
                style={colorStyles.style ? { color: colorStyles.style.color } : undefined}
              />
            </div>
            
            {isEditing ? (
              <div className="flex items-center gap-1 flex-1" onClick={e => e.stopPropagation()}>
                <input
                  ref={inputRef}
                  value={editValue}
                  onChange={e => setEditValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onBlur={handleSaveEdit}
                  className="flex-1 bg-secondary border border-sidebar-border rounded px-1.5 py-0.5 text-[12px] text-foreground outline-none focus:border-ring/50"
                />
                <button 
                  onClick={handleSaveEdit}
                  className="p-0.5 rounded hover:bg-sidebar-accent text-muted-foreground hover:text-foreground"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button 
                  onClick={handleCancelEdit}
                  className="p-0.5 rounded hover:bg-sidebar-accent text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <span className="text-[12px] text-foreground font-medium truncate">
                {project.name}
              </span>
            )}
          </CollapsibleTrigger>

          {!isEditing && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={cn(
                    "p-1.5 rounded-lg",
                    "opacity-0 group-hover:opacity-100",
                    "text-secondary-foreground hover:text-foreground hover:bg-accent",
                    "transition-opacity duration-100"
                  )}
                  onClick={e => e.stopPropagation()}
                >
                  <MoreHorizontal className="w-4 h-4" strokeWidth={2.25} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="end" 
                className="w-44 bg-popover border-sidebar-border"
              >
                <DropdownMenuItem onClick={() => setIsSettingsOpen(true)} className="text-foreground">
                  <Settings2 className="w-3.5 h-3.5 mr-2" strokeWidth={2.25} />
                  Customize
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleStartEdit} className="text-foreground">
                  <Pencil className="w-3.5 h-3.5 mr-2" strokeWidth={2.25} />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-sidebar-border" />
                <DropdownMenuItem 
                  onClick={onDeleteProject} 
                  className="text-destructive/70 focus:text-destructive focus:bg-destructive/10"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-2" strokeWidth={2.25} />
                  Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <CollapsibleContent>
          <div className="pl-5 space-y-0.5">
            {conversations.length === 0 ? (
              <p className="text-[11px] text-muted-foreground px-2 py-2 italic">
                No conversations yet
              </p>
            ) : (
              conversations.map(conversation => (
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
              ))
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Project Settings Dialog */}
      <ProjectSettingsDialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        project={project}
        onUpdate={onUpdateProject}
      />
    </>
  );
}
