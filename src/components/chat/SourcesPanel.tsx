import { useRef, useState, useEffect, useCallback, forwardRef } from 'react';
import { X, Globe, Image, ExternalLink, Link2, Maximize2, Minimize2, Play, FileText, ShoppingBag, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Source, ImageSource } from '@/types/conversation';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';
import { useSourceMetadata } from '@/hooks/useSourceMetadata';
import * as HoverCardPrimitive from '@radix-ui/react-hover-card';
import { supabase } from '@/integrations/supabase/client';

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

// Shared cache for metadata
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
    /youtube\.com\/live\/([^&\s?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Rich hover preview card
const SourcePreviewCard = forwardRef<
  HTMLDivElement,
  { 
    metadata: LinkMetadata | null;
    isLoading: boolean;
    youtubeId: string | null;
    href: string;
  }
>(({ metadata, isLoading, youtubeId, href }, ref) => {
  const [imgError, setImgError] = useState(false);
  const domain = getDomain(href);

  // YouTube special case with thumbnail
  if (youtubeId) {
    const thumbUrl = metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    const title = metadata?.title || 'YouTube video';
    const channel = metadata?.siteName || 'YouTube';
    
    return (
      <div ref={ref} className="w-[300px] p-1">
        <div className="relative rounded-lg overflow-hidden aspect-video bg-muted">
          <img 
            src={thumbUrl} 
            alt="" 
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <p className="text-sm font-medium text-white leading-tight line-clamp-2 drop-shadow-md">
              {title}
            </p>
            <p className="mt-1 text-xs text-white/80">{channel}</p>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div ref={ref} className="w-[280px] p-3 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-muted animate-pulse" />
          <div className="h-3 rounded bg-muted animate-pulse flex-1" />
        </div>
        <div className="h-[120px] rounded-lg bg-muted animate-pulse" />
        <div className="space-y-1.5">
          <div className="h-4 rounded bg-muted animate-pulse w-3/4" />
          <div className="h-3 rounded bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (!metadata || (!metadata.title && !metadata.description && !metadata.image)) {
    return (
      <div ref={ref} className="w-[240px] p-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <img 
              src={getFaviconUrl(domain)}
              alt=""
              className="w-5 h-5"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground truncate">{domain}</p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{href}</p>
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';

  return (
    <div ref={ref} className="w-[300px] p-1">
      {hasImage && (
        <div className="relative rounded-lg overflow-hidden aspect-[1.91/1] bg-muted mb-3">
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20">
              <div className="w-10 h-10 rounded-full bg-background/90 flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground fill-foreground ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="px-2 pb-2">
        <div className="flex items-center gap-2 mb-2">
          <img 
            src={metadata.favicon || getFaviconUrl(metadata.domain)}
            alt=""
            className="w-4 h-4 rounded"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <span className="text-xs text-muted-foreground truncate">
            {metadata.siteName || metadata.domain}
          </span>
          {metadata.type && metadata.type !== 'website' && (
            <span className="text-[10px] text-muted-foreground/70 capitalize px-1.5 py-0.5 bg-muted rounded">
              {metadata.type}
            </span>
          )}
        </div>

        {metadata.title && (
          <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">
            {metadata.title}
          </p>
        )}
        
        {metadata.description && (
          <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {metadata.description}
          </p>
        )}
      </div>
    </div>
  );
});
SourcePreviewCard.displayName = 'SourcePreviewCard';

// Source item with hover preview
function SourceItemWithPreview({ 
  source, 
  domain 
}: { 
  source: Source; 
  domain: string;
}) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchAttempts, setFetchAttempts] = useState(0);
  
  const youtubeId = extractYouTubeId(source.url);

  const fetchMetadata = useCallback(async (bypassCache = false) => {
    if (!bypassCache && metadataCache.has(source.url)) {
      const cached = metadataCache.get(source.url)!;
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        return;
      }
      metadataCache.delete(source.url);
    }

    if (fetchAttempts >= 2) return;

    setIsLoading(true);
    setFetchAttempts(prev => prev + 1);
    
    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url: source.url },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };
        
        const hasUsefulData = !!(result.title || result.description || result.image);
        if (hasUsefulData) {
          metadataCache.set(source.url, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Source preview fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [source.url, domain, fetchAttempts]);

  const handleMouseEnter = useCallback(() => {
    if (!metadata && fetchAttempts < 2) {
      fetchMetadata(fetchAttempts > 0);
    }
  }, [metadata, fetchAttempts, fetchMetadata]);

  return (
    <HoverCardPrimitive.Root openDelay={200} closeDelay={100}>
      <HoverCardPrimitive.Trigger asChild>
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          onMouseEnter={handleMouseEnter}
          className={cn(
            "flex items-start gap-3 p-3 sm:p-4 rounded-xl",
            "bg-white/[0.02] hover:bg-white/[0.05]",
            "border border-white/[0.04] hover:border-white/[0.1]",
            "transition-all duration-200 group"
          )}
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center bg-white/[0.04] flex-shrink-0 relative">
            <SourceFavicon src={source.favicon} domain={domain} size="sm" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] sm:text-[13px] text-foreground/80 group-hover:text-foreground transition-colors line-clamp-2 font-medium leading-snug">
              {source.title || source.siteName || domain}
            </p>
            <p className="text-[10px] sm:text-[11px] text-emerald-400/50 mt-1 truncate">
              {source.siteName || domain}
            </p>
            {source.snippet && (
              <p className="text-[11px] sm:text-[12px] text-foreground/35 mt-2 line-clamp-2 leading-relaxed hidden sm:block">
                {source.snippet}
              </p>
            )}
          </div>
          <ExternalLink className="w-4 h-4 text-muted-foreground/20 group-hover:text-emerald-400/60 transition-colors flex-shrink-0 mt-1" strokeWidth={1.5} />
        </a>
      </HoverCardPrimitive.Trigger>
      <HoverCardPrimitive.Portal>
        <HoverCardPrimitive.Content
          side="left"
          align="start"
          sideOffset={12}
          collisionPadding={16}
          className={cn(
            "z-[9999] rounded-xl overflow-hidden",
            "border border-border bg-popover shadow-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            "data-[side=bottom]:slide-in-from-top-2",
            "data-[side=left]:slide-in-from-right-2",
            "data-[side=right]:slide-in-from-left-2",
            "data-[side=top]:slide-in-from-bottom-2"
          )}
        >
          <SourcePreviewCard 
            metadata={metadata} 
            isLoading={isLoading} 
            youtubeId={youtubeId}
            href={source.url}
          />
        </HoverCardPrimitive.Content>
      </HoverCardPrimitive.Portal>
    </HoverCardPrimitive.Root>
  );
}

interface SourcesPanelProps {
  sources: Source[];
  images: ImageSource[];
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isLive?: boolean;
  isMobile?: boolean;
  /** Render as overlay instead of side panel */
  isOverlay?: boolean;
}

// Reliable favicon component with fallback
function SourceFavicon({ 
  src, 
  domain,
  size = 'md'
}: { 
  src?: string; 
  domain: string;
  size?: 'sm' | 'md';
}) {
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const lastGoodSrc = useRef<string | null>(null);

  useEffect(() => {
    if (src && !src.includes('google.com/s2/favicons')) {
      lastGoodSrc.current = src;
    }
  }, [src]);
  
  const googleFavicon = `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`;
  const preferredSrc = src || lastGoodSrc.current;
  const finalSrc = error ? googleFavicon : (preferredSrc || googleFavicon);
  const sizeClass = size === 'sm' ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5';

  // Reset only when the actual requested URL changes
  useEffect(() => {
    setError(false);
    setLoaded(false);
  }, [finalSrc]);
  
  return (
    <>
      {!loaded && (
        <Globe className={cn(sizeClass, "text-muted-foreground/40 absolute")} strokeWidth={1.5} />
      )}
      <img
        src={finalSrc}
        alt=""
        className={cn(
          sizeClass,
          "object-contain opacity-70 group-hover:opacity-100 transition-opacity",
          !loaded && "opacity-0"
        )}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!error && finalSrc !== googleFavicon) setError(true);
        }}
        referrerPolicy="no-referrer"
        decoding="async"
        loading="eager"
      />
    </>
  );
}

/**
 * Side panel for viewing research sources and images.
 * Matches the aesthetic of ArtifactViewer with tabs for Sources/Images.
 */
export function SourcesPanel({
  sources,
  images,
  isOpen,
  onClose,
  isExpanded,
  onToggleExpand,
  isLive = false,
  isMobile = false,
  isOverlay = false,
}: SourcesPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'sources' | 'images'>('sources');
  const [selectedImage, setSelectedImage] = useState<ImageSource | null>(null);
  
  // Enrich sources with metadata
  const enrichedSources = useSourceMetadata(sources);

  if (!isOpen) return null;

  const handleClose = () => {
    onClose();
  };

  const typeLabels: Record<string, string> = {
    article: 'Articles',
    news: 'News',
    academic: 'Academic',
    report: 'Reports',
    social: 'Social',
    other: 'Other',
  };

  // Group sources by type
  const groupedSources = enrichedSources.reduce((acc, source) => {
    const type = source.type || 'other';
    if (!acc[type]) acc[type] = [];
    acc[type].push(source);
    return acc;
  }, {} as Record<string, Source[]>);

  const typeOrder = ['article', 'news', 'academic', 'report', 'social', 'other'];
  const sortedTypes = typeOrder.filter(t => groupedSources[t]?.length > 0);

  // Shared content component
  const panelContent = (
    <>
      {/* Header */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-white/[0.06] relative z-10 bg-[#0a0a0a]/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <Link2 className="w-4 h-4 text-emerald-400/70" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-sans font-medium text-foreground/90">
              Research Sources
            </h3>
            {isLive && (
              <span className="text-xs text-emerald-400/60">
                Collecting...
              </span>
            )}
            {!isLive && (
              <span className="text-xs text-foreground/40">
                {sources.length} sources · {images.length} images
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Expand button - only on desktop non-overlay */}
          {!isMobile && !isOverlay && (
            <button
              onClick={onToggleExpand}
              className="p-2.5 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors"
              title={isExpanded ? "Minimize" : "Expand"}
            >
              {isExpanded ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
          {/* Close button - ALWAYS visible on all devices */}
          <button
            onClick={handleClose}
            className="p-2.5 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors"
            title="Close panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 py-3 border-b border-white/[0.04] bg-[#0a0a0a]/60">
        <button
          onClick={() => setActiveTab('sources')}
          className={cn(
            "flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-[13px] font-medium transition-all",
            activeTab === 'sources'
              ? "bg-white/[0.08] text-foreground/90"
              : "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]"
          )}
        >
          <Globe className="w-4 h-4" strokeWidth={1.5} />
          <span className="hidden sm:inline">Sources</span>
          <span className={cn(
            "text-[11px] px-2 py-0.5 rounded-full tabular-nums",
            activeTab === 'sources' 
              ? "bg-emerald-500/20 text-emerald-400" 
              : "bg-white/[0.06] text-foreground/30"
          )}>
            {sources.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('images')}
          className={cn(
            "flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-[13px] font-medium transition-all",
            activeTab === 'images'
              ? "bg-white/[0.08] text-foreground/90"
              : "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]"
          )}
        >
          <Image className="w-4 h-4" strokeWidth={1.5} />
          <span className="hidden sm:inline">Images</span>
          <span className={cn(
            "text-[11px] px-2 py-0.5 rounded-full tabular-nums",
            activeTab === 'images' 
              ? "bg-sky-500/20 text-sky-400" 
              : "bg-white/[0.06] text-foreground/30"
          )}>
            {images.length}
          </span>
        </button>
      </div>

      {/* Content */}
      <div ref={contentRef} className="flex-1 overflow-y-auto p-4 sm:p-5 relative z-10">
        {/* Sources Tab */}
        {activeTab === 'sources' && (
          <div className="space-y-6">
            {enrichedSources.length === 0 ? (
              <div className="text-center py-12 text-foreground/30">
                <Globe className="w-8 h-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No sources collected yet</p>
              </div>
            ) : (
              sortedTypes.map(type => {
                const typeSources = groupedSources[type];
                return (
                  <div key={type}>
                    <h4 className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/50 font-medium mb-3">
                      {typeLabels[type] || type}
                      <span className="text-foreground/20">({typeSources.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {typeSources.map((source) => {
                        const domain = (() => {
                          try { return new URL(source.url).hostname.replace('www.', ''); }
                          catch { return source.siteName || 'unknown'; }
                        })();
                        
                        return (
                          <SourceItemWithPreview 
                            key={source.id} 
                            source={source} 
                            domain={domain} 
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Images Tab */}
        {activeTab === 'images' && (
          <div className="space-y-4">
            {images.length === 0 ? (
              <div className="text-center py-12 text-foreground/30">
                <Image className="w-8 h-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No images collected yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {images.map((img) => (
                  <button
                    key={img.id}
                    onClick={() => setSelectedImage(img)}
                    className={cn(
                      "relative aspect-[4/3] rounded-xl overflow-hidden",
                      "bg-white/[0.02] border border-white/[0.06]",
                      "hover:border-white/[0.15] hover:scale-[1.02]",
                      "transition-all duration-200 group"
                    )}
                  >
                    <img
                      src={img.thumbnailUrl}
                      alt={img.title || 'Research image'}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                      <span className="text-[11px] text-white/80 line-clamp-2">
                        {img.title || 'View image'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {selectedImage && (
        <div
          className={cn(
            "fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm",
            isMobile ? "p-4" : "p-8"
          )}
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl max-h-full flex flex-col items-center">
            <img
              src={selectedImage.url}
              alt={selectedImage.title || ''}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
            />
            {selectedImage.title && (
              <p className={cn(
                "mt-4 text-center text-white/60 max-w-lg",
                isMobile ? "text-[12px]" : "text-[13px]"
              )}>
                {selectedImage.title}
              </p>
            )}
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-2 -right-2 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            {selectedImage.sourceUrl && (
              <a
                href={selectedImage.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center gap-2 text-[12px] text-sky-400/70 hover:text-sky-400 transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View source
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );

  // Mobile: Use Sheet component with custom styling
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <SheetContent 
          side="bottom" 
          hideCloseButton
          className={cn(
            "h-[85vh] p-0 flex flex-col",
            "bg-[#0a0a0a] border-t border-white/[0.08]",
            "rounded-t-2xl"
          )}
        >
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>
          {panelContent}
        </SheetContent>
      </Sheet>
    );
  }

  // Overlay mode: Panel overlays the chat area
  if (isOverlay) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-stretch justify-end"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        {/* Backdrop */}
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
        
        {/* Panel */}
        <div
          className={cn(
            "relative h-full flex flex-col overflow-hidden",
            "bg-[#0a0a0a] border-l border-white/[0.08]",
            "w-full max-w-[500px]",
            "animate-in slide-in-from-right duration-200"
          )}
        >
          {panelContent}
        </div>
      </div>
    );
  }

  // Desktop: Side panel - responsive width
  return (
    <div
      className={cn(
        "h-full border-l border-white/[0.06] flex flex-col relative overflow-hidden",
        "bg-[#0a0a0a]",
        "flex-shrink-0",
        isExpanded 
          ? "w-full absolute inset-0 z-50 border-l-0" 
          : "w-[320px] lg:w-[380px] xl:w-[420px] 2xl:w-[480px]"
      )}
    >
      {panelContent}
    </div>
  );
}
