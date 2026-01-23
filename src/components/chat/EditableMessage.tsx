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
      textareaRef.current.select();
    }
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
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

  return (
    <div className="space-y-3">
      <textarea
        ref={textareaRef}
        value={editedContent}
        onChange={(e) => setEditedContent(e.target.value)}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full resize-none rounded-xl px-4 py-3",
          "bg-foreground/[0.03] border border-foreground/[0.08]",
          "text-foreground text-[15px] leading-[1.75]",
          "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30",
          "placeholder:text-foreground/30",
          "transition-all duration-200"
        )}
        placeholder="Edit your message..."
        rows={1}
      />
      
      <div className="flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={!editedContent.trim() || editedContent.trim() === content}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
            "text-[12px] font-medium",
            "transition-all duration-200",
            editedContent.trim() && editedContent.trim() !== content
              ? "bg-primary/10 text-primary hover:bg-primary/20"
              : "bg-foreground/[0.03] text-foreground/30 cursor-not-allowed"
          )}
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save & Submit</span>
        </button>
        
        <button
          onClick={onCancel}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
            "text-[12px] font-medium",
            "text-foreground/40 hover:text-foreground/60 hover:bg-foreground/[0.04]",
            "transition-all duration-200"
          )}
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel</span>
        </button>
        
        <span className="text-[11px] text-foreground/25 ml-2">
          ⌘+Enter to save • Esc to cancel
        </span>
      </div>
    </div>
  );
}
