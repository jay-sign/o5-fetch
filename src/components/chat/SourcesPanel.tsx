import { useRef, useState } from 'react';
import { X, Globe, Image, ExternalLink, Maximize2, Minimize2, Link2, ChevronDown, Sparkles } from 'lucide-react';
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
 * Premium design with smooth animations and native app feel.
 */
export function SourcesPanel({
  sources,
  images,
  isOpen,
  onClose,
  isExpanded,
  onToggleExpand,
  isLive = false,
  isMobile = false,
}: SourcesPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'sources' | 'images'>('sources');
  const [selectedImage, setSelectedImage] = useState<ImageSource | null>(null);

  if (!isOpen) return null;

  const handleClose = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();
  };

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

  // Header component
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
          "bg-gradient-to-br from-sky-500/15 to-blue-500/10",
          isMobile ? "w-9 h-9" : "w-11 h-11"
        )}>
          <Link2 className={cn(
            "text-sky-400/80",
            isMobile ? "w-4 h-4" : "w-5 h-5"
          )} strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={cn(
            "font-sans font-medium text-foreground/90 truncate pr-2",
            isMobile ? "text-[14px]" : "text-[15px]"
          )}>
            Research Sources
          </h3>
          {isLive ? (
            <span className={cn(
              "text-sky-400/70 flex items-center gap-1.5",
              isMobile ? "text-[11px]" : "text-[12px]"
            )}>
              <Sparkles className="w-3 h-3 animate-pulse" />
              Collecting...
            </span>
          ) : (
            <span className={cn(
              "text-foreground/40",
              isMobile ? "text-[11px]" : "text-[12px]"
            )}>
              {sources.length} sources · {images.length} images
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className={cn(
        "flex items-center flex-shrink-0",
        isMobile ? "gap-1" : "gap-1.5"
      )}>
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

  // Tabs component
  const tabs = (
    <div className={cn(
      "flex items-center gap-1.5 border-b border-white/[0.06] bg-[#0c0c0c]",
      isMobile ? "px-4 py-3" : "px-5 py-3.5"
    )}>
      <button
        type="button"
        onClick={() => setActiveTab('sources')}
        className={cn(
          "flex items-center gap-2 py-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98]",
          isMobile ? "px-3 text-[12px]" : "px-4 text-[13px]",
          activeTab === 'sources'
            ? "bg-white/[0.1] text-foreground/90 shadow-sm"
            : "text-foreground/45 hover:text-foreground/70 hover:bg-white/[0.04]"
        )}
      >
        <Globe className="w-4 h-4" strokeWidth={1.5} />
        <span className={isMobile ? "" : ""}>Sources</span>
        <span className={cn(
          "px-2 py-0.5 rounded-full tabular-nums",
          isMobile ? "text-[10px]" : "text-[11px]",
          activeTab === 'sources' 
            ? "bg-sky-500/25 text-sky-400" 
            : "bg-white/[0.08] text-foreground/35"
        )}>
          {sources.length}
        </span>
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('images')}
        className={cn(
          "flex items-center gap-2 py-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98]",
          isMobile ? "px-3 text-[12px]" : "px-4 text-[13px]",
          activeTab === 'images'
            ? "bg-white/[0.1] text-foreground/90 shadow-sm"
            : "text-foreground/45 hover:text-foreground/70 hover:bg-white/[0.04]"
        )}
      >
        <Image className="w-4 h-4" strokeWidth={1.5} />
        <span>Images</span>
        <span className={cn(
          "px-2 py-0.5 rounded-full tabular-nums",
          isMobile ? "text-[10px]" : "text-[11px]",
          activeTab === 'images' 
            ? "bg-violet-500/25 text-violet-400" 
            : "bg-white/[0.08] text-foreground/35"
        )}>
          {images.length}
        </span>
      </button>
    </div>
  );

  // Content body
  const body = (
    <div 
      ref={contentRef} 
      className={cn(
        "flex-1 overflow-y-auto relative z-10",
        isMobile ? "p-4" : "p-5 lg:p-6"
      )}
    >
      {/* Sources Tab */}
      {activeTab === 'sources' && (
        <div className={cn(isMobile ? "space-y-5" : "space-y-6")}>
          {sources.length === 0 ? (
            <div className="text-center py-16 text-foreground/30">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                <Globe className="w-7 h-7 opacity-50" strokeWidth={1.5} />
              </div>
              <p className="text-[14px] font-medium">No sources yet</p>
              <p className="text-[12px] text-foreground/25 mt-1">Sources will appear during research</p>
            </div>
          ) : (
            sortedTypes.map(type => (
              <div key={type}>
                <h4 className={cn(
                  "flex items-center gap-2 uppercase tracking-[0.12em] text-muted-foreground/55 font-medium mb-3",
                  isMobile ? "text-[9px]" : "text-[10px]"
                )}>
                  {typeLabels[type] || type}
                  <span className="text-foreground/25">({groupedSources[type].length})</span>
                </h4>
                <div className={cn(isMobile ? "space-y-2" : "space-y-2.5")}>
                  {groupedSources[type].map((source, i) => (
                    <a
                      key={source.id}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        "flex items-start gap-3 rounded-xl group",
                        "bg-white/[0.025] hover:bg-white/[0.06]",
                        "border border-white/[0.05] hover:border-white/[0.12]",
                        "transition-all duration-200",
                        "active:scale-[0.99]",
                        isMobile ? "p-3" : "p-4",
                        isLive && "animate-in fade-in slide-in-from-bottom-2"
                      )}
                      style={{ animationDelay: isLive ? `${i * 50}ms` : undefined }}
                    >
                      <div className={cn(
                        "rounded-xl flex items-center justify-center bg-white/[0.05] flex-shrink-0 border border-white/[0.04]",
                        isMobile ? "w-9 h-9" : "w-11 h-11"
                      )}>
                        {source.favicon ? (
                          <img
                            src={source.favicon}
                            alt=""
                            className={cn(
                              "object-contain opacity-75 group-hover:opacity-100 transition-opacity",
                              isMobile ? "w-4 h-4" : "w-5 h-5"
                            )}
                          />
                        ) : (
                          <Globe className={cn(
                            "text-muted-foreground/45",
                            isMobile ? "w-4 h-4" : "w-5 h-5"
                          )} strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-foreground/80 group-hover:text-foreground transition-colors line-clamp-2 font-medium leading-snug",
                          isMobile ? "text-[12px]" : "text-[13px]"
                        )}>
                          {source.title || source.siteName}
                        </p>
                        <p className={cn(
                          "text-sky-400/55 mt-1 truncate",
                          isMobile ? "text-[10px]" : "text-[11px]"
                        )}>
                          {source.siteName}
                        </p>
                        {!isMobile && source.snippet && (
                          <p className="text-[12px] text-foreground/35 mt-2 line-clamp-2 leading-relaxed">
                            {source.snippet}
                          </p>
                        )}
                      </div>
                      <ExternalLink className={cn(
                        "text-muted-foreground/25 group-hover:text-sky-400/70 transition-colors flex-shrink-0 mt-0.5",
                        isMobile ? "w-3.5 h-3.5" : "w-4 h-4"
                      )} strokeWidth={1.5} />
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
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                <Image className="w-7 h-7 opacity-50" strokeWidth={1.5} />
              </div>
              <p className="text-[14px] font-medium">No images yet</p>
              <p className="text-[12px] text-foreground/25 mt-1">Images will appear during research</p>
            </div>
          ) : (
            <div className={cn(
              "grid gap-2.5",
              isMobile ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"
            )}>
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={cn(
                    "relative aspect-[4/3] rounded-xl overflow-hidden",
                    "bg-white/[0.03] border border-white/[0.08]",
                    "hover:border-white/[0.2] hover:scale-[1.02]",
                    "transition-all duration-200 group",
                    "active:scale-[0.98]",
                    "focus:outline-none focus:ring-2 focus:ring-sky-500/30",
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
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
                    <span className={cn(
                      "text-white/85 line-clamp-2 font-medium",
                      isMobile ? "text-[10px]" : "text-[11px]"
                    )}>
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
  );

  // Image Lightbox
  const lightbox = selectedImage && (
    <div
      className={cn(
        "fixed inset-0 z-[60] flex items-center justify-center",
        "bg-black/95 backdrop-blur-md",
        "animate-in fade-in duration-200",
        isMobile ? "p-4" : "p-8"
      )}
      onClick={() => setSelectedImage(null)}
    >
      <div className="relative max-w-5xl max-h-full flex flex-col items-center">
        <img
          src={selectedImage.url}
          alt={selectedImage.title || ''}
          className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl ring-1 ring-white/10"
        />
        {selectedImage.title && (
          <p className={cn(
            "mt-5 text-center text-white/70 max-w-lg leading-relaxed",
            isMobile ? "text-[12px]" : "text-[14px]"
          )}>
            {selectedImage.title}
          </p>
        )}
        <button
          type="button"
          onClick={() => setSelectedImage(null)}
          className="absolute -top-3 -right-3 p-3 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all duration-200 active:scale-90"
        >
          <X className="w-5 h-5" strokeWidth={2} />
        </button>
        {selectedImage.sourceUrl && (
          <a
            href={selectedImage.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center gap-2 text-[13px] text-sky-400/80 hover:text-sky-400 transition-colors"
            onClick={e => e.stopPropagation()}
          >
            <ExternalLink className="w-4 h-4" />
            View source
          </a>
        )}
      </div>
    </div>
  );

  // Mobile: Use Sheet component with improved styling
  if (isMobile) {
    return (
      <>
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
          <SheetContent 
            side="bottom" 
            className={cn(
              "h-[88vh] p-0 flex flex-col",
              "bg-[#0c0c0c] border-t border-white/[0.1]",
              "rounded-t-[20px] overflow-hidden",
              "shadow-2xl shadow-black/80"
            )}
          >
            {header}
            {tabs}
            {body}
          </SheetContent>
        </Sheet>
        {lightbox}
      </>
    );
  }

  // Desktop: Side panel with improved aesthetics
  return (
    <>
      <div
        className={cn(
          "h-full flex flex-col relative overflow-hidden",
          "bg-[#0b0b0b]",
          "border-l border-white/[0.1]",
          "transition-all duration-500 ease-out",
          "shadow-[-8px_0_30px_-10px_rgba(0,0,0,0.5)]",
          isExpanded 
            ? "w-full absolute inset-0 z-50" 
            : "w-[420px] md:w-[460px] lg:w-[500px] xl:w-[540px] relative z-30"
        )}
      >
        {header}
        {tabs}
        {body}
      </div>
      {lightbox}
    </>
  );
}
