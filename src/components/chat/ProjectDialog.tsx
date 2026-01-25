import { useState, useEffect, useRef } from 'react';
import { X, FolderPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Project } from '@/types/conversation';

const PROJECT_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
];

interface ProjectDialogProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  onCreateProject: (name: string, color: string) => void;
  onSelectProject: (projectId: string | null) => void;
  onDeleteProject?: (projectId: string) => void;
  currentProjectId?: string | null;
  mode: 'create' | 'move';
}

export function ProjectDialog({ 
  isOpen, 
  onClose, 
  projects, 
  onCreateProject, 
  onSelectProject,
  onDeleteProject,
  currentProjectId,
  mode 
}: ProjectDialogProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PROJECT_COLORS[0]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && mode === 'create') {
      setIsCreating(true);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setIsCreating(false);
    }
    setNewName('');
    setSelectedColor(PROJECT_COLORS[0]);
  }, [isOpen, mode]);

  useEffect(() => {
    if (isCreating) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isCreating]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed) {
      onCreateProject(trimmed, selectedColor);
      setNewName('');
      setIsCreating(false);
      if (mode === 'create') {
        onClose();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (isCreating && mode === 'move') {
        setIsCreating(false);
      } else {
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className={cn(
          "w-full max-w-sm mx-4 rounded-xl",
          "bg-[#1a1a1a] border border-white/[0.08]",
          "shadow-2xl shadow-black/40",
          "overflow-hidden"
        )}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <h3 className="text-sm font-medium text-foreground/80">
            {mode === 'create' ? 'New Project' : 'Move to Project'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-3 max-h-[60vh] overflow-y-auto">
          {/* Project List (for move mode) */}
          {mode === 'move' && !isCreating && (
            <div className="space-y-1 mb-2">
              {/* No project option */}
              <button
                onClick={() => {
                  onSelectProject(null);
                  onClose();
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left",
                  "hover:bg-white/[0.06] transition-colors",
                  !currentProjectId && "bg-white/[0.08]"
                )}
              >
                <div className="w-3 h-3 rounded-sm bg-foreground/20" />
                <span className="text-[13px] text-foreground/60">No project</span>
              </button>
              
              {projects.map(project => (
                <button
                  key={project.id}
                  onClick={() => {
                    onSelectProject(project.id);
                    onClose();
                  }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left group",
                    "hover:bg-white/[0.06] transition-colors",
                    currentProjectId === project.id && "bg-white/[0.08]"
                  )}
                >
                  <div 
                    className="w-3 h-3 rounded-sm flex-shrink-0" 
                    style={{ backgroundColor: project.color || PROJECT_COLORS[0] }} 
                  />
                  <span className="text-[13px] text-foreground/70 flex-1 truncate">
                    {project.name}
                  </span>
                  {onDeleteProject && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(project.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-foreground/30 hover:text-destructive/60 transition-all"
                    >
                      <X className="w-3 h-3" strokeWidth={1.5} />
                    </button>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Create new project form */}
          {isCreating ? (
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                ref={inputRef}
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={handleKeyDown}
                className={cn(
                  "w-full px-3 py-2.5 rounded-lg text-sm",
                  "bg-white/[0.04] border border-white/[0.08]",
                  "text-foreground/90 placeholder:text-foreground/30",
                  "focus:outline-none focus:ring-1 focus:ring-white/20 focus:border-white/15",
                  "transition-colors"
                )}
                placeholder="Project name..."
                maxLength={50}
              />
              
              {/* Color picker */}
              <div className="flex gap-1.5">
                {PROJECT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={cn(
                      "w-6 h-6 rounded-full transition-all",
                      selectedColor === color && "ring-2 ring-white/40 ring-offset-2 ring-offset-[#1a1a1a]"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              
              <div className="flex gap-2">
                {mode === 'move' && (
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className={cn(
                      "flex-1 px-3 py-2 rounded-lg text-sm",
                      "bg-white/[0.04] hover:bg-white/[0.08]",
                      "text-foreground/60 hover:text-foreground/80",
                      "border border-white/[0.06]",
                      "transition-colors"
                    )}
                  >
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className={cn(
                    "flex-1 px-3 py-2 rounded-lg text-sm font-medium",
                    "bg-white/[0.08] hover:bg-white/[0.12]",
                    "text-foreground/80 hover:text-foreground",
                    "border border-white/[0.1]",
                    "transition-colors",
                    "disabled:opacity-40 disabled:pointer-events-none"
                  )}
                >
                  Create
                </button>
              </div>
            </form>
          ) : mode === 'move' && (
            <button
              onClick={() => setIsCreating(true)}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg",
                "bg-white/[0.04] hover:bg-white/[0.08]",
                "border border-dashed border-white/[0.1] hover:border-white/[0.15]",
                "text-foreground/50 hover:text-foreground/70",
                "transition-colors"
              )}
            >
              <FolderPlus className="w-4 h-4" strokeWidth={1.5} />
              <span className="text-[13px]">Create new project</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
