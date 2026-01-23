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
    <div className="flex justify-end">
      <div className="max-w-[85%] md:max-w-[75%]">
        {/* Attachments */}
        {attachments && attachments.length > 0 && !isEditing && (
          <div className="flex gap-2 flex-wrap justify-end mb-2">
            {attachments.map(attachment => (
              <div
                key={attachment.id}
                className={cn(
                  "rounded-lg overflow-hidden",
                  "bg-muted/50 border border-border/50",
                  isImage(attachment.type) ? "w-36 h-36" : "px-3 py-2 flex items-center gap-2"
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
                    <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] text-foreground/80 truncate max-w-[140px]">
                        {attachment.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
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
              <div className="px-4 py-3 rounded-2xl bg-foreground/[0.08] border border-foreground/[0.06]">
                <p className="text-foreground/90 text-[15px] leading-relaxed whitespace-pre-wrap">
                  {content}
                </p>
              </div>
            )}
            
            {/* Message actions */}
            {content && (
              <div className="flex items-center gap-1 mt-1.5 px-1 justify-end opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 group-hover:opacity-100">
                {/* Branch navigator */}
                {hasBranches && onNavigateBranch && (
                  <BranchNavigator
                    currentIndex={currentIndex}
                    totalBranches={totalBranches}
                    onNavigate={onNavigateBranch}
                    className="mr-auto opacity-100"
                  />
                )}
                
                {/* Edit button */}
                {onEdit && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className={cn(
                      "flex items-center gap-1 px-2 py-1 rounded-md",
                      "text-[11px] text-muted-foreground hover:text-foreground/70 hover:bg-muted/50",
                      "transition-colors duration-150"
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
                    "flex items-center gap-1 px-2 py-1 rounded-md",
                    "text-[11px] transition-colors duration-150",
                    copied 
                      ? "text-emerald-400" 
                      : "text-muted-foreground hover:text-foreground/70 hover:bg-muted/50"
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
