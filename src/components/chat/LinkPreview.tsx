import { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, Github, Twitter, Newspaper, BookOpen, ShoppingBag, Music, Film, Code, FileText } from 'lucide-react';

interface LinkPreviewProps {
  url: string;
  className?: string;
  variant?: 'default' | 'compact' | 'inline';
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

// Platform detection with icons
type Platform = {
  type: string;
  name: string;
  Icon: typeof Globe;
  color: string;
  bgColor: string;
};

function detectPlatform(url: string): Platform {
  const domain = getDomain(url).toLowerCase();
  
  // Video platforms
  if (domain.includes('youtube') || domain.includes('youtu.be')) {
    return { type: 'youtube', name: 'YouTube', Icon: Play, color: 'text-red-500', bgColor: 'bg-red-500/10' };
  }
  if (domain.includes('vimeo')) {
    return { type: 'vimeo', name: 'Vimeo', Icon: Play, color: 'text-cyan-400', bgColor: 'bg-cyan-400/10' };
  }
  if (domain.includes('twitch')) {
    return { type: 'twitch', name: 'Twitch', Icon: Play, color: 'text-purple-400', bgColor: 'bg-purple-400/10' };
  }
  
  // Social platforms
  if (domain.includes('twitter') || domain.includes('x.com')) {
    return { type: 'twitter', name: 'X', Icon: Twitter, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  if (domain.includes('github')) {
    return { type: 'github', name: 'GitHub', Icon: Github, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  if (domain.includes('linkedin')) {
    return { type: 'linkedin', name: 'LinkedIn', Icon: Globe, color: 'text-blue-400', bgColor: 'bg-blue-400/10' };
  }
  if (domain.includes('reddit')) {
    return { type: 'reddit', name: 'Reddit', Icon: Globe, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  if (domain.includes('instagram')) {
    return { type: 'instagram', name: 'Instagram', Icon: Globe, color: 'text-pink-400', bgColor: 'bg-pink-400/10' };
  }
  if (domain.includes('facebook')) {
    return { type: 'facebook', name: 'Facebook', Icon: Globe, color: 'text-blue-500', bgColor: 'bg-blue-500/10' };
  }
  if (domain.includes('tiktok')) {
    return { type: 'tiktok', name: 'TikTok', Icon: Music, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  
  // Dev platforms
  if (domain.includes('stackoverflow')) {
    return { type: 'stackoverflow', name: 'Stack Overflow', Icon: Code, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  if (domain.includes('npm')) {
    return { type: 'npm', name: 'npm', Icon: Code, color: 'text-red-400', bgColor: 'bg-red-400/10' };
  }
  if (domain.includes('codepen')) {
    return { type: 'codepen', name: 'CodePen', Icon: Code, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  if (domain.includes('codesandbox')) {
    return { type: 'codesandbox', name: 'CodeSandbox', Icon: Code, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  if (domain.includes('figma')) {
    return { type: 'figma', name: 'Figma', Icon: Code, color: 'text-purple-400', bgColor: 'bg-purple-400/10' };
  }
  
  // Music platforms
  if (domain.includes('spotify')) {
    return { type: 'spotify', name: 'Spotify', Icon: Music, color: 'text-green-400', bgColor: 'bg-green-400/10' };
  }
  if (domain.includes('soundcloud')) {
    return { type: 'soundcloud', name: 'SoundCloud', Icon: Music, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  if (domain.includes('apple.com/music')) {
    return { type: 'applemusic', name: 'Apple Music', Icon: Music, color: 'text-pink-400', bgColor: 'bg-pink-400/10' };
  }
  
  // News/Articles
  if (domain.includes('medium')) {
    return { type: 'medium', name: 'Medium', Icon: BookOpen, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  if (domain.includes('substack')) {
    return { type: 'substack', name: 'Substack', Icon: Newspaper, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  if (domain.includes('arxiv')) {
    return { type: 'arxiv', name: 'arXiv', Icon: FileText, color: 'text-red-400', bgColor: 'bg-red-400/10' };
  }
  if (domain.includes('notion')) {
    return { type: 'notion', name: 'Notion', Icon: FileText, color: 'text-foreground/70', bgColor: 'bg-foreground/[0.06]' };
  }
  
  // Shopping
  if (domain.includes('amazon')) {
    return { type: 'amazon', name: 'Amazon', Icon: ShoppingBag, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  if (domain.includes('ebay')) {
    return { type: 'ebay', name: 'eBay', Icon: ShoppingBag, color: 'text-blue-400', bgColor: 'bg-blue-400/10' };
  }
  if (domain.includes('etsy')) {
    return { type: 'etsy', name: 'Etsy', Icon: ShoppingBag, color: 'text-orange-400', bgColor: 'bg-orange-400/10' };
  }
  
  // Streaming
  if (domain.includes('netflix')) {
    return { type: 'netflix', name: 'Netflix', Icon: Film, color: 'text-red-500', bgColor: 'bg-red-500/10' };
  }
  if (domain.includes('imdb')) {
    return { type: 'imdb', name: 'IMDb', Icon: Film, color: 'text-yellow-400', bgColor: 'bg-yellow-400/10' };
  }
  
  // Default
  return { type: 'generic', name: domain.split('.')[0], Icon: Globe, color: 'text-foreground/50', bgColor: 'bg-foreground/[0.04]' };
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

// Get clean path from URL
function getCleanPath(url: string): string {
  try {
    const urlObj = new URL(url);
    const path = urlObj.pathname + urlObj.search;
    return path.length > 60 ? path.slice(0, 60) + '...' : path;
  } catch {
    return '';
  }
}

// YouTube Preview Component - Elegant card design
function YouTubePreview({ videoId, url, variant }: { videoId: string; url: string; variant: string }) {
  // Use medium quality for performance, maxres as fallback
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  const fallbackUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  const [imgSrc, setImgSrc] = useState(thumbnailUrl);
  
  if (variant === 'inline') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md",
          "bg-red-500/10 hover:bg-red-500/15",
          "text-red-400 text-[13px]",
          "transition-colors group"
        )}
      >
        <Play className="w-3 h-3 fill-current" />
        <span className="underline-offset-2 group-hover:underline">YouTube</span>
      </a>
    );
  }
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] transition-all duration-200",
        variant === 'compact' ? "max-w-[280px]" : "max-w-[320px]"
      )}
    >
      {/* Thumbnail with play button overlay */}
      <div className={cn(
        "relative bg-black/30",
        variant === 'compact' ? "aspect-[16/10]" : "aspect-video"
      )}>
        <img
          src={imgSrc}
          alt="YouTube video"
          className="w-full h-full object-cover"
          loading="lazy"
          onError={() => setImgSrc(fallbackUrl)}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        {/* Play button - minimal glass style */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "rounded-full flex items-center justify-center",
            "bg-red-600/90 shadow-lg shadow-black/30",
            "group-hover:bg-red-500 group-hover:scale-105",
            "transition-all duration-200",
            variant === 'compact' ? "w-10 h-10" : "w-12 h-12"
          )}>
            <Play className={cn(
              "text-white fill-white ml-0.5",
              variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
            )} />
          </div>
        </div>
      </div>
      
      {/* Minimal footer */}
      <div className="px-3 py-2 flex items-center gap-2">
        <svg className="w-4 h-4 text-red-500 shrink-0" viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
          <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="white"/>
        </svg>
        <span className="text-[11px] text-foreground/40 truncate flex-1">
          youtube.com
        </span>
      </div>
    </a>
  );
}

// Vimeo Preview
function VimeoPreview({ videoId, url, variant }: { videoId: string; url: string; variant: string }) {
  if (variant === 'inline') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md",
          "bg-cyan-400/10 hover:bg-cyan-400/15",
          "text-cyan-400 text-[13px]",
          "transition-colors group"
        )}
      >
        <Play className="w-3 h-3 fill-current" />
        <span className="underline-offset-2 group-hover:underline">Vimeo</span>
      </a>
    );
  }
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] transition-all duration-200",
        variant === 'compact' ? "max-w-[280px]" : "max-w-[320px]"
      )}
    >
      <div className={cn(
        "relative bg-gradient-to-br from-cyan-900/30 to-cyan-800/20",
        variant === 'compact' ? "aspect-[16/10]" : "aspect-video"
      )}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "rounded-full flex items-center justify-center",
            "bg-cyan-500/90 shadow-lg",
            "group-hover:bg-cyan-400 group-hover:scale-105",
            "transition-all duration-200",
            variant === 'compact' ? "w-10 h-10" : "w-12 h-12"
          )}>
            <Play className={cn(
              "text-white fill-white ml-0.5",
              variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
            )} />
          </div>
        </div>
      </div>
      <div className="px-3 py-2 flex items-center gap-2">
        <Play className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="text-[11px] text-foreground/40 truncate flex-1">vimeo.com</span>
      </div>
    </a>
  );
}

// Platform-aware Generic Link Preview
function GenericLinkPreview({ url, variant }: { url: string; variant: string }) {
  const platform = detectPlatform(url);
  const { Icon, color, bgColor, name } = platform;
  const domain = getDomain(url);
  const cleanPath = getCleanPath(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  
  if (variant === 'inline') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md",
          bgColor,
          color,
          "text-[13px] transition-colors group"
        )}
      >
        <Icon className="w-3 h-3" />
        <span className="underline-offset-2 group-hover:underline">{name}</span>
      </a>
    );
  }
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.04]",
        "transition-all duration-200 group",
        variant === 'compact' ? "px-2.5 py-2 max-w-[280px]" : "px-3 py-2.5 max-w-[320px]"
      )}
    >
      {/* Icon container */}
      <div className={cn(
        "rounded-lg flex items-center justify-center shrink-0 overflow-hidden",
        bgColor,
        variant === 'compact' ? "w-7 h-7" : "w-8 h-8"
      )}>
        {platform.type === 'generic' ? (
          <>
            <img 
              src={faviconUrl} 
              alt="" 
              className={cn(variant === 'compact' ? "w-4 h-4" : "w-5 h-5")}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
              }}
            />
            <Globe className={cn("fallback-icon hidden", color, variant === 'compact' ? "w-3.5 h-3.5" : "w-4 h-4")} />
          </>
        ) : (
          <Icon className={cn(color, variant === 'compact' ? "w-3.5 h-3.5" : "w-4 h-4")} />
        )}
      </div>
      
      {/* Link info */}
      <div className="min-w-0 flex-1">
        <p className={cn(
          "text-foreground/60 truncate font-medium",
          variant === 'compact' ? "text-[11px]" : "text-[12px]"
        )}>
          {domain}
        </p>
        {cleanPath && cleanPath !== '/' && (
          <p className={cn(
            "text-foreground/30 truncate",
            variant === 'compact' ? "text-[9px]" : "text-[10px]"
          )}>
            {cleanPath}
          </p>
        )}
      </div>
      
      <ExternalLink className={cn(
        "text-foreground/20 group-hover:text-foreground/40 shrink-0 transition-colors",
        variant === 'compact' ? "w-3 h-3" : "w-3.5 h-3.5"
      )} />
    </a>
  );
}

export function LinkPreview({ url, className, variant = 'default' }: LinkPreviewProps) {
  // YouTube preview
  const youtubeId = extractYouTubeId(url);
  if (youtubeId) {
    return (
      <div className={className}>
        <YouTubePreview videoId={youtubeId} url={url} variant={variant} />
      </div>
    );
  }
  
  // Vimeo preview
  const vimeoId = extractVimeoId(url);
  if (vimeoId) {
    return (
      <div className={className}>
        <VimeoPreview videoId={vimeoId} url={url} variant={variant} />
      </div>
    );
  }
  
  // Generic link preview
  return (
    <div className={className}>
      <GenericLinkPreview url={url} variant={variant} />
    </div>
  );
}

// Parse message content and extract URLs
export function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s<>"\])\]]+)/gi;
  const matches = text.match(urlRegex) || [];
  // Clean up trailing punctuation and deduplicate
  return [...new Set(matches.map(url => url.replace(/[.,;:!?]+$/, '')))];
}

// Component to render message with link previews
interface MessageWithLinksProps {
  content: string;
  className?: string;
  variant?: 'default' | 'compact';
}

export function MessageWithLinks({ content, className, variant = 'default' }: MessageWithLinksProps) {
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
          <LinkPreview 
            key={`${url}-${idx}`} 
            url={url} 
            variant={variant === 'compact' ? 'compact' : 'default'}
          />
        ))}
      </div>
    </div>
  );
}
