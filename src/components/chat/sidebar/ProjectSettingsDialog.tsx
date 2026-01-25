import { useState, useEffect } from 'react';
import { 
  Folder, Briefcase, Rocket, Star, Heart, 
  Zap, Target, Compass, Gem, Crown,
  Flame, Leaf, Moon, Sun, Cloud,
  Book, Code, Palette, Music, Camera,
  Settings2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Project, ProjectIcon, ProjectColor } from '@/types/conversation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ProjectSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  onUpdate: (updates: Partial<Pick<Project, 'icon' | 'color'>>) => void;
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

const COLORS: { color: ProjectColor; class: string; bg: string; text: string }[] = [
  { color: 'slate', class: 'bg-slate-500', bg: 'bg-slate-500/20', text: 'text-slate-400' },
  { color: 'red', class: 'bg-red-500', bg: 'bg-red-500/20', text: 'text-red-400' },
  { color: 'orange', class: 'bg-orange-500', bg: 'bg-orange-500/20', text: 'text-orange-400' },
  { color: 'amber', class: 'bg-amber-500', bg: 'bg-amber-500/20', text: 'text-amber-400' },
  { color: 'lime', class: 'bg-lime-500', bg: 'bg-lime-500/20', text: 'text-lime-400' },
  { color: 'emerald', class: 'bg-emerald-500', bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
  { color: 'teal', class: 'bg-teal-500', bg: 'bg-teal-500/20', text: 'text-teal-400' },
  { color: 'cyan', class: 'bg-cyan-500', bg: 'bg-cyan-500/20', text: 'text-cyan-400' },
  { color: 'blue', class: 'bg-blue-500', bg: 'bg-blue-500/20', text: 'text-blue-400' },
  { color: 'violet', class: 'bg-violet-500', bg: 'bg-violet-500/20', text: 'text-violet-400' },
  { color: 'purple', class: 'bg-purple-500', bg: 'bg-purple-500/20', text: 'text-purple-400' },
  { color: 'pink', class: 'bg-pink-500', bg: 'bg-pink-500/20', text: 'text-pink-400' },
  { color: 'rose', class: 'bg-rose-500', bg: 'bg-rose-500/20', text: 'text-rose-400' },
];

export function ProjectSettingsDialog({ 
  open, 
  onOpenChange, 
  project,
  onUpdate 
}: ProjectSettingsDialogProps) {
  const [selectedIcon, setSelectedIcon] = useState<ProjectIcon>(project.icon || 'folder');
  const [selectedColor, setSelectedColor] = useState<ProjectColor>(project.color || 'blue');

  // Sync state when project changes
  useEffect(() => {
    setSelectedIcon(project.icon || 'folder');
    setSelectedColor(project.color || 'blue');
  }, [project]);

  const handleIconChange = (icon: ProjectIcon) => {
    setSelectedIcon(icon);
    onUpdate({ icon });
  };

  const handleColorChange = (color: ProjectColor) => {
    setSelectedColor(color);
    onUpdate({ color });
  };

  const SelectedIconComponent = ICONS.find(i => i.icon === selectedIcon)?.Icon || Folder;
  const selectedColorStyles = COLORS.find(c => c.color === selectedColor) || COLORS[8];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[360px] bg-[#151515] border-white/[0.08] gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-4">
          <DialogTitle className="text-base font-medium text-foreground/90 flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-foreground/50" strokeWidth={1.5} />
            Project Settings
          </DialogTitle>
        </DialogHeader>

        <div className="px-5 pb-5 space-y-5">
          {/* Preview */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
              selectedColorStyles.bg
            )}>
              <SelectedIconComponent 
                className={cn("w-5 h-5", selectedColorStyles.text)} 
                strokeWidth={1.5} 
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground/80 truncate">
                {project.name}
              </p>
              <p className="text-[11px] text-foreground/40">Preview</p>
            </div>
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
                  onClick={() => handleIconChange(icon)}
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                    selectedIcon === icon 
                      ? cn("ring-1 ring-primary/50", selectedColorStyles.bg)
                      : "hover:bg-white/[0.06] text-foreground/40 hover:text-foreground/60"
                  )}
                >
                  <Icon 
                    className={cn(
                      "w-4 h-4",
                      selectedIcon === icon && selectedColorStyles.text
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
                  onClick={() => handleColorChange(color)}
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

          {/* Done Button */}
          <div className="pt-2">
            <button
              onClick={() => onOpenChange(false)}
              className="w-full px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] text-foreground/70 hover:bg-white/[0.1] hover:text-foreground/90 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
