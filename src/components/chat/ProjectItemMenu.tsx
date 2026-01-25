import { forwardRef, useState } from 'react';
import { Pencil, Trash2, MoreHorizontal, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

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

interface ProjectItemMenuProps {
  projectColor: string;
  onRename: () => void;
  onChangeColor: (color: string) => void;
  onDelete: () => void;
}

export const ProjectItemMenu = forwardRef<HTMLButtonElement, ProjectItemMenuProps>(
  function ProjectItemMenu({ projectColor, onRename, onChangeColor, onDelete }, ref) {
    const [colorPickerOpen, setColorPickerOpen] = useState(false);
    
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={ref}
            className={cn(
              "p-1 rounded-md transition-all duration-200",
              "text-muted-foreground/30 hover:text-foreground/60",
              "hover:bg-white/[0.06]",
              "opacity-0 group-hover:opacity-100",
              "focus:opacity-100 focus:outline-none"
            )}
            onClick={e => e.stopPropagation()}
          >
            <MoreHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="end" 
          sideOffset={4}
          className={cn(
            "min-w-[160px] z-50",
            "bg-[#1a1a1a] border-white/[0.08]",
            "shadow-xl shadow-black/40"
          )}
        >
          <DropdownMenuItem 
            onClick={(e) => { e.stopPropagation(); onRename(); }}
            className="gap-2 text-[13px] text-foreground/70 focus:text-foreground focus:bg-white/[0.06]"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
            Rename
          </DropdownMenuItem>
          
          {/* Color picker as popover inside dropdown */}
          <Popover open={colorPickerOpen} onOpenChange={setColorPickerOpen}>
            <PopoverTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors",
                  "gap-2 text-[13px] text-foreground/70 hover:text-foreground hover:bg-white/[0.06]"
                )}
              >
                <Palette className="w-3.5 h-3.5" strokeWidth={1.5} />
                Change color
              </button>
            </PopoverTrigger>
            <PopoverContent 
              side="right" 
              align="start"
              sideOffset={8}
              className={cn(
                "w-auto p-2",
                "bg-[#1a1a1a] border-white/[0.08]",
                "shadow-xl shadow-black/40"
              )}
            >
              <div className="flex gap-1.5">
                {PROJECT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeColor(color);
                      setColorPickerOpen(false);
                    }}
                    className={cn(
                      "w-6 h-6 rounded-full transition-all hover:scale-110",
                      projectColor === color && "ring-2 ring-white/40 ring-offset-2 ring-offset-[#1a1a1a]"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </PopoverContent>
          </Popover>

          <DropdownMenuSeparator className="bg-white/[0.06]" />
          <DropdownMenuItem 
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="gap-2 text-[13px] text-destructive/70 focus:text-destructive focus:bg-destructive/10"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            Delete project
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
);
