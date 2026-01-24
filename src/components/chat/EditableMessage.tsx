import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  // Use useLayoutEffect to measure and set dimensions before paint
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Set initial height based on content
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.max(44, textarea.scrollHeight)}px`;
      
      // Mark as ready to show with animation
      requestAnimationFrame(() => {
        setIsReady(true);
      });
    }
  }, []);

  // Auto-focus on mount - place cursor at end without selecting text
  useEffect(() => {
    if (textareaRef.current && isReady) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isReady]);

  // Smooth height adjustment on content change
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (textarea && isReady) {
      // Store current height for smooth transition
      const currentHeight = textarea.offsetHeight;
      textarea.style.height = 'auto';
      const newHeight = Math.max(44, textarea.scrollHeight);
      
      // Only animate if height actually changed
      if (currentHeight !== newHeight) {
        textarea.style.height = `${currentHeight}px`;
        requestAnimationFrame(() => {
          textarea.style.height = `${newHeight}px`;
        });
      } else {
        textarea.style.height = `${newHeight}px`;
      }
    }
  }, [editedContent, isReady]);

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

  const hasChanges = editedContent.trim() && editedContent.trim() !== content;

  return (
    <div 
      ref={containerRef}
      className={cn(
        "flex flex-col items-end",
        "transition-opacity duration-200",
        isReady ? "opacity-100" : "opacity-0"
      )}
    >
      {/* Textarea styled exactly like the message bubble */}
      <textarea
        ref={textareaRef}
        value={editedContent}
        onChange={(e) => setEditedContent(e.target.value)}
        onKeyDown={handleKeyDown}
        className={cn(
          "resize-none rounded-2xl px-4 py-3.5",
          "bg-foreground/[0.07]",
          "border border-primary/20",
          "text-foreground/95 text-[15px] leading-relaxed",
          "whitespace-pre-wrap break-words",
          "focus:outline-none focus:border-primary/40",
          "placeholder:text-foreground/30",
          "min-w-[140px] max-w-[85%] w-auto",
          "transition-[height,border-color] duration-150 ease-out"
        )}
        placeholder="Edit your message..."
        rows={1}
      />
      
      {/* Action buttons - sleek inline design */}
      <div className={cn(
        "flex items-center gap-1 mt-2 px-1",
        "transition-opacity duration-150",
        isReady ? "opacity-100" : "opacity-0"
      )}>
        <button
          onClick={onCancel}
          className={cn(
            "p-2 rounded-lg",
            "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[0.05]",
            "transition-all duration-200",
            "active:scale-95"
          )}
          title="Cancel (Esc)"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        
        <button
          onClick={handleSave}
          disabled={!hasChanges}
          className={cn(
            "p-2 rounded-lg",
            "transition-all duration-200",
            "active:scale-95",
            hasChanges
              ? "text-primary hover:bg-primary/10"
              : "text-foreground/20"
          )}
          title="Save (⌘+Enter)"
        >
          <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
