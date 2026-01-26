import { useState, useRef, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Pencil, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { Message } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { EditableMessage } from './EditableMessage';
import { AttachmentGrid } from './AttachmentGrid';
import { AttachmentLightbox } from './AttachmentLightbox';
import { copyToClipboardSilent } from '@/lib/export';
import { extractUrls } from './LinkPreview';
import { AttachedLinksInBubble } from './AttachedLinkCard';

// Threshold for truncating long messages (characters)
const TRUNCATE_THRESHOLD = 500;
// How many characters to show when truncated
const TRUNCATE_LENGTH = 350;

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
  const [isExpanded, setIsExpanded] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [editDimensions, setEditDimensions] = useState<{ width: number; height: number } | null>(null);
  
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;
  
  // Check if message is long enough to truncate
  const isLongMessage = content.length > TRUNCATE_THRESHOLD;
  const displayContent = useMemo(() => {
    if (!isLongMessage || isExpanded) return content;
    // Truncate at word boundary
    const truncated = content.slice(0, TRUNCATE_LENGTH);
    const lastSpace = truncated.lastIndexOf(' ');
    return lastSpace > TRUNCATE_LENGTH - 50 ? truncated.slice(0, lastSpace) : truncated;
  }, [content, isLongMessage, isExpanded]);
  
  // Extract URLs for link previews - use full content for URL extraction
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
    // Allow resending same content (acts as retry)
    if (onEdit) {
      onEdit(newContent);
    }
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditDimensions(null);
  };

  const handleCopy = async () => {
    const success = await copyToClipboardSilent(content);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  const handleOpenGallery = (index: number) => {
    setLightboxIndex(index);
  };
  
  return (
    <>
      <div className="flex justify-end animate-fade-in w-full">
        <div
          className={cn(
            "min-w-0 flex flex-col overflow-hidden",
            isEditing ? "w-full max-w-none items-stretch" : "max-w-[85%] items-end"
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
                        "bg-surface-1",
                      "max-w-full"
                    )}
                  >
                    {/* Message text */}
                    <div className="px-3.5 py-2.5">
                      <p className="text-foreground text-[15px] leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">
                        {displayContent}
                        {isLongMessage && !isExpanded && (
                          <span className="text-muted-foreground">...</span>
                        )}
                      </p>
                      
                      {/* Show more/less toggle */}
                      {isLongMessage && (
                        <button
                          onClick={() => setIsExpanded(!isExpanded)}
                          className={cn(
                            "flex items-center gap-1 mt-2 touch-manipulation",
                            "text-[12px] sm:text-[13px] text-muted-foreground hover:text-secondary-foreground",
                            "transition-colors duration-200"
                          )}
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" strokeWidth={2.25} />
                              <span>Show less</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" strokeWidth={2.25} />
                              <span>Show more</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    
                    {/* Attached link previews - inside the bubble */}
                    {extractedUrls.length > 0 && (
                      <div className="px-2 pb-2">
                        <AttachedLinksInBubble urls={extractedUrls} />
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Message actions - responsive */}
              {content && (
                <div className="flex items-center gap-0.5 sm:gap-1 mt-2 px-0.5 sm:px-1 justify-end flex-wrap">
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
                        "p-1.5 sm:p-2 rounded-lg touch-manipulation",
                        "text-muted-foreground hover:text-foreground hover:bg-accent/50 active:bg-accent/50",
                        "transition-all duration-200"
                      )}
                      title="Edit"
                    >
                      <Pencil className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.25} />
                    </button>
                  )}
                  
                  {/* Copy button */}
                  <button
                    onClick={handleCopy}
                    className={cn(
                      "p-1.5 sm:p-2 rounded-lg touch-manipulation",
                      "transition-all duration-200",
                      copied 
                        ? "text-accent-foreground" 
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/50 active:bg-accent/50"
                    )}
                    title={copied ? "Copied" : "Copy"}
                  >
                    {copied ? <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.25} /> : <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.25} />}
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
