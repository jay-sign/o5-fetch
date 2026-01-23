import { useEffect, useRef, useState, forwardRef } from 'react';
import { X, Copy, Check, Download, FileText } from 'lucide-react';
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
  ({ artifact, isOpen, onClose, isMobile = false }, ref) => {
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
        <div className={cn(
          "flex items-center justify-between px-5 border-b border-white/[0.06] relative z-10",
          isMobile ? "py-3" : "py-4"
        )}>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className={cn(
              "rounded-xl bg-gradient-to-br from-foreground/10 to-foreground/5 flex items-center justify-center flex-shrink-0",
              isMobile ? "w-9 h-9" : "w-10 h-10"
            )}>
              <FileText className={cn(
                "text-foreground/60",
                isMobile ? "w-4 h-4" : "w-4.5 h-4.5"
              )} strokeWidth={1.5} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className={cn(
                "font-medium text-foreground/90 truncate",
                isMobile ? "text-[14px]" : "text-[15px]"
              )}>
                {artifact.name}
              </h3>
              {artifact.isStreaming && (
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[11px] text-emerald-400/70">
                    Generating...
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={handleCopy}
              className={cn(
                "rounded-xl bg-white/[0.03] hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-all",
                isMobile ? "p-2.5" : "p-2"
              )}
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
              className={cn(
                "rounded-xl bg-white/[0.03] hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-all",
                isMobile ? "p-2.5" : "p-2"
              )}
              title="Download as Markdown"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className={cn(
                "rounded-xl bg-white/[0.03] hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-all",
                isMobile ? "p-2.5" : "p-2"
              )}
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content - Premium document reading experience */}
        <div
          ref={contentRef}
          className="flex-1 overflow-y-auto relative z-10"
        >
          <div className={cn(
            isMobile ? "px-5 py-6" : "px-8 md:px-12 lg:px-16 py-10"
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
            className="h-[92vh] p-0 bg-[#0a0a0a] border-t border-white/[0.08] flex flex-col"
            hideCloseButton
          >
            {content}
          </SheetContent>
        </Sheet>
      );
    }

    // Desktop: Side panel with smooth appearance
    return (
      <div
        ref={ref}
        className={cn(
          "h-full border-l border-white/[0.06] flex flex-col relative overflow-hidden",
          "bg-[#0a0a0a]",
          "w-[480px] lg:w-[540px]",
          "animate-in slide-in-from-right-4 fade-in duration-300"
        )}
      >
        {content}
      </div>
    );
  }
);

ArtifactViewer.displayName = 'ArtifactViewer';
