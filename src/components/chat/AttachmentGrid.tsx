import { forwardRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UploadingAttachment } from '@/hooks/useImmediateUpload';

interface AttachmentGridProps {
  attachments: UploadingAttachment[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}

// Check if file is an image/video by MIME type
const isMediaType = (type: string) => type.startsWith('image/') || type.startsWith('video/');
const isVideoType = (type: string) => type.startsWith('video/');

// Get file extension
const getFileExt = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ext.length <= 5 ? ext.toUpperCase() : ext.slice(0, 4).toUpperCase();
};

// Circular progress indicator
function CircularProgress({ progress, size = 20, strokeWidth = 2 }: { progress: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;
  
  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-white/20"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="text-blue-400 transition-all duration-200"
      />
    </svg>
  );
}

// Retry icon button
function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button 
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="p-1 rounded-full bg-red-500/30 hover:bg-red-500/40 transition-colors"
      title="Retry upload"
    >
      <svg className="w-2.5 h-2.5 text-red-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
  );
}

// Single compact media tile (image/video)
function MediaTile({ attachment, onRemove, onRetry }: { 
  attachment: UploadingAttachment; 
  onRemove: () => void;
  onRetry: () => void;
}) {
  const isUploading = attachment.uploadStatus === 'uploading' || attachment.uploadStatus === 'pending';
  const isFailed = attachment.uploadStatus === 'failed';
  const isComplete = attachment.uploadStatus === 'uploaded';
  const isVideo = isVideoType(attachment.type);
  
  return (
    <div
      className={cn(
        "relative group rounded-lg overflow-hidden aspect-square",
        "bg-white/[0.03] border",
        isFailed 
          ? "border-red-500/40" 
          : isComplete
            ? "border-white/[0.06]"
            : "border-blue-500/30"
      )}
    >
      {isVideo ? (
        <video 
          src={attachment.url}
          className={cn(
            "w-full h-full object-cover",
            isUploading && "opacity-50"
          )}
          muted
        />
      ) : (
        <img 
          src={attachment.url} 
          alt={attachment.name}
          className={cn(
            "w-full h-full object-cover",
            isUploading && "opacity-50"
          )}
        />
      )}
      
      {/* Video indicator */}
      {isVideo && isComplete && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
            <svg className="w-2.5 h-2.5 text-white ml-0.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z"/>
            </svg>
          </div>
        </div>
      )}
      
      {/* Upload overlay */}
      {!isComplete && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          {isUploading ? (
            <CircularProgress progress={attachment.uploadProgress} size={20} strokeWidth={2} />
          ) : isFailed ? (
            <RetryButton onClick={onRetry} />
          ) : null}
        </div>
      )}
      
      {/* Remove button */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className={cn(
          "absolute top-0.5 right-0.5 p-0.5 rounded-full",
          "bg-black/70 backdrop-blur-sm",
          "text-white/70 hover:text-white",
          "opacity-0 group-hover:opacity-100 transition-opacity duration-150"
        )}
      >
        <X className="w-2.5 h-2.5" />
      </button>
    </div>
  );
}

// Single compact file tile (non-media)
function FileTile({ attachment, onRemove, onRetry }: { 
  attachment: UploadingAttachment; 
  onRemove: () => void;
  onRetry: () => void;
}) {
  const isUploading = attachment.uploadStatus === 'uploading' || attachment.uploadStatus === 'pending';
  const isFailed = attachment.uploadStatus === 'failed';
  const ext = getFileExt(attachment.name);
  
  return (
    <div
      className={cn(
        "relative group rounded-lg overflow-hidden aspect-square",
        "bg-white/[0.04] border flex flex-col items-center justify-center",
        isFailed 
          ? "border-red-500/40" 
          : "border-white/[0.08]"
      )}
    >
      {isUploading ? (
        <CircularProgress progress={attachment.uploadProgress} size={20} strokeWidth={2} />
      ) : isFailed ? (
        <RetryButton onClick={onRetry} />
      ) : (
        <>
          <span className="text-[9px] font-bold text-foreground/60 tracking-wider">{ext}</span>
        </>
      )}
      
      {/* Remove button */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className={cn(
          "absolute top-0.5 right-0.5 p-0.5 rounded-full",
          "bg-black/50 backdrop-blur-sm",
          "text-white/70 hover:text-white",
          "opacity-0 group-hover:opacity-100 transition-opacity duration-150"
        )}
      >
        <X className="w-2.5 h-2.5" />
      </button>
    </div>
  );
}

/**
 * Compact attachment grid for multiple files
 * Shows thumbnails in a tight grid layout optimized for 2-10 files
 */
export const AttachmentGrid = forwardRef<HTMLDivElement, AttachmentGridProps>(
  function AttachmentGrid({ attachments, onRemove, onRetry }, ref) {
    const count = attachments.length;
    
    // Dynamic grid sizing based on count
    const gridClass = count <= 4 
      ? "grid-cols-4" 
      : count <= 6 
        ? "grid-cols-6" 
        : "grid-cols-5";
    
    // Tile size based on count
    const tileClass = count <= 4 
      ? "w-14 h-14" 
      : count <= 6 
        ? "w-11 h-11" 
        : "w-10 h-10";
    
    return (
      <div 
        ref={ref}
        className={cn(
          "grid gap-1.5 px-4 pt-3 pb-1",
          gridClass
        )}
        style={{ gridAutoRows: 'auto' }}
      >
        {attachments.map(attachment => {
          const isTile = (
            <div key={attachment.id} className={tileClass}>
              {isMediaType(attachment.type) ? (
                <MediaTile 
                  attachment={attachment} 
                  onRemove={() => onRemove(attachment.id)}
                  onRetry={() => onRetry(attachment.id)}
                />
              ) : (
                <FileTile 
                  attachment={attachment} 
                  onRemove={() => onRemove(attachment.id)}
                  onRetry={() => onRetry(attachment.id)}
                />
              )}
            </div>
          );
          return isTile;
        })}
      </div>
    );
  }
);
