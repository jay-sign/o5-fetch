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
    <div className="flex justify-end animate-ink-in group">
      <div className="flex items-start gap-4 max-w-[85%] flex-row-reverse">
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/20">
          <span className="text-[11px] font-medium text-primary/70 tracking-wide uppercase">You</span>
        </div>

        {/* Message content */}
        <div className="pt-1 space-y-3 flex-1 text-right">
          
          {/* Attachments */}
          {attachments && attachments.length > 0 && !isEditing && (
            <div className="flex gap-2 flex-wrap justify-end">
              {attachments.map(attachment => (
                <div
                  key={attachment.id}
                  className={cn(
                    "rounded-xl overflow-hidden",
                    "bg-white/[0.03] border border-white/[0.06]",
                    isImage(attachment.type) ? "w-36 h-36" : "px-3 py-2.5 flex items-center gap-2.5"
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
                      <FileText className="w-4 h-4 text-foreground/40 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[13px] text-foreground/70 truncate max-w-[160px]">
                          {attachment.name}
                        </p>
                        <p className="text-[11px] text-foreground/35">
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
                <p className="font-sans text-foreground text-[15px] leading-[1.75] tracking-[-0.008em] text-left">
                  {content}
                </p>
              )}
              
              {/* Message actions */}
              {content && (
                <div className={cn(
                  "flex items-center gap-1 mt-3 pt-3 border-t border-foreground/[0.04] justify-end"
                )}>
                  {/* Branch navigator - at bottom left */}
                  {hasBranches && onNavigateBranch && (
                    <BranchNavigator
                      currentIndex={currentIndex}
                      totalBranches={totalBranches}
                      onNavigate={onNavigateBranch}
                      className="mr-auto"
                    />
                  )}
                  
                  {/* Edit button */}
                  {onEdit && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
                        "text-[12px] font-medium",
                        "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[0.04]",
                        "transition-all duration-200"
                      )}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  
                  {/* Copy button */}
                  <button
                    onClick={handleCopy}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
                      "text-[12px] font-medium",
                      "transition-all duration-200",
                      copied 
                        ? "bg-emerald-500/10 text-emerald-400" 
                        : "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[0.04]"
                    )}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
