import React, { forwardRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { CodeBlock } from './CodeBlock';
import { detectLinkType, extractYouTubeId, openLink } from './linkUtils';
import { ExternalLink, Play } from 'lucide-react';
interface MarkdownRendererProps {
  content: string;
  className?: string;
  variant?: 'default' | 'thought' | 'compact' | 'artifact';
}

/**
 * Preprocesses content to handle escaped newlines and clean up formatting.
 */
function preprocessContent(content: string): string {
  if (!content) return '';
  
  return content
    .replace(/\\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract language from className (e.g., "language-typescript" -> "typescript")
 */
function extractLanguage(className?: string): string | undefined {
  if (!className) return undefined;
  const match = className.match(/language-(\w+)/);
  return match ? match[1] : undefined;
}

/**
 * Premium Markdown Renderer
 * Optimized for research artifacts with document-quality typography
 */
export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  function MarkdownRenderer({ content, className, variant = 'default' }, ref) {
    if (!content) {
      return null;
    }

    const processedContent = useMemo(() => preprocessContent(content), [content]);

    // Variant-specific base styles - optimized for reading
    const variantStyles = {
      default: "text-[15px] leading-[1.75] text-foreground/90 tracking-[-0.01em]",
      thought: "text-[13px] leading-[1.6] text-foreground/50 tracking-normal",
      compact: "text-[12px] leading-[1.5] text-foreground/45 tracking-normal",
      artifact: "text-[16.5px] leading-[1.9] text-foreground/[0.88] tracking-[-0.012em] font-[410]"
    };

    const isArtifact = variant === 'artifact';
    const isThought = variant === 'thought' || variant === 'compact';

    return (
      <div 
        ref={ref} 
        className={cn(
          "font-sans antialiased",
          variantStyles[variant],
          isArtifact && "selection:bg-foreground/15",
          className
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // ============ PARAGRAPHS ============
            p: ({ children }) => (
              <p className={cn(
                "mb-5 last:mb-0",
                isArtifact && "mb-6 text-foreground/[0.85]",
                isThought && "mb-3"
              )}>
                {children}
              </p>
            ),
            
            // ============ LISTS ============
            ul: ({ children }) => (
              <ul className={cn(
                "mb-5 last:mb-0 pl-0 list-none",
                isArtifact ? "space-y-3 mb-7" : "space-y-2"
              )}>
                {children}
              </ul>
            ),
            ol: ({ children }) => {
              let itemIndex = 0;
              return (
                <ol className={cn(
                  "mb-5 last:mb-0 pl-0 list-none",
                  isArtifact ? "space-y-3 mb-7" : "space-y-2"
                )}>
                  {React.Children.map(children, (child) => {
                    if (React.isValidElement(child)) {
                      itemIndex++;
                      return React.cloneElement(child as React.ReactElement<any>, { 
                        'data-index': itemIndex 
                      });
                    }
                    return child;
                  })}
                </ol>
              );
            },
            li: ({ children, ...props }) => {
              const index = (props as any)['data-index'];
              const isOrdered = typeof index === 'number';
              
              return (
                <li className={cn(
                  "relative flex gap-3",
                  isArtifact ? "text-foreground/[0.82] leading-[1.8]" : "text-foreground/85"
                )}>
                  <span className={cn(
                    "flex-shrink-0 select-none",
                    isOrdered 
                      ? cn(
                          "font-medium min-w-[1.5rem]",
                          isArtifact 
                            ? "text-foreground/50 text-[15px]" 
                            : "text-foreground/40 text-[14px]"
                        )
                      : cn(
                          "leading-none",
                          isArtifact 
                            ? "text-foreground/30 text-[20px] mt-[2px]" 
                            : "text-foreground/25 text-[18px] mt-[3px]"
                        )
                  )}>
                    {isOrdered ? `${index}.` : '•'}
                  </span>
                  <span className="flex-1">{children}</span>
                </li>
              );
            },
            
            // ============ CODE ============
            code: ({ children, className: codeClassName }) => {
              const language = extractLanguage(codeClassName);
              const isInline = !codeClassName;
              const codeString = String(children).replace(/\n$/, '');
              
              if (isInline) {
                return (
                  <code className={cn(
                    "px-1.5 py-0.5 rounded-md font-mono",
                    isArtifact 
                      ? "text-[14px] bg-foreground/[0.07] text-foreground/80 border border-foreground/[0.08]"
                      : "text-[13px] bg-foreground/[0.08] text-foreground/85 border border-foreground/[0.06]"
                  )}>
                    {codeString}
                  </code>
                );
              }
              
              return <CodeBlock code={codeString} language={language} />;
            },
            
            // ============ CODE BLOCKS (wrapper) ============
            pre: ({ children }) => {
              return <div className={cn(isArtifact && "my-7")}>{children}</div>;
            },
            
            // ============ BLOCKQUOTES ============
            blockquote: ({ children }) => (
              <blockquote className={cn(
                "mb-5 last:mb-0",
                isArtifact 
                  ? cn(
                      "pl-6 py-4 my-8",
                      "border-l-[3px] border-foreground/20",
                      "bg-foreground/[0.025] rounded-r-xl",
                      "text-foreground/70 italic",
                      "text-[16px] leading-[1.85]"
                    )
                  : cn(
                      "pl-5 py-2",
                      "border-l-[3px] border-foreground/20",
                      "bg-foreground/[0.02] rounded-r-lg",
                      "text-foreground/70 italic"
                    )
              )}>
                {children}
              </blockquote>
            ),
            
            // ============ HEADINGS ============
            h1: ({ children }) => (
              <h1 className={cn(
                "font-semibold text-foreground tracking-[-0.025em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[32px] leading-[1.25] mt-12 mb-6" 
                  : "text-[22px] mt-8 mb-4",
                isThought && "text-base"
              )}>
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className={cn(
                "font-semibold text-foreground tracking-[-0.02em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[24px] leading-[1.3] mt-10 mb-5 pb-3 border-b border-foreground/[0.08]" 
                  : "text-[18px] mt-7 mb-3",
                isThought && "text-sm"
              )}>
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className={cn(
                "font-semibold text-foreground tracking-[-0.015em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[20px] leading-[1.35] mt-9 mb-4" 
                  : "text-[16px] mt-6 mb-3",
                isThought && "text-sm"
              )}>
                {children}
              </h3>
            ),
            h4: ({ children }) => (
              <h4 className={cn(
                "font-medium text-foreground/95 tracking-[-0.01em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[17px] leading-[1.4] mt-8 mb-3" 
                  : "text-[15px] mt-5 mb-2.5",
                isThought && "text-xs"
              )}>
                {children}
              </h4>
            ),
            h5: ({ children }) => (
              <h5 className={cn(
                "font-medium text-foreground/90",
                "first:mt-0",
                isArtifact 
                  ? "text-[15.5px] mt-6 mb-3" 
                  : "text-[14px] mt-4 mb-2"
              )}>
                {children}
              </h5>
            ),
            h6: ({ children }) => (
              <h6 className={cn(
                "font-medium text-foreground/75 uppercase tracking-wider",
                "first:mt-0",
                isArtifact 
                  ? "text-[12px] mt-6 mb-3" 
                  : "text-[11px] mt-4 mb-2"
              )}>
                {children}
              </h6>
            ),
            
            // ============ LINKS ============
            a: ({ href, children }) => {
              if (!href) return <span>{children}</span>;
              
              const linkType = detectLinkType(href);
              const isYouTube = linkType === 'youtube';
              const videoId = isYouTube ? extractYouTubeId(href) : null;
              
              // For YouTube links, show enhanced preview
              if (isYouTube && videoId) {
                return (
                  <button
                    onClick={(e) => openLink(href, e)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md mx-0.5",
                      "bg-red-500/10 hover:bg-red-500/15",
                      "transition-colors cursor-pointer",
                      "text-red-400 hover:text-red-300"
                    )}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span className="text-[12px] font-medium">{children}</span>
                  </button>
                );
              }
              
              // For other known platforms, show platform-styled link
              if (linkType !== 'generic') {
                return (
                  <button
                    onClick={(e) => openLink(href, e)}
                    className={cn(
                      "transition-colors duration-150 cursor-pointer inline-flex items-center gap-1",
                      isArtifact
                        ? cn(
                            "text-blue-400/95 hover:text-blue-300",
                            "underline decoration-blue-400/25 underline-offset-[3px] decoration-[1.5px]",
                            "hover:decoration-blue-300/50"
                          )
                        : cn(
                            "text-blue-400/90 hover:text-blue-300",
                            "underline decoration-blue-400/30 underline-offset-[3px] decoration-[1px]",
                            "hover:decoration-blue-300/50"
                          )
                    )}
                  >
                    {children}
                    <ExternalLink className="w-3 h-3 inline opacity-50" />
                  </button>
                );
              }
              
              // Generic links - use window.open for reliable opening
              return (
                <button
                  onClick={(e) => openLink(href, e)}
                  className={cn(
                    "transition-colors duration-150 cursor-pointer",
                    isArtifact
                      ? cn(
                          "text-blue-400/95 hover:text-blue-300",
                          "underline decoration-blue-400/25 underline-offset-[3px] decoration-[1.5px]",
                          "hover:decoration-blue-300/50"
                        )
                      : cn(
                          "text-blue-400/90 hover:text-blue-300",
                          "underline decoration-blue-400/30 underline-offset-[3px] decoration-[1px]",
                          "hover:decoration-blue-300/50"
                        )
                  )}
                >
                  {children}
                </button>
              );
            },
            
            // ============ IMAGES ============
            img: ({ src, alt }) => (
              <figure className={cn(
                "last:mb-0",
                isArtifact ? "my-10" : "my-6"
              )}>
                <img 
                  src={src} 
                  alt={alt || ''} 
                  className={cn(
                    "max-w-full h-auto",
                    isArtifact
                      ? "rounded-xl border border-white/[0.1] shadow-xl shadow-black/30"
                      : "rounded-xl border border-white/[0.08] shadow-lg shadow-black/20"
                  )}
                  loading="lazy"
                />
                {alt && (
                  <figcaption className={cn(
                    "text-center italic mt-4",
                    isArtifact
                      ? "text-[13px] text-foreground/45"
                      : "text-[12px] text-foreground/40"
                  )}>
                    {alt}
                  </figcaption>
                )}
              </figure>
            ),
            
            // ============ HORIZONTAL RULE ============
            hr: () => (
              <hr className={cn(
                "border-0 h-px",
                "bg-gradient-to-r from-transparent via-foreground/20 to-transparent",
                isArtifact ? "my-12" : "my-8"
              )} />
            ),
            
            // ============ TABLES ============
            table: ({ children }) => (
              <div className={cn(
                "last:mb-0 overflow-x-auto",
                "rounded-xl border border-white/[0.1]",
                "bg-white/[0.02]",
                isArtifact ? "my-8" : "mb-5"
              )}>
                <table className={cn(
                  "w-full",
                  isArtifact ? "text-[15px]" : "text-[14px]"
                )}>
                  {children}
                </table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className="bg-white/[0.05] border-b border-white/[0.08]">
                {children}
              </thead>
            ),
            tbody: ({ children }) => (
              <tbody className="divide-y divide-white/[0.06]">
                {children}
              </tbody>
            ),
            tr: ({ children }) => (
              <tr className="hover:bg-white/[0.03] transition-colors">
                {children}
              </tr>
            ),
            th: ({ children }) => (
              <th className={cn(
                "text-left font-semibold text-foreground/85",
                "text-[11px] uppercase tracking-wider",
                isArtifact ? "px-5 py-4" : "px-4 py-3.5"
              )}>
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className={cn(
                "text-foreground/75",
                isArtifact ? "px-5 py-4" : "px-4 py-3"
              )}>
                {children}
              </td>
            ),
            
            // ============ EMPHASIS ============
            strong: ({ children }) => (
              <strong className={cn(
                "font-semibold",
                isArtifact ? "text-foreground/95" : "text-foreground"
              )}>
                {children}
              </strong>
            ),
            em: ({ children }) => (
              <em className={cn(
                "italic",
                isArtifact ? "text-foreground/80" : "text-foreground/80"
              )}>
                {children}
              </em>
            ),
            
            // ============ DEL (strikethrough from GFM) ============
            del: ({ children }) => (
              <del className="text-foreground/50 line-through">
                {children}
              </del>
            ),
          }}
        >
          {processedContent}
        </ReactMarkdown>
      </div>
    );
  }
);
