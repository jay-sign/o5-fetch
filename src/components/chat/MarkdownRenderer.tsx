import React, { forwardRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { CodeBlock } from './CodeBlock';
import { InlineLink } from './InlineLink';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  variant?: 'default' | 'thought' | 'compact' | 'artifact';
  showLinkPreviews?: boolean;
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
 * 
 * COLOR HIERARCHY:
 * - Default/Artifact variant: Body at 70%, headings at 85-95%
 * - Thought/Compact variant: Body at 55%, topics at 88% (handled externally)
 */
export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  function MarkdownRenderer({ content, className, variant = 'default', showLinkPreviews = true }, ref) {
    // Process content - must be before any early returns to follow Rules of Hooks
    const processedContent = useMemo(() => content ? preprocessContent(content) : '', [content]);
    
    // Variant-specific base styles
    const variantStyles = {
      default: "text-[15px] leading-[1.7] tracking-[-0.01em]",
      thought: "text-sm leading-relaxed",
      compact: "text-sm leading-relaxed",
      artifact: "text-base leading-[1.85] tracking-[-0.01em]"
    };

    const isArtifact = variant === 'artifact';
    const isThought = variant === 'thought';
    const isCompact = variant === 'compact';
    const isThoughtOrCompact = isThought || isCompact;
    
    // Color values using semantic thinking tokens from design system
    // HIERARCHY: 
    // - Default: body 70%, strong 92%, headings 85-95%
    // - Thought (current): body 55%, strong 65%, headings 60%
    // - Compact (history): body 45%, strong 48%, headings 52%
    const bodyColor = isCompact 
      ? "text-thinking-history-content" 
      : isThought 
        ? "text-thinking-content" 
        : "text-[hsl(0,0%,70%)]";
    const headingH1H2 = isCompact ? "text-thinking-history-heading" : isThought ? "text-thinking-heading" : "text-[hsl(0,0%,95%)]";
    const headingH3 = isCompact ? "text-thinking-history-heading" : isThought ? "text-thinking-heading" : "text-[hsl(0,0%,88%)]";
    const headingH4 = isCompact ? "text-thinking-history-strong" : isThought ? "text-thinking-content" : "text-[hsl(0,0%,85%)]";
    const strongColor = isCompact 
      ? "text-thinking-history-strong" 
      : isThought 
        ? "text-thinking-strong" 
        : "text-[hsl(0,0%,92%)]";
    const emColor = isCompact ? "text-thinking-history-em" : isThought ? "text-thinking-em" : "text-[hsl(0,0%,65%)]";
    // Caption color
    const captionColor = isArtifact ? "text-[hsl(0,0%,55%)]" : "text-[hsl(0,0%,50%)]";

    // Early return AFTER hooks
    if (!content) {
      return null;
    }

    return (
      <div 
        ref={ref} 
        className={cn(
          "font-sans antialiased",
          // Prevent any content from overflowing
          "overflow-wrap-anywhere break-words",
          // Ensure proper stacking context
          "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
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
                "last:mb-0",
                bodyColor,
                // Prevent long words/URLs from breaking layout
                "overflow-wrap-anywhere",
                isArtifact ? "mb-6" : isThought ? "mb-2" : "mb-5"
              )}>
                {children}
              </p>
            ),
            
            // ============ LISTS ============
            ul: ({ children }) => (
              <ul className={cn(
                "mb-5 last:mb-0 pl-0 list-none",
                // Ensure nested content is contained
                "[&_.code-block-wrapper]:mt-3 [&_.code-block-wrapper]:mb-1",
                isArtifact ? "space-y-3 mb-7" : isThought ? "space-y-1.5" : "space-y-2.5"
              )}>
                {children}
              </ul>
            ),
            ol: ({ children }) => {
              let itemIndex = 0;
              return (
                <ol className={cn(
                  "mb-5 last:mb-0 pl-0 list-none",
                  // Ensure nested content is contained
                  "[&_.code-block-wrapper]:mt-3 [&_.code-block-wrapper]:mb-1",
                  isArtifact ? "space-y-3 mb-7" : isThought ? "space-y-1.5" : "space-y-2.5"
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
                  bodyColor,
                  "leading-[1.7]",
                  // Prevent nested content from overflowing
                  "overflow-hidden"
                )}>
                  <span className={cn(
                    "flex-shrink-0 select-none mt-[2px]",
                    isOrdered 
                      ? cn(
                          "font-medium min-w-[1.5rem]",
                          isArtifact 
                            ? "text-muted-foreground text-[15px]" 
                            : "text-muted-foreground text-[14px]"
                        )
                      : cn(
                          "leading-none",
                          isArtifact 
                            ? "text-muted-foreground text-[20px]" 
                            : "text-muted-foreground text-[18px]"
                        )
                  )}>
                    {isOrdered ? `${index}.` : '•'}
                  </span>
                  <span className="flex-1 min-w-0 overflow-wrap-anywhere">{children}</span>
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
                    // Prevent inline code from breaking layout
                    "whitespace-nowrap",
                    isArtifact 
                      ? "text-[14px] bg-code text-code-foreground border border-border/50"
                      : "text-[13px] bg-code text-code-foreground border border-border/50"
                  )}>
                    {codeString}
                  </code>
                );
              }
              
              return <CodeBlock code={codeString} language={language} />;
            },
            
            // ============ CODE BLOCKS (wrapper) ============
            pre: ({ children }) => {
              return (
                <div className={cn(
                  "code-block-wrapper",
                  // Ensure code blocks don't overflow container
                  "max-w-full overflow-hidden",
                  isArtifact ? "my-7" : isThought ? "my-3" : "my-5 first:mt-0 last:mb-0"
                )}>
                  {children}
                </div>
              );
            },
            
            // ============ BLOCKQUOTES ============
            blockquote: ({ children }) => (
              <blockquote className={cn(
                "mb-5 last:mb-0",
                // Prevent content overflow
                "overflow-hidden",
                isArtifact 
                  ? cn(
                      "pl-6 py-4 my-8",
                      "border-l-[3px] border-border",
                      "bg-surface-1 rounded-r-xl",
                      "text-foreground/70 italic",
                      "text-[16px] leading-[1.85]"
                    )
                  : cn(
                      "pl-5 py-2 my-5",
                      "border-l-[3px] border-border",
                      "bg-surface-1 rounded-r-lg",
                      "text-foreground/70 italic"
                    )
              )}>
                {children}
              </blockquote>
            ),
            
            // ============ HEADINGS ============
            h1: ({ children }) => (
              <h1 className={cn(
                "font-semibold tracking-[-0.025em]",
                headingH1H2,
                "first:mt-0",
                isArtifact 
                  ? "text-[32px] leading-[1.25] mt-12 mb-6" 
                  : "text-[22px] mt-8 mb-4",
                isThought && "text-base font-semibold mt-3 mb-1.5"
              )}>
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className={cn(
                "font-semibold tracking-[-0.02em]",
                headingH1H2,
                "first:mt-0",
                isArtifact 
                  ? "text-[24px] leading-[1.3] mt-10 mb-5 pb-3 border-b border-foreground/10" 
                  : "text-[18px] mt-7 mb-3",
                isThought && "text-sm font-semibold mt-2.5 mb-1"
              )}>
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className={cn(
                "font-semibold tracking-[-0.015em]",
                headingH3,
                "first:mt-0",
                isArtifact 
                  ? "text-[20px] leading-[1.35] mt-9 mb-4" 
                  : "text-[16px] mt-6 mb-3",
                isThought && "text-sm font-semibold mt-2 mb-1"
              )}>
                {children}
              </h3>
            ),
            h4: ({ children }) => (
              <h4 className={cn(
              "font-medium tracking-[-0.01em]",
                headingH4,
                "first:mt-0",
                isArtifact 
                  ? "text-[17px] leading-[1.4] mt-8 mb-3" 
                  : "text-[15px] mt-5 mb-2.5",
                isThought && "text-xs font-semibold mt-1.5 mb-0.5"
              )}>
                {children}
              </h4>
            ),
            h5: ({ children }) => (
              <h5 className={cn(
              "font-medium text-[11px] uppercase tracking-wider",
              "text-muted-foreground",
                "first:mt-0",
                isArtifact 
                  ? "mt-6 mb-3" 
                  : "mt-4 mb-2"
              )}>
                {children}
              </h5>
            ),
            h6: ({ children }) => (
              <h6 className={cn(
              "font-medium uppercase tracking-wider",
              "text-muted-foreground",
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
              
              // Ensure children is renderable - convert to string if needed for safety
              let safeChildren = children;
              if (children === null || children === undefined) {
                safeChildren = href;
              }
              
              return (
                <InlineLink href={href} variant={isArtifact ? 'artifact' : 'default'}>
                  {safeChildren}
                </InlineLink>
              );
            },
            
            // ============ IMAGES ============
            img: ({ src, alt }) => (
              <figure className={cn(
                "last:mb-0",
                // Prevent images from overflowing
                "max-w-full overflow-hidden",
                isArtifact ? "my-10" : "my-6"
              )}>
                <img 
                  src={src} 
                  alt={alt || ''} 
                  className={cn(
                    "max-w-full h-auto block rounded-xl border border-border"
                  )}
                  loading="lazy"
                />
                {alt && (
                  <figcaption className={cn(
                    "text-center italic mt-4",
                    captionColor,
                    isArtifact ? "text-[13px]" : "text-[12px]"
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
                "last:mb-0",
                // Scrollable container for wide tables
                "overflow-x-auto overflow-y-hidden",
                "rounded-xl border border-border",
                "bg-secondary/20",
                isArtifact ? "my-8" : "my-5"
              )}>
                <table className={cn(
                  "w-full min-w-max",
                  isArtifact ? "text-[15px]" : "text-[14px]"
                )}>
                  {children}
                </table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className="bg-secondary/40 border-b border-border">
                {children}
              </thead>
            ),
            tbody: ({ children }) => (
              <tbody className="divide-y divide-border">
                {children}
              </tbody>
            ),
            tr: ({ children }) => (
              <tr className="hover:bg-accent transition-colors">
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
                bodyColor,
                isArtifact ? "px-5 py-4" : "px-4 py-3"
              )}>
                {children}
              </td>
            ),
            
            // ============ EMPHASIS ============
            strong: ({ children }) => (
              <strong className={cn(
                "font-semibold",
                strongColor
              )}>
                {children}
              </strong>
            ),
            em: ({ children }) => (
              <em className={cn(
                "italic",
                emColor
              )}>
                {children}
              </em>
            ),
            
            // ============ DEL (strikethrough from GFM) ============
            del: ({ children }) => (
              <del className="text-muted-foreground line-through">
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
