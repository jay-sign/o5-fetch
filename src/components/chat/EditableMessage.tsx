import { useState, useRef, useEffect, useCallback, useLayoutEffect, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Check, X } from 'lucide-react';

interface EditableMessageProps {
  content: string;
  onSave: (newContent: string) => void;
  onCancel: () => void;
  /** Initial dimensions from the original bubble for seamless transition */
  initialDimensions?: { width: number; height: number };
}

export const EditableMessage = forwardRef<HTMLDivElement, EditableMessageProps>(
  function EditableMessage({ content, onSave, onCancel, initialDimensions }, ref) {
  const [editedContent, setEditedContent] = useState(content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  // Measure and set initial height synchronously to prevent flash
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // Calculate height based on content - minimum comfortable height
    textarea.style.height = 'auto';
    const scrollHeight = Math.max(80, textarea.scrollHeight);
    textarea.style.height = `${scrollHeight}px`;
    
    // Small delay for smooth appearance
    requestAnimationFrame(() => {
      setIsReady(true);
    });
  }, []);

  // Auto-focus on mount - place cursor at end
  useEffect(() => {
    if (textareaRef.current && isReady) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isReady]);

  // Auto-resize height on content change
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    const newHeight = Math.max(80, textarea.scrollHeight);
    textarea.style.height = `${newHeight}px`;
  }, [editedContent]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (editedContent.trim() && editedContent.trim() !== content) {
        onSave(editedContent.trim());
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }, [editedContent, content, onSave, onCancel]);

  const handleSave = () => {
    if (editedContent.trim() && editedContent.trim() !== content) {
      onSave(editedContent.trim());
    }
  };

  const canSave = editedContent.trim() && editedContent.trim() !== content;

  return (
    <div 
      ref={ref || containerRef}
      className={cn(
        "w-full",
        "transition-opacity duration-150",
        isReady ? "opacity-100" : "opacity-0"
      )}
    >
      {/* Full-width edit container */}
      <div className={cn(
        "w-full rounded-2xl overflow-hidden",
        "bg-foreground/[0.04]",
        "border border-primary/20",
        "focus-within:border-primary/40",
        "transition-colors duration-200"
      )}>
        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={editedContent}
          onChange={(e) => setEditedContent(e.target.value)}
          onKeyDown={handleKeyDown}
          className={cn(
            "w-full resize-none px-4 py-3",
            "bg-transparent",
            "text-foreground/95 text-[15px] leading-relaxed",
            "whitespace-pre-wrap break-words",
            "focus:outline-none",
            "placeholder:text-foreground/30",
            "min-h-[80px] max-h-[400px]",
            "overflow-y-auto"
          )}
          placeholder="Edit your message..."
        />
        
        {/* Action bar */}
        <div className={cn(
          "flex items-center justify-between gap-2 px-3 py-2",
          "border-t border-white/[0.04]",
          "bg-foreground/[0.02]"
        )}>
          {/* Hint text */}
          <span className="text-[11px] text-foreground/30">
            <span className="text-foreground/40">⌘+Enter</span> to save · <span className="text-foreground/40">Esc</span> to cancel
          </span>
          
          {/* Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={onCancel}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
                "text-[12px] font-medium",
                "text-foreground/50 hover:text-foreground/70",
                "hover:bg-foreground/[0.05]",
                "transition-all duration-200",
                "active:scale-[0.98]"
              )}
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              Cancel
            </button>
            
            <button
              onClick={handleSave}
              disabled={!canSave}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
                "text-[12px] font-medium",
                "transition-all duration-200",
                "active:scale-[0.98]",
                canSave
                  ? "bg-primary/10 text-primary hover:bg-primary/15"
                  : "text-foreground/20 bg-foreground/[0.02]"
              )}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

EditableMessage.displayName = 'EditableMessage';
