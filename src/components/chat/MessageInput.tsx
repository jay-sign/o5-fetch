import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Square, X, Plus, Paperclip, Search, Loader2, Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ResponseMode, FileAttachment } from '@/types/conversation';
import { useImmediateUpload, type UploadingAttachment } from '@/hooks/useImmediateUpload';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { CompactFilePreview } from './FilePreview';
import { VoiceInputButton } from './VoiceInputButton';
import { toast } from '@/hooks/use-toast';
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

// Check if file is an image
const isImage = (type: string) => type.startsWith('image/');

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
        className="text-white/10"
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
        className="text-blue-400 transition-all duration-200"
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
  placeholder = "Ask anything...",
  defaultMode = 'research',
  onModeChange
}: MessageInputProps) {
  const [query, setQuery] = useState('');
  const [isDeepResearch, setIsDeepResearch] = useState(defaultMode === 'research');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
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

  // Voice input - rock solid with proper state sync
  const interimTextRef = useRef('');
  const [interimText, setInterimText] = useState('');
  
  const {
    isListening,
    isStopping,
    isSupported: isVoiceSupported,
    error: voiceError,
    toggleListening,
  } = useVoiceInput({
    onTranscript: (text) => {
      // Append final transcript to query
      setQuery(prev => prev ? `${prev} ${text}` : text);
      // Clear interim
      interimTextRef.current = '';
      setInterimText('');
    },
    onInterimTranscript: (text) => {
      interimTextRef.current = text;
      setInterimText(text);
    },
    onListeningChange: (listening) => {
      // When mic stops, clear any lingering interim text
      if (!listening) {
        interimTextRef.current = '';
        setInterimText('');
      }
    },
    silenceTimeout: 1200, // Match hook default for consistency
  });
  
  // Display value: committed query + interim speech
  const displayValue = query + (interimText ? (query ? ' ' : '') + interimText : '');

  // Show voice errors as toasts
  useEffect(() => {
    if (voiceError) {
      toast({
        title: "Voice input error",
        description: voiceError,
      });
    }
  }, [voiceError]);

  // Sync with external mode changes
  useEffect(() => {
    setIsDeepResearch(defaultMode === 'research');
  }, [defaultMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((query.trim() || readyCount > 0) && !isUploading) {
      let finalMode: ResponseMode = isDeepResearch ? 'research' : 'chat';
      if (!isDeepResearch && detectResearchIntent(query)) {
        finalMode = 'research';
      }
      
      const readyAttachments = getReadyAttachments();
      onSubmit(query.trim(), finalMode, readyAttachments.length > 0 ? readyAttachments : undefined);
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
    const newMode = !isDeepResearch;
    setIsDeepResearch(newMode);
    onModeChange?.(newMode ? 'research' : 'chat');
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const maxNewFiles = 10 - totalCount;
    addFiles(files.slice(0, maxNewFiles));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [totalCount, addFiles]);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      clearAttachments();
    };
  }, []);

  // Auto-resize textarea - responds to both committed query AND interim voice text
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [query, interimText]);

  const showStopButton = isActiveGenerating;
  const canSubmit = (query.trim() || readyCount > 0) && !isUploading;

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6">
      <form onSubmit={handleSubmit} className="relative">
        {/* Attachments preview - above input when present */}
        {attachments.length > 0 && (
          <div className="flex gap-2 pb-2 flex-wrap">
            {attachments.map(attachment => {
              const isUploadingFile = attachment.uploadStatus === 'uploading' || attachment.uploadStatus === 'pending';
              const isFailed = attachment.uploadStatus === 'failed';
              const isComplete = attachment.uploadStatus === 'uploaded';
              
              if (isImage(attachment.type)) {
                return (
                  <div
                    key={attachment.id}
                    className={cn(
                      "relative group rounded-lg overflow-hidden w-12 h-12",
                      "bg-white/[0.03] border",
                      isFailed 
                        ? "border-red-500/30" 
                        : isComplete
                          ? "border-white/[0.06]"
                          : "border-blue-500/20"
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
                    {!isComplete && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                        {isUploadingFile ? (
                          <CircularProgress progress={attachment.uploadProgress} size={20} strokeWidth={2} />
                        ) : isFailed ? (
                          <button 
                            onClick={(e) => { e.stopPropagation(); retryUpload(attachment.id); }}
                            className="p-1 rounded-full bg-red-500/20 hover:bg-red-500/30 transition-colors"
                            title="Retry upload"
                          >
                            <svg className="w-3 h-3 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </button>
                        ) : null}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeAttachment(attachment.id)}
                      className={cn(
                        "absolute -top-1 -right-1 p-0.5 rounded-full",
                        "bg-background border border-white/10",
                        "text-foreground/50 hover:text-foreground",
                        "opacity-0 group-hover:opacity-100 transition-all duration-200"
                      )}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              }
              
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

        {/* Sleek input bar - expands for multi-line */}
        <div
          className={cn(
            "relative flex items-end gap-2",
            "rounded-[24px] overflow-hidden",
            "bg-[#0e0e0e]",
            "border border-white/[0.08]",
            "shadow-xl shadow-black/40",
            "focus-within:border-white/[0.12]",
            "transition-all duration-200",
            "min-h-[48px] py-2 px-2"
          )}
        >
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.md,.json,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.xml,.yaml,.yml,.js,.jsx,.ts,.tsx,.py,.rb,.go,.rs,.java,.c,.cpp,.h,.cs,.php,.swift,.html,.css,.scss,.sass,.sql,.sh,.mp3,.wav,.mp4,.mov,.zip,.rar,.7z"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Plus/attach button */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mb-0.5",
                  "text-foreground/40 hover:text-foreground/70",
                  "hover:bg-white/[0.06]",
                  "transition-all duration-200"
                )}
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent 
              align="start" 
              sideOffset={8}
              className={cn(
                "w-52 p-1.5",
                "bg-[#141414] backdrop-blur-xl",
                "border border-white/[0.08]",
                "shadow-2xl shadow-black/60",
                "rounded-xl"
              )}
            >
              <DropdownMenuItem
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer",
                  "text-foreground/80 hover:text-foreground",
                  "hover:bg-white/[0.06]",
                  "transition-colors duration-150"
                )}
              >
                <Paperclip className="w-3.5 h-3.5 text-foreground/50" strokeWidth={1.5} />
                <span className="text-[13px]">Attach files</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={toggleDeepResearch}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer",
                  "transition-colors duration-150",
                  isDeepResearch 
                    ? "bg-white/[0.08] text-foreground" 
                    : "text-foreground/80 hover:text-foreground hover:bg-white/[0.06]"
                )}
              >
                <Search className={cn(
                  "w-3.5 h-3.5",
                  isDeepResearch ? "text-emerald-400" : "text-foreground/50"
                )} strokeWidth={1.5} />
                <span className="text-[13px] flex-1">Deep Research</span>
                {isDeepResearch && (
                  <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Research indicator pill */}
          {isDeepResearch && (
            <button
              type="button"
              onClick={toggleDeepResearch}
              className={cn(
                "group flex items-center gap-1 h-6 px-2 rounded-full shrink-0 mb-0.5",
                "bg-emerald-500/10 hover:bg-emerald-500/15",
                "border border-emerald-500/20",
                "transition-all duration-200"
              )}
            >
              <Search className="w-2.5 h-2.5 text-emerald-400/80" strokeWidth={2} />
              <span className="text-[10px] font-medium text-emerald-400/80">Research</span>
              <X className="w-2.5 h-2.5 text-emerald-400/40 group-hover:text-emerald-400/70 transition-colors" strokeWidth={2} />
            </button>
          )}

          {/* Text input - supports multi-line */}
          <textarea
            ref={textareaRef}
            value={displayValue}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Speak now..." : placeholder}
            rows={1}
            className={cn(
              "flex-1 bg-transparent min-w-0 resize-none",
              "text-foreground/95 placeholder:text-foreground/30",
              "focus:outline-none",
              "text-[14px] leading-relaxed tracking-[-0.01em]",
              "py-1.5 max-h-[120px]"
            )}
          />

          {/* Queue indicator */}
          {queueCount > 0 && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 shrink-0 mb-0.5">
              <div className="w-1 h-1 rounded-full bg-amber-400/80 animate-pulse" />
              <span className="text-[10px] text-amber-400/80 font-medium">{queueCount}</span>
            </div>
          )}

          {/* Voice input */}
          {isVoiceSupported && (
            <VoiceInputButton 
              isListening={isListening} 
              isStopping={isStopping}
              onToggle={toggleListening} 
            />
          )}

          {/* Send/Stop button */}
          <button
            type={showStopButton ? "button" : "submit"}
            onClick={showStopButton ? handleStop : undefined}
            disabled={!showStopButton && !canSubmit}
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mb-0.5",
              "transition-all duration-200",
              showStopButton
                ? "bg-white/[0.06] text-foreground/60 hover:bg-white/[0.1]"
                : canSubmit
                  ? "bg-foreground text-background"
                  : "text-foreground/20"
            )}
            title={showStopButton ? "Stop" : isUploading ? "Uploading..." : "Send"}
          >
            {showStopButton ? (
              <Square className="w-3 h-3 fill-current" />
            ) : isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
