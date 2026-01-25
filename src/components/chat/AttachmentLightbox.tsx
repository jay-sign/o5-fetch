import { useState, useEffect, useCallback } from 'react';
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

export function AttachmentLightbox({ attachments, initialIndex, isOpen, onClose }: AttachmentLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  
  // Reset index when opening
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);
  
  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, attachments.length, onClose]);
  
  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);
  
  const goToPrev = useCallback(() => {
    setCurrentIndex(prev => (prev > 0 ? prev - 1 : attachments.length - 1));
  }, [attachments.length]);
  
  const goToNext = useCallback(() => {
    setCurrentIndex(prev => (prev < attachments.length - 1 ? prev + 1 : 0));
  }, [attachments.length]);
  
  if (!isOpen || attachments.length === 0) return null;
  
  const current = attachments[currentIndex];
  const url = getDisplayUrl(current);
  const category = getFileCategory(current.type, current.name);
  const hasMultiple = attachments.length > 1;
  
  const handleDownload = () => {
    if (url) {
      const a = document.createElement('a');
      a.href = url;
      a.download = current.name;
      a.click();
    }
  };
  
  return (
    <div
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center",
        "bg-black/90 backdrop-blur-md",
        "animate-in fade-in duration-200"
      )}
      onClick={onClose}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className={cn(
          "absolute top-4 right-4 p-2 rounded-full",
          "bg-white/10 hover:bg-white/20",
          "text-white/80 hover:text-white",
          "transition-colors z-10"
        )}
      >
        <X className="w-5 h-5" />
      </button>
      
      {/* Download button */}
      {url && (
        <button
          onClick={(e) => { e.stopPropagation(); handleDownload(); }}
          className={cn(
            "absolute top-4 right-14 p-2 rounded-full",
            "bg-white/10 hover:bg-white/20",
            "text-white/80 hover:text-white",
            "transition-colors z-10"
          )}
          title="Download"
        >
          <Download className="w-5 h-5" />
        </button>
      )}
      
      {/* Counter */}
      {hasMultiple && (
        <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-white/10 text-white/80 text-sm">
          {currentIndex + 1} / {attachments.length}
        </div>
      )}
      
      {/* Navigation arrows */}
      {hasMultiple && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); goToPrev(); }}
            className={cn(
              "absolute left-4 p-3 rounded-full",
              "bg-white/10 hover:bg-white/20",
              "text-white/80 hover:text-white",
              "transition-colors z-10"
            )}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); goToNext(); }}
            className={cn(
              "absolute right-4 p-3 rounded-full",
              "bg-white/10 hover:bg-white/20",
              "text-white/80 hover:text-white",
              "transition-colors z-10"
            )}
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}
      
      {/* Main content */}
      <div
        className="max-w-[90vw] max-h-[85vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {category === 'image' && url ? (
          <img
            src={url}
            alt={current.name}
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
          />
        ) : category === 'video' && url ? (
          <video
            src={url}
            controls
            autoPlay
            className="max-w-full max-h-[85vh] rounded-lg"
          />
        ) : category === 'audio' && url ? (
          <div className="flex flex-col items-center gap-4 p-8 bg-white/5 rounded-2xl">
            <Music className="w-16 h-16 text-white/40" />
            <p className="text-white/80 text-lg font-medium">{current.name}</p>
            <audio src={url} controls autoPlay className="w-80" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 p-8 bg-white/5 rounded-2xl">
            {category === 'document' ? (
              <FileText className="w-16 h-16 text-white/40" />
            ) : (
              <File className="w-16 h-16 text-white/40" />
            )}
            <p className="text-white/80 text-lg font-medium max-w-[300px] truncate">
              {current.name}
            </p>
            <p className="text-white/50 text-sm">
              {(current.size / 1024).toFixed(1)} KB
            </p>
            {url && (
              <button
                onClick={handleDownload}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg",
                  "bg-white/10 hover:bg-white/20",
                  "text-white/80 hover:text-white",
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
      
      {/* Thumbnail strip for multiple attachments */}
      {hasMultiple && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 p-2 bg-black/50 rounded-xl backdrop-blur-sm">
          {attachments.map((att, i) => {
            const thumbUrl = getDisplayUrl(att);
            const thumbCategory = getFileCategory(att.type, att.name);
            const isActive = i === currentIndex;
            
            return (
              <button
                key={att.id}
                onClick={(e) => { e.stopPropagation(); setCurrentIndex(i); }}
                className={cn(
                  "w-12 h-12 rounded-lg overflow-hidden",
                  "border-2 transition-all",
                  isActive ? "border-white" : "border-transparent opacity-60 hover:opacity-100"
                )}
              >
                {(thumbCategory === 'image' || thumbCategory === 'video') && thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={att.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-white/10 flex items-center justify-center">
                    {thumbCategory === 'document' ? (
                      <FileText className="w-5 h-5 text-white/60" />
                    ) : thumbCategory === 'audio' ? (
                      <Music className="w-5 h-5 text-white/60" />
                    ) : (
                      <File className="w-5 h-5 text-white/60" />
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
