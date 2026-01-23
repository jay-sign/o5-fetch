import { useRef, useState } from 'react';
import { X, Globe, Image, ExternalLink, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Source, ImageSource } from '@/types/conversation';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

interface SourcesPanelProps {
  sources: Source[];
  images: ImageSource[];
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isLive?: boolean;
  isMobile?: boolean;
}

/**
 * Side panel for viewing research sources and images.
 * Clean, minimal aesthetic with smooth interactions.
 */
export function SourcesPanel({
  sources,
  images,
  isOpen,
  onClose,
  isLive = false,
  isMobile = false,
}: SourcesPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'sources' | 'images'>('sources');
  const [selectedImage, setSelectedImage] = useState<ImageSource | null>(null);

  if (!isOpen) return null;

  const typeLabels: Record<string, string> = {
    article: 'Articles',
    news: 'News',
    academic: 'Academic',
    report: 'Reports',
    social: 'Social',
    other: 'Other',
  };

  // Group sources by type
  const groupedSources = sources.reduce((acc, source) => {
    const type = source.type || 'other';
    if (!acc[type]) acc[type] = [];
    acc[type].push(source);
    return acc;
  }, {} as Record<string, Source[]>);

  const typeOrder = ['article', 'news', 'academic', 'report', 'social', 'other'];
  const sortedTypes = typeOrder.filter(t => groupedSources[t]?.length > 0);

  // Shared content component
  const panelContent = (
    <>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-5 border-b border-white/[0.06] relative z-10",
        isMobile ? "py-3" : "py-4"
      )}>
        <div className="flex items-center gap-3">
          <div className={cn(
            "rounded-xl bg-gradient-to-br from-emerald-500/15 to-emerald-600/5 flex items-center justify-center",
            isMobile ? "w-9 h-9" : "w-10 h-10"
          )}>
            <Link2 className={cn(
              "text-emerald-400/80",
              isMobile ? "w-4 h-4" : "w-4.5 h-4.5"
            )} strokeWidth={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className={cn(
              "font-medium text-foreground/90",
              isMobile ? "text-[14px]" : "text-[15px]"
            )}>
              Research Sources
            </h3>
            {isLive ? (
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] text-emerald-400/70">
                  Collecting...
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-foreground/40">
                {sources.length} sources · {images.length} images
              </span>
            )}
          </div>
        </div>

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

      {/* Tabs */}
      <div className="flex items-center gap-2 px-5 py-3 border-b border-white/[0.04]">
        <button
          onClick={() => setActiveTab('sources')}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all",
            activeTab === 'sources'
              ? "bg-white/[0.08] text-foreground/90"
              : "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]"
          )}
        >
          <Globe className="w-4 h-4" strokeWidth={1.5} />
          <span>Sources</span>
          <span className={cn(
            "text-[11px] px-2 py-0.5 rounded-full tabular-nums",
            activeTab === 'sources' 
              ? "bg-emerald-500/20 text-emerald-400" 
              : "bg-white/[0.06] text-foreground/30"
          )}>
            {sources.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('images')}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all",
            activeTab === 'images'
              ? "bg-white/[0.08] text-foreground/90"
              : "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]"
          )}
        >
          <Image className="w-4 h-4" strokeWidth={1.5} />
          <span>Images</span>
          <span className={cn(
            "text-[11px] px-2 py-0.5 rounded-full tabular-nums",
            activeTab === 'images' 
              ? "bg-sky-500/20 text-sky-400" 
              : "bg-white/[0.06] text-foreground/30"
          )}>
            {images.length}
          </span>
        </button>
      </div>

      {/* Content */}
      <div ref={contentRef} className="flex-1 overflow-y-auto p-5 relative z-10">
        {/* Sources Tab */}
        {activeTab === 'sources' && (
          <div className="space-y-6">
            {sources.length === 0 ? (
              <div className="text-center py-16 text-foreground/30">
                <Globe className="w-10 h-10 mx-auto mb-4 opacity-30" strokeWidth={1.5} />
                <p className="text-[13px]">No sources collected yet</p>
              </div>
            ) : (
              sortedTypes.map(type => (
                <div key={type}>
                  <h4 className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/50 font-medium mb-3">
                    {typeLabels[type] || type}
                    <span className="text-foreground/20">({groupedSources[type].length})</span>
                  </h4>
                  <div className="space-y-2">
                    {groupedSources[type].map((source, i) => (
                      <a
                        key={source.id}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          "flex items-start gap-3 p-4 rounded-xl",
                          "bg-white/[0.02] hover:bg-white/[0.05]",
                          "border border-white/[0.04] hover:border-white/[0.1]",
                          "transition-all duration-200 group",
                          isLive && "animate-in fade-in slide-in-from-bottom-2"
                        )}
                        style={{ animationDelay: isLive ? `${i * 50}ms` : undefined }}
                      >
                        <div className={cn(
                          "rounded-lg flex items-center justify-center bg-white/[0.04] flex-shrink-0",
                          isMobile ? "w-9 h-9" : "w-10 h-10"
                        )}>
                          {source.favicon ? (
                            <img
                              src={source.favicon}
                              alt=""
                              className="w-5 h-5 object-contain opacity-70 group-hover:opacity-100 transition-opacity"
                            />
                          ) : (
                            <Globe className="w-5 h-5 text-muted-foreground/40" strokeWidth={1.5} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] text-foreground/80 group-hover:text-foreground transition-colors line-clamp-2 font-medium leading-snug">
                            {source.title || source.siteName}
                          </p>
                          <p className="text-[11px] text-emerald-400/50 mt-1 truncate">
                            {source.siteName}
                          </p>
                          {source.snippet && !isMobile && (
                            <p className="text-[12px] text-foreground/35 mt-2 line-clamp-2 leading-relaxed">
                              {source.snippet}
                            </p>
                          )}
                        </div>
                        <ExternalLink className="w-4 h-4 text-muted-foreground/20 group-hover:text-emerald-400/60 transition-colors flex-shrink-0 mt-1" strokeWidth={1.5} />
                      </a>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Images Tab */}
        {activeTab === 'images' && (
          <div className="space-y-4">
            {images.length === 0 ? (
              <div className="text-center py-16 text-foreground/30">
                <Image className="w-10 h-10 mx-auto mb-4 opacity-30" strokeWidth={1.5} />
                <p className="text-[13px]">No images collected yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {images.map((img, i) => (
                  <button
                    key={img.id}
                    onClick={() => setSelectedImage(img)}
                    className={cn(
                      "relative aspect-[4/3] rounded-xl overflow-hidden",
                      "bg-white/[0.02] border border-white/[0.06]",
                      "hover:border-white/[0.15] hover:scale-[1.02]",
                      "transition-all duration-200 group",
                      isLive && "animate-in fade-in zoom-in-95"
                    )}
                    style={{ animationDelay: isLive ? `${i * 60}ms` : undefined }}
                  >
                    <img
                      src={img.thumbnailUrl}
                      alt={img.title || 'Research image'}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                      <span className="text-[11px] text-white/90 line-clamp-2">
                        {img.title || 'View image'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-6 animate-in fade-in duration-200"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl max-h-full flex flex-col items-center">
            <img
              src={selectedImage.url}
              alt={selectedImage.title || ''}
              className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
            />
            {selectedImage.title && (
              <p className="mt-4 text-center text-white/60 text-[13px] max-w-lg">
                {selectedImage.title}
              </p>
            )}
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-2 -right-2 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            {selectedImage.sourceUrl && (
              <a
                href={selectedImage.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center gap-2 text-[12px] text-sky-400/70 hover:text-sky-400 transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View source
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );

  // Mobile: Use Sheet component
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent 
          side="bottom" 
          className="h-[85vh] p-0 bg-[#0a0a0a] border-t border-white/[0.08] flex flex-col"
          hideCloseButton
        >
          {panelContent}
        </SheetContent>
      </Sheet>
    );
  }

  // Desktop: Side panel with smooth appearance
  return (
    <div
      className={cn(
        "h-full border-l border-white/[0.06] flex flex-col relative overflow-hidden",
        "bg-[#0a0a0a]",
        "w-[420px] lg:w-[480px]",
        "animate-in slide-in-from-right-4 fade-in duration-300"
      )}
    >
      {panelContent}
    </div>
  );
}
