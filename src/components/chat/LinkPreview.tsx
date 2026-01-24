import { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, X } from 'lucide-react';
import { Dialog, DialogContent, DialogClose } from '@/components/ui/dialog';
import { toast } from 'sonner';

interface LinkPreviewProps {
  url: string;
  className?: string;
}

// Extract YouTube video ID from various YouTube URL formats
function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\s?#]+)/,
    /youtube\.com\/shorts\/([^&\s?#]+)/,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Extract Vimeo video ID
function extractVimeoId(url: string): string | null {
  const match = url.match(/vimeo\.com\/(\d+)/);
  return match ? match[1] : null;
}

// Detect link type
function detectLinkType(url: string): 'youtube' | 'vimeo' | 'twitter' | 'github' | 'generic' {
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
  if (url.includes('vimeo.com')) return 'vimeo';
  if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  if (url.includes('github.com')) return 'github';
  return 'generic';
}

// Get domain from URL
function getDomain(url: string): string {
  try {
    const domain = new URL(url).hostname.replace('www.', '');
    return domain;
  } catch {
    return url;
  }
}

// Open URL in new tab with fallback
function openUrl(url: string) {
  try {
    const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    if (!newWindow) {
      // Popup blocked, copy to clipboard instead
      navigator.clipboard.writeText(url);
      toast.success('Link copied to clipboard');
    }
  } catch {
    navigator.clipboard.writeText(url);
    toast.success('Link copied to clipboard');
  }
}

// YouTube Preview Component with Dialog Player
function YouTubePreview({ videoId, url }: { videoId: string; url: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const fallbackUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  const [imgSrc, setImgSrc] = useState(thumbnailUrl);
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
  
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          "block rounded-xl overflow-hidden group text-left w-full",
          "bg-foreground/[0.04] border border-foreground/[0.08]",
          "hover:border-foreground/[0.15] transition-all duration-200",
          "max-w-sm"
        )}
      >
        {/* Thumbnail with play button overlay */}
        <div className="relative aspect-video bg-black/20">
          <img
            src={imgSrc}
            alt="YouTube video thumbnail"
            className="w-full h-full object-cover"
            onError={() => setImgSrc(fallbackUrl)}
          />
          {/* Play button overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
            <div className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            </div>
          </div>
          {/* YouTube badge */}
          <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/60 backdrop-blur-sm">
            <span className="text-[10px] font-semibold text-white">YouTube</span>
          </div>
        </div>
        
        {/* URL info */}
        <div className="px-3 py-2 flex items-center gap-2">
          <svg className="w-4 h-4 text-red-500 shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
            <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="white"/>
          </svg>
          <span className="text-[11px] text-foreground/50 truncate flex-1">
            youtube.com
          </span>
          <Play className="w-3 h-3 text-foreground/30 group-hover:text-foreground/50 transition-colors" />
        </div>
      </button>

      {/* Video Player Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl w-[90vw] p-0 bg-black border-none overflow-hidden">
          <div className="relative aspect-video w-full">
            <iframe
              src={embedUrl}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 w-full h-full"
            />
          </div>
          {/* Actions bar */}
          <div className="absolute top-2 right-2 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openUrl(url);
              }}
              className="p-2 rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors"
              title="Open in YouTube"
            >
              <ExternalLink className="w-4 h-4 text-white" />
            </button>
            <DialogClose className="p-2 rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors">
              <X className="w-4 h-4 text-white" />
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Generic Link Preview Component
function GenericLinkPreview({ url }: { url: string }) {
  const domain = getDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  
  return (
    <button
      type="button"
      onClick={() => openUrl(url)}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl text-left w-full",
        "bg-foreground/[0.04] border border-foreground/[0.08]",
        "hover:border-foreground/[0.15] hover:bg-foreground/[0.06]",
        "transition-all duration-200 group",
        "max-w-sm"
      )}
    >
      {/* Favicon */}
      <div className="w-8 h-8 rounded-lg bg-foreground/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
        <img 
          src={faviconUrl} 
          alt="" 
          className="w-5 h-5"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
          }}
        />
        <Globe className="w-4 h-4 text-foreground/40 fallback-icon hidden" />
      </div>
      
      {/* Link info */}
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-foreground/70 truncate font-medium">
          {domain}
        </p>
        <p className="text-[10px] text-foreground/40 truncate">
          {url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50)}
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/25 group-hover:text-foreground/50 shrink-0 transition-colors" />
    </button>
  );
}

export function LinkPreview({ url, className }: LinkPreviewProps) {
  const linkType = detectLinkType(url);
  
  // YouTube preview
  if (linkType === 'youtube') {
    const videoId = extractYouTubeId(url);
    if (videoId) {
      return (
        <div className={className}>
          <YouTubePreview videoId={videoId} url={url} />
        </div>
      );
    }
  }
  
  // Generic link preview
  return (
    <div className={className}>
      <GenericLinkPreview url={url} />
    </div>
  );
}

// Parse message content and extract URLs
export function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s<>"'\]()]+)/gi;
  const matches = text.match(urlRegex) || [];
  // Clean up URLs - remove trailing punctuation
  const cleanedUrls = matches.map(url => {
    // Remove trailing punctuation that's not part of the URL
    return url.replace(/[.,;:!?)]+$/, '');
  });
  // Deduplicate
  return [...new Set(cleanedUrls)];
}

// Component to render message with link previews
interface MessageWithLinksProps {
  content: string;
  className?: string;
}

export function MessageWithLinks({ content, className }: MessageWithLinksProps) {
  const urls = useMemo(() => extractUrls(content), [content]);
  
  // Only show previews for up to 3 links
  const previewUrls = urls.slice(0, 3);
  
  if (previewUrls.length === 0) {
    return (
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
    );
  }
  
  return (
    <div className="space-y-3">
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
      {/* Link previews */}
      <div className="flex flex-col gap-2 pt-1">
        {previewUrls.map((url, idx) => (
          <LinkPreview key={`${url}-${idx}`} url={url} />
        ))}
      </div>
    </div>
  );
}
