import { useState } from 'react';
import { cn } from '@/lib/utils';
import { FileText, Pencil, Copy, Check } from 'lucide-react';
import type { Message, FileAttachment } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { EditableMessage } from './EditableMessage';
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
  const [copied, setCopied] = useState(false);
  
  const isImage = (type: string) => type.startsWith('image/');
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;
  
  const handleEditSave = (newContent: string) => {
    setIsEditing(false);
    if (newContent !== content && onEdit) {
      onEdit(newContent);
    }
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(content, 'Message');
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  return (
    <div className="flex justify-end animate-fade-in">
      <div className="max-w-[90%] sm:max-w-[85%] min-w-0 flex flex-col items-end">
        {/* Attachments - compact on mobile */}
        {attachments && attachments.length > 0 && (
          <div className="flex gap-1.5 sm:gap-2 flex-wrap justify-end mb-2">
            {attachments.map(attachment => (
              <div
                key={attachment.id}
                className={cn(
                  "rounded-lg overflow-hidden",
                  "bg-foreground/[0.04] border border-foreground/[0.08]",
                  isImage(attachment.type) 
                    ? "w-24 h-24 sm:w-32 sm:h-32" 
                    : "px-2 py-1.5 sm:px-2.5 sm:py-2 flex items-center gap-1.5 sm:gap-2"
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
        
        {/* Text content or edit mode */}
        {isEditing ? (
          <EditableMessage
            content={content}
            onSave={handleEditSave}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <>
            {content && (
              <div className={cn(
                "px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl sm:rounded-2xl",
                "bg-foreground/[0.06]",
                "backdrop-blur-sm"
              )}>
                <p className="text-foreground text-[14px] sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                  {content}
                </p>
              </div>
            )}
            
            {/* Message actions - compact touch targets */}
            {content && (
              <div className="flex items-center gap-0.5 mt-1 px-0.5 justify-end">
                {/* Branch navigator */}
                {hasBranches && onNavigateBranch && (
                  <BranchNavigator
                    currentIndex={currentIndex}
                    totalBranches={totalBranches}
                    onNavigate={onNavigateBranch}
                    className="mr-auto"
                  />
                )}
                
                {/* Edit button - larger touch target */}
                {onEdit && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className={cn(
                      "p-2 sm:p-1.5 rounded-md",
                      "text-foreground/30 active:text-foreground/50 active:bg-foreground/[0.04]",
                      "transition-all duration-200"
                    )}
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                
                {/* Copy button */}
                <button
                  onClick={handleCopy}
                  className={cn(
                    "p-2 sm:p-1.5 rounded-md",
                    "transition-all duration-200",
                    copied 
                      ? "text-emerald-400" 
                      : "text-foreground/30 active:text-foreground/50 active:bg-foreground/[0.04]"
                  )}
                  title={copied ? "Copied" : "Copy"}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
