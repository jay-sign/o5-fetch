import React, { forwardRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { CodeBlock } from './CodeBlock';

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
 * Inspired by Notion/Medium - clean, readable, elegant document typography
 */
export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  function MarkdownRenderer({ content, className, variant = 'default' }, ref) {
    if (!content) {
      return null;
    }

    const processedContent = useMemo(() => preprocessContent(content), [content]);

    // Variant-specific base styles - refined typography
    const variantStyles = {
      default: "text-[15px] leading-[1.75] text-foreground/90 tracking-[-0.01em]",
      thought: "text-[13px] leading-[1.65] text-foreground/50 tracking-normal",
      compact: "text-[12px] leading-[1.5] text-foreground/45 tracking-normal",
      artifact: "text-[16.5px] leading-[1.9] text-foreground/[0.88] tracking-[-0.012em]"
    };

    const isArtifact = variant === 'artifact';
    const isThought = variant === 'thought' || variant === 'compact';

    return (
      <div 
        ref={ref} 
        className={cn(
          "font-sans",
          variantStyles[variant],
          isArtifact && "artifact-prose",
          className
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // ============ PARAGRAPHS ============
            p: ({ children }) => (
              <p className={cn(
                "mb-[1.15em] last:mb-0",
                isArtifact && "mb-[1.4em] text-foreground/[0.85]"
              )}>
                {children}
              </p>
            ),
            
            // ============ LISTS ============
            ul: ({ children }) => (
              <ul className={cn(
                "mb-[1.25em] last:mb-0 pl-0 list-none",
                isArtifact ? "space-y-3" : "space-y-2"
              )}>
                {children}
              </ul>
            ),
            ol: ({ children }) => (
              <ol className={cn(
                "mb-[1.25em] last:mb-0 pl-0 list-none counter-reset-[list-counter]",
                isArtifact ? "space-y-3" : "space-y-2"
              )}>
                {React.Children.map(children, (child, index) => {
                  if (React.isValidElement(child)) {
                    return React.cloneElement(child as React.ReactElement<any>, { 
                      'data-index': index + 1 
                    });
                  }
                  return child;
                })}
              </ol>
            ),
            li: ({ children, ...props }) => {
              const index = (props as any)['data-index'];
              const isOrdered = typeof index === 'number';
              
              // Clean children to remove any duplicate number prefixes from AI output
              const cleanChildren = React.Children.map(children, (child) => {
                if (typeof child === 'string') {
                  // Remove leading number patterns like "1.", "2.", "10." etc.
                  return child.replace(/^\d+\.\s*/, '');
                }
                // Handle React elements that might contain text with number prefixes
                if (React.isValidElement(child) && child.props?.children) {
                  const childContent = child.props.children;
                  if (typeof childContent === 'string') {
                    const cleaned = childContent.replace(/^\d+\.\s*/, '');
                    if (cleaned !== childContent) {
                      return React.cloneElement(child as React.ReactElement<any>, {
                        children: cleaned
                      });
                    }
                  }
                }
                return child;
              });
              
              return (
                <li className={cn(
                  "relative flex gap-3.5",
                  isArtifact ? "text-foreground/[0.82]" : "text-foreground/85"
                )}>
                  <span className={cn(
                    "flex-shrink-0 select-none",
                    isOrdered 
                      ? cn(
                          "font-medium tabular-nums",
                          isArtifact 
                            ? "text-foreground/35 text-[15px] min-w-[1.5rem]" 
                            : "text-foreground/40 text-[14px] min-w-[1.25rem]"
                        )
                      : cn(
                          isArtifact
                            ? "text-emerald-500/50 text-[8px] mt-[0.65em]"
                            : "text-foreground/25 text-[18px] leading-none mt-[3px]"
                        )
                  )}>
                    {isOrdered ? `${index}.` : '●'}
                  </span>
                  <span className="flex-1 min-w-0">{cleanChildren}</span>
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
                    "px-[0.4em] py-[0.15em] rounded-[5px] font-mono",
                    isArtifact 
                      ? "text-[0.88em] bg-foreground/[0.07] text-amber-200/90 border border-foreground/[0.05]"
                      : "text-[13px] bg-foreground/[0.08] text-foreground/85 border border-foreground/[0.06]"
                  )}>
                    {codeString}
                  </code>
                );
              }
              
              return <CodeBlock code={codeString} language={language} />;
            },
            
            // ============ CODE BLOCKS (wrapper) ============
            pre: ({ children }) => <>{children}</>,
            
            // ============ BLOCKQUOTES ============
            blockquote: ({ children }) => (
              <blockquote className={cn(
                "mb-[1.25em] last:mb-0 rounded-r-lg",
                isArtifact 
                  ? "pl-6 py-4 ml-0 border-l-[3px] border-emerald-500/30 bg-emerald-500/[0.03] text-foreground/70 italic"
                  : "pl-5 py-2 border-l-[3px] border-foreground/20 bg-foreground/[0.02] text-foreground/70 italic"
              )}>
                {children}
              </blockquote>
            ),
            
            // ============ HEADINGS - Article-quality typography ============
            h1: ({ children }) => (
              <h1 className={cn(
                "font-semibold text-foreground tracking-[-0.025em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[2rem] mt-12 mb-6 pb-3 border-b border-foreground/[0.06]" 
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
                  ? "text-[1.5rem] mt-10 mb-5" 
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
                  ? "text-[1.25rem] mt-8 mb-4" 
                  : "text-[16px] mt-6 mb-3",
                isThought && "text-sm"
              )}>
                {children}
              </h3>
            ),
            h4: ({ children }) => (
              <h4 className={cn(
                "font-semibold text-foreground/95 tracking-[-0.01em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[1.1rem] mt-7 mb-3" 
                  : "text-[15px] mt-5 mb-2.5",
                isThought && "text-xs"
              )}>
                {children}
              </h4>
            ),
            h5: ({ children }) => (
              <h5 className={cn(
                "font-semibold text-foreground/85 uppercase tracking-[0.05em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[0.8rem] mt-6 mb-3" 
                  : "text-[14px] mt-4 mb-2"
              )}>
                {children}
              </h5>
            ),
            h6: ({ children }) => (
              <h6 className={cn(
                "font-medium text-foreground/70 uppercase tracking-[0.04em]",
                "first:mt-0",
                isArtifact 
                  ? "text-[0.75rem] mt-5 mb-2" 
                  : "text-[13px] mt-4 mb-2"
              )}>
                {children}
              </h6>
            ),
            
            // ============ LINKS ============
            a: ({ href, children }) => (
              <a 
                href={href} 
                target="_blank" 
                rel="noopener noreferrer"
                className={cn(
                  "transition-colors duration-200",
                  isArtifact
                    ? "text-emerald-400/90 hover:text-emerald-300 underline decoration-emerald-400/25 underline-offset-[3px] decoration-[1px] hover:decoration-emerald-300/50"
                    : "text-blue-400/90 hover:text-blue-300 underline decoration-blue-400/30 underline-offset-[3px] decoration-[1px] hover:decoration-blue-300/50"
                )}
              >
                {children}
              </a>
            ),
            
            // ============ IMAGES ============
            img: ({ src, alt }) => (
              <figure className={cn(
                "my-8 last:mb-0",
                isArtifact && "my-10"
              )}>
                <img 
                  src={src} 
                  alt={alt || ''} 
                  className={cn(
                    "rounded-xl max-w-full h-auto mx-auto",
                    "border border-white/[0.08]",
                    "shadow-xl shadow-black/30"
                  )}
                  loading="lazy"
                />
                {alt && alt !== src && (
                  <figcaption className={cn(
                    "text-center mt-4 italic",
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
                "bg-gradient-to-r from-transparent via-foreground/15 to-transparent",
                isArtifact ? "my-12" : "my-8"
              )} />
            ),
            
            // ============ TABLES - Premium styling ============
            table: ({ children }) => (
              <div className={cn(
                "mb-6 last:mb-0 overflow-x-auto",
                "rounded-xl border border-white/[0.08]",
                "bg-white/[0.015]",
                isArtifact && "my-8"
              )}>
                <table className={cn(
                  "w-full",
                  isArtifact ? "text-[14.5px]" : "text-[14px]"
                )}>
                  {children}
                </table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className="bg-white/[0.04] border-b border-white/[0.08]">
                {children}
              </thead>
            ),
            tbody: ({ children }) => (
              <tbody className="divide-y divide-white/[0.04]">
                {children}
              </tbody>
            ),
            tr: ({ children }) => (
              <tr className="hover:bg-white/[0.02] transition-colors duration-150">
                {children}
              </tr>
            ),
            th: ({ children }) => (
              <th className={cn(
                "text-left px-5 py-3.5",
                "font-semibold text-foreground/75",
                "text-[11px] uppercase tracking-[0.08em]"
              )}>
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className={cn(
                "px-5 py-4 text-foreground/70",
                isArtifact && "leading-relaxed"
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
              <em className="italic text-foreground/80">{children}</em>
            ),
            
            // ============ STRIKETHROUGH ============
            del: ({ children }) => (
              <del className="text-foreground/50 line-through">{children}</del>
            ),
          }}
        >
          {processedContent}
        </ReactMarkdown>
      </div>
    );
  }
);
