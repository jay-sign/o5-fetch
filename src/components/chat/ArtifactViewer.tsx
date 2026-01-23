import { useEffect, useRef, useState, forwardRef } from 'react';
import { X, Copy, Check, Download, FileText, Maximize2, Minimize2, ChevronDown } from 'lucide-react';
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

    const handleClose = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };

    if (!isOpen || !artifact) return null;

    // Header component - shared between mobile and desktop
    const header = (
      <div className={cn(
        "flex items-center justify-between border-b border-white/[0.08] relative z-20 bg-[#0d0d0d]",
        isMobile ? "px-4 py-4" : "px-5 lg:px-6 py-5"
      )}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Mobile drag indicator */}
          {isMobile && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/20" />
          )}
          <div className={cn(
            "rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08]",
            "bg-gradient-to-br from-emerald-500/15 to-teal-500/10",
            isMobile ? "w-9 h-9" : "w-11 h-11"
          )}>
            <FileText className={cn(
              "text-emerald-400/80",
              isMobile ? "w-4 h-4" : "w-5 h-5"
            )} strokeWidth={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className={cn(
              "font-sans font-medium text-foreground/90 truncate pr-2",
              isMobile ? "text-[14px]" : "text-[15px]"
            )}>
              {artifact.name}
            </h3>
            {artifact.isStreaming ? (
              <span className={cn(
                "text-emerald-400/70",
                isMobile ? "text-[11px]" : "text-[12px]"
              )}>
                Generating...
              </span>
            ) : (
              <span className={cn(
                "text-foreground/40",
                isMobile ? "text-[11px]" : "text-[12px]"
              )}>
                Research Document
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className={cn(
          "flex items-center flex-shrink-0",
          isMobile ? "gap-1" : "gap-1.5"
        )}>
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "rounded-xl hover:bg-white/[0.08] text-foreground/50 hover:text-foreground transition-all duration-200 active:scale-95",
              isMobile ? "p-2" : "p-2.5"
            )}
            title="Copy to clipboard"
          >
            {copied ? (
              <Check className={cn("text-emerald-400", isMobile ? "w-4 h-4" : "w-[18px] h-[18px]")} />
            ) : (
              <Copy className={isMobile ? "w-4 h-4" : "w-[18px] h-[18px]"} strokeWidth={1.5} />
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className={cn(
              "rounded-xl hover:bg-white/[0.08] text-foreground/50 hover:text-foreground transition-all duration-200 active:scale-95",
              isMobile ? "p-2" : "p-2.5"
            )}
            title="Download as Markdown"
          >
            <Download className={isMobile ? "w-4 h-4" : "w-[18px] h-[18px]"} strokeWidth={1.5} />
          </button>
          
          {/* Desktop-only expand/minimize */}
          {!isMobile && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-2.5 rounded-xl hover:bg-white/[0.08] text-foreground/50 hover:text-foreground transition-all duration-200 active:scale-95"
              title={isExpanded ? "Minimize" : "Expand"}
            >
              {isExpanded ? (
                <Minimize2 className="w-[18px] h-[18px]" strokeWidth={1.5} />
              ) : (
                <Maximize2 className="w-[18px] h-[18px]" strokeWidth={1.5} />
              )}
            </button>
          )}
          
          {/* Close button - ALWAYS visible */}
          <button
            type="button"
            onClick={handleClose}
            className={cn(
              "rounded-xl text-foreground/50 hover:text-foreground transition-all duration-200 active:scale-95",
              "hover:bg-red-500/10 hover:text-red-400",
              isMobile ? "p-2 ml-1" : "p-2.5"
            )}
            title="Close"
          >
            {isMobile ? (
              <ChevronDown className="w-5 h-5" strokeWidth={2} />
            ) : (
              <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>
    );

    // Content body
    const body = (
      <div
        ref={contentRef}
        className="flex-1 overflow-y-auto relative z-10"
      >
        <div className={cn(
          isMobile ? "py-6 px-5" : "py-10 md:py-12 px-6 md:px-10 lg:px-14"
        )}>
          <article className={cn(
            "mx-auto",
            isMobile ? "max-w-full" : "max-w-[720px]"
          )}>
            <MarkdownRenderer 
              content={artifact.content} 
              variant="artifact"
              className="prose-article"
            />
            {artifact.isStreaming && (
              <span className="inline-block w-0.5 h-5 bg-emerald-400/60 animate-pulse ml-0.5 align-middle" />
            )}
          </article>
        </div>
      </div>
    );

    // Mobile: Use Sheet component with improved styling
    if (isMobile) {
      return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
          <SheetContent 
            side="bottom" 
            className={cn(
              "h-[92vh] p-0 flex flex-col",
              "bg-[#0c0c0c] border-t border-white/[0.1]",
              "rounded-t-[20px] overflow-hidden",
              "shadow-2xl shadow-black/80"
            )}
          >
            {/* Subtle aurora when streaming */}
            <AuroraGradient 
              state={artifact.isStreaming ? 'writing' : 'idle'} 
              className="rounded-t-[20px]" 
            />
            {header}
            {body}
          </SheetContent>
        </Sheet>
      );
    }

    // Desktop: Side panel with improved aesthetics
    return (
      <div
        ref={ref}
        className={cn(
          "h-full flex flex-col relative overflow-hidden",
          "bg-[#0b0b0b]",
          "border-l border-white/[0.1]",
          "transition-all duration-500 ease-out",
          "shadow-[-8px_0_30px_-10px_rgba(0,0,0,0.5)]",
          isExpanded 
            ? "w-full absolute inset-0 z-50" 
            : "w-[480px] md:w-[520px] lg:w-[560px] xl:w-[600px] relative z-30"
        )}
      >
        {/* Subtle aurora when streaming */}
        <AuroraGradient 
          state={artifact.isStreaming ? 'writing' : 'idle'} 
          className="rounded-none" 
        />
        {header}
        {body}
      </div>
    );
  }
);

ArtifactViewer.displayName = 'ArtifactViewer';
