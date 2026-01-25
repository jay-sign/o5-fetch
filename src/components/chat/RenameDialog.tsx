import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RenameDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentName: string;
  onRename: (newName: string) => void;
}

export function RenameDialog({ isOpen, onClose, currentName, onRename }: RenameDialogProps) {
  const [name, setName] = useState(currentName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentName);
      // Focus and select all text after a short delay
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen, currentName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed && trimmed !== currentName) {
      onRename(trimmed);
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
          "w-full max-w-sm mx-4 p-4 rounded-xl",
          "bg-[#1a1a1a] border border-white/[0.08]",
          "shadow-2xl shadow-black/40"
        )}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-foreground/80">Rename Chat</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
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
            placeholder="Chat name..."
            maxLength={100}
          />
          
          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={onClose}
              className={cn(
                "flex-1 px-3 py-2 rounded-lg text-sm",
                "bg-white/[0.04] hover:bg-white/[0.08]",
                "text-foreground/60 hover:text-foreground/80",
                "border border-white/[0.06] hover:border-white/[0.1]",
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
                "border border-white/[0.1] hover:border-white/[0.15]",
                "transition-colors",
                "disabled:opacity-40 disabled:pointer-events-none"
              )}
            >
              Rename
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
