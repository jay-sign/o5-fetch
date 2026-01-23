import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Square, X, FileText, Plus, Paperclip, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ResponseMode, FileAttachment } from '@/types/conversation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MessageInputProps {
  onSubmit: (query: string, mode: ResponseMode, attachments?: FileAttachment[]) => void;
  onStop?: () => void;
  isLoading?: boolean;
  isActiveGenerating?: boolean;
  queueCount?: number;
  placeholder?: string;
  defaultMode?: ResponseMode;
  onModeChange?: (mode: ResponseMode) => void;
}

// Simple research intent detection
function detectResearchIntent(query: string): boolean {
  const researchKeywords = [
    'research', 'analyze', 'investigate', 'explore', 'study',
    'find out', 'look into', 'deep dive', 'comprehensive', 'detailed',
    'sources', 'evidence', 'compare', 'synthesis', 'report',
    'what is', 'how does', 'why do', 'explain', 'summarize'
  ];
  const lowerQuery = query.toLowerCase();
  return researchKeywords.some(keyword => lowerQuery.includes(keyword));
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MessageInput({ 
  onSubmit, 
  onStop, 
  isLoading, 
  isActiveGenerating,
  queueCount = 0,
  placeholder = "Ask anything...",
  defaultMode = 'research',
  onModeChange
}: MessageInputProps) {
  const [query, setQuery] = useState('');
  const [isDeepResearch, setIsDeepResearch] = useState(defaultMode === 'research');
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync with external mode changes
  useEffect(() => {
    setIsDeepResearch(defaultMode === 'research');
  }, [defaultMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() || attachments.length > 0) {
      let finalMode: ResponseMode = isDeepResearch ? 'research' : 'chat';
      if (!isDeepResearch && detectResearchIntent(query)) {
        finalMode = 'research';
      }
      
      onSubmit(query.trim(), finalMode, attachments.length > 0 ? attachments : undefined);
      setQuery('');
      setAttachments([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleStop = () => {
    if (onStop) onStop();
  };

  const toggleDeepResearch = () => {
    const newMode = !isDeepResearch;
    setIsDeepResearch(newMode);
    onModeChange?.(newMode ? 'research' : 'chat');
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments: FileAttachment[] = files.slice(0, 10 - attachments.length).map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
      file,
    }));
    setAttachments(prev => [...prev, ...newAttachments].slice(0, 10));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [attachments.length]);

  const removeAttachment = useCallback((id: string) => {
    setAttachments(prev => {
      const attachment = prev.find(a => a.id === id);
      if (attachment) URL.revokeObjectURL(attachment.url);
      return prev.filter(a => a.id !== id);
    });
  }, []);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      attachments.forEach(a => URL.revokeObjectURL(a.url));
    };
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [query]);

  const showStopButton = isActiveGenerating;
  const isImage = (type: string) => type.startsWith('image/');

  return (
    <div className="w-full max-w-3xl mx-auto px-2 sm:px-4">
      <form onSubmit={handleSubmit} className="relative">
        <div
          className={cn(
            "relative overflow-hidden",
            "rounded-xl sm:rounded-2xl",
            "bg-[#0d0d0d]",
            "border border-white/[0.05]",
            "shadow-xl shadow-black/40",
            "focus-within:border-white/[0.08]",
            "transition-all duration-300"
          )}
        >
          {/* Attachments preview */}
          {attachments.length > 0 && (
            <div className="flex gap-2.5 px-4 pt-4 flex-wrap">
              {attachments.map(attachment => (
                <div
                  key={attachment.id}
                  className={cn(
                    "relative group rounded-xl overflow-hidden",
                    "bg-white/[0.03] border border-white/[0.06]",
                    "backdrop-blur-sm",
                    isImage(attachment.type) ? "w-16 h-16" : "px-3 py-2 flex items-center gap-2"
                  )}
                >
                  {isImage(attachment.type) ? (
                    <img 
                      src={attachment.url} 
                      alt={attachment.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <FileText className="w-4 h-4 text-foreground/40 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-foreground/70 truncate max-w-[120px]">
                          {attachment.name}
                        </p>
                        <p className="text-[9px] text-foreground/30">
                          {formatFileSize(attachment.size)}
                        </p>
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(attachment.id)}
                    className={cn(
                      "absolute -top-1 -right-1 p-1 rounded-full",
                      "bg-background border border-white/10",
                      "text-foreground/50 hover:text-foreground",
                      "opacity-0 group-hover:opacity-100 transition-all duration-200",
                      "hover:scale-110"
                    )}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={1}
            className={cn(
              "w-full bg-transparent pr-12",
              "px-3 py-3 sm:px-5 sm:py-4",
              "text-foreground/90 placeholder:text-foreground/25",
              "focus:outline-none resize-none",
              "text-[15px] leading-relaxed tracking-[-0.01em]",
              "min-h-[48px] sm:min-h-[56px] max-h-[120px] sm:max-h-[160px]"
            )}
          />

          {/* Bottom controls row - compact on mobile */}
          <div className="flex items-center gap-1 sm:gap-1.5 px-2 pb-2 sm:px-3 sm:pb-3">
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.json,.csv,.doc,.docx"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Plus button with dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center",
                    "bg-white/[0.04] border border-white/[0.06]",
                    "text-foreground/50 active:text-foreground/80",
                    "active:bg-white/[0.08] active:border-white/[0.1]",
                    "sm:hover:text-foreground/80 sm:hover:bg-white/[0.08]",
                    "transition-all duration-200",
                    "focus:outline-none focus:ring-1 focus:ring-white/10"
                  )}
                >
                  <Plus className="w-4 h-4" strokeWidth={2} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="start" 
                sideOffset={8}
                className={cn(
                  "w-56 p-2",
                  "bg-[#141414] backdrop-blur-xl",
                  "border border-white/[0.08]",
                  "shadow-2xl shadow-black/60",
                  "rounded-xl"
                )}
              >
                <DropdownMenuItem
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer",
                    "text-foreground/80 hover:text-foreground",
                    "hover:bg-white/[0.06]",
                    "transition-colors duration-150",
                    "focus:bg-white/[0.06]"
                  )}
                >
                  <div className="w-7 h-7 rounded-md bg-white/[0.04] flex items-center justify-center">
                    <Paperclip className="w-3.5 h-3.5 text-foreground/60" strokeWidth={2} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium">Attach files</span>
                    <span className="text-[10px] text-foreground/40">Images, PDFs, documents</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={toggleDeepResearch}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer mt-1",
                    "transition-colors duration-150",
                    "focus:bg-white/[0.06]",
                    isDeepResearch 
                      ? "bg-white/[0.08] text-foreground border border-white/[0.1]" 
                      : "text-foreground/80 hover:text-foreground hover:bg-white/[0.06]"
                  )}
                >
                  <div className={cn(
                    "w-7 h-7 rounded-md flex items-center justify-center",
                    isDeepResearch ? "bg-emerald-500/20" : "bg-white/[0.04]"
                  )}>
                    <Search className={cn(
                      "w-3.5 h-3.5",
                      isDeepResearch ? "text-emerald-400" : "text-foreground/60"
                    )} strokeWidth={2} />
                  </div>
                  <div className="flex flex-col flex-1">
                    <span className="text-[13px] font-medium">Deep Research</span>
                    <span className={cn(
                      "text-[10px]",
                      isDeepResearch ? "text-emerald-400/70" : "text-foreground/40"
                    )}>
                      {isDeepResearch ? "Active" : "Comprehensive analysis"}
                    </span>
                  </div>
                  {isDeepResearch && (
                    <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Research badge - clean minimal design */}
            {isDeepResearch && (
              <button
                type="button"
                onClick={toggleDeepResearch}
                className={cn(
                  "group flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-md",
                  "bg-white/[0.05] hover:bg-white/[0.08]",
                  "border border-white/[0.06] hover:border-white/[0.1]",
                  "transition-all duration-200"
                )}
              >
                <Search className="w-3 h-3 text-foreground/50" strokeWidth={2} />
                <span className="text-[11px] font-medium text-foreground/60 tracking-wide">
                  Research
                </span>
                <X className={cn(
                  "w-3 h-3 text-foreground/25 ml-0.5",
                  "group-hover:text-foreground/50",
                  "transition-colors duration-200"
                )} strokeWidth={2} />
              </button>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Queue indicator */}
            {queueCount > 0 && (
              <div className="flex items-center gap-1.5 mr-2 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400/80 animate-pulse" />
                <span className="text-[10px] text-amber-400/80 font-medium tracking-wide">
                  {queueCount} queued
                </span>
              </div>
            )}

            {/* Send/Stop button - larger touch target on mobile */}
            <button
              type={showStopButton ? "button" : "submit"}
              onClick={showStopButton ? handleStop : undefined}
              disabled={!showStopButton && !query.trim() && attachments.length === 0}
              className={cn(
                "w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center",
                "transition-all duration-200",
                showStopButton
                  ? "bg-white/[0.06] text-foreground/60 active:bg-white/[0.1] active:text-foreground"
                  : (query.trim() || attachments.length > 0)
                    ? "bg-foreground text-background active:opacity-90 shadow-lg shadow-white/5"
                    : "bg-white/[0.03] text-foreground/20"
              )}
              title={showStopButton ? "Stop generation" : "Send message"}
            >
              {showStopButton ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Send className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        <p className="text-center text-foreground/20 text-[10px] sm:text-[11px] mt-2 sm:mt-3.5 tracking-wide font-light hidden sm:block">
          {queueCount > 0
            ? `${queueCount} message${queueCount > 1 ? 's' : ''} queued`
            : <><span className="text-foreground/30">Enter</span> to send</>
          }
        </p>
      </form>
    </div>
  );
}
