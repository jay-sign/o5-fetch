import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X, ChevronLeft, ChevronRight, Download, FileText, Music, File } from 'lucide-react';
import type { FileAttachment } from '@/types/conversation';
import { 
  getDisplayUrl, 
  getFileCategory, 
  useAttachmentThumbnails,
  preloadImage,
  revokeDisplayUrl
} from '@/hooks/useOptimizedMedia';

interface AttachmentLightboxProps {
  attachments: FileAttachment[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

// Progressive image component with blur-to-sharp transition
function ProgressiveImage({ 
  attachment, 
  thumbnailUrl,
  className 
}: { 
  attachment: FileAttachment; 
  thumbnailUrl: string | null;
  className?: string;
}) {
  const [loadState, setLoadState] = useState<'loading' | 'thumbnail' | 'full'>('loading');
  const [fullSrc, setFullSrc] = useState<string | null>(null);
  const fullUrl = getDisplayUrl(attachment);
  
  // Reset and load when attachment changes
  useEffect(() => {
    setLoadState(thumbnailUrl ? 'thumbnail' : 'loading');
    setFullSrc(null);
    
    // Preload full image in background
    if (fullUrl) {
      const img = new Image();
      img.onload = () => {
        setFullSrc(fullUrl);
        // Small delay for smoother transition
        requestAnimationFrame(() => {
          setLoadState('full');
        });
      };
      img.onerror = () => {
        // Fallback: show whatever we have
        if (!thumbnailUrl) {
          setFullSrc(fullUrl);
          setLoadState('full');
        }
      };
      img.src = fullUrl;
    }
  }, [attachment.id, fullUrl, thumbnailUrl]);
  
  // Loading skeleton
  if (loadState === 'loading' && !thumbnailUrl) {
    return (
      <div className={cn(
        "bg-gradient-to-br from-white/[0.08] to-white/[0.03] rounded-lg animate-pulse",
        "flex items-center justify-center",
        className
      )}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
          <span className="text-xs text-white/40">Loading...</span>
        </div>
      </div>
    );
  }
  
  return (
    <div className="relative overflow-hidden rounded-lg">
      {/* Blurred thumbnail layer - always visible until full loads */}
      {thumbnailUrl && loadState !== 'full' && (
        <img
          src={thumbnailUrl}
          alt=""
          aria-hidden="true"
          className={cn(
            "absolute inset-0 w-full h-full object-contain",
            "blur-xl scale-110 opacity-60",
            className
          )}
          draggable={false}
        />
      )}
      
      {/* Main image with progressive enhancement */}
      <img
        src={loadState === 'full' ? fullSrc! : thumbnailUrl!}
        alt={attachment.name}
        className={cn(
          "relative z-10 transition-all duration-500 ease-out",
          loadState === 'thumbnail' && "blur-md scale-[1.02]",
          loadState === 'full' && "blur-0 scale-100",
          className
        )}
        draggable={false}
      />
      
      {/* Elegant loading indicator */}
      {loadState !== 'full' && (
        <div className={cn(
          "absolute bottom-3 right-3 z-20",
          "flex items-center gap-2 px-3 py-1.5 rounded-full",
          "bg-black/60 backdrop-blur-md border border-white/10",
          "transition-opacity duration-300"
        )}>
          <div className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white/80 animate-spin" />
          <span className="text-[11px] font-medium text-white/80">Loading HD</span>
        </div>
      )}
    </div>
  );
}

function LightboxContent({ attachments, initialIndex, onClose }: Omit<AttachmentLightboxProps, 'isOpen'>) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  
  // Get all thumbnails
  const { thumbnails } = useAttachmentThumbnails(attachments);
  
  // Preload adjacent images for smooth navigation
  const preloadedRef = useRef(new Set<string>());
  
  useEffect(() => {
    const preloadAdjacent = () => {
      [-1, 1, 2].forEach(offset => {
        const idx = currentIndex + offset;
        if (idx >= 0 && idx < attachments.length) {
          const att = attachments[idx];
          const category = getFileCategory(att.type, att.name);
          if (category === 'image' && !preloadedRef.current.has(att.id)) {
            const url = getDisplayUrl(att);
            if (url) {
              preloadImage(url).then(() => {
                preloadedRef.current.add(att.id);
              }).catch(() => {});
            }
          }
        }
      });
    };
    
    // Delay preloading to prioritize current image
    const timer = setTimeout(preloadAdjacent, 300);
    return () => clearTimeout(timer);
  }, [currentIndex, attachments]);
  
  // Reset state when opening
  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex]);
  
  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(onClose, 200);
  }, [onClose]);
  
  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [attachments.length, handleClose]);
  
  // Prevent body scroll
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, []);
  
  // Cleanup blob URLs on close
  useEffect(() => {
    return () => {
      attachments.forEach(revokeDisplayUrl);
    };
  }, [attachments]);
  
  const goToPrev = useCallback(() => {
    setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
  }, [attachments.length]);
  
  const goToNext = useCallback(() => {
    setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
  }, [attachments.length]);
  
  const current = attachments[currentIndex];
  const url = getDisplayUrl(current);
  const category = getFileCategory(current.type, current.name);
  const hasMultiple = attachments.length > 1;
  
  const handleDownload = () => {
    if (url) {
      const a = document.createElement('a');
      a.href = url;
      a.download = current.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };
  
  return (
    <div
      className={cn(
        "fixed inset-0 z-[9999] flex flex-col",
        "bg-black/95",
        "transition-opacity duration-200",
        isClosing ? "opacity-0" : "opacity-100"
      )}
      onClick={handleClose}
    >
      {/* Top bar */}
      <div 
        className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-b from-black/60 to-transparent"
        onClick={e => e.stopPropagation()}
      >
        {/* Left: Counter */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {hasMultiple && (
            <span className="text-white/70 text-xs sm:text-sm font-medium tabular-nums shrink-0">
              {currentIndex + 1} / {attachments.length}
            </span>
          )}
          <span className="text-white/50 text-xs sm:text-sm truncate">
            {current.name}
          </span>
        </div>
        
        {/* Right: Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {url && (
            <button
              onClick={handleDownload}
              className={cn(
                "p-2 sm:p-2.5 rounded-full",
                "text-white/60 hover:text-white hover:bg-white/10",
                "transition-colors"
              )}
              title="Download"
            >
              <Download className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
          <button
            onClick={handleClose}
            className={cn(
              "p-2 sm:p-2.5 rounded-full ml-1 sm:ml-2",
              "text-white/60 hover:text-white hover:bg-white/10",
              "transition-colors"
            )}
            title="Close (Esc)"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>
      
      {/* Main content area */}
      <div 
        className="flex-1 flex items-center justify-center relative overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Navigation arrows */}
        {hasMultiple && (
          <>
            <button
              onClick={goToPrev}
              className={cn(
                "absolute left-2 sm:left-4 z-10 p-2 sm:p-3 rounded-full",
                "bg-white/5 hover:bg-white/15 backdrop-blur-sm",
                "text-white/70 hover:text-white",
                "border border-white/10",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Previous (←)"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <button
              onClick={goToNext}
              className={cn(
                "absolute right-2 sm:right-4 z-10 p-2 sm:p-3 rounded-full",
                "bg-white/5 hover:bg-white/15 backdrop-blur-sm",
                "text-white/70 hover:text-white",
                "border border-white/10",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Next (→)"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </>
        )}
        
        {/* Content */}
        <div 
          className={cn(
            "max-w-[95vw] sm:max-w-[90vw] max-h-[65vh] sm:max-h-[75vh] flex items-center justify-center px-2 sm:px-0",
            "transition-transform duration-300 ease-out",
            isClosing && "scale-95"
          )}
        >
          {category === 'image' && url ? (
            <ProgressiveImage
              attachment={current}
              thumbnailUrl={thumbnails.get(current.id) || null}
              className="max-w-full max-h-[65vh] sm:max-h-[75vh] object-contain rounded-lg shadow-2xl"
            />
          ) : category === 'video' && url ? (
            <video
              src={url}
              controls
              autoPlay
              preload="metadata"
              className="max-w-full max-h-[65vh] sm:max-h-[75vh] rounded-lg shadow-2xl"
            />
          ) : category === 'audio' && url ? (
            <div className="flex flex-col items-center gap-4 sm:gap-6 p-6 sm:p-10 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 mx-4">
              <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
                <Music className="w-7 h-7 sm:w-10 sm:h-10 text-white/60" />
              </div>
              <div className="text-center">
                <p className="text-white/90 text-base sm:text-lg font-medium max-w-[200px] sm:max-w-[280px] truncate">{current.name}</p>
                <p className="text-white/40 text-xs sm:text-sm mt-1">{(current.size / 1024).toFixed(1)} KB</p>
              </div>
              <audio src={url} controls autoPlay preload="metadata" className="w-full max-w-[280px] sm:w-80" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:gap-6 p-6 sm:p-10 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 mx-4">
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                {category === 'document' ? (
                  <FileText className="w-6 h-6 sm:w-9 sm:h-9 text-white/60" />
                ) : (
                  <File className="w-6 h-6 sm:w-9 sm:h-9 text-white/60" />
                )}
              </div>
              <div className="text-center">
                <p className="text-white/90 text-base sm:text-lg font-medium max-w-[200px] sm:max-w-[280px] truncate">
                  {current.name}
                </p>
                <p className="text-white/40 text-xs sm:text-sm mt-1">
                  {(current.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {url && (
                <button
                  onClick={handleDownload}
                  className={cn(
                    "flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl",
                    "bg-white/10 hover:bg-white/15",
                    "text-white/80 hover:text-white text-sm sm:text-base",
                    "border border-white/10",
                    "transition-colors"
                  )}
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Bottom thumbnail strip - uses low-res thumbnails */}
      {hasMultiple && (
        <div 
          className="py-2 sm:py-4 px-3 sm:px-6 bg-gradient-to-t from-black/60 to-transparent"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-center gap-1.5 sm:gap-2 max-w-full overflow-x-auto py-1 scrollbar-hide">
            {attachments.map((att, i) => {
              const thumbUrl = thumbnails.get(att.id) || null;
              const thumbCategory = getFileCategory(att.type, att.name);
              const isActive = i === currentIndex;
              
              return (
                <button
                  key={att.id}
                  onClick={() => setCurrentIndex(i)}
                  className={cn(
                    "w-10 h-10 sm:w-14 sm:h-14 rounded-md sm:rounded-lg overflow-hidden shrink-0",
                    "border-2 transition-all duration-200",
                    isActive 
                      ? "border-white ring-2 ring-white/30 scale-105" 
                      : "border-white/20 opacity-50 hover:opacity-80 hover:border-white/40"
                  )}
                >
                  {(thumbCategory === 'image' || thumbCategory === 'video') ? (
                    thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={att.name}
                        className="w-full h-full object-cover"
                        draggable={false}
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/10 animate-pulse" />
                    )
                  ) : (
                    <div className="w-full h-full bg-white/10 flex items-center justify-center">
                      {thumbCategory === 'document' ? (
                        <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-white/50" />
                      ) : thumbCategory === 'audio' ? (
                        <Music className="w-4 h-4 sm:w-5 sm:h-5 text-white/50" />
                      ) : (
                        <File className="w-4 h-4 sm:w-5 sm:h-5 text-white/50" />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function AttachmentLightbox({ attachments, initialIndex, isOpen, onClose }: AttachmentLightboxProps) {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  if (!mounted || !isOpen || attachments.length === 0) return null;
  
  // Use portal to render at document root
  return createPortal(
    <LightboxContent
      attachments={attachments}
      initialIndex={initialIndex}
      onClose={onClose}
    />,
    document.body
  );
}
