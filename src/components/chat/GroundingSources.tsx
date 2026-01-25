import { useState, useEffect, useCallback } from 'react';
import { Globe, ExternalLink, BookOpen, Newspaper, FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GroundingChunk } from '@/types/conversation';
import { supabase } from '@/integrations/supabase/client';

interface GroundingSourcesProps {
  chunks: GroundingChunk[];
  onSourceClick?: (source: GroundingChunk) => void;
  compact?: boolean;
  className?: string;
}

interface ChunkMeta {
  title: string | null;
  favicon: string | null;
  image: string | null;
  description: string | null;
}

// Cache for metadata
const metaCache = new Map<string, ChunkMeta>();
const pendingFetches = new Map<string, Promise<ChunkMeta | null>>();

function getFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`;
}

// Get source type icon based on domain
function getSourceIcon(domain: string) {
  const d = domain.toLowerCase();
  if (d.includes('news') || d.includes('bbc') || d.includes('cnn') || d.includes('reuters') || d.includes('aljazeera')) {
    return <Newspaper className="w-3.5 h-3.5" strokeWidth={1.5} />;
  }
  if (d.includes('edu') || d.includes('arxiv') || d.includes('academic') || d.includes('scholar')) {
    return <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />;
  }
  if (d.includes('pdf') || d.includes('doc')) {
    return <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />;
  }
  return <Globe className="w-3.5 h-3.5" strokeWidth={1.5} />;
}

/**
 * Single source chip with metadata fetching
 */
function SourceChip({ 
  chunk, 
  onClick,
  index,
}: { 
  chunk: GroundingChunk; 
  onClick?: () => void;
  index: number;
}) {
  const [meta, setMeta] = useState<ChunkMeta | null>(null);
  const [loading, setLoading] = useState(false);
  const [faviconError, setFaviconError] = useState(false);
  const [faviconLoaded, setFaviconLoaded] = useState(false);

  const fetchMeta = useCallback(async () => {
    const url = chunk.uri;
    
    // Check cache first
    if (metaCache.has(url)) {
      const cached = metaCache.get(url)!;
      if (cached.title || cached.favicon) {
        setMeta(cached);
        return;
      }
    }

    // Check pending
    if (pendingFetches.has(url)) {
      try {
        const result = await pendingFetches.get(url);
        if (result) setMeta(result);
      } catch {}
      return;
    }

    setLoading(true);
    
    const fetchPromise = (async (): Promise<ChunkMeta | null> => {
      try {
        const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
          body: { url, resolveRedirects: true }
        });

        if (!error && data?.success && data?.data) {
          const result: ChunkMeta = {
            title: data.data.title,
            favicon: data.data.favicon || getFaviconUrl(chunk.domain),
            image: data.data.image,
            description: data.data.description,
          };
          metaCache.set(url, result);
          return result;
        }
      } catch (e) {
        console.warn('Failed to fetch chunk meta:', e);
      } finally {
        pendingFetches.delete(url);
      }
      
      // Fallback
      const fallback: ChunkMeta = {
        title: chunk.title || null,
        favicon: getFaviconUrl(chunk.domain),
        image: null,
        description: null,
      };
      metaCache.set(url, fallback);
      return fallback;
    })();

    pendingFetches.set(url, fetchPromise);
    
    try {
      const result = await fetchPromise;
      if (result) setMeta(result);
    } finally {
      setLoading(false);
    }
  }, [chunk.uri, chunk.domain, chunk.title]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  const displayFavicon = meta?.favicon || getFaviconUrl(chunk.domain);
  const displayTitle = meta?.title || chunk.title || chunk.domain;

  return (
    <button
      onClick={() => {
        if (onClick) {
          onClick();
        } else {
          window.open(chunk.uri, '_blank');
        }
      }}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl",
        "bg-white/[0.02] border border-white/[0.05]",
        "hover:bg-white/[0.04] hover:border-white/[0.08]",
        "transition-all duration-200 group text-left"
      )}
    >
      {/* Favicon */}
      <div className={cn(
        "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 relative",
        "bg-background border border-white/[0.08]"
      )}>
        {loading && (
          <Loader2 className="w-4 h-4 text-muted-foreground/30 animate-spin absolute" />
        )}
        {!faviconLoaded && !loading && (
          <Globe className="w-4 h-4 text-muted-foreground/30 absolute" />
        )}
        <img 
          src={displayFavicon} 
          alt="" 
          className={cn(
            "w-4 h-4 object-contain",
            (!faviconLoaded || loading) && "opacity-0"
          )}
          onLoad={() => setFaviconLoaded(true)}
          onError={() => setFaviconError(true)}
          referrerPolicy="no-referrer"
        />
      </div>

      {/* Source info */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-foreground/70 truncate group-hover:text-foreground/90 transition-colors">
          {displayTitle}
        </p>
        <p className="text-[11px] text-muted-foreground/40 truncate">
          {chunk.domain}
        </p>
      </div>

      {/* Citation number */}
      <span className={cn(
        "w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0",
        "bg-emerald-500/10 text-[10px] font-medium text-emerald-400/70"
      )}>
        {index + 1}
      </span>

      {/* External link icon */}
      <ExternalLink 
        className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-emerald-400/60 transition-colors flex-shrink-0" 
        strokeWidth={1.5} 
      />
    </button>
  );
}

/**
 * Compact source chip for collapsed view
 */
function CompactSourceChip({ 
  chunk, 
  onClick 
}: { 
  chunk: GroundingChunk; 
  onClick?: () => void;
}) {
  const [meta, setMeta] = useState<ChunkMeta | null>(null);
  const [faviconLoaded, setFaviconLoaded] = useState(false);

  useEffect(() => {
    const url = chunk.uri;
    if (metaCache.has(url)) {
      setMeta(metaCache.get(url)!);
      return;
    }

    // Fire and forget fetch
    supabase.functions.invoke('fetch-link-preview', {
      body: { url, resolveRedirects: true }
    }).then(({ data, error }) => {
      if (!error && data?.success && data?.data) {
        const result: ChunkMeta = {
          title: data.data.title,
          favicon: data.data.favicon || getFaviconUrl(chunk.domain),
          image: data.data.image,
          description: data.data.description,
        };
        metaCache.set(url, result);
        setMeta(result);
      }
    }).catch(() => {});
  }, [chunk.uri, chunk.domain]);

  const displayFavicon = meta?.favicon || getFaviconUrl(chunk.domain);

  return (
    <button
      onClick={() => {
        if (onClick) {
          onClick();
        } else {
          window.open(chunk.uri, '_blank');
        }
      }}
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-lg",
        "text-[11px] text-foreground/60",
        "bg-white/[0.03] border border-white/[0.06]",
        "hover:bg-white/[0.06] hover:border-white/[0.1]",
        "transition-all duration-200"
      )}
    >
      <div className="w-3.5 h-3.5 rounded flex items-center justify-center bg-background/50 relative overflow-hidden">
        {!faviconLoaded && (
          <Globe className="w-2.5 h-2.5 text-muted-foreground/40 absolute" />
        )}
        <img 
          src={displayFavicon} 
          alt="" 
          className={cn(
            "w-3 h-3 object-contain",
            !faviconLoaded && "opacity-0"
          )}
          onLoad={() => setFaviconLoaded(true)}
          onError={() => {}}
          referrerPolicy="no-referrer"
        />
      </div>
      <span className="truncate max-w-[100px]">{chunk.domain}</span>
    </button>
  );
}

/**
 * Displays grounding chunks (sources) from the model's research.
 * Each source is clickable and shows domain/favicon with rich metadata.
 */
export function GroundingSources({ 
  chunks, 
  onSourceClick,
  compact = false,
  className 
}: GroundingSourcesProps) {
  if (chunks.length === 0) return null;

  // Deduplicate sources by domain
  const uniqueChunks = chunks.reduce((acc, chunk) => {
    if (!acc.find(c => c.domain === chunk.domain)) {
      acc.push(chunk);
    }
    return acc;
  }, [] as GroundingChunk[]);

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2 flex-wrap", className)}>
        {uniqueChunks.slice(0, 5).map((chunk, i) => (
          <CompactSourceChip
            key={i}
            chunk={chunk}
            onClick={onSourceClick ? () => onSourceClick(chunk) : undefined}
          />
        ))}
        {uniqueChunks.length > 5 && (
          <span className="text-[10px] text-foreground/30">
            +{uniqueChunks.length - 5} more
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[12px] font-medium text-foreground/50 tracking-wide">
          Sources ({chunks.length})
        </span>
      </div>

      <div className="space-y-1.5">
        {uniqueChunks.map((chunk, i) => (
          <SourceChip
            key={i}
            chunk={chunk}
            index={i}
            onClick={onSourceClick ? () => onSourceClick(chunk) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
