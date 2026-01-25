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
        {/* Outer glow effect */}
        <div className="absolute -inset-[1px] rounded-[20px] bg-gradient-to-b from-white/[0.08] to-transparent opacity-0 focus-within:opacity-100 transition-opacity duration-500 pointer-events-none" />
        
        <div
          className={cn(
            "relative rounded-[20px] overflow-hidden",
            "bg-gradient-to-b from-[#151515] to-[#0d0d0d]",
            "border border-white/[0.06]",
            "shadow-[0_8px_40px_-12px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.03)]",
            "focus-within:border-white/[0.1]",
            "focus-within:shadow-[0_12px_50px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.05)]",
            "transition-all duration-300"
          )}
        >
          {/* Attachments preview */}
          {attachments.length > 0 && (
            <div className="flex gap-2.5 px-4 pt-4 flex-wrap">
              {attachments.map(attachment => {
                const isUploadingFile = attachment.uploadStatus === 'uploading' || attachment.uploadStatus === 'pending';
                const isFailed = attachment.uploadStatus === 'failed';
                const isComplete = attachment.uploadStatus === 'uploaded';
                
                if (isImage(attachment.type)) {
                  return (
                    <div
                      key={attachment.id}
                      className={cn(
                        "relative group rounded-xl overflow-hidden w-16 h-16",
                        "bg-white/[0.03] border",
                        isFailed 
                          ? "border-red-500/30" 
                          : isComplete
                            ? "border-white/[0.06]"
                            : "border-blue-500/20",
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
                      {!isComplete && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                          {isUploadingFile ? (
                            <CircularProgress progress={attachment.uploadProgress} size={28} strokeWidth={2.5} />
                          ) : isFailed ? (
                            <button 
                              onClick={(e) => { e.stopPropagation(); retryUpload(attachment.id); }}
                              className="p-1.5 rounded-full bg-red-500/20 hover:bg-red-500/30 transition-colors"
                              title="Retry upload"
                            >
                              <svg className="w-3.5 h-3.5 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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

          <textarea
            ref={textareaRef}
            value={displayValue}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Speak now..." : placeholder}
            rows={1}
            className={cn(
              "w-full bg-transparent px-5 py-4 pr-14",
              "text-foreground placeholder:text-foreground/25",
              "focus:outline-none resize-none",
              "text-[15px] leading-relaxed tracking-[-0.01em]",
              "min-h-[56px] max-h-[160px]",
              "font-sans"
            )}
          />

          {/* Bottom controls - refined floating bar */}
          <div className="flex items-center gap-2 px-3 pb-3">
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.json,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.xml,.yaml,.yml,.js,.jsx,.ts,.tsx,.py,.rb,.go,.rs,.java,.c,.cpp,.h,.cs,.php,.swift,.html,.css,.scss,.sass,.sql,.sh,.mp3,.wav,.mp4,.mov,.zip,.rar,.7z"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Attach button - minimal icon */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "w-8 h-8 rounded-xl flex items-center justify-center",
                "text-foreground/40 hover:text-foreground/70",
                "hover:bg-white/[0.05]",
                "transition-all duration-200",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-white/20"
              )}
              title="Attach files"
            >
              <Paperclip className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>

            {/* Deep Research toggle - pill style */}
            <button
              type="button"
              onClick={toggleDeepResearch}
              className={cn(
                "flex items-center gap-1.5 h-8 px-3 rounded-xl",
                "transition-all duration-300",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-white/20",
                isDeepResearch
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                  : "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.04]"
              )}
            >
              <Search className="w-3.5 h-3.5" strokeWidth={2} />
              <span className="text-[12px] font-medium tracking-wide">
                {isDeepResearch ? "Research" : "Chat"}
              </span>
            </button>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Voice input */}
            {isVoiceSupported && (
              <VoiceInputButton 
                isListening={isListening} 
                isStopping={isStopping}
                onToggle={toggleListening} 
              />
            )}

            {/* Queue indicator - minimal */}
            {queueCount > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/10">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-[11px] text-amber-400 font-medium">
                  {queueCount}
                </span>
              </div>
            )}

            {/* Send/Stop button - refined */}
            <button
              type={showStopButton ? "button" : "submit"}
              onClick={showStopButton ? handleStop : undefined}
              disabled={!showStopButton && !canSubmit}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center",
                "transition-all duration-200",
                showStopButton
                  ? "bg-white/[0.08] text-foreground/70 hover:bg-white/[0.12] hover:text-foreground"
                  : canSubmit
                    ? "bg-foreground text-background hover:scale-[1.02] shadow-lg shadow-white/10"
                    : "bg-white/[0.04] text-foreground/15"
              )}
              title={showStopButton ? "Stop generation" : isUploading ? "Uploading files..." : "Send message"}
            >
              {showStopButton ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  className="w-[18px] h-[18px]"
                  stroke="currentColor" 
                  strokeWidth={2}
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Footer hint - more subtle */}
        <p className="text-center text-foreground/20 text-[10px] mt-3.5 tracking-wider font-sans uppercase">
          {queueCount > 0
            ? `${queueCount} queued`
            : "Enter to send · Shift+Enter for new line"
          }
        </p>
      </form>
    </div>
  );
}
