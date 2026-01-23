import { cn } from '@/lib/utils';
import { FileText } from 'lucide-react';
import type { Message, FileAttachment } from '@/types/conversation';
import { MessageActions } from './MessageActions';

interface UserBubbleProps {
  message: Message;
  onRetry?: () => void;
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UserBubble({ message, onRetry }: UserBubbleProps) {
  const { content, attachments } = message;
  const isImage = (type: string) => type.startsWith('image/');
  
  return (
    <div className="flex justify-start animate-ink-in group">
      <div className="flex items-start gap-4 max-w-[85%]">
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 bg-gradient-to-br from-foreground/10 to-foreground/5 border border-foreground/[0.06]">
          <span className="text-[11px] font-medium text-foreground/50 tracking-wide uppercase">You</span>
        </div>

        {/* Message content */}
        <div className="pt-1 space-y-3 flex-1">
          {/* Attachments */}
          {attachments && attachments.length > 0 && (
            <div className="flex gap-2 flex-wrap">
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
          
          {/* Text content */}
          {content && (
            <p className="font-sans text-foreground text-[15px] leading-[1.75] tracking-[-0.008em]">
              {content}
            </p>
          )}
          
          {/* Message actions */}
          {content && (
            <MessageActions 
              content={content} 
              onRetry={onRetry}
              showRetry={!!onRetry}
              className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
          )}
        </div>
      </div>
    </div>
  );
}
