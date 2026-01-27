import { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X, ChevronLeft, ChevronRight, Download, FileText, Music, File, Film } from 'lucide-react';
import { generateVideoPoster, isImageType, isVideoType } from '@/lib/imageOptimization';
import type { FileAttachment } from '@/types/conversation';

interface AttachmentLightboxProps {
  attachments: FileAttachment[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

// Get display URL for an attachment
function getDisplayUrl(attachment: FileAttachment): string | null {
  if (attachment.url?.startsWith('http')) return attachment.url;
  if (attachment.file) {
    if (attachment.url?.startsWith('blob:')) return attachment.url;
    return URL.createObjectURL(attachment.file);
  }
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

function LightboxContent({ attachments, initialIndex, onClose }: Omit<AttachmentLightboxProps, 'isOpen'>) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  
  // Compute URLs for attachments
  const displayUrls = useMemo(() => {
    const urls: Record<string, string | null> = {};
    for (const att of attachments) {
      urls[att.id] = getDisplayUrl(att);
    }
    return urls;
  }, [attachments]);
  
  // Client-side thumbnails for the strip (videos only, images use server thumbnails)
  const [stripThumbnails, setStripThumbnails] = useState<Record<string, string | null>>({});
  
  useEffect(() => {
    const generateThumbnails = async () => {
      const thumbs: Record<string, string | null> = {};
      for (const att of attachments) {
        const url = displayUrls[att.id];
        if (!url) {
          thumbs[att.id] = null;
          continue;
        }
        // For images: use server thumbnail if available, otherwise the full URL
        if (isImageType(att.type)) {
          thumbs[att.id] = att.thumbnailUrl || url;
        } else if (isVideoType(att.type)) {
          // Videos: generate poster client-side
          thumbs[att.id] = await generateVideoPoster(url);
        } else {
          thumbs[att.id] = null;
        }
      }
      setStripThumbnails(thumbs);
    };
    generateThumbnails();
  }, [attachments, displayUrls]);
  
  // Reset state when opening or navigating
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
  
  const goToPrev = useCallback(() => {
    setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
  }, [attachments.length]);
  
  const goToNext = useCallback(() => {
    setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
  }, [attachments.length]);
  
  const current = attachments[currentIndex];
  const url = displayUrls[current.id];
  const category = getFileCategory(current.type, current.name);
  const hasMultiple = attachments.length > 1;
  
  // Removed old blur-up logic - images now load directly
  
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
        "bg-overlay/95",
        "transition-opacity duration-200",
        isClosing ? "opacity-0" : "opacity-100"
      )}
      onClick={handleClose}
    >
      {/* Top bar */}
      <div 
        className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-b from-overlay/60 to-transparent"
        onClick={e => e.stopPropagation()}
      >
        {/* Left: Counter */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {hasMultiple && (
            <span className="text-foreground/70 text-xs sm:text-sm font-medium tabular-nums shrink-0">
              {currentIndex + 1} / {attachments.length}
            </span>
          )}
          <span className="text-foreground/50 text-xs sm:text-sm truncate">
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
                "text-foreground/60 hover:text-foreground hover:bg-foreground/10",
                "transition-colors"
              )}
              title="Download"
            >
              <Download className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.25} />
            </button>
          )}
          <button
            onClick={handleClose}
              className={cn(
                "p-2 sm:p-2.5 rounded-full ml-1 sm:ml-2",
                "text-foreground/60 hover:text-foreground hover:bg-foreground/10",
                "transition-colors"
              )}
            title="Close (Esc)"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.25} />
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
                "bg-foreground/10 hover:bg-foreground/20 backdrop-blur-sm",
                "text-foreground/70 hover:text-foreground",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Previous (←)"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.25} />
            </button>
            <button
              onClick={goToNext}
              className={cn(
                "absolute right-2 sm:right-4 z-10 p-2 sm:p-3 rounded-full",
                "bg-foreground/10 hover:bg-foreground/20 backdrop-blur-sm",
                "text-foreground/70 hover:text-foreground",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Next (→)"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.25} />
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
            <img
              src={url}
              alt={current.name}
              className="max-w-full max-h-[65vh] sm:max-h-[75vh] object-contain rounded-lg shadow-2xl"
              draggable={false}
            />
          ) : category === 'video' && url ? (
            <video
              src={url}
              controls
              autoPlay
              className="max-w-full max-h-[65vh] sm:max-h-[75vh] rounded-lg shadow-2xl"
            />
          ) : category === 'audio' && url ? (
            <div className="flex flex-col items-center gap-4 sm:gap-6 p-6 sm:p-10 bg-surface-1 backdrop-blur-xl rounded-2xl border border-border mx-4">
              <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full bg-accent/20 flex items-center justify-center">
                <Music className="w-7 h-7 sm:w-10 sm:h-10 text-foreground/60" strokeWidth={2.25} />
              </div>
              <div className="text-center">
                <p className="text-foreground/90 text-base sm:text-lg font-medium max-w-[200px] sm:max-w-[280px] truncate">{current.name}</p>
                <p className="text-muted-foreground text-xs sm:text-sm mt-1">{(current.size / 1024).toFixed(1)} KB</p>
              </div>
              <audio src={url} controls autoPlay className="w-full max-w-[280px] sm:w-80" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:gap-6 p-6 sm:p-10 bg-surface-1 backdrop-blur-xl rounded-2xl border border-border mx-4">
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-accent/20 flex items-center justify-center">
                {category === 'document' ? (
                  <FileText className="w-6 h-6 sm:w-9 sm:h-9 text-foreground/60" strokeWidth={2.25} />
                ) : (
                  <File className="w-6 h-6 sm:w-9 sm:h-9 text-foreground/60" strokeWidth={2.25} />
                )}
              </div>
              <div className="text-center">
                <p className="text-foreground/90 text-base sm:text-lg font-medium max-w-[200px] sm:max-w-[280px] truncate">
                  {current.name}
                </p>
                <p className="text-muted-foreground text-xs sm:text-sm mt-1">
                  {(current.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {url && (
                <button
                  onClick={handleDownload}
                  className={cn(
                    "flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl",
                    "bg-surface-hover hover:bg-accent",
                    "text-foreground/80 hover:text-foreground text-sm sm:text-base",
                    "border border-border",
                    "transition-colors"
                  )}
                >
                  <Download className="w-4 h-4" strokeWidth={2.25} />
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
          className="py-2 sm:py-4 px-3 sm:px-6 bg-gradient-to-t from-overlay to-transparent"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-center gap-1.5 sm:gap-2 max-w-full overflow-x-auto py-1 scrollbar-hide">
            {attachments.map((att, i) => {
              const thumbUrl = stripThumbnails[att.id] || att.thumbnailUrl || displayUrls[att.id];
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
                      ? "border-foreground ring-2 ring-foreground/30 scale-105" 
                      : "border-muted-foreground/30 opacity-50 hover:opacity-80 hover:border-muted-foreground/50"
                  )}
                >
                  {(thumbCategory === 'image' || thumbCategory === 'video') && thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={att.name}
                      className="w-full h-full object-cover"
                      draggable={false}
                    />
                  ) : (
                    <div className="w-full h-full bg-surface-1 flex items-center justify-center">
                      {thumbCategory === 'document' ? (
                        <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" strokeWidth={2.25} />
                      ) : thumbCategory === 'audio' ? (
                        <Music className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" strokeWidth={2.25} />
                      ) : (
                        <File className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" strokeWidth={2.25} />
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

import React from 'react';

export const AttachmentLightbox = React.forwardRef<HTMLDivElement, AttachmentLightboxProps>(
  function AttachmentLightbox({ attachments, initialIndex, isOpen, onClose }, _ref) {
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
);
