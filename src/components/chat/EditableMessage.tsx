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
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    initialDimensions || null
  );
  const [isReady, setIsReady] = useState(false);

  // Measure and set initial dimensions synchronously to prevent flash
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // If we have initial dimensions, use them but ensure minimum sizes
    // Otherwise calculate based on content
    if (initialDimensions) {
      // Ensure edit box is at least 280px wide for comfortable editing
      const width = Math.max(280, initialDimensions.width);
      const height = Math.max(52, initialDimensions.height);
      setDimensions({ width, height });
    } else {
      // Calculate based on content
      textarea.style.height = 'auto';
      textarea.style.width = 'auto';
      const scrollHeight = Math.max(52, textarea.scrollHeight);
      const scrollWidth = Math.min(600, Math.max(280, textarea.scrollWidth + 32));
      setDimensions({ width: scrollWidth, height: scrollHeight });
    }
    
    // Small delay for smooth appearance
    requestAnimationFrame(() => {
      setIsReady(true);
    });
  }, [initialDimensions]);

  // Auto-focus on mount - place cursor at end
  useEffect(() => {
    if (textareaRef.current && isReady) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isReady]);

  // Auto-resize height on content change (smooth transition)
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea || !dimensions) return;

    // Temporarily reset to measure actual content height
    const currentHeight = textarea.style.height;
    textarea.style.height = 'auto';
    const newHeight = Math.max(44, textarea.scrollHeight);
    textarea.style.height = currentHeight; // Restore for transition

    // Update dimensions with new height (width stays constant during edit)
    if (newHeight !== dimensions.height) {
      setDimensions(prev => prev ? { ...prev, height: newHeight } : null);
    }
  }, [editedContent, dimensions?.height]);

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
        "flex flex-col items-end",
        "transition-opacity duration-150",
        isReady ? "opacity-100" : "opacity-0"
      )}
    >
      {/* Textarea styled exactly like the message bubble */}
      <textarea
        ref={textareaRef}
        value={editedContent}
        onChange={(e) => setEditedContent(e.target.value)}
        onKeyDown={handleKeyDown}
        style={{
          width: dimensions?.width ? `${dimensions.width}px` : 'auto',
          height: dimensions?.height ? `${dimensions.height}px` : 'auto',
        }}
        className={cn(
          "resize-none rounded-2xl px-3.5 py-2.5",
          "bg-foreground/[0.07]",
          "border border-primary/20",
          "text-foreground/95 text-[15px] leading-relaxed",
          "whitespace-pre-wrap break-words",
          "focus:outline-none focus:border-primary/40",
          "placeholder:text-foreground/30",
          "min-w-[280px] max-w-[600px]",
          "transition-[height,border-color] duration-150 ease-out",
          "overflow-hidden" // Hide scrollbar - height auto-adjusts
        )}
        placeholder="Edit your message..."
      />
      
      {/* Action buttons */}
      <div className={cn(
        "flex items-center gap-1 mt-2 px-1 justify-end",
        "transition-opacity duration-150 delay-75",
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
          disabled={!canSave}
          className={cn(
            "p-2 rounded-lg",
            "transition-all duration-200",
            "active:scale-95",
            canSave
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
});

EditableMessage.displayName = 'EditableMessage';
