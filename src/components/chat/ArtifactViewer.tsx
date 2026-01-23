import { useEffect, useRef, useState, forwardRef } from 'react';
import { X, Copy, Check, Download, FileText, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Artifact } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

interface ArtifactViewerProps {
  artifact: Artifact | null;
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isMobile?: boolean;
}

export const ArtifactViewer = forwardRef<HTMLDivElement, ArtifactViewerProps>(
  ({ artifact, isOpen, onClose, isExpanded, onToggleExpand, isMobile = false }, ref) => {
    const contentRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
      if (contentRef.current && artifact?.isStreaming) {
        contentRef.current.scrollTop = contentRef.current.scrollHeight;
      }
    }, [artifact?.content, artifact?.isStreaming]);

    const handleCopy = async () => {
      if (!artifact) return;
      await navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
      if (!artifact) return;
      const blob = new Blob([artifact.content], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = artifact.name.replace(/[^a-z0-9]/gi, '-').toLowerCase();
      a.download = `${safeName}.md`;
      a.click();
      URL.revokeObjectURL(url);
    };

    if (!isOpen || !artifact) return null;

    // Content component shared between mobile and desktop
    const content = (
      <>
        {/* Plasma effect when writing */}
        <AuroraGradient 
          state={artifact.isStreaming ? 'writing' : 'idle'} 
          className="rounded-none" 
        />
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-white/[0.06] relative z-10">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-foreground/5 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-foreground/60" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-sans font-medium text-foreground/90 truncate">
                {artifact.name}
              </h3>
              {artifact.isStreaming && (
                <span className="text-xs text-foreground/50">
                  Generating...
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={handleCopy}
              className="p-2 rounded-lg hover:bg-accent/60 text-muted-foreground hover:text-foreground transition-colors"
              title="Copy to clipboard"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={handleDownload}
              className="p-2 rounded-lg hover:bg-accent/60 text-muted-foreground hover:text-foreground transition-colors"
              title="Download as Markdown"
            >
              <Download className="w-4 h-4" />
            </button>
            {!isMobile && (
              <button
                onClick={onToggleExpand}
                className="p-2 rounded-lg hover:bg-accent/60 text-muted-foreground hover:text-foreground transition-colors"
                title={isExpanded ? "Minimize" : "Expand"}
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            )}
            {!isMobile && (
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-accent/60 text-muted-foreground hover:text-foreground transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Content - Premium document reading experience */}
        <div
          ref={contentRef}
          className="flex-1 overflow-y-auto relative z-10"
        >
          <div className={cn(
            "py-8 sm:py-12",
            isMobile ? "px-4" : "px-8 md:px-12 lg:px-16"
          )}>
            <article className="max-w-[720px] mx-auto">
              <MarkdownRenderer 
                content={artifact.content} 
                variant="artifact"
                className="prose-article"
              />
              {artifact.isStreaming && (
                <span className="inline-block w-0.5 h-5 bg-foreground/40 animate-pulse ml-0.5 align-middle" />
              )}
            </article>
          </div>
        </div>
      </>
    );

    // Mobile: Use Sheet component
    if (isMobile) {
      return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
          <SheetContent 
            side="bottom" 
            className="h-[92dvh] p-0 bg-[#0a0a0a] border-t border-white/[0.08] rounded-t-2xl flex flex-col safe-area-inset-bottom"
          >
            {/* Drag indicator */}
            <div className="flex justify-center py-2.5 flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/[0.15]" />
            </div>
            {content}
          </SheetContent>
        </Sheet>
      );
    }

    // Desktop: Side panel
    return (
      <div
        ref={ref}
        className={cn(
          "h-full border-l border-white/[0.05] flex flex-col relative overflow-hidden",
          "bg-[#0a0a0a]",
          "transition-all duration-400 ease-out",
          isExpanded ? "w-full absolute inset-0 z-50" : "w-[440px] lg:w-[500px] xl:w-[520px] relative z-30"
        )}
      >
        {content}
      </div>
    );
  }
);

ArtifactViewer.displayName = 'ArtifactViewer';
