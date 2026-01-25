import { forwardRef } from 'react';
import { Pin, PinOff, Pencil, FolderInput, Trash2, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ChatItemMenuProps {
  isPinned: boolean;
  onPin: () => void;
  onRename: () => void;
  onMoveToProject: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

export const ChatItemMenu = forwardRef<HTMLButtonElement, ChatItemMenuProps>(
  function ChatItemMenu({ isPinned, onPin, onRename, onMoveToProject, onDelete, disabled }, ref) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={ref}
            disabled={disabled}
            className={cn(
              "p-1 rounded-md transition-all duration-200",
              "text-muted-foreground/30 hover:text-foreground/60",
              "hover:bg-white/[0.06]",
              "opacity-0 group-hover:opacity-100",
              "focus:opacity-100 focus:outline-none",
              "disabled:pointer-events-none disabled:opacity-30"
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
            onClick={(e) => { e.stopPropagation(); onPin(); }}
            className="gap-2 text-[13px] text-foreground/70 focus:text-foreground focus:bg-white/[0.06]"
          >
            {isPinned ? (
              <>
                <PinOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                Unpin
              </>
            ) : (
              <>
                <Pin className="w-3.5 h-3.5" strokeWidth={1.5} />
                Pin to top
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem 
            onClick={(e) => { e.stopPropagation(); onRename(); }}
            className="gap-2 text-[13px] text-foreground/70 focus:text-foreground focus:bg-white/[0.06]"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem 
            onClick={(e) => { e.stopPropagation(); onMoveToProject(); }}
            className="gap-2 text-[13px] text-foreground/70 focus:text-foreground focus:bg-white/[0.06]"
          >
            <FolderInput className="w-3.5 h-3.5" strokeWidth={1.5} />
            Move to project
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-white/[0.06]" />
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
