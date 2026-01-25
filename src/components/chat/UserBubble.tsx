import { useState, useRef, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Pencil, Copy, Check } from 'lucide-react';
import type { Message } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { EditableMessage } from './EditableMessage';
import { AttachmentGrid } from './AttachmentGrid';
import { AttachmentLightbox } from './AttachmentLightbox';
import { copyToClipboard } from '@/lib/export';
import { extractUrls } from './LinkPreview';
import { AttachedLinksInBubble } from './AttachedLinkCard';

interface UserBubbleProps {
  message: Message;
  onEdit?: (newContent: string) => void;
  onNavigateBranch?: (index: number) => void;
}

export function UserBubble({ message, onEdit, onNavigateBranch }: UserBubbleProps) {
  const { content, attachments, siblingIds, siblingIndex } = message;
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [editDimensions, setEditDimensions] = useState<{ width: number; height: number } | null>(null);
  
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;
  
  // Extract URLs for link previews - must be at top level (Rules of Hooks)
  const extractedUrls = useMemo(() => extractUrls(content), [content]);
  
  const handleStartEdit = () => {
    if (bubbleRef.current) {
      const rect = bubbleRef.current.getBoundingClientRect();
      setEditDimensions({ width: rect.width, height: rect.height });
    }
    setIsEditing(true);
  };
  
  const handleEditSave = (newContent: string) => {
    setIsEditing(false);
    setEditDimensions(null);
    if (newContent !== content && onEdit) {
      onEdit(newContent);
    }
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditDimensions(null);
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(content, 'Message');
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  const handleOpenGallery = (index: number) => {
    setLightboxIndex(index);
  };
  
  // Allow wider container when links are present
  const hasLinks = extractedUrls.length > 0;
  
  return (
    <>
      <div className={cn(
        "animate-fade-in w-full",
        isEditing ? "flex justify-start" : "flex justify-end"
      )}>
        <div
          className={cn(
            "min-w-0 flex flex-col",
            isEditing 
              ? "w-full" // Full width to match input box (max-w-3xl)
              : "max-w-xl items-end" // Consistent narrower width for all user messages (576px)
          )}
        >
          {/* Attachments - using compact grid */}
          {attachments && attachments.length > 0 && (
            <div className="mb-2 flex justify-end w-full">
              <AttachmentGrid 
                attachments={attachments} 
                onOpenGallery={handleOpenGallery}
              />
            </div>
          )}
          
          {/* Text content or edit mode */}
          {isEditing ? (
            <EditableMessage
              content={content}
              onSave={handleEditSave}
              onCancel={handleEditCancel}
              initialDimensions={editDimensions || undefined}
            />
          ) : (
          <>
              {content && (
                <div className="flex flex-col items-end w-full min-w-0">
                <div 
                    ref={bubbleRef}
                    className={cn(
                      "rounded-2xl",
                      "bg-foreground/[0.07]",
                      "border border-white/[0.04]",
                      hasLinks && "flex flex-col w-full"
                    )}
                  >
                    {/* Message text */}
                    <div className="px-3.5 py-2.5">
                      <p className="text-foreground/95 text-[15px] leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">
                        {content}
                      </p>
                    </div>
                    
                    {/* Attached link previews - inside the bubble */}
                    {hasLinks && (
                      <div className="px-2 pb-2">
                        <AttachedLinksInBubble urls={extractedUrls} />
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Message actions */}
              {content && (
                <div className="flex items-center gap-1 mt-2 px-1 justify-end">
                  {/* Branch navigator */}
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
                      onClick={handleStartEdit}
                      className={cn(
                        "p-2 rounded-lg",
                        "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[0.05]",
                        "transition-all duration-200"
                      )}
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                  
                  {/* Copy button */}
                  <button
                    onClick={handleCopy}
                    className={cn(
                      "p-2 rounded-lg",
                      "transition-all duration-200",
                      copied 
                        ? "text-emerald-400" 
                        : "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[0.05]"
                    )}
                    title={copied ? "Copied" : "Copy"}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      
      {/* Lightbox for expanded view */}
      {attachments && attachments.length > 0 && (
        <AttachmentLightbox
          attachments={attachments}
          initialIndex={lightboxIndex ?? 0}
          isOpen={lightboxIndex !== null}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  );
}
