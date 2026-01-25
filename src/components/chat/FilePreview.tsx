import { useState, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { 
  FileText, 
  FileImage, 
  FileCode, 
  FileSpreadsheet, 
  FileArchive,
  File,
  FileAudio,
  FileVideo,
  ImageOff,
  ExternalLink,
  Play
} from 'lucide-react';
import type { FileAttachment } from '@/types/conversation';
import { useProgressiveImage } from '@/hooks/useOptimizedMedia';

interface FilePreviewProps {
  attachment: FileAttachment;
  displayUrl: string | null;
  canDisplay: boolean;
  onImageError?: () => void;
  imageLoadFailed?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Get file extension
function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

// Determine file category from MIME type and extension (extended version)
function getFileCategory(type: string, name: string): 'image' | 'pdf' | 'code' | 'document' | 'spreadsheet' | 'audio' | 'video' | 'archive' | 'other' {
  const ext = getFileExtension(name);
  
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf' || ext === 'pdf') return 'pdf';
  
  const codeExtensions = ['js', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'php', 'swift', 'kt', 'scala', 'html', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'sql', 'sh', 'bash', 'zsh', 'ps1', 'yaml', 'yml', 'toml', 'xml', 'graphql', 'prisma'];
  if (codeExtensions.includes(ext)) return 'code';
  
  const textExtensions = ['txt', 'md', 'markdown', 'rtf', 'log', 'ini', 'cfg', 'conf', 'env'];
  if (textExtensions.includes(ext) || type.startsWith('text/')) return 'document';
  
  const docExtensions = ['doc', 'docx', 'odt', 'pages'];
  if (docExtensions.includes(ext) || type.includes('word') || type.includes('document')) return 'document';
  
  const spreadsheetExtensions = ['xls', 'xlsx', 'csv', 'numbers', 'ods'];
  if (spreadsheetExtensions.includes(ext) || type.includes('spreadsheet') || type.includes('excel')) return 'spreadsheet';
  
  if (type.startsWith('audio/') || ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'wma'].includes(ext)) return 'audio';
  if (type.startsWith('video/') || ['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'flv'].includes(ext)) return 'video';
  
  const archiveExtensions = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'];
  if (archiveExtensions.includes(ext)) return 'archive';
  
  if (ext === 'json' || type === 'application/json') return 'code';
  
  return 'other';
}

// Get icon and color for file category
function getFileIcon(category: ReturnType<typeof getFileCategory>) {
  switch (category) {
    case 'image': return { Icon: FileImage, color: 'text-pink-400' };
    case 'pdf': return { Icon: FileText, color: 'text-red-400' };
    case 'code': return { Icon: FileCode, color: 'text-emerald-400' };
    case 'document': return { Icon: FileText, color: 'text-blue-400' };
    case 'spreadsheet': return { Icon: FileSpreadsheet, color: 'text-green-400' };
    case 'audio': return { Icon: FileAudio, color: 'text-purple-400' };
    case 'video': return { Icon: FileVideo, color: 'text-orange-400' };
    case 'archive': return { Icon: FileArchive, color: 'text-amber-400' };
    default: return { Icon: File, color: 'text-foreground/50' };
  }
}

// Get display name for file type
function getFileTypeName(category: ReturnType<typeof getFileCategory>, ext: string): string {
  switch (category) {
    case 'image': return ext.toUpperCase();
    case 'pdf': return 'PDF';
    case 'code': return ext.toUpperCase();
    case 'document': return ext === 'md' ? 'Markdown' : ext === 'txt' ? 'Text' : ext.toUpperCase();
    case 'spreadsheet': return ext === 'csv' ? 'CSV' : ext.toUpperCase();
    case 'audio': return ext.toUpperCase();
    case 'video': return ext.toUpperCase();
    case 'archive': return ext.toUpperCase();
    default: return ext.toUpperCase() || 'File';
  }
}

// Size configurations
const sizeConfig = {
  sm: { image: 'w-20 h-20', icon: 'w-3 h-3', text: 'text-[10px]', subtext: 'text-[9px]', padding: 'px-2 py-1.5', maxWidth: 'max-w-[100px]' },
  md: { image: 'w-32 h-32', icon: 'w-4 h-4', text: 'text-[12px]', subtext: 'text-[10px]', padding: 'px-3 py-2', maxWidth: 'max-w-[160px]' },
  lg: { image: 'w-48 h-48', icon: 'w-5 h-5', text: 'text-[13px]', subtext: 'text-[11px]', padding: 'px-4 py-3', maxWidth: 'max-w-[200px]' },
};

export function FilePreview({ 
  attachment, 
  displayUrl, 
  canDisplay, 
  onImageError,
  imageLoadFailed = false,
  size = 'md'
}: FilePreviewProps) {
  const category = getFileCategory(attachment.type, attachment.name);
  const ext = getFileExtension(attachment.name);
  const { Icon, color } = getFileIcon(category);
  const typeName = getFileTypeName(category, ext);
  const [isLoaded, setIsLoaded] = useState(false);
  
  // Use progressive loading for images and videos
  const { thumbnailUrl } = useProgressiveImage(
    (category === 'image' || category === 'video') ? attachment : null,
    canDisplay
  );
  
  const showAsImage = category === 'image' && displayUrl && !imageLoadFailed;
  const showAsVideo = category === 'video' && displayUrl && canDisplay;
  const config = sizeConfig[size];
  
  // Video preview with thumbnail
  if (showAsVideo) {
    return (
      <a
        href={displayUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "relative rounded-2xl overflow-hidden group",
          "bg-black/20 ring-1 ring-white/[0.08]",
          "hover:ring-white/[0.15] transition-all duration-300",
          config.image
        )}
      >
        {thumbnailUrl ? (
          <img 
            src={thumbnailUrl} 
            alt={attachment.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-foreground/[0.08] to-foreground/[0.04] flex items-center justify-center">
            <FileVideo className="w-8 h-8 text-foreground/15" strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "w-11 h-11 rounded-full flex items-center justify-center",
            "bg-black/50 backdrop-blur-md ring-1 ring-white/20",
            "group-hover:bg-black/60 group-hover:ring-white/30 group-hover:scale-105",
            "transition-all duration-300 ease-out"
          )}>
            <Play className="w-4 h-4 text-white/90 fill-white/90 ml-0.5" strokeWidth={1.5} />
          </div>
        </div>
      </a>
    );
  }
  
  // Image preview with progressive loading
  if (showAsImage) {
    const imageSrc = thumbnailUrl || displayUrl;
    
    return (
      <div className={cn(
        "relative rounded-xl overflow-hidden",
        "bg-foreground/[0.04] border border-foreground/[0.08]",
        "hover:border-foreground/[0.15] transition-all duration-200",
        config.image
      )}>
        {!isLoaded && (
          <div className="absolute inset-0 bg-foreground/[0.06] animate-pulse" />
        )}
        <img 
          src={imageSrc} 
          alt={attachment.name}
          className={cn(
            "w-full h-full object-cover transition-opacity duration-200",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
          loading="lazy"
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          onError={onImageError}
        />
      </div>
    );
  }
  
  // Failed/not synced image
  if (category === 'image' && !canDisplay) {
    return (
      <div className={cn(
        "rounded-xl overflow-hidden",
        "bg-foreground/[0.04] border border-foreground/[0.08]",
        "flex flex-col items-center justify-center gap-1.5",
        config.image
      )}>
        <ImageOff className="w-6 h-6 text-foreground/20" strokeWidth={1.5} />
        <span className={cn("text-foreground/30 text-center px-2 truncate max-w-full", config.subtext)}>
          {attachment.name}
        </span>
        <span className="text-[8px] text-foreground/20">Not synced</span>
      </div>
    );
  }
  
  // Document/file preview with type badge
  return (
    <a
      href={displayUrl || undefined}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "rounded-xl overflow-hidden group",
        "bg-foreground/[0.04] border border-foreground/[0.08]",
        "hover:border-foreground/[0.15] hover:bg-foreground/[0.06]",
        "transition-all duration-200",
        "flex items-center gap-2.5",
        config.padding,
        !displayUrl && "pointer-events-none"
      )}
    >
      <div className={cn(
        "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
        "bg-foreground/[0.06]"
      )}>
        <Icon className={cn(config.icon, color)} strokeWidth={1.5} />
      </div>
      
      <div className="min-w-0 flex-1">
        <p className={cn("text-foreground/70 truncate font-medium", config.text, config.maxWidth)}>
          {attachment.name}
        </p>
        <div className="flex items-center gap-2">
          <span className={cn(
            "px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wide",
            "bg-foreground/[0.08] text-foreground/50"
          )}>
            {typeName}
          </span>
          <span className={cn("text-foreground/35", config.subtext)}>
            {canDisplay ? formatFileSize(attachment.size) : 'Not synced'}
          </span>
        </div>
      </div>
      
      {displayUrl && (
        <ExternalLink className="w-3 h-3 text-foreground/25 group-hover:text-foreground/50 shrink-0 transition-colors" strokeWidth={1.5} />
      )}
    </a>
  );
}

// Compact version for input area
interface CompactFilePreviewProps {
  attachment: {
    id: string;
    name: string;
    type: string;
    size: number;
    uploadProgress?: number;
    uploadError?: string | null;
    isUploading?: boolean;
    isUploaded?: boolean;
  };
  onRemove?: () => void;
  onRetry?: () => void;
}

export const CompactFilePreview = forwardRef<HTMLDivElement, CompactFilePreviewProps>(
  function CompactFilePreview({ attachment, onRemove, onRetry }, ref) {
    const category = getFileCategory(attachment.type, attachment.name);
    const ext = getFileExtension(attachment.name);
    const { Icon, color } = getFileIcon(category);
    const typeName = getFileTypeName(category, ext);
    
    const hasError = !!attachment.uploadError;
    const isUploading = attachment.isUploading && !hasError;
    
    return (
      <div 
        ref={ref}
        className={cn(
          "relative flex items-center gap-2 px-2.5 py-2 rounded-xl",
          "bg-white/[0.04] border",
          hasError ? "border-red-500/30" : "border-white/[0.08]",
          "group"
        )}
      >
        <div className="relative w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
          {isUploading ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="w-7 h-7 transform -rotate-90">
                <circle
                  cx="14"
                  cy="14"
                  r="11"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-white/10"
                />
                <circle
                  cx="14"
                  cy="14"
                  r="11"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={69.115}
                  strokeDashoffset={69.115 - (69.115 * (attachment.uploadProgress || 0)) / 100}
                  strokeLinecap="round"
                  className="text-blue-400 transition-all duration-200"
                />
              </svg>
              <Icon className={cn("w-3 h-3 absolute", color)} strokeWidth={1.5} />
            </div>
          ) : (
            <Icon className={cn("w-4 h-4", hasError ? "text-red-400" : color)} strokeWidth={1.5} />
          )}
        </div>
        
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-foreground/70 truncate max-w-[120px] font-medium">
            {attachment.name}
          </p>
          <div className="flex items-center gap-1.5">
            <span className={cn(
              "px-1 py-0.5 rounded text-[8px] font-medium uppercase tracking-wide",
              "bg-foreground/[0.08] text-foreground/50"
            )}>
              {typeName}
            </span>
            {hasError ? (
              <span className="text-[9px] text-red-400">Failed</span>
            ) : isUploading ? (
              <span className="text-[9px] text-foreground/40">{attachment.uploadProgress}%</span>
            ) : (
              <span className="text-[9px] text-foreground/35">{formatFileSize(attachment.size)}</span>
            )}
          </div>
        </div>
        
        {hasError && onRetry && (
          <button
            onClick={(e) => { e.stopPropagation(); onRetry(); }}
            className="p-1 rounded text-amber-400 hover:bg-white/[0.06] transition-colors"
            title="Retry upload"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        )}
        
        {onRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className={cn(
              "p-1 rounded transition-colors",
              "text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.06]"
            )}
            title="Remove"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>
    );
  }
);

CompactFilePreview.displayName = 'CompactFilePreview';
