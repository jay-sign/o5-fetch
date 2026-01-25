import { useState, useRef, useMemo, Fragment } from 'react';
import { cn } from '@/lib/utils';
import { Pencil, Copy, Check } from 'lucide-react';
import type { Message, FileAttachment } from '@/types/conversation';
import { BranchNavigator } from './BranchNavigator';
import { EditableMessage } from './EditableMessage';
import { FilePreview } from './FilePreview';
import { copyToClipboard } from '@/lib/export';
import { extractUrls } from './LinkPreview';
import { AttachedLinksInBubble } from './AttachedLinkCard';

interface UserBubbleProps {
  message: Message;
  onEdit?: (newContent: string) => void;
  onNavigateBranch?: (index: number) => void;
}

// Get display URL for an attachment
function getDisplayUrl(attachment: FileAttachment): string | null {
  // Uploaded to storage - use the persistent URL
  if (attachment.isUploaded && attachment.url?.startsWith('http')) {
    return attachment.url;
  }
  // HTTP URL is valid even without isUploaded flag
  if (attachment.url?.startsWith('http')) {
    return attachment.url;
  }
  // Has file object - can create/use ObjectURL
  if (attachment.file) {
    if (attachment.url?.startsWith('blob:')) {
      return attachment.url;
    }
    return URL.createObjectURL(attachment.file);
  }
  // Blob URL without file object - invalid after refresh
  if (attachment.url?.startsWith('blob:')) {
    return null;
  }
  return null;
}

// Check if attachment has a valid displayable source
function hasValidSource(attachment: FileAttachment): boolean {
  if (attachment.url?.startsWith('http')) return true;
  if (attachment.file) return true;
  return false;
}

export function UserBubble({ message, onEdit, onNavigateBranch }: UserBubbleProps) {
  const { content, attachments, siblingIds, siblingIndex } = message;
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [editDimensions, setEditDimensions] = useState<{ width: number; height: number } | null>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  
  const hasBranches = siblingIds && siblingIds.length > 1;
  const totalBranches = siblingIds?.length || 1;
  const currentIndex = siblingIndex ?? 0;
  
  // Compute display URLs for attachments
  const attachmentDisplayUrls = useMemo(() => {
    if (!attachments) return {};
    const urls: Record<string, string | null> = {};
    for (const att of attachments) {
      urls[att.id] = getDisplayUrl(att);
    }
    return urls;
  }, [attachments]);
  
  // Extract URLs for link previews - must be at top level (Rules of Hooks)
  const extractedUrls = useMemo(() => extractUrls(content), [content]);
  
  // For multiple links, we render inline number badges next to each URL in the text
  const hasMultipleLinks = extractedUrls.length > 1;
  
  // Render content with inline link numbers when there are multiple links
  const renderedContent = useMemo(() => {
    if (!hasMultipleLinks || !content) return content;
    
    // Build a map of URL -> number
    const urlToNumber = new Map<string, number>();
    extractedUrls.forEach((url, idx) => {
      urlToNumber.set(url, idx + 1);
    });
    
    // Split content by URLs and interleave with numbered badges
    const urlPattern = /https?:\/\/[^\s<>"{}|\\^`[\]]+/g;
    const parts: (string | { url: string; number: number })[] = [];
    let lastIndex = 0;
    let match;
    
    while ((match = urlPattern.exec(content)) !== null) {
      // Text before this URL
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }
      // The URL with its number
      const url = match[0];
      const num = urlToNumber.get(url);
      if (num) {
        parts.push({ url, number: num });
      } else {
        parts.push(url);
      }
      lastIndex = match.index + url.length;
    }
    // Remaining text after last URL
    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }
    
    return parts;
  }, [content, extractedUrls, hasMultipleLinks]);
  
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

  const handleImageError = (attachmentId: string) => {
    setFailedImages(prev => new Set(prev).add(attachmentId));
  };
  
  return (
    <div className="flex justify-end animate-fade-in">
      <div className="max-w-[85%] min-w-0 flex flex-col items-end">
        {/* Attachments */}
        {attachments && attachments.length > 0 && (
          <div className="flex gap-2 flex-wrap justify-end mb-2">
            {attachments.map(attachment => {
              const displayUrl = attachmentDisplayUrls[attachment.id];
              const imageLoadFailed = failedImages.has(attachment.id);
              const canDisplay = hasValidSource(attachment);
              
              return (
                <FilePreview
                  key={attachment.id}
                  attachment={attachment}
                  displayUrl={displayUrl}
                  canDisplay={canDisplay}
                  imageLoadFailed={imageLoadFailed}
                  onImageError={() => handleImageError(attachment.id)}
                  size="md"
                />
              );
            })}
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
              <div className="flex flex-col items-end w-full">
                <div 
                  ref={bubbleRef}
                  className={cn(
                    "rounded-2xl overflow-hidden",
                    "bg-foreground/[0.07]",
                    "border border-white/[0.04]",
                    "min-w-[120px]", // Ensure minimum width for short messages
                    // When there are links, we need more structured layout
                    extractedUrls.length > 0 && "flex flex-col"
                  )}
                >
                  {/* Message text with optional inline link numbers */}
                  <div className="px-4 py-3.5">
                    <p className="text-foreground/95 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                      {Array.isArray(renderedContent) ? (
                        renderedContent.map((part, idx) => {
                          if (typeof part === 'string') {
                            return <Fragment key={idx}>{part}</Fragment>;
                          }
                          // URL with number badge
                          return (
                            <Fragment key={idx}>
                              <span className="text-foreground/70 break-all">{part.url}</span>
                              <span className={cn(
                                "inline-flex items-center justify-center",
                                "w-4 h-4 rounded-full ml-0.5 align-text-top",
                                "bg-foreground/[0.1] text-foreground/50",
                                "text-[9px] font-medium tabular-nums"
                              )}>
                                {part.number}
                              </span>
                            </Fragment>
                          );
                        })
                      ) : (
                        content
                      )}
                    </p>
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
  );
}
