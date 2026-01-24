import { useState, useRef, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { FileText, Pencil, Copy, Check, ImageOff } from 'lucide-react';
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

// Get display URL for an attachment
function getDisplayUrl(attachment: FileAttachment): string | null {
  // Uploaded to Firebase - use the persistent URL
  if (attachment.isUploaded && attachment.url?.startsWith('http')) {
    return attachment.url;
  }
  // HTTP URL (from Firebase) is valid even without isUploaded flag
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
    return null; // Can't recover this
  }
  return null;
}

// Check if attachment has a valid displayable source
function hasValidSource(attachment: FileAttachment): boolean {
  if (attachment.url?.startsWith('http')) return true;
  if (attachment.file) return true;
  return false;
}

const isImage = (type: string) => type.startsWith('image/');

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
              const showAsImage = isImage(attachment.type) && displayUrl && !imageLoadFailed;
              
              return (
                <div
                  key={attachment.id}
                  className={cn(
                    "rounded-lg overflow-hidden",
                    "bg-foreground/[0.04] border border-foreground/[0.08]",
                    showAsImage ? "w-32 h-32" : "px-2.5 py-2 flex items-center gap-2"
                  )}
                >
                  {showAsImage ? (
                    <img 
                      src={displayUrl} 
                      alt={attachment.name}
                      className="w-full h-full object-cover"
                      onError={() => handleImageError(attachment.id)}
                    />
                  ) : isImage(attachment.type) && !canDisplay ? (
                    // Image that couldn't be loaded (expired ObjectURL or not uploaded)
                    <div className="w-32 h-32 flex flex-col items-center justify-center gap-1.5 bg-foreground/[0.02]">
                      <ImageOff className="w-5 h-5 text-foreground/20" strokeWidth={1.5} />
                      <span className="text-[9px] text-foreground/30 text-center px-2 truncate max-w-full">
                        {attachment.name}
                      </span>
                      <span className="text-[8px] text-foreground/20">Not synced</span>
                    </div>
                  ) : (
                    <>
                      <FileText className="w-3.5 h-3.5 text-foreground/40 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[12px] text-foreground/60 truncate max-w-[140px]">
                          {attachment.name}
                        </p>
                        <p className="text-[10px] text-foreground/30">
                          {canDisplay ? formatFileSize(attachment.size) : 'Not synced'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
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
              <div 
                ref={bubbleRef}
                className={cn(
                  "px-4 py-3.5 rounded-2xl",
                  "bg-foreground/[0.07]",
                  "border border-white/[0.04]"
                )}
              >
                <p className="text-foreground/95 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                  {content}
                </p>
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
