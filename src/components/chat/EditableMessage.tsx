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
    <div className="space-y-2">
      <textarea
        ref={textareaRef}
        value={editedContent}
        onChange={(e) => setEditedContent(e.target.value)}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full resize-none rounded-2xl px-4 py-3",
          "bg-foreground/[0.06]",
          "text-foreground text-[15px] leading-relaxed",
          "focus:outline-none focus:ring-1 focus:ring-foreground/10",
          "placeholder:text-foreground/30",
          "transition-all duration-200"
        )}
        placeholder="Edit your message..."
        rows={1}
      />
      
      <div className="flex items-center gap-0.5 justify-end">
        <button
          onClick={onCancel}
          className={cn(
            "p-1.5 rounded-md",
            "text-foreground/30 hover:text-foreground/50 hover:bg-foreground/[0.04]",
            "transition-all duration-200"
          )}
          title="Cancel (Esc)"
        >
          <X className="w-3.5 h-3.5" />
        </button>
        
        <button
          onClick={handleSave}
          disabled={!editedContent.trim() || editedContent.trim() === content}
          className={cn(
            "p-1.5 rounded-md",
            "transition-all duration-200",
            editedContent.trim() && editedContent.trim() !== content
              ? "text-primary hover:bg-primary/10"
              : "text-foreground/20 cursor-not-allowed"
          )}
          title="Save (⌘+Enter)"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
