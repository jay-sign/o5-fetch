import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { FileText, Pencil, Copy, Check, X } from 'lucide-react';
import type { Message, FileAttachment } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { copyToClipboard } from '@/lib/export';

interface UserBubbleProps {
  message: Message;
  onEdit?: (newContent: string) => void;
  onNavigateBranch?: (index: number) => void;
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UserBubble({ message, onEdit, onNavigateBranch }: UserBubbleProps) {
  const { content, attachments, siblingIds, siblingIndex } = message;
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(content);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const isImage = (type: string) => type.startsWith('image/');
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;

  // Auto-focus and auto-resize on edit mode
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
      // Auto-resize
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [isEditing]);

  // Auto-resize on content change
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [editedContent]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  }, [editedContent, content]);

  const handleSave = () => {
    if (editedContent.trim() && editedContent.trim() !== content && onEdit) {
      onEdit(editedContent.trim());
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedContent(content);
    setIsEditing(false);
  };

  const handleStartEdit = () => {
    setEditedContent(content);
    setIsEditing(true);
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(content, 'Message');
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const canSave = editedContent.trim() && editedContent.trim() !== content;
  
  return (
    <div className="flex justify-end animate-fade-in">
      <div className="max-w-[85%] min-w-0 flex flex-col items-end">
        {/* Attachments */}
        {attachments && attachments.length > 0 && (
          <div className="flex gap-2 flex-wrap justify-end mb-2">
            {attachments.map(attachment => (
              <div
                key={attachment.id}
                className={cn(
                  "rounded-lg overflow-hidden",
                  "bg-foreground/[0.04] border border-foreground/[0.08]",
                  isImage(attachment.type) ? "w-32 h-32" : "px-2.5 py-2 flex items-center gap-2"
                )}
              >
                {isImage(attachment.type) ? (
                  <img 
                    src={attachment.url} 
                    alt={attachment.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5 text-foreground/40 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[12px] text-foreground/60 truncate max-w-[140px]">
                        {attachment.name}
                      </p>
                      <p className="text-[10px] text-foreground/30">
                        {formatFileSize(attachment.size)}
                      </p>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
        
        {/* Message bubble - same container whether editing or not */}
        {content && (
          <div className={cn(
            "px-4 py-3 rounded-2xl",
            "bg-foreground/[0.06]",
            "backdrop-blur-sm",
            "w-full"
          )}>
            {isEditing ? (
              <textarea
                ref={textareaRef}
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                onKeyDown={handleKeyDown}
                className={cn(
                  "w-full resize-none bg-transparent",
                  "text-foreground text-[15px] leading-relaxed",
                  "whitespace-pre-wrap break-words",
                  "focus:outline-none",
                  "placeholder:text-foreground/30",
                  "min-h-[24px]"
                )}
                placeholder="Edit your message..."
              />
            ) : (
              <p className="text-foreground text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                {content}
              </p>
            )}
          </div>
        )}
        
        {/* Action buttons */}
        {content && (
          <div className="flex items-center gap-0.5 mt-1.5 px-1 justify-end">
            {/* Branch navigator */}
            {hasBranches && onNavigateBranch && (
              <BranchNavigator
                currentIndex={currentIndex}
                totalBranches={totalBranches}
                onNavigate={onNavigateBranch}
                className="mr-auto"
              />
            )}
            
            {isEditing ? (
              <>
                <button
                  onClick={handleCancel}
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
                  disabled={!canSave}
                  className={cn(
                    "p-1.5 rounded-md",
                    "transition-all duration-200",
                    canSave
                      ? "text-primary hover:bg-primary/10"
                      : "text-foreground/20"
                  )}
                  title="Save (⌘+Enter)"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                {onEdit && (
                  <button
                    onClick={handleStartEdit}
                    className={cn(
                      "p-1.5 rounded-md",
                      "text-foreground/30 hover:text-foreground/50 hover:bg-foreground/[0.04]",
                      "transition-all duration-200"
                    )}
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                
                <button
                  onClick={handleCopy}
                  className={cn(
                    "p-1.5 rounded-md",
                    "transition-all duration-200",
                    copied 
                      ? "text-emerald-400" 
                      : "text-foreground/30 hover:text-foreground/50 hover:bg-foreground/[0.04]"
                  )}
                  title={copied ? "Copied" : "Copy"}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
