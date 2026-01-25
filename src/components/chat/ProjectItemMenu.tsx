import { forwardRef } from 'react';
import { Pencil, Trash2, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ProjectItemMenuProps {
  onRename: () => void;
  onDelete: () => void;
}

export const ProjectItemMenu = forwardRef<HTMLButtonElement, ProjectItemMenuProps>(
  function ProjectItemMenu({ onRename, onDelete }, ref) {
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
            "min-w-[140px] z-50",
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
          <DropdownMenuItem 
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="gap-2 text-[13px] text-destructive/70 focus:text-destructive focus:bg-destructive/10"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
);
