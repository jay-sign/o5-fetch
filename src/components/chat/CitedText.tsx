import { cn } from '@/lib/utils';
import type { GroundingSupport, GroundingChunk } from '@/types/conversation';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CitedTextProps {
  content: string;
  supports: GroundingSupport[];
  chunks: GroundingChunk[];
  onCitationClick?: (indices: number[]) => void;
  className?: string;
}

/**
 * Renders text with inline citation markers.
 * Citations appear as superscript numbers that link to sources.
 */
export function CitedText({ 
  content, 
  supports, 
  chunks,
  onCitationClick,
  className 
}: CitedTextProps) {
  // If no supports, just render plain content
  if (!supports || supports.length === 0) {
    return <span className={className}>{content}</span>;
  }

  // Sort supports by startIndex for proper ordering
  const sortedSupports = [...supports].sort((a, b) => a.startIndex - b.startIndex);

  // Build segments with citations
  const segments: Array<{
    text: string;
    citations?: number[];
  }> = [];

  let lastIndex = 0;

  for (const support of sortedSupports) {
    // Add text before this citation
    if (support.startIndex > lastIndex) {
      segments.push({
        text: content.slice(lastIndex, support.startIndex),
      });
    }

    // Add cited text
    segments.push({
      text: content.slice(support.startIndex, support.endIndex),
      citations: support.chunkIndices,
    });

    lastIndex = support.endIndex;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    segments.push({
      text: content.slice(lastIndex),
    });
  }

  return (
    <span className={className}>
      {segments.map((segment, i) => (
        <span key={i}>
          {segment.text}
          {segment.citations && segment.citations.length > 0 && (
            <CitationMarker
              indices={segment.citations}
              chunks={chunks}
              onClick={() => onCitationClick?.(segment.citations!)}
            />
          )}
        </span>
      ))}
    </span>
  );
}

interface CitationMarkerProps {
  indices: number[];
  chunks: GroundingChunk[];
  onClick?: () => void;
}

function CitationMarker({ indices, chunks, onClick }: CitationMarkerProps) {
  // Get the sources for this citation
  const sources = indices.map(i => chunks[i]).filter(Boolean);
  
  if (sources.length === 0) return null;

  const tooltipContent = (
    <div className="space-y-1.5 max-w-xs">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
        Sources
      </p>
      {sources.map((source, i) => (
        <a
          key={i}
          href={source.uri}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-[12px] text-secondary-foreground hover:text-foreground transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          <img 
            src={`https://www.google.com/s2/favicons?sz=16&domain=${source.domain}`}
            alt=""
            className="w-3 h-3 object-contain"
          />
          <span className="truncate">{source.domain}</span>
        </a>
      ))}
    </div>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={onClick}
          className={cn(
            "inline-flex items-center justify-center",
            "ml-0.5 align-super",
            "text-[9px] font-medium text-accent-foreground",
            "hover:text-foreground transition-colors",
            "cursor-pointer"
          )}
        >
          [{indices.map(i => i + 1).join(',')}]
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="p-3">
        {tooltipContent}
      </TooltipContent>
    </Tooltip>
  );
}
