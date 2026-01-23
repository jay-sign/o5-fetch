import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Check, X } from 'lucide-react';

interface EditableMessageProps {
  content: string;
  onSave: (newContent: string) => void;
  onCancel: () => void;
}

export function EditableMessage({ content, onSave, onCancel }: EditableMessageProps) {
  const [editedContent, setEditedContent] = useState(content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus and select on mount
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      // Move cursor to end
      textareaRef.current.selectionStart = textareaRef.current.value.length;
      textareaRef.current.selectionEnd = textareaRef.current.value.length;
    }
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.max(textarea.scrollHeight, 60)}px`;
    }
  }, [editedContent]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (editedContent.trim()) {
        onSave(editedContent.trim());
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }, [editedContent, onSave, onCancel]);

  const handleSave = () => {
    if (editedContent.trim()) {
      onSave(editedContent.trim());
    }
  };

  const hasChanges = editedContent.trim() !== content.trim();
  const canSave = editedContent.trim() && hasChanges;

  return (
    <div className="w-full max-w-[85%] space-y-2">
      {/* Textarea styled to match the displayed message bubble */}
      <div className={cn(
        "rounded-2xl overflow-hidden",
        "bg-foreground/[0.07]",
        "border border-foreground/[0.08]",
        "ring-2 ring-foreground/[0.12]",
        "transition-all duration-200"
      )}>
        <textarea
          ref={textareaRef}
          value={editedContent}
          onChange={(e) => setEditedContent(e.target.value)}
          onKeyDown={handleKeyDown}
          className={cn(
            "w-full resize-none bg-transparent",
            "px-5 py-4",
            "text-foreground text-[16px] leading-relaxed",
            "focus:outline-none",
            "placeholder:text-foreground/30",
            "whitespace-pre-wrap break-words"
          )}
          placeholder="Edit your message..."
          rows={1}
        />
      </div>
      
      {/* Actions row */}
      <div className="flex items-center gap-1 justify-end pr-1">
        <span className="text-[11px] text-foreground/30 mr-2">
          ⌘+Enter to save · Esc to cancel
        </span>
        
        <button
          type="button"
          onClick={onCancel}
          className={cn(
            "p-2 rounded-lg",
            "text-foreground/40 hover:text-foreground/70",
            "hover:bg-foreground/[0.06]",
            "transition-all duration-200",
            "active:scale-95"
          )}
          title="Cancel (Esc)"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
        
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          className={cn(
            "p-2 rounded-lg",
            "transition-all duration-200",
            "active:scale-95",
            canSave
              ? "text-emerald-400 hover:bg-emerald-500/15"
              : "text-foreground/20"
          )}
          title="Save (⌘+Enter)"
        >
          <Check className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
