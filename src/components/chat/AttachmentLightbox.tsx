import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X, ChevronLeft, ChevronRight, Download, FileText, Music, File } from 'lucide-react';
import type { FileAttachment } from '@/types/conversation';
import { 
  getDisplayUrl, 
  getOptimizedImageUrl, 
  getFileCategory, 
  preloadFullResolution,
  preloadImages,
  type FileCategory 
} from '@/lib/attachmentUtils';

interface AttachmentLightboxProps {
  attachments: FileAttachment[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

// Blur placeholder
const BLUR_PLACEHOLDER = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3QgZmlsbD0iIzFhMWExYSIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIi8+PC9zdmc+';

// Progressive image component for lightbox
const ProgressiveImage = memo(({ 
  src, 
  alt, 
  className 
}: { 
  src: string; 
  alt: string; 
  className?: string;
}) => {
  const [currentSrc, setCurrentSrc] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [quality, setQuality] = useState<'preview' | 'full'>('preview');

  // Get URLs for different quality levels
  const previewUrl = useMemo(() => getOptimizedImageUrl(src, 'preview'), [src]);
  const fullUrl = src;

  // Load preview first, then full
  useEffect(() => {
    setIsLoaded(false);
    setQuality('preview');
    setCurrentSrc(previewUrl || fullUrl);
  }, [src, previewUrl, fullUrl]);

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
    // After preview loads, upgrade to full quality
    if (quality === 'preview' && previewUrl !== fullUrl) {
      // Preload full resolution in background
      const img = new Image();
      img.onload = () => {
        setCurrentSrc(fullUrl);
        setQuality('full');
      };
      img.src = fullUrl;
    }
  }, [quality, previewUrl, fullUrl]);

  return (
    <div className="relative">
      {/* Blur placeholder */}
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-500",
          isLoaded ? "opacity-0" : "opacity-100"
        )}
        style={{
          backgroundImage: `url(${BLUR_PLACEHOLDER})`,
          backgroundSize: 'cover',
          filter: 'blur(20px)',
          transform: 'scale(1.1)',
        }}
      />
      {/* Loading shimmer */}
      {!isLoaded && (
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        </div>
      )}
      {/* Actual image */}
      {currentSrc && (
        <img
          src={currentSrc}
          alt={alt}
          className={cn(
            "transition-opacity duration-500",
            isLoaded ? "opacity-100" : "opacity-0",
            className
          )}
          onLoad={handleLoad}
          draggable={false}
        />
      )}
    </div>
  );
});

ProgressiveImage.displayName = 'ProgressiveImage';

function LightboxContent({ attachments, initialIndex, onClose }: Omit<AttachmentLightboxProps, 'isOpen'>) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  
  // Reset state when opening
  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex]);

  // Preload adjacent images for smooth navigation
  useEffect(() => {
    const urlsToPreload: string[] = [];
    
    // Preload next and previous images
    [-1, 1, 2].forEach(offset => {
      const idx = currentIndex + offset;
      if (idx >= 0 && idx < attachments.length) {
        const att = attachments[idx];
        const category = getFileCategory(att.type, att.name);
        if (category === 'image') {
          const url = getDisplayUrl(att);
          if (url) urlsToPreload.push(url);
        }
      }
    });
    
    if (urlsToPreload.length > 0) {
      preloadImages(urlsToPreload);
    }
  }, [currentIndex, attachments]);
  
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
              src={url}
              alt={current.name}
              className="max-w-full max-h-[65vh] sm:max-h-[75vh] object-contain rounded-lg shadow-2xl"
            />
          ) : category === 'video' && url ? (
            <video
              src={url}
              controls
              autoPlay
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
              <audio src={url} controls autoPlay className="w-full max-w-[280px] sm:w-80" />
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
      
      {/* Bottom thumbnail strip */}
      {hasMultiple && (
        <div 
          className="py-2 sm:py-4 px-3 sm:px-6 bg-gradient-to-t from-black/60 to-transparent"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-center gap-1.5 sm:gap-2 max-w-full overflow-x-auto py-1 scrollbar-hide">
            {attachments.map((att, i) => {
              const thumbUrl = getDisplayUrl(att);
              const thumbCategory = getFileCategory(att.type, att.name);
              const isActive = i === currentIndex;
              // Use thumbnail-sized image for the strip
              const optimizedThumbUrl = thumbCategory === 'image' && thumbUrl 
                ? getOptimizedImageUrl(thumbUrl, 'thumbnail') 
                : thumbUrl;
              
              return (
                <button
                  key={att.id}
                  onClick={() => setCurrentIndex(i)}
                  onMouseEnter={() => preloadFullResolution(att)}
                  className={cn(
                    "w-10 h-10 sm:w-14 sm:h-14 rounded-md sm:rounded-lg overflow-hidden shrink-0",
                    "border-2 transition-all duration-200",
                    isActive 
                      ? "border-white ring-2 ring-white/30 scale-105" 
                      : "border-white/20 opacity-50 hover:opacity-80 hover:border-white/40"
                  )}
                >
                  {(thumbCategory === 'image' || thumbCategory === 'video') && thumbUrl ? (
                    <img
                      src={optimizedThumbUrl || thumbUrl}
                      alt={att.name}
                      className="w-full h-full object-cover"
                      draggable={false}
                      loading="lazy"
                    />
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
