import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Share2, User, Calendar, Loader2 } from 'lucide-react';
import { getSharedResearch, getShareUrl } from '@/services/firebase/sharingService';
import { AssistantBubble } from '@/components/chat/AssistantBubble';
import { UserBubble } from '@/components/chat/UserBubble';
import type { Conversation, Message, Artifact, Source, ImageSource } from '@/types/conversation';
import type { SharedResearch as SharedResearchType } from '@/types/user';
import { cn } from '@/lib/utils';

export default function SharedResearch() {
  const { shareId } = useParams<{ shareId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<SharedResearchType | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);

  useEffect(() => {
    if (!shareId) {
      setError('Invalid share link');
      setLoading(false);
      return;
    }

    const loadSharedResearch = async () => {
      try {
        const result = await getSharedResearch(shareId);
        
        if (!result) {
          setError('This research is no longer available');
          setLoading(false);
          return;
        }

        setMetadata(result.metadata);
        setConversation(result.conversation);
      } catch (err) {
        console.error('Error loading shared research:', err);
        setError('Failed to load shared research');
      } finally {
        setLoading(false);
      }
    };

    loadSharedResearch();
  }, [shareId]);

  const handleCopyLink = async () => {
    if (shareId) {
      await navigator.clipboard.writeText(getShareUrl(shareId));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading shared research...</p>
        </div>
      </div>
    );
  }

  if (error || !conversation || !metadata) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md px-6">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <Share2 className="w-8 h-8 text-destructive" strokeWidth={2.25} />
          </div>
          <h1 className="text-xl font-semibold text-foreground mb-2">
            {error || 'Research not found'}
          </h1>
          <p className="text-muted-foreground mb-6">
            This research may have been revoked or expired.
          </p>
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2.25} />
            Go to o5 Fetch
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="p-2 rounded-lg hover:bg-accent transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-muted-foreground" strokeWidth={2.25} />
            </button>
            <div>
              <h1 className="text-lg font-medium text-foreground line-clamp-1">
                {metadata.title}
              </h1>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" strokeWidth={2.25} />
                  {metadata.ownerName}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" strokeWidth={2.25} />
                  {new Date(metadata.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-secondary hover:bg-secondary/80 border border-border transition-colors"
          >
            <Share2 className="w-4 h-4" strokeWidth={2.25} />
            Copy link
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="space-y-6">
          {conversation.messages.map((message: Message) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                <UserBubble message={message} />
              ) : (
                <AssistantBubble
                  message={message}
                  onOpenArtifact={() => {}}
                  onOpenSources={() => {}}
                />
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-12 pt-6 border-t border-border text-center">
          <p className="text-sm text-muted-foreground">
            Shared from{' '}
            <a href="/" className="text-primary hover:underline">
              o5 Fetch
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
