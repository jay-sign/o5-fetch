import { useState } from 'react';
import { 
  Folder, Briefcase, Rocket, Star, Heart, 
  Zap, Target, Compass, Gem, Crown,
  Flame, Leaf, Moon, Sun, Cloud,
  Book, Code, Palette, Music, Camera,
  Plus,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectIcon, ProjectColor } from '@/types/conversation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateProject: (name: string, icon?: ProjectIcon, color?: ProjectColor) => void;
}

const ICONS: { icon: ProjectIcon; Icon: typeof Folder }[] = [
  { icon: 'folder', Icon: Folder },
  { icon: 'briefcase', Icon: Briefcase },
  { icon: 'rocket', Icon: Rocket },
  { icon: 'star', Icon: Star },
  { icon: 'heart', Icon: Heart },
  { icon: 'zap', Icon: Zap },
  { icon: 'target', Icon: Target },
  { icon: 'compass', Icon: Compass },
  { icon: 'gem', Icon: Gem },
  { icon: 'crown', Icon: Crown },
  { icon: 'flame', Icon: Flame },
  { icon: 'leaf', Icon: Leaf },
  { icon: 'moon', Icon: Moon },
  { icon: 'sun', Icon: Sun },
  { icon: 'cloud', Icon: Cloud },
  { icon: 'book', Icon: Book },
  { icon: 'code', Icon: Code },
  { icon: 'palette', Icon: Palette },
  { icon: 'music', Icon: Music },
  { icon: 'camera', Icon: Camera },
];

const COLORS: { color: ProjectColor; class: string; bg: string }[] = [
  { color: 'slate', class: 'bg-slate-500', bg: 'bg-slate-500/20' },
  { color: 'red', class: 'bg-red-500', bg: 'bg-red-500/20' },
  { color: 'orange', class: 'bg-orange-500', bg: 'bg-orange-500/20' },
  { color: 'amber', class: 'bg-amber-500', bg: 'bg-amber-500/20' },
  { color: 'lime', class: 'bg-lime-500', bg: 'bg-lime-500/20' },
  { color: 'emerald', class: 'bg-emerald-500', bg: 'bg-emerald-500/20' },
  { color: 'teal', class: 'bg-teal-500', bg: 'bg-teal-500/20' },
  { color: 'cyan', class: 'bg-cyan-500', bg: 'bg-cyan-500/20' },
  { color: 'blue', class: 'bg-blue-500', bg: 'bg-blue-500/20' },
  { color: 'violet', class: 'bg-violet-500', bg: 'bg-violet-500/20' },
  { color: 'purple', class: 'bg-purple-500', bg: 'bg-purple-500/20' },
  { color: 'pink', class: 'bg-pink-500', bg: 'bg-pink-500/20' },
  { color: 'rose', class: 'bg-rose-500', bg: 'bg-rose-500/20' },
];

export function getProjectIconComponent(icon?: ProjectIcon) {
  const found = ICONS.find(i => i.icon === icon);
  return found?.Icon || Folder;
}

export function getProjectColorClass(color?: ProjectColor) {
  const found = COLORS.find(c => c.color === color);
  return found?.class || 'bg-primary/50';
}

export function getProjectBgClass(color?: ProjectColor) {
  const found = COLORS.find(c => c.color === color);
  return found?.bg || 'bg-primary/10';
}

export function CreateProjectDialog({ 
  open, 
  onOpenChange, 
  onCreateProject 
}: CreateProjectDialogProps) {
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<ProjectIcon>('folder');
  const [selectedColor, setSelectedColor] = useState<ProjectColor>('blue');

  const handleCreate = () => {
    const trimmed = name.trim();
    if (trimmed) {
      onCreateProject(trimmed, selectedIcon, selectedColor);
      setName('');
      setSelectedIcon('folder');
      setSelectedColor('blue');
      onOpenChange(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && name.trim()) {
      e.preventDefault();
      handleCreate();
    }
  };

  const SelectedIconComponent = getProjectIconComponent(selectedIcon);
  const selectedColorBg = getProjectBgClass(selectedColor);
  const selectedColorClass = getProjectColorClass(selectedColor);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[380px] bg-[#151515] border-white/[0.08] gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-4">
          <DialogTitle className="text-base font-medium text-foreground/90">
            New Project
          </DialogTitle>
        </DialogHeader>

        <div className="px-5 pb-5 space-y-5">
          {/* Preview */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
              selectedColorBg
            )}>
              <SelectedIconComponent 
                className={cn("w-5 h-5", selectedColorClass.replace('bg-', 'text-').replace('/50', ''))} 
                strokeWidth={1.5} 
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground/80 truncate">
                {name || 'Project name'}
              </p>
              <p className="text-[11px] text-foreground/40">0 conversations</p>
            </div>
          </div>

          {/* Name Input */}
          <div className="space-y-2">
            <label className="text-[11px] text-foreground/50 uppercase tracking-wider font-medium">
              Name
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter project name..."
              autoFocus
              className="w-full bg-white/[0.05] border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-foreground/90 placeholder:text-foreground/30 outline-none focus:border-primary/40 transition-colors"
            />
          </div>

          {/* Icon Selection */}
          <div className="space-y-2">
            <label className="text-[11px] text-foreground/50 uppercase tracking-wider font-medium">
              Icon
            </label>
            <div className="grid grid-cols-10 gap-1">
              {ICONS.map(({ icon, Icon }) => (
                <button
                  key={icon}
                  onClick={() => setSelectedIcon(icon)}
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                    selectedIcon === icon 
                      ? cn("ring-1 ring-primary/50", selectedColorBg)
                      : "hover:bg-white/[0.06] text-foreground/40 hover:text-foreground/60"
                  )}
                >
                  <Icon 
                    className={cn(
                      "w-4 h-4",
                      selectedIcon === icon && selectedColorClass.replace('bg-', 'text-').replace('/50', '')
                    )} 
                    strokeWidth={1.5} 
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Color Selection */}
          <div className="space-y-2">
            <label className="text-[11px] text-foreground/50 uppercase tracking-wider font-medium">
              Color
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map(({ color, class: colorClass }) => (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={cn(
                    "w-7 h-7 rounded-full transition-all",
                    colorClass,
                    selectedColor === color 
                      ? "ring-2 ring-white/40 ring-offset-2 ring-offset-[#151515] scale-110" 
                      : "opacity-60 hover:opacity-100 hover:scale-105"
                  )}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={() => onOpenChange(false)}
              className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium text-foreground/60 hover:text-foreground/80 hover:bg-white/[0.04] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={!name.trim()}
              className={cn(
                "flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all",
                "flex items-center justify-center gap-2",
                name.trim()
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-white/[0.06] text-foreground/30"
              )}
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Create
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
