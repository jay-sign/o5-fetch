import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X, ChevronLeft, ChevronRight, Download, FileText, Music, File } from 'lucide-react';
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
  
  // Touch swipe state
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchDeltaRef = useRef<number>(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  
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
  
  const goToPrev = useCallback(() => {
    setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
    setSwipeOffset(0);
  }, [attachments.length]);
  
  const goToNext = useCallback(() => {
    setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
    setSwipeOffset(0);
  }, [attachments.length]);
  
  // Touch handlers for swipe navigation
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
    touchDeltaRef.current = 0;
  }, []);
  
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current || attachments.length <= 1) return;
    
    const deltaX = e.touches[0].clientX - touchStartRef.current.x;
    const deltaY = e.touches[0].clientY - touchStartRef.current.y;
    
    // Only handle horizontal swipes (ignore vertical scrolling)
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      e.preventDefault();
      touchDeltaRef.current = deltaX;
      // Limit the visual offset for feedback
      setSwipeOffset(Math.max(-100, Math.min(100, deltaX * 0.3)));
    }
  }, [attachments.length]);
  
  const handleTouchEnd = useCallback(() => {
    const delta = touchDeltaRef.current;
    const threshold = 50; // Minimum swipe distance
    
    if (Math.abs(delta) > threshold && attachments.length > 1) {
      if (delta > 0) {
        goToPrev();
      } else {
        goToNext();
      }
    } else {
      setSwipeOffset(0);
    }
    
    touchStartRef.current = null;
    touchDeltaRef.current = 0;
  }, [attachments.length, goToPrev, goToNext]);
  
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
        className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent"
        onClick={e => e.stopPropagation()}
      >
        {/* Left: Counter */}
        <div className="flex items-center gap-3">
          {hasMultiple && (
            <span className="text-white/70 text-sm font-medium tabular-nums">
              {currentIndex + 1} / {attachments.length}
            </span>
          )}
          <span className="text-white/50 text-sm truncate max-w-[200px]">
            {current.name}
          </span>
        </div>
        
        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {url && (
            <button
              onClick={handleDownload}
              className={cn(
                "p-2.5 rounded-full",
                "text-white/60 hover:text-white hover:bg-white/10",
                "transition-colors"
              )}
              title="Download"
            >
              <Download className="w-5 h-5" />
            </button>
          )}
          <button
            onClick={handleClose}
            className={cn(
              "p-2.5 rounded-full ml-2",
              "text-white/60 hover:text-white hover:bg-white/10",
              "transition-colors"
            )}
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      
      {/* Main content area */}
      <div 
        className="flex-1 flex items-center justify-center relative overflow-hidden touch-pan-y"
        onClick={e => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Navigation arrows */}
        {hasMultiple && (
          <>
            <button
              onClick={goToPrev}
              className={cn(
                "absolute left-4 z-10 p-3 rounded-full",
                "bg-white/5 hover:bg-white/15 backdrop-blur-sm",
                "text-white/70 hover:text-white",
                "border border-white/10",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Previous (←)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={goToNext}
              className={cn(
                "absolute right-4 z-10 p-3 rounded-full",
                "bg-white/5 hover:bg-white/15 backdrop-blur-sm",
                "text-white/70 hover:text-white",
                "border border-white/10",
                "transition-all duration-200",
                "hover:scale-105"
              )}
              title="Next (→)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
        
        {/* Content */}
        <div 
          className={cn(
            "max-w-[90vw] max-h-[75vh] flex items-center justify-center",
            "transition-transform duration-300 ease-out",
            isClosing && "scale-95"
          )}
          style={{ 
            transform: `translateX(${swipeOffset}px)${isClosing ? ' scale(0.95)' : ''}`,
            transition: swipeOffset === 0 ? 'transform 0.3s ease-out' : 'none'
          }}
        >
          {category === 'image' && url ? (
            <img
              src={url}
              alt={current.name}
              className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-2xl"
              draggable={false}
            />
          ) : category === 'video' && url ? (
            <video
              src={url}
              controls
              autoPlay
              className="max-w-full max-h-[75vh] rounded-lg shadow-2xl"
            />
          ) : category === 'audio' && url ? (
            <div className="flex flex-col items-center gap-6 p-10 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
                <Music className="w-10 h-10 text-white/60" />
              </div>
              <div className="text-center">
                <p className="text-white/90 text-lg font-medium max-w-[280px] truncate">{current.name}</p>
                <p className="text-white/40 text-sm mt-1">{(current.size / 1024).toFixed(1)} KB</p>
              </div>
              <audio src={url} controls autoPlay className="w-80" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6 p-10 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                {category === 'document' ? (
                  <FileText className="w-9 h-9 text-white/60" />
                ) : (
                  <File className="w-9 h-9 text-white/60" />
                )}
              </div>
              <div className="text-center">
                <p className="text-white/90 text-lg font-medium max-w-[280px] truncate">
                  {current.name}
                </p>
                <p className="text-white/40 text-sm mt-1">
                  {(current.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {url && (
                <button
                  onClick={handleDownload}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl",
                    "bg-white/10 hover:bg-white/15",
                    "text-white/80 hover:text-white",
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
          className="py-4 px-6 bg-gradient-to-t from-black/60 to-transparent"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-center gap-2 max-w-full overflow-x-auto py-1 scrollbar-hide">
            {attachments.map((att, i) => {
              const thumbUrl = getDisplayUrl(att);
              const thumbCategory = getFileCategory(att.type, att.name);
              const isActive = i === currentIndex;
              
              return (
                <button
                  key={att.id}
                  onClick={() => setCurrentIndex(i)}
                  className={cn(
                    "w-14 h-14 rounded-lg overflow-hidden shrink-0",
                    "border-2 transition-all duration-200",
                    isActive 
                      ? "border-white ring-2 ring-white/30 scale-105" 
                      : "border-white/20 opacity-50 hover:opacity-80 hover:border-white/40"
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
                    <div className="w-full h-full bg-white/10 flex items-center justify-center">
                      {thumbCategory === 'document' ? (
                        <FileText className="w-5 h-5 text-white/50" />
                      ) : thumbCategory === 'audio' ? (
                        <Music className="w-5 h-5 text-white/50" />
                      ) : (
                        <File className="w-5 h-5 text-white/50" />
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
