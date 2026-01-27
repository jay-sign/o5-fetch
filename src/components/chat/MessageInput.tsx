import { useState, useRef, useEffect, useCallback, DragEvent } from 'react';
import { Send, Square, X, Plus, Paperclip, Loader2, Mic, Upload, Telescope } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { ResponseMode, FileAttachment } from '@/types/conversation';
import { useImmediateUpload } from '@/hooks/useImmediateUpload';
import { useUniversalVoiceInput } from '@/hooks/useUniversalVoiceInput';
import { CompactFilePreview } from './FilePreview';
import { VoiceInputButton } from './VoiceInputButton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface MessageInputProps {
  onSubmit: (query: string, mode: ResponseMode, attachments?: FileAttachment[]) => void;
  onStop?: () => void;
  isLoading?: boolean;
  isActiveGenerating?: boolean;
  queueCount?: number;
  placeholder?: string;
  defaultMode?: ResponseMode;
  onModeChange?: (mode: ResponseMode) => void;
  hasUsedResearch?: boolean;
  onNewChat?: () => void;
}

// Check if file is an image by MIME type
const isImageType = (type: string) => type.startsWith('image/');

// Circular progress indicator component
function CircularProgress({ progress, size = 24, strokeWidth = 2.5 }: { progress: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;
  
  return (
    <svg width={size} height={size} className="transform -rotate-90">
      {/* Background circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-border"
      />
      {/* Progress circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="text-accent-foreground transition-all duration-200"
      />
    </svg>
  );
}

export function MessageInput({ 
  onSubmit, 
  onStop, 
  isLoading, 
  isActiveGenerating,
  queueCount = 0,
  placeholder = "What would you like to research?",
  defaultMode = 'research',
  onModeChange,
  hasUsedResearch = false,
  onNewChat
}: MessageInputProps) {
  const [query, setQuery] = useState('');
  const [isDeepResearch, setIsDeepResearch] = useState(defaultMode === 'research');
  const [isDragOver, setIsDragOver] = useState(false);
  const [showResearchLimitDialog, setShowResearchLimitDialog] = useState(false);
  const dragCounterRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resizeRafRef = useRef<number | null>(null);
  
  // Use immediate upload hook
  const {
    attachments,
    addFiles,
    removeAttachment,
    retryUpload,
    clearAttachments,
    getReadyAttachments,
    isUploading,
    hasFailed,
    readyCount,
    totalCount,
  } = useImmediateUpload();

  // Voice input state
  const interimTextRef = useRef('');
  const [interimText, setInterimText] = useState('');
  const [voiceHint, setVoiceHint] = useState<string | null>(null);

  // Extra guards to prevent late/interleaved writes (common on Android Chrome)
  const voiceActiveRef = useRef(false);
  const ignoreVoiceUpdatesRef = useRef(false);

  const normalizeText = useCallback((s: string) => s.replace(/\s+/g, ' ').trim(), []);
  
  // Voice input callbacks - stable references
  const handleVoiceTranscript = useCallback((text: string) => {
    if (ignoreVoiceUpdatesRef.current) return;
    const nextChunk = normalizeText(text);
    if (!nextChunk) return;

    setQuery(prev => {
      const merged = prev ? `${prev} ${nextChunk}` : nextChunk;
      return normalizeText(merged);
    });
    interimTextRef.current = '';
    setInterimText('');
    setVoiceHint(null);
  }, [normalizeText]);
  
  const handleVoiceInterim = useCallback((text: string) => {
    if (ignoreVoiceUpdatesRef.current) return;
    if (!voiceActiveRef.current) return;

    // Avoid re-rendering if the recognizer repeats the same interim string.
    interimTextRef.current = text;
    setInterimText(prev => (prev === text ? prev : text));
  }, []);
  
  const handleVoiceListeningChange = useCallback((listening: boolean) => {
    voiceActiveRef.current = listening;
    if (listening) ignoreVoiceUpdatesRef.current = false;
    if (!listening) {
      interimTextRef.current = '';
      setInterimText('');
    }
  }, []);
  
  const {
    isListening,
    isStopping,
    isSupported: isVoiceSupported,
    error: voiceError,
    toggleListening,
  } = useUniversalVoiceInput({
    onTranscript: handleVoiceTranscript,
    onInterimTranscript: handleVoiceInterim,
    onListeningChange: handleVoiceListeningChange,
    silenceTimeout: 1800, // Smart auto-stop with contextual timing
  });
  
  // Display value: committed query + interim speech
  const displayValue = query + (interimText ? (query ? ' ' : '') + interimText : '');

  // Show voice errors as hint below input (auto-clear after 5s)
  useEffect(() => {
    if (voiceError) {
      setVoiceHint(voiceError);
      const timer = setTimeout(() => setVoiceHint(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [voiceError]);

  // Sync with external mode changes
  useEffect(() => {
    setIsDeepResearch(defaultMode === 'research');
  }, [defaultMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalText = normalizeText(displayValue);
    if ((finalText || readyCount > 0) && !isUploading) {
      const finalMode: ResponseMode = isDeepResearch ? 'research' : 'chat';
      
      const readyAttachments = getReadyAttachments();
      // Prevent late recognizer callbacks (esp. Android) from writing back into a cleared input.
      ignoreVoiceUpdatesRef.current = true;
      voiceActiveRef.current = false;
      interimTextRef.current = '';
      setInterimText('');

      // If user submits while voice is still active, stop it to prevent reopen/late writes.
      if (isListening || isStopping) {
        try { toggleListening(); } catch { /* ignore */ }
      }

      onSubmit(finalText, finalMode, readyAttachments.length > 0 ? readyAttachments : undefined);
      setQuery('');
      clearAttachments();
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
    // If trying to enable research and it was already used, show dialog
    if (!isDeepResearch && hasUsedResearch) {
      setShowResearchLimitDialog(true);
      return;
    }
    
    const newMode = !isDeepResearch;
    setIsDeepResearch(newMode);
    onModeChange?.(newMode ? 'research' : 'chat');
  };
  
  const handleStartNewChat = () => {
    setShowResearchLimitDialog(false);
    onNewChat?.();
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const maxNewFiles = 10 - totalCount;
    
    if (maxNewFiles <= 0) {
      toast.error('Attachment limit reached', {
        description: 'You can only attach up to 10 files per message.',
        duration: 3000,
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    
    if (files.length > maxNewFiles) {
      toast.warning(`Only ${maxNewFiles} file${maxNewFiles === 1 ? '' : 's'} added`, {
        description: `Limit is 10 files per message. ${files.length - maxNewFiles} file${files.length - maxNewFiles === 1 ? ' was' : 's were'} not added.`,
        duration: 3000,
      });
    }
    
    addFiles(files.slice(0, maxNewFiles));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [totalCount, addFiles]);

  // Drag and drop handlers
  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    if (e.dataTransfer?.types.includes('Files')) {
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length === 0) return;

    const maxNewFiles = 10 - totalCount;
    
    if (maxNewFiles <= 0) {
      toast.error('Attachment limit reached', {
        description: 'You can only attach up to 10 files per message.',
        duration: 3000,
      });
      return;
    }
    
    if (files.length > maxNewFiles) {
      toast.warning(`Only ${maxNewFiles} file${maxNewFiles === 1 ? '' : 's'} added`, {
        description: `Limit is 10 files per message. ${files.length - maxNewFiles} file${files.length - maxNewFiles === 1 ? ' was' : 's were'} not added.`,
        duration: 3000,
      });
    }
    
    addFiles(files.slice(0, maxNewFiles));
  }, [totalCount, addFiles]);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      clearAttachments();
    };
  }, []);

  // Auto-resize textarea - batch to RAF to keep interim updates snappy on mobile
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    if (resizeRafRef.current) cancelAnimationFrame(resizeRafRef.current);
    resizeRafRef.current = requestAnimationFrame(() => {
      // Guard unmount
      if (!textareaRef.current) return;
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    });

    return () => {
      if (resizeRafRef.current) cancelAnimationFrame(resizeRafRef.current);
      resizeRafRef.current = null;
    };
  }, [displayValue]);

  const showStopButton = isActiveGenerating;
  const canSubmit = (normalizeText(displayValue) || readyCount > 0) && !isUploading;

  return (
    <div className="w-full max-w-[820px] mx-auto px-4 sm:px-6">
      <form onSubmit={handleSubmit} className="relative">
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={cn(
            "relative rounded-[28px] overflow-hidden",
            "bg-card/95 backdrop-blur-xl",
            isDragOver 
              ? "ring-1 ring-primary/30 bg-primary/[0.03]" 
              : "",
            "focus-within:ring-1 focus-within:ring-ring/30",
            "transition-all duration-200"
          )}
        >
          {/* Drop zone overlay */}
          {isDragOver && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm rounded-2xl border-2 border-dashed border-primary/40 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-3">
                <Upload className="w-7 h-7 text-primary" strokeWidth={2.25} />
              </div>
              <p className="text-sm font-medium text-foreground/80">Drop files here</p>
              <p className="text-xs text-foreground/40 mt-1">Images, PDFs, documents, and more</p>
            </div>
          )}

          {/* Attachments preview */}
          {attachments.length > 0 && (
            <div className="flex gap-2.5 px-4 pt-4 flex-wrap">
              {attachments.map(attachment => {
                const isUploadingFile = attachment.uploadStatus === 'uploading' || attachment.uploadStatus === 'pending';
                const isFailed = attachment.uploadStatus === 'failed';
                const isComplete = attachment.uploadStatus === 'uploaded';
                
                // Use image preview for images, CompactFilePreview for others
                if (isImageType(attachment.type)) {
                  return (
                    <div
                      key={attachment.id}
                      className={cn(
                        "relative group rounded-xl overflow-hidden w-16 h-16",
                        "bg-surface-1",
                        isFailed && "ring-1 ring-destructive/30",
                        "backdrop-blur-sm"
                      )}
                    >
                      <img 
                        src={attachment.url} 
                        alt={attachment.name}
                        className={cn(
                          "w-full h-full object-cover",
                          isUploadingFile && "opacity-50"
                        )}
                      />
                      {/* Circular progress overlay for images */}
                      {!isComplete && (
                        <div className="absolute inset-0 flex items-center justify-center bg-overlay/50">
                          {isUploadingFile ? (
                            <CircularProgress progress={attachment.uploadProgress} size={28} strokeWidth={2.5} />
                          ) : isFailed ? (
                            <button 
                              onClick={(e) => { e.stopPropagation(); retryUpload(attachment.id); }}
                              className="p-1.5 rounded-full bg-destructive/20 hover:bg-destructive/30 transition-colors"
                              title="Retry upload"
                            >
                              <svg className="w-3.5 h-3.5 text-destructive" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            </button>
                          ) : null}
                        </div>
                      )}
                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={() => removeAttachment(attachment.id)}
                        className={cn(
                          "absolute -top-1 -right-1 p-1 rounded-full",
                          "bg-background",
                          "text-foreground/50 hover:text-foreground",
                          "opacity-0 group-hover:opacity-100 transition-all duration-200",
                          "hover:scale-110"
                        )}
                      >
                        <X className="w-3 h-3" strokeWidth={2.25} />
                      </button>
                    </div>
                  );
                }
                
                // Non-image files use CompactFilePreview
                return (
                  <CompactFilePreview
                    key={attachment.id}
                    attachment={{
                      id: attachment.id,
                      name: attachment.name,
                      type: attachment.type,
                      size: attachment.size,
                      uploadProgress: attachment.uploadProgress,
                      uploadError: attachment.uploadError,
                      isUploading: isUploadingFile,
                      isUploaded: isComplete,
                    }}
                    onRemove={() => removeAttachment(attachment.id)}
                    onRetry={isFailed ? () => retryUpload(attachment.id) : undefined}
                  />
                );
              })}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={displayValue}
            onChange={(e) => {
              const next = e.target.value;

              // If user edits while voice interim is present, treat the edit as committed text.
              const interim = interimTextRef.current;
              if (interim && next.endsWith(interim)) {
                setQuery(next.slice(0, Math.max(0, next.length - interim.length)).trimEnd());
              } else {
                setQuery(next);
              }

              interimTextRef.current = '';
              setInterimText('');
            }}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Speak now..." : placeholder}
            rows={1}
            className={cn(
              "w-full bg-transparent px-5 py-4 pr-14",
              "text-foreground/95 placeholder:text-foreground/30",
              "focus:outline-none resize-none",
              "text-[15px] leading-relaxed tracking-[-0.01em]",
              "min-h-[56px] max-h-[160px]",
              "font-sans"
            )}
          />

          {/* Bottom controls row */}
          <div className="flex items-center gap-1.5 px-3 pb-3">
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.json,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.xml,.yaml,.yml,.js,.jsx,.ts,.tsx,.py,.rb,.go,.rs,.java,.c,.cpp,.h,.cs,.php,.swift,.html,.css,.scss,.sass,.sql,.sh,.mp3,.wav,.mp4,.mov,.zip,.rar,.7z"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Plus button with dropdown */}
            <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center",
                  "bg-surface-1",
                  "text-foreground/55 hover:text-foreground/85",
                  "hover:bg-surface-hover",
                  "transition-all duration-200",
                  "focus:outline-none focus:ring-1 focus:ring-ring/30"
                  )}
                >
                  <Plus className="w-4 h-4" strokeWidth={2.25} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="start" 
                sideOffset={8}
                className={cn(
                  "w-56 p-2",
                  "bg-popover backdrop-blur-xl",
                  "shadow-2xl shadow-overlay/50",
                  "rounded-xl"
                )}
              >
                <DropdownMenuItem
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer",
                    "text-foreground/85 hover:text-foreground",
                    "hover:bg-surface-hover",
                    "transition-colors duration-150",
                    "focus:bg-surface-hover"
                  )}
                >
                  <div className="w-7 h-7 rounded-md bg-surface-1 flex items-center justify-center">
                    <Paperclip className="w-3.5 h-3.5 text-foreground/65" strokeWidth={2.25} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium">Attach files</span>
                    <span className="text-[10px] text-foreground/50">Images, PDFs, documents</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={toggleDeepResearch}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer mt-1",
                    "transition-colors duration-150",
                    "focus:bg-surface-hover",
                    isDeepResearch 
                      ? "bg-research/10" 
                      : "text-foreground/85 hover:text-foreground hover:bg-surface-hover"
                  )}
                >
                  <div className={cn(
                    "w-7 h-7 rounded-md flex items-center justify-center",
                    isDeepResearch ? "bg-research/20" : "bg-surface-1"
                  )}>
                    <Telescope className={cn(
                      "w-3.5 h-3.5",
                      isDeepResearch ? "text-research" : "text-foreground/65"
                    )} strokeWidth={2.25} />
                  </div>
                  <div className="flex flex-col flex-1">
                    <span className={cn(
                      "text-[13px] font-medium",
                      isDeepResearch && "text-research"
                    )}>Deep Research</span>
                    <span className={cn(
                      "text-[10px]",
                      isDeepResearch ? "text-research-muted" : "text-foreground/50"
                    )}>
                      {isDeepResearch ? "Active" : "Comprehensive analysis"}
                    </span>
                  </div>
                  {isDeepResearch && (
                    <svg className="w-4 h-4 text-research" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Research badge - minimal design with blue tint */}
            {isDeepResearch && (
              <button
                type="button"
                onClick={toggleDeepResearch}
                className={cn(
                  "group inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full",
                  "bg-research/10 text-research",
                  "hover:bg-research/15",
                  "transition-colors duration-150"
                )}
              >
                <Telescope className="w-3 h-3" strokeWidth={2.5} />
                <span className="text-[11px] font-medium leading-none">Research</span>
                <X className="w-3 h-3 opacity-60 group-hover:opacity-100 transition-opacity" strokeWidth={2.5} />
              </button>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Voice input - premium fluid design */}
            {isVoiceSupported && (
              <VoiceInputButton 
                isListening={isListening} 
                isStopping={isStopping}
                onToggle={toggleListening} 
              />
            )}

            {/* Queue indicator */}
            {queueCount > 0 && (
              <div className="flex items-center gap-1.5 mr-2 px-2 py-1 rounded-md bg-muted">
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-pulse" />
                <span className="text-[10px] text-muted-foreground font-medium tracking-wide">
                  {queueCount} queued
                </span>
              </div>
            )}

            {/* Send/Stop button */}
            <button
              type={showStopButton ? "button" : "submit"}
              onClick={showStopButton ? handleStop : undefined}
              disabled={!showStopButton && !canSubmit}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center",
                "transition-all duration-200",
                showStopButton
                  ? "bg-surface-1 text-foreground/60 hover:bg-surface-hover hover:text-foreground"
                  : canSubmit
                    ? "bg-foreground text-background hover:opacity-90"
                    : "bg-surface-1/50 text-foreground/20"
              )}
              title={showStopButton ? "Stop generation" : isUploading ? "Uploading files..." : "Send message"}
            >
            {showStopButton ? (
                <Square className="w-3.5 h-3.5 fill-current" strokeWidth={2.25} />
              ) : isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.25} />
              ) : (
                <Send className="w-4 h-4" strokeWidth={2.25} />
              )}
            </button>
          </div>
        </div>

        {/* Voice error hint or standard hint */}
        <p className={cn(
          "text-center text-[11px] mt-4 tracking-wide font-sans transition-colors duration-200",
          voiceHint ? "text-destructive" : "text-muted-foreground"
        )}>
          {voiceHint ? (
          <span className="flex items-center justify-center gap-1.5">
              <Mic className="w-3 h-3" strokeWidth={2.25} />
              {voiceHint}
            </span>
          ) : queueCount > 0 ? (
            `${queueCount} message${queueCount > 1 ? 's' : ''} queued in other chats`
          ) : (
            <><span className="text-secondary-foreground">Enter</span> to send · <span className="text-secondary-foreground">Shift + Enter</span> for new line</>
          )}
        </p>
      </form>

      {/* Research limit dialog */}
      <AlertDialog open={showResearchLimitDialog} onOpenChange={setShowResearchLimitDialog}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Telescope className="w-5 h-5 text-research" />
              Deep Research Limit
            </AlertDialogTitle>
            <AlertDialogDescription>
              Deep research can only be used once per conversation. Would you like to start a new chat to use it again?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-surface-1 hover:bg-surface-hover border-0">
              Stay here
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleStartNewChat}
              className="bg-research text-research-foreground hover:bg-research/90"
            >
              Start new chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
