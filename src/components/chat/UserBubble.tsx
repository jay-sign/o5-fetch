import { useState } from 'react';
import { cn } from '@/lib/utils';
import { FileText, Pencil, Copy, Check } from 'lucide-react';
import type { Message, FileAttachment } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { EditableMessage } from './EditableMessage';
import { MarkdownRenderer } from './MarkdownRenderer';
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
      <div className="max-w-[80%]">
        {/* Attachments */}
        {attachments && attachments.length > 0 && !isEditing && (
          <div className="flex gap-2 flex-wrap justify-end mb-3">
            {attachments.map(attachment => (
              <div
                key={attachment.id}
                className={cn(
                  "rounded-xl overflow-hidden",
                  "bg-foreground/[0.03] border border-foreground/[0.06]",
                  "backdrop-blur-sm",
                  isImage(attachment.type) ? "w-40 h-40" : "px-3 py-2.5 flex items-center gap-2.5"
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
              <div className={cn(
                "px-4 py-3.5 rounded-2xl",
                "bg-gradient-to-br from-primary/12 to-primary/6",
                "border border-primary/20",
                "shadow-sm shadow-primary/5"
              )}>
                <MarkdownRenderer 
                  content={content} 
                  variant="default"
                  className="text-foreground/95"
                />
              </div>
            )}
            
            {/* Message actions */}
            {content && (
              <div className={cn(
                "flex items-center gap-1 mt-2 px-1 justify-end"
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
                      "flex items-center gap-1.5 px-2 py-1 rounded-md",
                      "text-[11px] font-medium",
                      "text-foreground/30 hover:text-foreground/50 hover:bg-foreground/[0.03]",
                      "transition-all duration-200"
                    )}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                )}
                
                {/* Copy button */}
                <button
                  onClick={handleCopy}
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-1 rounded-md",
                    "text-[11px] font-medium",
                    "transition-all duration-200",
                    copied 
                      ? "bg-emerald-500/10 text-emerald-400" 
                      : "text-foreground/30 hover:text-foreground/50 hover:bg-foreground/[0.03]"
                  )}
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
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
  );
}
