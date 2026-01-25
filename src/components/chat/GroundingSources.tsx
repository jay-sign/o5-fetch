import { useState, useEffect, useRef } from 'react';
import { Globe, ExternalLink, BookOpen, Newspaper, FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import type { GroundingChunk } from '@/types/conversation';

interface GroundingSourcesProps {
  chunks: GroundingChunk[];
  onSourceClick?: (source: GroundingChunk) => void;
  compact?: boolean;
  className?: string;
}

interface SourceMeta {
  title: string | null;
  favicon: string | null;
  siteName: string | null;
  domain: string;
}

// Global cache for grounding source metadata
const groundingMetaCache = new Map<string, SourceMeta>();
const groundingPendingFetches = new Map<string, Promise<SourceMeta>>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?sz=32&domain_url=${encodeURIComponent(`https://${domain}`)}`;
}

/**
 * Displays grounding chunks (sources) from the model's research.
 * Each source is clickable and shows domain/favicon with fetched metadata.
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
            onSourceClick={onSourceClick} 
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
          <FullSourceCard 
            key={i}
            chunk={chunk}
            index={i}
            onSourceClick={onSourceClick}
          />
        ))}
      </div>
    </div>
  );
}

// Compact chip component with metadata fetching
function CompactSourceChip({ 
  chunk, 
  onSourceClick 
}: { 
  chunk: GroundingChunk; 
  onSourceClick?: (source: GroundingChunk) => void;
}) {
  const [meta, setMeta] = useState<SourceMeta | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    fetchMetaForChunk(chunk.uri, chunk.domain).then(result => {
      if (mounted.current) setMeta(result);
    });
    return () => { mounted.current = false; };
  }, [chunk.uri, chunk.domain]);

  const displayTitle = meta?.title || chunk.title || chunk.domain;
  const displayFavicon = meta?.favicon || getFaviconUrl(chunk.domain);

  return (
    <button
      onClick={() => {
        if (onSourceClick) {
          onSourceClick(chunk);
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
      title={displayTitle}
    >
      <img 
        src={displayFavicon} 
        alt="" 
        className="w-3 h-3 object-contain"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <span className="truncate max-w-[100px]">{meta?.siteName || chunk.domain}</span>
    </button>
  );
}

// Full source card component with metadata fetching
function FullSourceCard({ 
  chunk, 
  index,
  onSourceClick 
}: { 
  chunk: GroundingChunk; 
  index: number;
  onSourceClick?: (source: GroundingChunk) => void;
}) {
  const [meta, setMeta] = useState<SourceMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    setLoading(true);
    fetchMetaForChunk(chunk.uri, chunk.domain).then(result => {
      if (mounted.current) {
        setMeta(result);
        setLoading(false);
      }
    });
    return () => { mounted.current = false; };
  }, [chunk.uri, chunk.domain]);

  const displayTitle = meta?.title || chunk.title || chunk.domain;
  const displaySiteName = meta?.siteName || chunk.domain;
  const displayFavicon = meta?.favicon || getFaviconUrl(chunk.domain);

  return (
    <button
      onClick={() => {
        if (onSourceClick) {
          onSourceClick(chunk);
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
        "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
        "bg-background border border-white/[0.08]"
      )}>
        {loading ? (
          <Loader2 className="w-3 h-3 text-muted-foreground/30 animate-spin" />
        ) : (
          <img 
            src={displayFavicon} 
            alt="" 
            className="w-4 h-4 object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = getFaviconUrl(chunk.domain);
            }}
          />
        )}
      </div>

      {/* Source info */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-foreground/70 truncate group-hover:text-foreground/90 transition-colors">
          {displayTitle}
        </p>
        <p className="text-[11px] text-muted-foreground/40 truncate">
          {displaySiteName}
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

// Helper to fetch metadata for a chunk
async function fetchMetaForChunk(url: string, fallbackDomain: string): Promise<SourceMeta> {
  const domain = getDomain(url) || fallbackDomain;
  
  // Check cache
  if (groundingMetaCache.has(url)) {
    return groundingMetaCache.get(url)!;
  }

  // Check pending
  if (groundingPendingFetches.has(url)) {
    return groundingPendingFetches.get(url)!;
  }

  // Create fetch promise
  const fetchPromise = (async (): Promise<SourceMeta> => {
    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url, resolveRedirects: true },
      });

      if (!error && data?.success && data?.data) {
        const result: SourceMeta = {
          title: data.data.title,
          favicon: data.data.favicon || getFaviconUrl(data.data.domain || domain),
          siteName: data.data.siteName || data.data.domain || domain,
          domain: data.data.domain || domain,
        };
        groundingMetaCache.set(url, result);
        return result;
      }
    } catch (e) {
      console.warn('Failed to fetch grounding source meta:', e);
    } finally {
      groundingPendingFetches.delete(url);
    }

    // Fallback
    const fallback: SourceMeta = {
      title: null,
      favicon: getFaviconUrl(domain),
      siteName: domain,
      domain,
    };
    groundingMetaCache.set(url, fallback);
    return fallback;
  })();

  groundingPendingFetches.set(url, fetchPromise);
  return fetchPromise;
}
