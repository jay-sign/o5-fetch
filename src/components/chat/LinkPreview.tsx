import { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, Github, Twitter, Linkedin, Instagram, Music2 } from 'lucide-react';

interface LinkPreviewProps {
  url: string;
  className?: string;
  compact?: boolean;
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

// Get domain from URL
function getDomain(url: string): string {
  try {
    const domain = new URL(url).hostname.replace('www.', '');
    return domain;
  } catch {
    return url;
  }
}

// Detect link type for brand-specific styling
type LinkType = 'youtube' | 'github' | 'twitter' | 'linkedin' | 'spotify' | 'instagram' | 'reddit' | 'medium' | 'stackoverflow' | 'npm' | 'figma' | 'dribbble' | 'notion' | 'generic';

function detectLinkType(url: string): LinkType {
  const domain = getDomain(url).toLowerCase();
  
  if (domain.includes('youtube.com') || domain.includes('youtu.be')) return 'youtube';
  if (domain.includes('github.com')) return 'github';
  if (domain.includes('twitter.com') || domain.includes('x.com')) return 'twitter';
  if (domain.includes('linkedin.com')) return 'linkedin';
  if (domain.includes('spotify.com')) return 'spotify';
  if (domain.includes('instagram.com')) return 'instagram';
  if (domain.includes('reddit.com')) return 'reddit';
  if (domain.includes('medium.com')) return 'medium';
  if (domain.includes('stackoverflow.com')) return 'stackoverflow';
  if (domain.includes('npmjs.com') || domain.includes('npm.io')) return 'npm';
  if (domain.includes('figma.com')) return 'figma';
  if (domain.includes('dribbble.com')) return 'dribbble';
  if (domain.includes('notion.so') || domain.includes('notion.site')) return 'notion';
  
  return 'generic';
}

// Brand config for popular sites
const brandConfig: Record<LinkType, { icon?: React.ReactNode; color: string; bgColor: string; label: string }> = {
  youtube: { 
    icon: null, // Custom YouTube icon
    color: 'text-red-500', 
    bgColor: 'bg-red-500/10', 
    label: 'YouTube' 
  },
  github: { 
    icon: <Github className="w-4 h-4" />, 
    color: 'text-foreground/80', 
    bgColor: 'bg-foreground/[0.08]', 
    label: 'GitHub' 
  },
  twitter: { 
    icon: <Twitter className="w-4 h-4" />, 
    color: 'text-sky-400', 
    bgColor: 'bg-sky-500/10', 
    label: 'X / Twitter' 
  },
  linkedin: { 
    icon: <Linkedin className="w-4 h-4" />, 
    color: 'text-blue-500', 
    bgColor: 'bg-blue-500/10', 
    label: 'LinkedIn' 
  },
  spotify: { 
    icon: <Music2 className="w-4 h-4" />, 
    color: 'text-green-500', 
    bgColor: 'bg-green-500/10', 
    label: 'Spotify' 
  },
  instagram: { 
    icon: <Instagram className="w-4 h-4" />, 
    color: 'text-pink-500', 
    bgColor: 'bg-pink-500/10', 
    label: 'Instagram' 
  },
  reddit: { 
    icon: null, 
    color: 'text-orange-500', 
    bgColor: 'bg-orange-500/10', 
    label: 'Reddit' 
  },
  medium: { 
    icon: null, 
    color: 'text-foreground/70', 
    bgColor: 'bg-foreground/[0.06]', 
    label: 'Medium' 
  },
  stackoverflow: { 
    icon: null, 
    color: 'text-orange-500', 
    bgColor: 'bg-orange-500/10', 
    label: 'Stack Overflow' 
  },
  npm: { 
    icon: null, 
    color: 'text-red-600', 
    bgColor: 'bg-red-500/10', 
    label: 'npm' 
  },
  figma: { 
    icon: null, 
    color: 'text-purple-500', 
    bgColor: 'bg-purple-500/10', 
    label: 'Figma' 
  },
  dribbble: { 
    icon: null, 
    color: 'text-pink-500', 
    bgColor: 'bg-pink-500/10', 
    label: 'Dribbble' 
  },
  notion: { 
    icon: null, 
    color: 'text-foreground/80', 
    bgColor: 'bg-foreground/[0.06]', 
    label: 'Notion' 
  },
  generic: { 
    icon: <Globe className="w-4 h-4" />, 
    color: 'text-foreground/60', 
    bgColor: 'bg-foreground/[0.05]', 
    label: '' 
  },
};

// YouTube Preview Component - Minimal & elegant
function YouTubePreview({ videoId, url, compact }: { videoId: string; url: string; compact?: boolean }) {
  // Use medium quality thumbnail for better performance
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  
  if (compact) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg",
          "bg-red-500/8 border border-red-500/15",
          "hover:bg-red-500/12 hover:border-red-500/25",
          "transition-all duration-200 group"
        )}
      >
        <div className="w-5 h-5 rounded bg-red-600 flex items-center justify-center">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-0.5" />
        </div>
        <span className="text-[11px] text-foreground/60 group-hover:text-foreground/80 transition-colors">
          YouTube
        </span>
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
        "w-full max-w-xs"
      )}
    >
      {/* Thumbnail with play button overlay */}
      <div className="relative aspect-video bg-black/30">
        <img
          src={thumbnailUrl}
          alt="Video"
          className="w-full h-full object-cover"
          loading="lazy"
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
        {/* Play button - centered, minimal */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "w-12 h-12 rounded-full flex items-center justify-center",
            "bg-red-600 shadow-lg shadow-red-600/30",
            "group-hover:scale-110 transition-transform duration-200"
          )}>
            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
          </div>
        </div>
      </div>
      
      {/* URL info - subtle */}
      <div className="px-3 py-2 flex items-center gap-2">
        <div className="w-4 h-4 rounded bg-red-600 flex items-center justify-center shrink-0">
          <Play className="w-2 h-2 text-white fill-white ml-0.5" />
        </div>
        <span className="text-[11px] text-foreground/40 truncate flex-1">
          youtube.com
        </span>
      </div>
    </a>
  );
}

// Brand Link Preview - Elegant inline style
function BrandLinkPreview({ url, linkType, compact }: { url: string; linkType: LinkType; compact?: boolean }) {
  const domain = getDomain(url);
  const config = brandConfig[linkType];
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  
  // Extract meaningful path for display
  const getDisplayPath = () => {
    try {
      const urlObj = new URL(url);
      const path = urlObj.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
      if (path.length > 40) return path.slice(0, 40) + '...';
      return path || domain;
    } catch {
      return domain;
    }
  };
  
  if (compact) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg",
          config.bgColor,
          "border border-transparent",
          "hover:border-foreground/[0.1] transition-all duration-200 group"
        )}
      >
        <div className={cn("w-4 h-4 shrink-0", config.color)}>
          {config.icon || (
            <img 
              src={faviconUrl} 
              alt="" 
              className="w-4 h-4"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
        </div>
        <span className="text-[11px] text-foreground/60 group-hover:text-foreground/80 truncate max-w-[150px] transition-colors">
          {config.label || domain}
        </span>
      </a>
    );
  }
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl",
        "bg-foreground/[0.025] border border-foreground/[0.06]",
        "hover:bg-foreground/[0.04] hover:border-foreground/[0.1]",
        "transition-all duration-200 group",
        "max-w-xs"
      )}
    >
      {/* Icon/Favicon */}
      <div className={cn(
        "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
        config.bgColor
      )}>
        <span className={config.color}>
          {config.icon || (
            <img 
              src={faviconUrl} 
              alt="" 
              className="w-5 h-5"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
        </span>
      </div>
      
      {/* Link info */}
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-foreground/65 truncate font-medium group-hover:text-foreground/85 transition-colors">
          {config.label || domain}
        </p>
        <p className="text-[10px] text-foreground/35 truncate">
          {getDisplayPath()}
        </p>
      </div>
      
      <ExternalLink className="w-3 h-3 text-foreground/20 group-hover:text-foreground/40 shrink-0 transition-colors" />
    </a>
  );
}

// Generic Link Preview - Clean & simple
function GenericLinkPreview({ url, compact }: { url: string; compact?: boolean }) {
  const domain = getDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  
  if (compact) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg",
          "bg-foreground/[0.04] border border-foreground/[0.06]",
          "hover:border-foreground/[0.1] transition-all duration-200 group"
        )}
      >
        <img 
          src={faviconUrl} 
          alt="" 
          className="w-4 h-4 shrink-0"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <span className="text-[11px] text-foreground/50 group-hover:text-foreground/70 truncate max-w-[150px] transition-colors">
          {domain}
        </span>
      </a>
    );
  }
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl",
        "bg-foreground/[0.025] border border-foreground/[0.06]",
        "hover:bg-foreground/[0.04] hover:border-foreground/[0.1]",
        "transition-all duration-200 group",
        "max-w-xs"
      )}
    >
      {/* Favicon */}
      <div className={cn(
        "w-9 h-9 rounded-lg bg-foreground/[0.05] flex items-center justify-center shrink-0 overflow-hidden"
      )}>
        <img 
          src={faviconUrl} 
          alt="" 
          className="w-5 h-5"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.parentElement!.innerHTML = '<span class="text-foreground/30"><svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></span>';
          }}
        />
      </div>
      
      {/* Link info */}
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-foreground/65 truncate font-medium group-hover:text-foreground/85 transition-colors">
          {domain}
        </p>
        <p className="text-[10px] text-foreground/35 truncate">
          {url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 45)}
        </p>
      </div>
      
      <ExternalLink className="w-3 h-3 text-foreground/20 group-hover:text-foreground/40 shrink-0 transition-colors" />
    </a>
  );
}

export function LinkPreview({ url, className, compact = false }: LinkPreviewProps) {
  const linkType = detectLinkType(url);
  
  // YouTube preview with video thumbnail
  if (linkType === 'youtube') {
    const videoId = extractYouTubeId(url);
    if (videoId) {
      return (
        <div className={className}>
          <YouTubePreview videoId={videoId} url={url} compact={compact} />
        </div>
      );
    }
  }
  
  // Brand-specific preview for known sites
  if (linkType !== 'generic') {
    return (
      <div className={className}>
        <BrandLinkPreview url={url} linkType={linkType} compact={compact} />
      </div>
    );
  }
  
  // Generic link preview
  return (
    <div className={className}>
      <GenericLinkPreview url={url} compact={compact} />
    </div>
  );
}

// Parse message content and extract URLs
export function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s<>"[\]]+)/gi;
  const matches = text.match(urlRegex) || [];
  // Deduplicate and clean URLs (remove trailing punctuation)
  return [...new Set(matches.map(url => url.replace(/[.,;:!?)]+$/, '')))];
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
    <div className="space-y-2.5">
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
      {/* Link previews - compact inline style */}
      <div className="flex flex-wrap gap-2">
        {previewUrls.map((url, idx) => (
          <LinkPreview key={`${url}-${idx}`} url={url} compact />
        ))}
      </div>
    </div>
  );
}

// Inline link for markdown renderer - minimal chip style
interface InlineLinkPreviewProps {
  url: string;
  children: React.ReactNode;
}

export function InlineLinkPreview({ url, children }: InlineLinkPreviewProps) {
  const linkType = detectLinkType(url);
  const config = brandConfig[linkType];
  const domain = getDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=16`;
  
  // Check if it's a YouTube video link
  const isYouTube = linkType === 'youtube';
  const videoId = isYouTube ? extractYouTubeId(url) : null;
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md -my-0.5",
        "bg-foreground/[0.04] hover:bg-foreground/[0.08]",
        "transition-colors duration-150 group",
        "text-blue-400/90 hover:text-blue-300 no-underline"
      )}
    >
      {isYouTube ? (
        <div className="w-3.5 h-3.5 rounded-sm bg-red-600 flex items-center justify-center shrink-0">
          <Play className="w-2 h-2 text-white fill-white ml-px" />
        </div>
      ) : config.icon ? (
        <span className={cn("w-3.5 h-3.5 shrink-0", config.color)}>{config.icon}</span>
      ) : (
        <img src={faviconUrl} alt="" className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{children}</span>
    </a>
  );
}
