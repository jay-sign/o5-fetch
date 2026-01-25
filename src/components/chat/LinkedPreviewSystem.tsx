import { useState, useEffect, useCallback, createContext, useContext, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

// ============================================
// LINKED PREVIEW SYSTEM
// Visually connects inline links to their preview cards
// using numbered badges and interactive hover states
// ============================================

interface LinkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  type: 'article' | 'video' | 'product' | 'website';
}

// Shared cache
const metadataCache = new Map<string, LinkMetadata>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
}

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

// Color palette for link-preview pairs (subtle, theme-compatible)
const LINK_COLORS = [
  { bg: 'bg-blue-500/15', border: 'border-blue-500/30', text: 'text-blue-400', hover: 'hover:bg-blue-500/25' },
  { bg: 'bg-emerald-500/15', border: 'border-emerald-500/30', text: 'text-emerald-400', hover: 'hover:bg-emerald-500/25' },
  { bg: 'bg-amber-500/15', border: 'border-amber-500/30', text: 'text-amber-400', hover: 'hover:bg-amber-500/25' },
  { bg: 'bg-purple-500/15', border: 'border-purple-500/30', text: 'text-purple-400', hover: 'hover:bg-purple-500/25' },
  { bg: 'bg-rose-500/15', border: 'border-rose-500/30', text: 'text-rose-400', hover: 'hover:bg-rose-500/25' },
];

// Context for coordinating hover states between inline links and preview cards
interface LinkHoverContextValue {
  hoveredIndex: number | null;
  setHoveredIndex: (index: number | null) => void;
}

const LinkHoverContext = createContext<LinkHoverContextValue>({
  hoveredIndex: null,
  setHoveredIndex: () => {},
});

// Provider component
export function LinkPreviewProvider({ children }: { children: React.ReactNode }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  
  return (
    <LinkHoverContext.Provider value={{ hoveredIndex, setHoveredIndex }}>
      {children}
    </LinkHoverContext.Provider>
  );
}

// ============================================
// NUMBERED BADGE - Shows link number
// ============================================
interface NumberBadgeProps {
  index: number;
  isHovered?: boolean;
  size?: 'sm' | 'md';
}

function NumberBadge({ index, isHovered, size = 'sm' }: NumberBadgeProps) {
  const color = LINK_COLORS[index % LINK_COLORS.length];
  
  return (
    <span className={cn(
      "inline-flex items-center justify-center font-medium rounded-full transition-all duration-200",
      size === 'sm' ? "w-4 h-4 text-[10px]" : "w-5 h-5 text-[11px]",
      color.bg,
      color.text,
      isHovered && "ring-2 ring-current/30 scale-110"
    )}>
      {index + 1}
    </span>
  );
}

// ============================================
// INLINE LINK CHIP - Replaces raw URLs in text
// ============================================
interface InlineLinkChipProps {
  url: string;
  index: number;
  displayText?: string;
}

export function InlineLinkChip({ url, index, displayText }: InlineLinkChipProps) {
  const { hoveredIndex, setHoveredIndex } = useContext(LinkHoverContext);
  const isHovered = hoveredIndex === index;
  const color = LINK_COLORS[index % LINK_COLORS.length];
  const domain = getDomain(url);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md",
        "transition-all duration-200 no-underline",
        "border",
        color.bg,
        color.border,
        color.hover,
        isHovered && "ring-2 ring-current/20 scale-[1.02]"
      )}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      onClick={(e) => e.stopPropagation()}
    >
      <NumberBadge index={index} isHovered={isHovered} size="sm" />
      <span className={cn(
        "text-[12px] font-medium truncate max-w-[180px]",
        color.text
      )}>
        {displayText || domain}
      </span>
      <ExternalLink className={cn("w-3 h-3 shrink-0", color.text, "opacity-60")} />
    </a>
  );
}

// ============================================
// PREVIEW CARD - Shows metadata with matching number
// ============================================
interface LinkedPreviewCardProps {
  url: string;
  index: number;
}

export function LinkedPreviewCard({ url, index }: LinkedPreviewCardProps) {
  const { hoveredIndex, setHoveredIndex } = useContext(LinkHoverContext);
  const isHovered = hoveredIndex === index;
  const color = LINK_COLORS[index % LINK_COLORS.length];
  
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [faviconError, setFaviconError] = useState(false);

  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);

  const fetchMetadata = useCallback(async () => {
    if (metadataCache.has(url)) {
      const cached = metadataCache.get(url)!;
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        setIsLoading(false);
        return;
      }
      metadataCache.delete(url);
    }

    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };
        if (result.title || result.description || result.image) {
          metadataCache.set(url, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [url, domain]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  const isYouTube = !!youtubeId;
  const thumbUrl = isYouTube
    ? (metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`)
    : metadata?.image;
  const hasImage = !!thumbUrl;
  const isVideo = isYouTube || metadata?.type === 'video';
  const title = metadata?.title || (isYouTube ? 'YouTube video' : domain);
  const siteName = metadata?.siteName || (isYouTube ? 'YouTube' : domain);
  const cardFavicon = isYouTube ? getFaviconUrl('youtube.com') : faviconSrc;

  // Loading state
  if (isLoading && !youtubeId) {
    return (
      <div className={cn(
        "rounded-xl border transition-all duration-200",
        "flex items-center gap-2.5 px-3 py-2.5",
        "bg-foreground/[0.03]",
        color.border
      )}>
        <NumberBadge index={index} size="md" />
        <Loader2 className="w-3.5 h-3.5 text-foreground/30 animate-spin shrink-0" />
        <span className="text-[12px] text-foreground/50 truncate">{domain}</span>
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group flex items-start gap-3 rounded-xl px-3 py-2.5",
        "border transition-all duration-200",
        "bg-foreground/[0.03]",
        color.border,
        color.hover,
        isHovered && "ring-2 ring-current/15 scale-[1.01]"
      )}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Number badge */}
      <div className="pt-0.5">
        <NumberBadge index={index} isHovered={isHovered} size="md" />
      </div>
      
      {/* Thumbnail */}
      {hasImage && (
        <div className={cn(
          "rounded-lg overflow-hidden shrink-0 relative",
          "w-16 h-12 bg-muted/20"
        )}>
          <img
            src={thumbUrl}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <Play className={cn(
                "w-4 h-4",
                isYouTube ? "text-red-500 fill-red-500" : "text-white fill-white"
              )} />
            </div>
          )}
        </div>
      )}
      
      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-medium text-foreground/85 line-clamp-1 leading-tight mb-0.5">
          {title}
        </p>
        {metadata?.description && (
          <p className="text-[10px] text-foreground/50 line-clamp-1 mb-1">
            {metadata.description}
          </p>
        )}
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-4 rounded overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center">
            {!faviconError ? (
              <img
                src={cardFavicon}
                alt=""
                className="w-3 h-3 object-contain"
                loading="lazy"
                onError={() => setFaviconError(true)}
              />
            ) : (
              <Globe className="w-2.5 h-2.5 text-foreground/40" />
            )}
          </span>
          <span className="text-[10px] text-foreground/40 truncate">
            {siteName}
          </span>
        </div>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-foreground/30 shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" />
    </a>
  );
}

// ============================================
// PREVIEW CARDS LIST - Container for all previews
// ============================================
interface LinkedPreviewsListProps {
  urls: string[];
}

export function LinkedPreviewsList({ urls }: LinkedPreviewsListProps) {
  if (urls.length === 0) return null;
  
  return (
    <div className="flex flex-col gap-1.5 mt-1">
      {urls.slice(0, 5).map((url, idx) => (
        <LinkedPreviewCard key={`${url}-${idx}`} url={url} index={idx} />
      ))}
      {urls.length > 5 && (
        <span className="text-[10px] text-foreground/40 px-1 pl-8">
          +{urls.length - 5} more link{urls.length - 5 > 1 ? 's' : ''}
        </span>
      )}
    </div>
  );
}

// ============================================
// MESSAGE TEXT WITH INLINE LINK CHIPS
// Parses text and replaces URLs with numbered chips
// ============================================
interface MessageWithLinkedChipsProps {
  content: string;
  urls: string[];
}

export function MessageWithLinkedChips({ content, urls }: MessageWithLinkedChipsProps) {
  const parts = useMemo(() => {
    if (urls.length === 0) return [{ type: 'text' as const, value: content }];
    
    const result: Array<{ type: 'text' | 'link'; value: string; index?: number }> = [];
    let remaining = content;
    let urlIndex = 0;
    
    // Create a pattern that matches any of the URLs
    const urlPattern = urls.map(u => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`(${urlPattern})`, 'g');
    
    let lastIndex = 0;
    let match;
    
    while ((match = regex.exec(content)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        result.push({ type: 'text', value: content.slice(lastIndex, match.index) });
      }
      
      // Find which URL this matches
      const matchedUrl = match[0];
      const matchedIndex = urls.indexOf(matchedUrl);
      
      result.push({ 
        type: 'link', 
        value: matchedUrl, 
        index: matchedIndex >= 0 ? matchedIndex : urlIndex 
      });
      
      urlIndex++;
      lastIndex = regex.lastIndex;
    }
    
    // Add remaining text
    if (lastIndex < content.length) {
      result.push({ type: 'text', value: content.slice(lastIndex) });
    }
    
    return result;
  }, [content, urls]);
  
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, i) => {
        if (part.type === 'link') {
          return (
            <InlineLinkChip 
              key={`${part.value}-${i}`}
              url={part.value}
              index={part.index!}
            />
          );
        }
        return <span key={i}>{part.value}</span>;
      })}
    </span>
  );
}

// ============================================
// COMPLETE LINKED CONTENT - Message + Previews
// ============================================
interface LinkedContentProps {
  content: string;
  urls: string[];
}

export function LinkedContent({ content, urls }: LinkedContentProps) {
  // For single link, show simple preview without number system
  if (urls.length <= 1) {
    return null; // Let the parent handle single-link case
  }
  
  return (
    <LinkPreviewProvider>
      <div className="flex flex-col">
        {/* Message with inline link chips */}
        <div className="px-4 py-3.5">
          <p className="text-foreground/95 text-[15px] leading-relaxed">
            <MessageWithLinkedChips content={content} urls={urls} />
          </p>
        </div>
        
        {/* Preview cards with matching numbers */}
        <div className="px-2 pb-2">
          <LinkedPreviewsList urls={urls} />
        </div>
      </div>
    </LinkPreviewProvider>
  );
}
