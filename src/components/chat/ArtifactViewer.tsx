import { useEffect, useRef, useState, forwardRef } from 'react';
import { X, Copy, Check, Download, FileText, Maximize2, Minimize2, Share2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Artifact } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { MarkdownRenderer } from './MarkdownRenderer';
import { copyToClipboardSilent } from '@/lib/export';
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
  /** Render as overlay instead of side panel */
  isOverlay?: boolean;
  /** Callback when share button clicked */
  onShare?: () => void;
  /** Loading state for share action */
  isSharing?: boolean;
  /** Small status line shown under the artifact title (e.g., "Stopped", "Rate limited") */
  statusText?: string;
  /** Controls styling + whether background aurora should animate */
  statusVariant?: 'error' | 'muted';
}

export const ArtifactViewer = forwardRef<HTMLDivElement, ArtifactViewerProps>(
  ({ artifact, isOpen, onClose, isExpanded, onToggleExpand, isMobile = false, isOverlay = false, onShare, isSharing = false, statusText, statusVariant }, ref) => {
    const contentRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);

    const isStreaming = artifact?.isStreaming;
    const showAurora = !!isStreaming && statusVariant !== 'error';
    
    useEffect(() => {
      if (contentRef.current && isStreaming) {
        contentRef.current.scrollTop = contentRef.current.scrollHeight;
      }
    }, [artifact?.content, isStreaming]);

    const handleCopy = async () => {
      if (!artifact) return;
      const success = await copyToClipboardSilent(artifact.content);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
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

    const handleClose = () => {
      onClose();
    };

    if (!isOpen || !artifact) return null;

    // Content component shared between mobile and desktop
    // Wrapped in relative container to establish stacking context for aurora
    const content = (
      <div className="relative flex flex-col flex-1 min-h-0">
        {/* Pink aurora effect when writing (disabled for stopped/failed state) */}
        {showAurora && (
          <AuroraGradient 
            state={'writing'} 
            className="rounded-none z-0" 
          />
        )}
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-border relative z-10 bg-card/90 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-surface-1 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-secondary-foreground" strokeWidth={2.25} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-sans font-medium text-foreground truncate">
                {artifact.name}
              </h3>
              {isStreaming && (
                <span className="text-xs text-muted-foreground">
                  Generating...
                </span>
              )}
              {!isStreaming && statusText && (
                <span
                  className={cn(
                    "text-xs truncate block",
                    statusVariant === 'error' ? 'text-destructive' : 'text-muted-foreground'
                  )}
                  title={statusText}
                >
                  {statusText}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={handleCopy}
              className="p-2.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
              title="Copy to clipboard"
            >
              {copied ? (
                <Check className="w-4 h-4 text-accent-foreground" strokeWidth={2.25} />
              ) : (
                <Copy className="w-4 h-4" strokeWidth={2.25} />
              )}
            </button>
            <button
              onClick={handleDownload}
              className="p-2.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
              title="Download as Markdown"
            >
              <Download className="w-4 h-4" strokeWidth={2.25} />
            </button>
            {/* Share button - only show if handler provided */}
            {onShare && (
              <button
                onClick={onShare}
                disabled={isStreaming || isSharing}
                className="p-2.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                title="Share research"
              >
                {isSharing ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.25} />
                ) : (
                  <Share2 className="w-4 h-4" strokeWidth={2.25} />
                )}
              </button>
            )}
            {/* Expand button - only on desktop non-overlay */}
            {!isMobile && !isOverlay && (
              <button
                onClick={onToggleExpand}
                className="p-2.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
                title={isExpanded ? "Minimize" : "Expand"}
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" strokeWidth={2.25} />
                ) : (
                  <Maximize2 className="w-4 h-4" strokeWidth={2.25} />
                )}
              </button>
            )}
            {/* Close button - ALWAYS visible on all devices */}
            <button
              onClick={handleClose}
              className="p-2.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
              title="Close panel"
            >
              <X className="w-4 h-4" strokeWidth={2.25} />
            </button>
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
              {isStreaming && (
                <span className="inline-block w-0.5 h-5 bg-foreground/40 animate-pulse ml-0.5 align-middle" />
              )}
            </article>
          </div>
        </div>
      </div>
    );

    // Mobile: Use Sheet component with custom styling
    if (isMobile) {
      return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && handleClose()}>
          <SheetContent 
            side="bottom" 
            hideCloseButton
            className={cn(
              "h-[92vh] p-0 flex flex-col",
              "bg-card border-t border-border",
              "rounded-t-2xl"
            )}
          >
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            </div>
            {content}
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
          <div className="absolute inset-0 bg-overlay/60 backdrop-blur-sm" onClick={handleClose} />
          
          {/* Panel */}
          <div
            ref={ref}
            className={cn(
              "relative h-full flex flex-col overflow-hidden",
              "bg-card border-l border-border",
              "w-full max-w-[600px]",
              "animate-in slide-in-from-right duration-200"
            )}
          >
            {content}
          </div>
        </div>
      );
    }

    // Desktop: Side panel - responsive width
    return (
      <div
        ref={ref}
        className={cn(
          "h-full border-l border-border flex flex-col relative overflow-hidden",
          "bg-card",
          "flex-shrink-0",
          isExpanded 
            ? "w-full absolute inset-0 z-50 border-l-0" 
            : "w-[400px] lg:w-[480px] xl:w-[540px] 2xl:w-[580px]"
        )}
      >
        {content}
      </div>
    );
  }
);

ArtifactViewer.displayName = 'ArtifactViewer';
