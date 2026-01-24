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
  const measureRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | undefined>(undefined);

  // Measure initial content width
  useEffect(() => {
    if (measureRef.current) {
      // Add padding to match textarea (px-4 = 32px total)
      const measuredWidth = measureRef.current.offsetWidth + 32;
      // Clamp between min and max
      setWidth(Math.max(120, Math.min(measuredWidth, 600)));
    }
  }, []);

  // Auto-focus on mount - place cursor at end without selecting text
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      // Move cursor to end of text instead of selecting
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, []);

  // Auto-resize textarea height - reset to 0 first for accurate measurement
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Reset to 0 to get accurate scrollHeight measurement
      textarea.style.height = '0px';
      // Use the actual content height, with a minimum of 44px (single line)
      const contentHeight = Math.max(44, textarea.scrollHeight);
      textarea.style.height = `${contentHeight}px`;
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
    <div className="inline-flex flex-col items-end">
      {/* Hidden span to measure original content width */}
      <span
        ref={measureRef}
        className="absolute invisible whitespace-pre-wrap break-words text-[15px] leading-relaxed max-w-[600px]"
        aria-hidden="true"
      >
        {content}
      </span>
      
      {/* Textarea styled exactly like the message bubble */}
      <textarea
        ref={textareaRef}
        value={editedContent}
        onChange={(e) => setEditedContent(e.target.value)}
        onKeyDown={handleKeyDown}
        style={{ width: width ? `${width}px` : 'auto' }}
        className={cn(
          "resize-none rounded-2xl px-4 py-3",
          "bg-foreground/[0.06]",
          "backdrop-blur-sm",
          "text-foreground text-[15px] leading-relaxed",
          "whitespace-pre-wrap break-words",
          "focus:outline-none focus:ring-1 focus:ring-primary/20",
          "placeholder:text-foreground/30",
          "min-w-[120px] max-w-[600px]"
        )}
        placeholder="Edit your message..."
      />
      
      {/* Action buttons - positioned below like normal message actions */}
      <div className="flex items-center gap-0.5 mt-1.5 px-1 justify-end">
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
              : "text-foreground/20"
          )}
          title="Save (⌘+Enter)"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
