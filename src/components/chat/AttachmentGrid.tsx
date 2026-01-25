import { forwardRef, useMemo, useState, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { FileText, Image, Film, Music, File, MoreHorizontal, Play } from 'lucide-react';
import { generateVideoPoster, isVideoType } from '@/lib/imageOptimization';
import type { FileAttachment } from '@/types/conversation';

interface AttachmentGridProps {
  attachments: FileAttachment[];
  onOpenGallery?: (index: number) => void;
  className?: string;
}

// Get display URL for an attachment
function getDisplayUrl(attachment: FileAttachment): string | null {
  if (attachment.url?.startsWith('http')) return attachment.url;
  if (attachment.file) {
    if (attachment.url?.startsWith('blob:')) return attachment.url;
    return URL.createObjectURL(attachment.file);
  }
  if (attachment.url?.startsWith('blob:')) return null;
  return null;
}

// Categorize file type
function getFileCategory(type: string, name: string): 'image' | 'video' | 'audio' | 'document' | 'other' {
  const mimeType = type.toLowerCase();
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const docExts = ['pdf', 'doc', 'docx', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'json', 'xml', 'yaml', 'yml'];
  if (docExts.includes(ext) || mimeType.includes('document') || mimeType.includes('pdf') || mimeType.includes('text')) {
    return 'document';
  }
  return 'other';
}

// Get icon for category
function getCategoryIcon(category: ReturnType<typeof getFileCategory>) {
  switch (category) {
    case 'image': return Image;
    case 'video': return Film;
    case 'audio': return Music;
    case 'document': return FileText;
    default: return File;
  }
}

// Single image/video thumbnail with progressive loading
const MediaThumbnail = forwardRef<HTMLDivElement, {
  attachment: FileAttachment;
  url: string | null;
  onClick?: () => void;
  className?: string;
  overlay?: React.ReactNode;
}>(({ attachment, url, onClick, className, overlay }, ref) => {
  const [failed, setFailed] = useState(false);
  const [videoPoster, setVideoPoster] = useState<string | null>(null);
  const [isFullLoaded, setIsFullLoaded] = useState(false);
  const category = getFileCategory(attachment.type, attachment.name);
  const isVideo = category === 'video';
  const isImage = category === 'image';
  
  // Server-generated thumbnail from upload (works for both images and videos now)
  const serverThumbnail = attachment.thumbnailUrl;
  
  // Fallback: Generate video poster client-side only if no server thumbnail
  useEffect(() => {
    if (!url || !isVideo || !isVideoType(attachment.type) || serverThumbnail) return;
    
    let cancelled = false;
    generateVideoPoster(url).then((poster) => {
      if (!cancelled && poster) setVideoPoster(poster);
    });
    
    return () => { cancelled = true; };
  }, [url, isVideo, attachment.type, serverThumbnail]);
  
  if (!url || failed) {
    const Icon = getCategoryIcon(category);
    return (
      <div
        ref={ref}
        onClick={onClick}
        className={cn(
          "flex items-center justify-center bg-foreground/[0.04] border border-white/[0.06] rounded-lg cursor-pointer",
          className
        )}
      >
        <Icon className="w-6 h-6 text-foreground/30" />
        {overlay}
      </div>
    );
  }
  
  // For images: ONLY load thumbnail in grid view (full-res loads in lightbox)
  if (isImage) {
    // Prefer server thumbnail, fall back to original only if no thumbnail exists
    const displayUrl = serverThumbnail || url;
    const isLoading = !displayUrl;
    
    return (
      <div
        ref={ref}
        onClick={onClick}
        className={cn(
          "relative overflow-hidden rounded-lg cursor-pointer bg-foreground/[0.04]",
          className
        )}
      >
        {isLoading ? (
          // Shimmer loading state while thumbnail loads
          <div className="w-full h-full flex items-center justify-center relative bg-foreground/[0.03]">
            <div 
              className="absolute inset-0 bg-gradient-to-r from-transparent via-foreground/[0.06] to-transparent animate-shimmer"
              style={{ backgroundSize: '200% 100%' }} 
            />
            <Image className="w-6 h-6 text-foreground/20" />
          </div>
        ) : (
          <img
            src={displayUrl}
            alt={attachment.name}
            className="w-full h-full object-cover animate-fade-in"
            onError={() => setFailed(true)}
            loading="lazy"
          />
        )}
        {overlay}
      </div>
    );
  }
  
  // For videos: show server poster or fallback to client-generated
  const videoThumbnail = serverThumbnail || videoPoster;
  const isLoading = !videoThumbnail;
  
  return (
    <div
      ref={ref}
      onClick={onClick}
      className={cn(
        "relative overflow-hidden rounded-lg cursor-pointer bg-foreground/[0.04]",
        className
      )}
    >
      {isLoading ? (
        // Shimmer loading state
        <div className="w-full h-full flex items-center justify-center relative bg-foreground/[0.03]">
          {/* Shimmer animation */}
          <div 
            className="absolute inset-0 bg-gradient-to-r from-transparent via-foreground/[0.06] to-transparent animate-shimmer"
            style={{ backgroundSize: '200% 100%' }} 
          />
          <Film className="w-6 h-6 text-foreground/20" />
        </div>
      ) : (
        <img
          src={videoThumbnail}
          alt={attachment.name}
          className="w-full h-full object-cover animate-fade-in"
          draggable={false}
        />
      )}
      {/* Play button overlay */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-12 h-12 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <Play className="w-5 h-5 text-white fill-white ml-0.5" />
        </div>
      </div>
      {overlay}
    </div>
  );
});

MediaThumbnail.displayName = 'MediaThumbnail';

// Compact file chip for non-media files
const FileChip = forwardRef<HTMLDivElement, {
  attachment: FileAttachment;
  onClick?: () => void;
}>(({ attachment, onClick }, ref) => {
  const category = getFileCategory(attachment.type, attachment.name);
  const Icon = getCategoryIcon(category);
  const ext = attachment.name.split('.').pop()?.toUpperCase() || '';
  
  return (
    <div
      ref={ref}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer",
        "bg-foreground/[0.04] border border-white/[0.06]",
        "hover:bg-foreground/[0.06] transition-colors"
      )}
    >
      <Icon className="w-3.5 h-3.5 text-foreground/40 shrink-0" />
      <span className="text-xs text-foreground/60 truncate max-w-[80px]">
        {attachment.name.length > 12 
          ? `${attachment.name.slice(0, 8)}...${ext.toLowerCase()}` 
          : attachment.name}
      </span>
    </div>
  );
});

FileChip.displayName = 'FileChip';

// Main grid component
export const AttachmentGrid = forwardRef<HTMLDivElement, AttachmentGridProps>(
  ({ attachments, onOpenGallery, className }, ref) => {
    // Compute display URLs
    const displayUrls = useMemo(() => {
      const urls: Record<string, string | null> = {};
      for (const att of attachments) {
        urls[att.id] = getDisplayUrl(att);
      }
      return urls;
    }, [attachments]);
    
    // Separate media (images/videos) from files
    const { media, files } = useMemo(() => {
      const media: FileAttachment[] = [];
      const files: FileAttachment[] = [];
      
      for (const att of attachments) {
        const category = getFileCategory(att.type, att.name);
        if (category === 'image' || category === 'video') {
          media.push(att);
        } else {
          files.push(att);
        }
      }
      
      return { media, files };
    }, [attachments]);
    
    const totalCount = attachments.length;
    
    // Single attachment - full display
    if (totalCount === 1) {
      const att = attachments[0];
      const category = getFileCategory(att.type, att.name);
      
      if (category === 'image' || category === 'video') {
        return (
          <div ref={ref} className={cn("w-full max-w-[280px]", className)}>
            <MediaThumbnail
              attachment={att}
              url={displayUrls[att.id]}
              onClick={() => onOpenGallery?.(0)}
              className="w-full aspect-[4/3]"
            />
          </div>
        );
      }
      
      return (
        <div ref={ref} className={className}>
          <FileChip attachment={att} onClick={() => onOpenGallery?.(0)} />
        </div>
      );
    }
    
    // 2 media items - side by side
    if (media.length === 2 && files.length === 0) {
      return (
        <div ref={ref} className={cn("flex gap-1.5 max-w-[280px]", className)}>
          {media.map((att, i) => (
            <MediaThumbnail
              key={att.id}
              attachment={att}
              url={displayUrls[att.id]}
              onClick={() => onOpenGallery?.(i)}
              className="flex-1 aspect-square"
            />
          ))}
        </div>
      );
    }
    
    // 3 media items - 1 large + 2 small
    if (media.length === 3 && files.length === 0) {
      return (
        <div ref={ref} className={cn("flex gap-1.5 max-w-[280px]", className)}>
          <MediaThumbnail
            attachment={media[0]}
            url={displayUrls[media[0].id]}
            onClick={() => onOpenGallery?.(0)}
            className="flex-1 aspect-[3/4]"
          />
          <div className="flex flex-col gap-1.5 w-[45%]">
            {media.slice(1).map((att, i) => (
              <MediaThumbnail
                key={att.id}
                attachment={att}
                url={displayUrls[att.id]}
                onClick={() => onOpenGallery?.(i + 1)}
                className="flex-1"
              />
            ))}
          </div>
        </div>
      );
    }
    
    // 4+ media items - 2x2 grid with overflow indicator
    if (media.length >= 4 && files.length === 0) {
      const showMore = media.length > 4;
      const visibleMedia = media.slice(0, 4);
      
      return (
        <div ref={ref} className={cn("grid grid-cols-2 gap-1.5 max-w-[200px]", className)}>
          {visibleMedia.map((att, i) => (
            <MediaThumbnail
              key={att.id}
              attachment={att}
              url={displayUrls[att.id]}
              onClick={() => onOpenGallery?.(i)}
              className="aspect-square"
              overlay={
                i === 3 && showMore ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <span className="text-white font-medium text-sm">+{media.length - 4}</span>
                  </div>
                ) : null
              }
            />
          ))}
        </div>
      );
    }
    
    // Mixed content or all files - compact grid
    const maxVisibleMedia = 3;
    const maxVisibleFiles = 3;
    const visibleMedia = media.slice(0, maxVisibleMedia);
    const visibleFiles = files.slice(0, maxVisibleFiles);
    const hiddenCount = (media.length - visibleMedia.length) + (files.length - visibleFiles.length);
    
    return (
      <div ref={ref} className={cn("flex flex-col gap-1.5", className)}>
        {/* Media row */}
        {visibleMedia.length > 0 && (
          <div className="flex gap-1.5">
            {visibleMedia.map((att, i) => (
              <MediaThumbnail
                key={att.id}
                attachment={att}
                url={displayUrls[att.id]}
                onClick={() => onOpenGallery?.(i)}
                className="w-16 h-16"
              />
            ))}
          </div>
        )}
        
        {/* Files row */}
        {visibleFiles.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {visibleFiles.map((att) => (
              <FileChip
                key={att.id}
                attachment={att}
                onClick={() => onOpenGallery?.(attachments.indexOf(att))}
              />
            ))}
            {hiddenCount > 0 && (
              <button
                onClick={() => onOpenGallery?.(visibleMedia.length + visibleFiles.length)}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-foreground/[0.04] border border-white/[0.06] hover:bg-foreground/[0.08] transition-colors"
              >
                <MoreHorizontal className="w-3.5 h-3.5 text-foreground/40" />
                <span className="text-xs text-foreground/50">+{hiddenCount} more</span>
              </button>
            )}
          </div>
        )}
        
        {visibleFiles.length === 0 && hiddenCount > 0 && (
          <button
            onClick={() => onOpenGallery?.(visibleMedia.length)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-foreground/[0.04] border border-white/[0.06] hover:bg-foreground/[0.08] transition-colors w-fit"
          >
            <MoreHorizontal className="w-3.5 h-3.5 text-foreground/40" />
            <span className="text-xs text-foreground/50">+{hiddenCount} more</span>
          </button>
        )}
      </div>
    );
  }
);

AttachmentGrid.displayName = 'AttachmentGrid';
