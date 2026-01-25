import { Globe, ExternalLink, BookOpen, Newspaper, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GroundingChunk } from '@/types/conversation';

interface GroundingSourcesProps {
  chunks: GroundingChunk[];
  onSourceClick?: (source: GroundingChunk) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Displays grounding chunks (sources) from the model's research.
 * Each source is clickable and shows domain/favicon.
 */
export function GroundingSources({ 
  chunks, 
  onSourceClick,
  compact = false,
  className 
}: GroundingSourcesProps) {
  if (chunks.length === 0) return null;

  // Get source type icon based on domain
  const getSourceIcon = (domain: string) => {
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
  };

  // Get favicon URL for domain
  const getFaviconUrl = (domain: string) => {
    return `https://www.google.com/s2/favicons?sz=32&domain=${domain}`;
  };

  // Deduplicate sources by domain
  const uniqueChunks = chunks.reduce((acc, chunk) => {
    if (!acc.find(c => c.domain === chunk.domain)) {
      acc.push(chunk);
    }
    return acc;
  }, [] as GroundingChunk[]);

  if (compact) {
    return (
      <div className={cn("flex items-center gap-1.5 flex-wrap max-w-full overflow-hidden", className)}>
        {uniqueChunks.slice(0, 4).map((chunk, i) => (
          <button
            key={i}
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
              "transition-all duration-200",
              "max-w-[120px] min-w-0 flex-shrink"
            )}
          >
            <img 
              src={getFaviconUrl(chunk.domain)} 
              alt="" 
              className="w-3 h-3 object-contain flex-shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="truncate min-w-0">{chunk.domain}</span>
          </button>
        ))}
        {uniqueChunks.length > 4 && (
          <span className="text-[10px] text-foreground/30 flex-shrink-0">
            +{uniqueChunks.length - 4} more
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
          <button
            key={i}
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
              <img 
                src={getFaviconUrl(chunk.domain)} 
                alt="" 
                className="w-4 h-4 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.parentElement!.innerHTML = '<span class="text-muted-foreground/50">' + getSourceIcon(chunk.domain) + '</span>';
                }}
              />
            </div>

            {/* Source info */}
            <div className="flex-1 min-w-0">
              <p className="text-[13px] text-foreground/70 truncate group-hover:text-foreground/90 transition-colors">
                {chunk.title || chunk.domain}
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
              {i + 1}
            </span>

            {/* External link icon */}
            <ExternalLink 
              className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-emerald-400/60 transition-colors flex-shrink-0" 
              strokeWidth={1.5} 
            />
          </button>
        ))}
      </div>
    </div>
  );
}
