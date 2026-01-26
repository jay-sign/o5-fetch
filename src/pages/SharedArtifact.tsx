import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, Download, FileText, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { getSharedArtifact, getArtifactShareUrl } from '@/services/firebase/artifactSharingService';
import { copyToClipboardSilent } from '@/lib/export';
import type { SharedArtifact as SharedArtifactType } from '@/types/user';

export default function SharedArtifact() {
  const { shareId } = useParams<{ shareId: string }>();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [artifact, setArtifact] = useState<SharedArtifactType | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadArtifact() {
      if (!shareId) {
        setError(true);
        setLoading(false);
        return;
      }

      try {
        const data = await getSharedArtifact(shareId);
        if (data) {
          setArtifact(data);
        } else {
          setError(true);
        }
      } catch (err) {
        console.error('Error loading shared artifact:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    loadArtifact();
  }, [shareId]);

  const handleCopyLink = async () => {
    if (!shareId) return;
    const success = await copyToClipboardSilent(getArtifactShareUrl(shareId));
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
    const safeName = artifact.title.replace(/[^a-z0-9]/gi, '-').toLowerCase();
    a.download = `${safeName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
          <p className="text-muted-foreground text-sm">Loading research...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !artifact) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-muted-foreground" strokeWidth={2.25} />
          </div>
          <h1 className="text-2xl font-serif text-foreground mb-3">
            Research Not Found
          </h1>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            This research artifact may have been removed, expired, or the link may be incorrect.
          </p>
          <button
            onClick={() => navigate('/')}
            className={cn(
              "px-5 py-2.5 rounded-xl",
              "bg-secondary hover:bg-secondary/80",
              "text-foreground text-sm font-medium",
              "transition-colors"
            )}
          >
            Go to o5 Fetch
          </button>
        </div>
      </div>
    );
  }

  // Format date
  const formattedDate = new Date(artifact.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-lg border-b border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            {/* Left: Back + Meta */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <button
                onClick={() => navigate('/')}
                className={cn(
                  "p-2 -ml-2 rounded-xl flex-shrink-0",
                  "text-foreground/50 hover:text-foreground/80",
                  "hover:bg-accent transition-colors"
                )}
                title="Go to o5 Fetch"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={2.25} />
              </button>
              
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-foreground/40 flex-shrink-0" strokeWidth={2.25} />
                  <h1 className="text-sm font-medium text-foreground/90 truncate">
                    {artifact.title}
                  </h1>
                </div>
                <p className="text-xs text-foreground/40 truncate">
                  by {artifact.ownerName} · {formattedDate}
                </p>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={handleCopyLink}
                className={cn(
                  "p-2.5 rounded-lg transition-colors",
                  "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
                title="Copy link"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-accent-foreground" strokeWidth={2.25} />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={2.25} />
                )}
              </button>
              <button
                onClick={handleDownload}
                className={cn(
                  "p-2.5 rounded-lg transition-colors",
                  "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
                title="Download as Markdown"
              >
                <Download className="w-4 h-4" strokeWidth={2.25} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Content - Scrollable */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <article className="max-w-[720px] mx-auto">
            <MarkdownRenderer 
              content={artifact.content} 
              variant="artifact"
              className="prose-article"
            />
          </article>
        </div>
      </main>

      {/* Footer - inside scrollable area */}
      <footer className="border-t border-border py-8 mt-auto flex-shrink-0">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-muted-foreground text-sm">
            Created with{' '}
            <a 
              href="/" 
              className="text-secondary-foreground hover:text-foreground transition-colors"
            >
              o5 Fetch
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
