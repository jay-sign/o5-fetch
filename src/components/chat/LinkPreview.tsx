import { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, Github, Twitter } from 'lucide-react';
import { 
  detectLinkType, 
  extractYouTubeId, 
  getDomain, 
  platformConfig, 
  openLink, 
  type LinkType 
} from './linkUtils';

interface LinkPreviewProps {
  url: string;
  className?: string;
}
// YouTube Preview Component
function YouTubePreview({ videoId, url }: { videoId: string; url: string }) {
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const fallbackUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  const [imgSrc, setImgSrc] = useState(thumbnailUrl);
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "block rounded-xl overflow-hidden group text-left w-full",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.04]",
        "transition-all duration-200",
        "max-w-sm cursor-pointer"
      )}
    >
      {/* Thumbnail with play button overlay */}
      <div className="relative aspect-video bg-black/30">
        <img
          src={imgSrc}
          alt="YouTube video thumbnail"
          className="w-full h-full object-cover"
          onError={() => setImgSrc(fallbackUrl)}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        
        {/* Play button overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "w-14 h-14 rounded-full flex items-center justify-center",
            "bg-red-600 shadow-xl shadow-black/30",
            "group-hover:scale-110 group-hover:bg-red-500 transition-all duration-200"
          )}>
            <Play className="w-6 h-6 text-white fill-white ml-0.5" />
          </div>
        </div>
        
        {/* YouTube badge */}
        <div className="absolute top-2.5 left-2.5 px-2 py-1 rounded-md bg-black/70 backdrop-blur-sm">
          <span className="text-[10px] font-semibold text-white tracking-wide">YouTube</span>
        </div>
      </div>
      
      {/* URL info */}
      <div className="px-3 py-2.5 flex items-center gap-2.5 border-t border-foreground/[0.04]">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-red-500/10 shrink-0">
          <svg className="w-3 h-3 text-red-500" viewBox="0 0 24 24" fill="currentColor">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
            <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="white"/>
          </svg>
        </div>
        <span className="text-[11px] text-foreground/50 truncate flex-1 font-medium">
          Watch on YouTube
        </span>
        <ExternalLink className="w-3 h-3 text-foreground/25 group-hover:text-foreground/50 transition-colors" />
      </div>
    </button>
  );
}

// GitHub Preview Component
function GitHubPreview({ url }: { url: string }) {
  const pathMatch = url.match(/github\.com\/([^\/]+)(?:\/([^\/\?#]+))?/);
  const owner = pathMatch?.[1];
  const repo = pathMatch?.[2];
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "flex items-center gap-3 px-3.5 py-3 rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.05]",
        "transition-all duration-200 group cursor-pointer",
        "max-w-sm text-left w-full"
      )}
    >
      <div className="w-9 h-9 rounded-lg bg-foreground/[0.08] flex items-center justify-center shrink-0">
        <Github className="w-5 h-5 text-foreground/70" />
      </div>
      
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-foreground/80 truncate font-medium">
          {repo ? `${owner}/${repo}` : owner || 'GitHub'}
        </p>
        <p className="text-[10px] text-foreground/40 truncate mt-0.5">
          github.com
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/20 group-hover:text-foreground/50 shrink-0 transition-colors" />
    </button>
  );
}

// Twitter/X Preview Component
function TwitterPreview({ url }: { url: string }) {
  const domain = url.includes('x.com') ? 'x.com' : 'twitter.com';
  const userMatch = url.match(/(?:twitter\.com|x\.com)\/([^\/\?#]+)/);
  const username = userMatch?.[1];
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "flex items-center gap-3 px-3.5 py-3 rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.05]",
        "transition-all duration-200 group cursor-pointer",
        "max-w-sm text-left w-full"
      )}
    >
      <div className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center shrink-0">
        <Twitter className="w-5 h-5 text-sky-400" />
      </div>
      
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-foreground/80 truncate font-medium">
          {username ? `@${username}` : 'X / Twitter'}
        </p>
        <p className="text-[10px] text-foreground/40 truncate mt-0.5">
          {domain}
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/20 group-hover:text-foreground/50 shrink-0 transition-colors" />
    </button>
  );
}

// Platform Link Preview (for known platforms with custom styling)
function PlatformLinkPreview({ url, type }: { url: string; type: LinkType }) {
  const config = platformConfig[type];
  const domain = getDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "flex items-center gap-3 px-3.5 py-3 rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.05]",
        "transition-all duration-200 group cursor-pointer",
        "max-w-sm text-left w-full"
      )}
    >
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0 overflow-hidden", config.bgColor)}>
        <img 
          src={faviconUrl} 
          alt="" 
          className="w-5 h-5"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
          }}
        />
        <Globe className={cn("w-4 h-4 fallback-icon hidden", config.color)} />
      </div>
      
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-foreground/80 truncate font-medium">
          {config.label || domain}
        </p>
        <p className="text-[10px] text-foreground/40 truncate mt-0.5">
          {url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 45)}
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/20 group-hover:text-foreground/50 shrink-0 transition-colors" />
    </button>
  );
}

// Generic Link Preview Component
function GenericLinkPreview({ url }: { url: string }) {
  const domain = getDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "flex items-center gap-3 px-3.5 py-3 rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:border-foreground/[0.12] hover:bg-foreground/[0.05]",
        "transition-all duration-200 group cursor-pointer",
        "max-w-sm text-left w-full"
      )}
    >
      {/* Favicon */}
      <div className="w-9 h-9 rounded-lg bg-foreground/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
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
        <p className="text-[13px] text-foreground/70 truncate font-medium">
          {domain}
        </p>
        <p className="text-[10px] text-foreground/40 truncate mt-0.5">
          {url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50)}
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/20 group-hover:text-foreground/50 shrink-0 transition-colors" />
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
  
  // GitHub preview
  if (linkType === 'github') {
    return (
      <div className={className}>
        <GitHubPreview url={url} />
      </div>
    );
  }
  
  // Twitter/X preview
  if (linkType === 'twitter') {
    return (
      <div className={className}>
        <TwitterPreview url={url} />
      </div>
    );
  }
  
  // Other known platforms
  if (linkType !== 'generic') {
    return (
      <div className={className}>
        <PlatformLinkPreview url={url} type={linkType} />
      </div>
    );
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

// Inline link preview for markdown - smaller, more compact
export function InlineLinkPreview({ url }: { url: string }) {
  const linkType = detectLinkType(url);
  const domain = getDomain(url);
  const config = platformConfig[linkType];
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  
  // For YouTube, show a special inline preview
  if (linkType === 'youtube') {
    const videoId = extractYouTubeId(url);
    if (videoId) {
      return (
        <button
          onClick={(e) => openLink(url, e)}
          className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded-md",
            "bg-red-500/10 hover:bg-red-500/15",
            "transition-colors cursor-pointer",
            "text-red-400 hover:text-red-300"
          )}
        >
          <Play className="w-3 h-3 fill-current" />
          <span className="text-[12px] font-medium">YouTube</span>
        </button>
      );
    }
  }
  
  return (
    <button
      onClick={(e) => openLink(url, e)}
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-md",
        config.bgColor,
        "hover:opacity-80 transition-opacity cursor-pointer"
      )}
    >
      <img src={faviconUrl} alt="" className="w-3 h-3" />
      <span className={cn("text-[12px] font-medium", config.color)}>
        {config.label || domain}
      </span>
    </button>
  );
}
