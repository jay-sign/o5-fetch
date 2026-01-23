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
        <div className="flex items-center justify-between px-5 sm:px-6 py-5 border-b border-white/[0.08] relative z-10">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-foreground/6 flex items-center justify-center flex-shrink-0 border border-white/[0.06]">
              <FileText className="w-[18px] h-[18px] text-foreground/65" strokeWidth={1.5} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-sans font-medium text-foreground/90 truncate">
                {artifact.name}
              </h3>
              {artifact.isStreaming && (
                <span className="text-[13px] text-foreground/55">
                  Generating...
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={handleCopy}
              className="p-2.5 rounded-xl hover:bg-accent/70 text-muted-foreground/60 hover:text-foreground transition-all duration-200"
              title="Copy to clipboard"
            >
              {copied ? (
                <Check className="w-[18px] h-[18px] text-emerald-400" />
              ) : (
                <Copy className="w-[18px] h-[18px]" strokeWidth={1.5} />
              )}
            </button>
            <button
              onClick={handleDownload}
              className="p-2.5 rounded-xl hover:bg-accent/70 text-muted-foreground/60 hover:text-foreground transition-all duration-200"
              title="Download as Markdown"
            >
              <Download className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            {!isMobile && (
              <button
                onClick={onToggleExpand}
                className="p-2.5 rounded-xl hover:bg-accent/70 text-muted-foreground/60 hover:text-foreground transition-all duration-200"
                title={isExpanded ? "Minimize" : "Expand"}
              >
                {isExpanded ? (
                  <Minimize2 className="w-[18px] h-[18px]" strokeWidth={1.5} />
                ) : (
                  <Maximize2 className="w-[18px] h-[18px]" strokeWidth={1.5} />
                )}
              </button>
            )}
            {!isMobile && (
              <button
                onClick={onClose}
                className="p-2.5 rounded-xl hover:bg-accent/70 text-muted-foreground/60 hover:text-foreground transition-all duration-200"
                title="Close"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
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
            "py-10 sm:py-14",
            isMobile ? "px-5" : "px-10 md:px-14 lg:px-18"
          )}>
            <article className="max-w-[760px] mx-auto">
              <MarkdownRenderer 
                content={artifact.content} 
                variant="artifact"
                className="prose-article"
              />
              {artifact.isStreaming && (
                <span className="inline-block w-0.5 h-5 bg-foreground/45 animate-pulse ml-0.5 align-middle" />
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
            className="h-[90vh] p-0 bg-[#0c0c0c] border-t border-white/[0.06] flex flex-col"
          >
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
          "h-full border-l border-white/[0.08] flex flex-col relative overflow-hidden",
          "bg-[#0c0c0c]",
          "transition-all duration-500 ease-out",
          isExpanded ? "w-full absolute inset-0 z-50" : "w-[520px] lg:w-[560px] xl:w-[600px] relative z-30"
        )}
      >
        {content}
      </div>
    );
  }
);

ArtifactViewer.displayName = 'ArtifactViewer';
