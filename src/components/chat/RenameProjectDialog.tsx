import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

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

interface RenameProjectDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentName: string;
  currentColor: string;
  onRename: (newName: string, newColor: string) => void;
}

export function RenameProjectDialog({ 
  isOpen, 
  onClose, 
  currentName, 
  currentColor,
  onRename 
}: RenameProjectDialogProps) {
  const [name, setName] = useState(currentName);
  const [selectedColor, setSelectedColor] = useState(currentColor || PROJECT_COLORS[0]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentName);
      setSelectedColor(currentColor || PROJECT_COLORS[0]);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen, currentName, currentColor]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed && trimmed !== currentName) {
      onRename(trimmed, selectedColor);
    } else if (selectedColor !== currentColor) {
      onRename(currentName, selectedColor);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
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
            Edit Project
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 space-y-3">
          <input
            ref={inputRef}
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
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
            <button
              type="button"
              onClick={onClose}
              className={cn(
                "flex-1 px-3 py-2 rounded-lg text-sm",
                "bg-white/[0.04] hover:bg-white/[0.08]",
                "text-foreground/60 hover:text-foreground/80",
                "border border-white/[0.06]",
                "transition-colors"
              )}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className={cn(
                "flex-1 px-3 py-2 rounded-lg text-sm font-medium",
                "bg-white/[0.08] hover:bg-white/[0.12]",
                "text-foreground/80 hover:text-foreground",
                "border border-white/[0.1]",
                "transition-colors",
                "disabled:opacity-40 disabled:pointer-events-none"
              )}
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
