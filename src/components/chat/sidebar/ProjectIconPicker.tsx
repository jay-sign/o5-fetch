import { 
  Folder, Briefcase, Rocket, Star, Heart, 
  Zap, Target, Compass, Gem, Crown,
  Flame, Leaf, Moon, Sun, Cloud,
  Book, Code, Palette, Music, Camera,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectIcon, ProjectColor } from '@/types/conversation';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface ProjectIconPickerProps {
  icon?: ProjectIcon;
  color?: ProjectColor;
  onIconChange: (icon: ProjectIcon) => void;
  onColorChange: (color: ProjectColor) => void;
  children: React.ReactNode;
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

const COLORS: { color: ProjectColor; class: string }[] = [
  { color: 'slate', class: 'bg-slate-500' },
  { color: 'red', class: 'bg-red-500' },
  { color: 'orange', class: 'bg-orange-500' },
  { color: 'amber', class: 'bg-amber-500' },
  { color: 'lime', class: 'bg-lime-500' },
  { color: 'emerald', class: 'bg-emerald-500' },
  { color: 'teal', class: 'bg-teal-500' },
  { color: 'cyan', class: 'bg-cyan-500' },
  { color: 'blue', class: 'bg-blue-500' },
  { color: 'violet', class: 'bg-violet-500' },
  { color: 'purple', class: 'bg-purple-500' },
  { color: 'pink', class: 'bg-pink-500' },
  { color: 'rose', class: 'bg-rose-500' },
];

export function getProjectColorClass(color?: ProjectColor) {
  const found = COLORS.find(c => c.color === color);
  return found?.class || 'bg-primary/50';
}

export function ProjectIconPicker({
  icon = 'folder',
  color = 'blue',
  onIconChange,
  onColorChange,
  children,
}: ProjectIconPickerProps) {
  const selectedColorClass = getProjectColorClass(color);

  return (
    <Popover>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent 
        className="w-[220px] p-3 bg-popover border-border" 
        align="start"
        sideOffset={4}
      >
        <div className="space-y-3">
          {/* Icon Grid */}
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-2 block">
              Icon
            </label>
            <div className="grid grid-cols-5 gap-1">
              {ICONS.map(({ icon: iconName, Icon }) => (
                <button
                  key={iconName}
                  onClick={() => onIconChange(iconName)}
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                    icon === iconName 
                      ? cn("ring-1 ring-border bg-surface-2", selectedColorClass.replace('bg-', 'text-').replace('-500', '-400'))
                      : "hover:bg-surface-hover text-muted-foreground hover:text-secondary-foreground"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={2.25} />
                </button>
              ))}
            </div>
          </div>

          {/* Color Row */}
          <div>
            <label className="text-[10px] text-foreground/40 uppercase tracking-wider font-medium mb-2 block">
              Color
            </label>
            <div className="flex flex-wrap gap-1">
              {COLORS.map(({ color: colorName, class: colorClass }) => (
                <button
                  key={colorName}
                  onClick={() => onColorChange(colorName)}
                  className={cn(
                    "w-6 h-6 rounded-full transition-all",
                    colorClass,
                    color === colorName 
                      ? "ring-2 ring-foreground/40 ring-offset-1 ring-offset-popover scale-110" 
                      : "opacity-50 hover:opacity-100 hover:scale-105"
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
