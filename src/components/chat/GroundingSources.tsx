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
      return <Newspaper className="w-3.5 h-3.5" strokeWidth={2.25} />;
    }
    if (d.includes('edu') || d.includes('arxiv') || d.includes('academic') || d.includes('scholar')) {
      return <BookOpen className="w-3.5 h-3.5" strokeWidth={2.25} />;
    }
    if (d.includes('pdf') || d.includes('doc')) {
      return <FileText className="w-3.5 h-3.5" strokeWidth={2.25} />;
    }
    return <Globe className="w-3.5 h-3.5" strokeWidth={2.25} />;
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
      <div className={cn("flex items-center gap-1 sm:gap-1.5 flex-wrap max-w-full overflow-hidden", className)}>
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
              "inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg touch-manipulation",
              "text-[10px] sm:text-[11px] text-foreground/70",
              "bg-secondary/50 border border-border",
              "hover:bg-secondary hover:border-border/60 active:bg-secondary",
              "transition-all duration-200",
              "max-w-[100px] sm:max-w-[120px] min-w-0 flex-shrink"
            )}
          >
            <img 
              src={getFaviconUrl(chunk.domain)} 
              alt="" 
              className="w-2.5 h-2.5 sm:w-3 sm:h-3 object-contain flex-shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="truncate min-w-0">{chunk.domain}</span>
          </button>
        ))}
        {uniqueChunks.length > 4 && (
          <span className="text-[9px] sm:text-[10px] text-muted-foreground flex-shrink-0">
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

      <div className="space-y-1 sm:space-y-1.5">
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
              "w-full flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl touch-manipulation",
              "bg-secondary/30 border border-border",
              "hover:bg-secondary/50 hover:border-border/60 active:bg-secondary/50",
              "transition-all duration-200 group text-left"
            )}
          >
            {/* Favicon */}
            <div className={cn(
              "w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center flex-shrink-0",
              "bg-background border border-border"
            )}>
              <img 
                src={getFaviconUrl(chunk.domain)} 
                alt="" 
                className="w-3 h-3 sm:w-4 sm:h-4 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.parentElement!.innerHTML = '<span class="text-muted-foreground/50">' + getSourceIcon(chunk.domain) + '</span>';
                }}
              />
            </div>

            {/* Source info */}
            <div className="flex-1 min-w-0">
              <p className="text-[12px] sm:text-[13px] text-secondary-foreground truncate group-hover:text-foreground transition-colors">
                {chunk.title || chunk.domain}
              </p>
              <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate">
                {chunk.domain}
              </p>
            </div>

            {/* Citation number */}
            <span className={cn(
              "w-4 h-4 sm:w-5 sm:h-5 rounded-md flex items-center justify-center flex-shrink-0",
              "bg-accent/30 text-[9px] sm:text-[10px] font-medium text-secondary-foreground"
            )}>
              {i + 1}
            </span>

            {/* External link icon */}
            <ExternalLink 
              className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground/30 group-hover:text-accent-foreground/60 transition-colors flex-shrink-0" 
              strokeWidth={2.25} 
            />
          </button>
        ))}
      </div>
    </div>
  );
}
