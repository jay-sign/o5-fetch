import { useEffect, useRef, useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Artifact } from '@/types/conversation';
import { AuroraGradient } from '../AuroraGradient';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ArtifactContentProps {
  artifact: Artifact;
  isMobile?: boolean;
}

/**
 * Content area for artifact viewer - separated for use in UnifiedPanel.
 */
export function ArtifactContent({ artifact, isMobile = false }: ArtifactContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (contentRef.current && artifact?.isStreaming) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [artifact?.content, artifact?.isStreaming]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(artifact.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([artifact.content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = artifact.name.replace(/[^a-z0-9]/gi, '-').toLowerCase();
    a.download = `${safeName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full relative">
      {/* Plasma effect when writing */}
      <AuroraGradient 
        state={artifact.isStreaming ? 'writing' : 'idle'} 
        className="rounded-none" 
      />
      
      {/* Actions bar */}
      <div className="flex items-center justify-end gap-1 px-4 py-2 border-b border-white/[0.04] relative z-10">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors text-[12px]"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
        <button
          onClick={handleDownload}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors text-[12px]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </button>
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
    </div>
  );
}
