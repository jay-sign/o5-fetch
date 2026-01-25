import { useState, useEffect, useRef } from 'react';
import { 
  Folder, Briefcase, Rocket, Star, Heart, 
  Zap, Target, Compass, Gem, Crown,
  Flame, Leaf, Moon, Sun, Cloud,
  Book, Code, Palette, Music, Camera,
  Settings2, Plus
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
  onUpdate: (updates: Partial<Pick<Project, 'icon' | 'color' | 'customColor'>>) => void;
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

const PRESET_COLORS: { color: Exclude<ProjectColor, 'custom'>; class: string; bg: string; text: string; hex: string }[] = [
  { color: 'slate', class: 'bg-slate-500', bg: 'bg-slate-500/20', text: 'text-slate-400', hex: '#64748b' },
  { color: 'red', class: 'bg-red-500', bg: 'bg-red-500/20', text: 'text-red-400', hex: '#ef4444' },
  { color: 'orange', class: 'bg-orange-500', bg: 'bg-orange-500/20', text: 'text-orange-400', hex: '#f97316' },
  { color: 'amber', class: 'bg-amber-500', bg: 'bg-amber-500/20', text: 'text-amber-400', hex: '#f59e0b' },
  { color: 'lime', class: 'bg-lime-500', bg: 'bg-lime-500/20', text: 'text-lime-400', hex: '#84cc16' },
  { color: 'emerald', class: 'bg-emerald-500', bg: 'bg-emerald-500/20', text: 'text-emerald-400', hex: '#10b981' },
  { color: 'teal', class: 'bg-teal-500', bg: 'bg-teal-500/20', text: 'text-teal-400', hex: '#14b8a6' },
  { color: 'cyan', class: 'bg-cyan-500', bg: 'bg-cyan-500/20', text: 'text-cyan-400', hex: '#06b6d4' },
  { color: 'blue', class: 'bg-blue-500', bg: 'bg-blue-500/20', text: 'text-blue-400', hex: '#3b82f6' },
  { color: 'violet', class: 'bg-violet-500', bg: 'bg-violet-500/20', text: 'text-violet-400', hex: '#8b5cf6' },
  { color: 'purple', class: 'bg-purple-500', bg: 'bg-purple-500/20', text: 'text-purple-400', hex: '#a855f7' },
  { color: 'pink', class: 'bg-pink-500', bg: 'bg-pink-500/20', text: 'text-pink-400', hex: '#ec4899' },
  { color: 'rose', class: 'bg-rose-500', bg: 'bg-rose-500/20', text: 'text-rose-400', hex: '#f43f5e' },
];

export function ProjectSettingsDialog({ 
  open, 
  onOpenChange, 
  project,
  onUpdate 
}: ProjectSettingsDialogProps) {
  const [selectedIcon, setSelectedIcon] = useState<ProjectIcon>(project.icon || 'folder');
  const [selectedColor, setSelectedColor] = useState<ProjectColor>(project.color || 'blue');
  const [customColor, setCustomColor] = useState<string>(project.customColor || '#3b82f6');
  const colorInputRef = useRef<HTMLInputElement>(null);

  // Sync state when project changes
  useEffect(() => {
    setSelectedIcon(project.icon || 'folder');
    setSelectedColor(project.color || 'blue');
    setCustomColor(project.customColor || '#3b82f6');
  }, [project]);

  const handleIconChange = (icon: ProjectIcon) => {
    setSelectedIcon(icon);
    onUpdate({ icon });
  };

  const handlePresetColorChange = (color: Exclude<ProjectColor, 'custom'>) => {
    setSelectedColor(color);
    onUpdate({ color, customColor: undefined });
  };

  const handleCustomColorChange = (hex: string) => {
    setCustomColor(hex);
    setSelectedColor('custom');
    onUpdate({ color: 'custom', customColor: hex });
  };

  const openColorPicker = () => {
    colorInputRef.current?.click();
  };

  const SelectedIconComponent = ICONS.find(i => i.icon === selectedIcon)?.Icon || Folder;
  
  // Get preview styles
  const getPreviewStyles = () => {
    if (selectedColor === 'custom') {
      return { 
        bg: { backgroundColor: `${customColor}20` },
        text: { color: customColor }
      };
    }
    const preset = PRESET_COLORS.find(c => c.color === selectedColor) || PRESET_COLORS[8];
    return { bg: preset.bg, text: preset.text };
  };

  const previewStyles = getPreviewStyles();
  const isCustomStyle = selectedColor === 'custom';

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
            <div 
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                !isCustomStyle && previewStyles.bg
              )}
              style={isCustomStyle ? previewStyles.bg as React.CSSProperties : undefined}
            >
              <SelectedIconComponent 
                className={cn("w-5 h-5", !isCustomStyle && previewStyles.text)} 
                strokeWidth={1.5}
                style={isCustomStyle ? previewStyles.text as React.CSSProperties : undefined}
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
                      ? "ring-1 ring-primary/50 bg-white/[0.08]"
                      : "hover:bg-white/[0.06] text-foreground/40 hover:text-foreground/60"
                  )}
                >
                  <Icon 
                    className={cn(
                      "w-4 h-4",
                      selectedIcon === icon && "text-foreground/80"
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
              {PRESET_COLORS.map(({ color, class: colorClass }) => (
                <button
                  key={color}
                  onClick={() => handlePresetColorChange(color)}
                  className={cn(
                    "w-7 h-7 rounded-full transition-all",
                    colorClass,
                    selectedColor === color 
                      ? "ring-2 ring-white/40 ring-offset-2 ring-offset-[#151515] scale-110" 
                      : "opacity-60 hover:opacity-100 hover:scale-105"
                  )}
                />
              ))}
              
              {/* Custom Color Button */}
              <button
                onClick={openColorPicker}
                className={cn(
                  "w-7 h-7 rounded-full transition-all flex items-center justify-center relative overflow-hidden",
                  "border-2 border-dashed border-white/20 hover:border-white/40",
                  selectedColor === 'custom' 
                    ? "ring-2 ring-white/40 ring-offset-2 ring-offset-[#151515] scale-110" 
                    : "hover:scale-105"
                )}
                style={selectedColor === 'custom' ? { backgroundColor: customColor } : undefined}
              >
                {selectedColor !== 'custom' && (
                  <Plus className="w-3 h-3 text-foreground/40" strokeWidth={2} />
                )}
              </button>
              
              {/* Hidden color input */}
              <input
                ref={colorInputRef}
                type="color"
                value={customColor}
                onChange={(e) => handleCustomColorChange(e.target.value)}
                className="sr-only"
              />
            </div>
            
            {/* Show custom color hex when selected */}
            {selectedColor === 'custom' && (
              <div className="flex items-center gap-2 mt-2">
                <div 
                  className="w-5 h-5 rounded-md border border-white/10"
                  style={{ backgroundColor: customColor }}
                />
                <input
                  type="text"
                  value={customColor}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^#[0-9A-Fa-f]{0,6}$/.test(val)) {
                      setCustomColor(val);
                      if (val.length === 7) {
                        onUpdate({ color: 'custom', customColor: val });
                      }
                    }
                  }}
                  className="flex-1 bg-white/[0.05] border border-white/[0.08] rounded-md px-2 py-1 text-xs text-foreground/70 font-mono uppercase outline-none focus:border-primary/40"
                  placeholder="#000000"
                  maxLength={7}
                />
              </div>
            )}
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
