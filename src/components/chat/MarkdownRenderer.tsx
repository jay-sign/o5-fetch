import React, { forwardRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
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
 * Inspired by ChatGPT/Gemini typography - clean, readable, elegant
 */
export const MarkdownRenderer = forwardRef<HTMLDivElement, MarkdownRendererProps>(
  function MarkdownRenderer({ content, className, variant = 'default' }, ref) {
    if (!content) {
      return null;
    }

    const processedContent = useMemo(() => preprocessContent(content), [content]);

    // Variant-specific base styles
    const variantStyles = {
      default: "text-[15px] leading-[1.8] text-foreground/90 tracking-[-0.008em]",
      thought: "text-[13px] leading-[1.65] text-foreground/50 tracking-normal",
      compact: "text-[12px] leading-[1.5] text-foreground/45 tracking-normal",
      artifact: "text-[16px] leading-[1.85] text-foreground/92 tracking-[-0.01em]"
    };

    // Variant-specific component overrides
    const isArtifact = variant === 'artifact';
    const isThought = variant === 'thought' || variant === 'compact';

    return (
      <div 
        ref={ref} 
        className={cn(
          "font-sans",
          variantStyles[variant],
          className
        )}
      >
        <ReactMarkdown
          components={{
            // ============ PARAGRAPHS ============
            p: ({ children }) => (
              <p className={cn(
                "mb-4 last:mb-0",
                isArtifact && "mb-5"
              )}>
                {children}
              </p>
            ),
            
            // ============ LISTS ============
            ul: ({ children }) => (
              <ul className={cn(
                "mb-4 last:mb-0 space-y-2",
                "pl-0 list-none"
              )}>
                {children}
              </ul>
            ),
            ol: ({ children }) => {
              // Filter to only count actual list item elements for proper numbering
              let itemIndex = 0;
              return (
                <ol className={cn(
                  "mb-4 last:mb-0 space-y-2 pl-0",
                  "list-none"
                )}>
                  {React.Children.map(children, (child) => {
                    if (React.isValidElement(child) && child.type === 'li') {
                      itemIndex++;
                      return React.cloneElement(child as React.ReactElement<any>, { 
                        'data-index': itemIndex 
                      });
                    }
                    // Skip whitespace/text nodes that aren't list items
                    if (React.isValidElement(child)) {
                      return child;
                    }
                    return null;
                  })}
                </ol>
              );
            },
            li: ({ children, ...props }) => {
              const index = (props as any)['data-index'];
              const isOrdered = typeof index === 'number';
              
              // Clean children: strip leading number patterns like "1.", "2.", etc.
              // This prevents duplication when markdown source includes numbers
              const cleanChildren = React.Children.map(children, (child) => {
                if (typeof child === 'string' && isOrdered) {
                  // Remove leading number pattern (e.g., "1. ", "2. ", "10. ")
                  return child.replace(/^\d+\.\s*/, '');
                }
                return child;
              });
              
              return (
                <li className={cn(
                  "relative flex gap-3",
                  "text-foreground/85"
                )}>
                  <span className={cn(
                    "flex-shrink-0 select-none",
                    isOrdered 
                      ? "text-foreground/40 font-medium text-[14px] min-w-[1.25rem]"
                      : "text-foreground/25 text-[18px] leading-none mt-[3px]"
                  )}>
                    {isOrdered ? `${index}.` : '•'}
                  </span>
                  <span className="flex-1">{cleanChildren}</span>
                </li>
              );
            },
            
            // ============ CODE ============
            code: ({ children, className: codeClassName }) => {
              const language = extractLanguage(codeClassName);
              const isInline = !codeClassName;
              const codeString = String(children).replace(/\n$/, '');
              
              if (isInline) {
                return <CodeBlock code={codeString} inline />;
              }
              
              return <CodeBlock code={codeString} language={language} />;
            },
            
            // ============ CODE BLOCKS (wrapper) ============
            pre: ({ children }) => {
              // The CodeBlock is rendered by the code component, 
              // so pre just passes through
              return <>{children}</>;
            },
            
            // ============ BLOCKQUOTES ============
            blockquote: ({ children }) => (
              <blockquote className={cn(
                "mb-4 last:mb-0 pl-5 py-2",
                "border-l-[3px] border-foreground/20",
                "bg-foreground/[0.02] rounded-r-lg",
                "text-foreground/70 italic",
                isArtifact && "pl-6 py-3"
              )}>
                {children}
              </blockquote>
            ),
            
            // ============ HEADINGS ============
            h1: ({ children }) => (
              <h1 className={cn(
                "font-semibold text-foreground tracking-[-0.02em]",
                "mt-8 mb-4 first:mt-0",
                isArtifact ? "text-[26px]" : "text-[22px]",
                isThought && "text-base"
              )}>
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className={cn(
                "font-semibold text-foreground tracking-[-0.015em]",
                "mt-7 mb-3 first:mt-0",
                isArtifact ? "text-[22px]" : "text-[18px]",
                isThought && "text-sm"
              )}>
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className={cn(
                "font-semibold text-foreground tracking-[-0.01em]",
                "mt-6 mb-3 first:mt-0",
                isArtifact ? "text-[18px]" : "text-[16px]",
                isThought && "text-sm"
              )}>
                {children}
              </h3>
            ),
            h4: ({ children }) => (
              <h4 className={cn(
                "font-medium text-foreground/95",
                "mt-5 mb-2.5 first:mt-0",
                isArtifact ? "text-[16px]" : "text-[15px]",
                isThought && "text-xs"
              )}>
                {children}
              </h4>
            ),
            h5: ({ children }) => (
              <h5 className={cn(
                "font-medium text-foreground/85",
                "mt-4 mb-2 first:mt-0",
                isArtifact ? "text-[15px]" : "text-[14px]"
              )}>
                {children}
              </h5>
            ),
            h6: ({ children }) => (
              <h6 className={cn(
                "font-medium text-foreground/70",
                "mt-4 mb-2 first:mt-0 text-[13px]"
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
                  "text-blue-400/90 hover:text-blue-300 transition-colors duration-150",
                  "underline decoration-blue-400/30 underline-offset-[3px] decoration-[1px]",
                  "hover:decoration-blue-300/50"
                )}
              >
                {children}
              </a>
            ),
            
            // ============ IMAGES ============
            img: ({ src, alt }) => (
              <span className="block mb-5 last:mb-0">
                <img 
                  src={src} 
                  alt={alt || ''} 
                  className={cn(
                    "rounded-xl max-w-full h-auto",
                    "border border-white/[0.08]",
                    "shadow-lg shadow-black/20"
                  )}
                  loading="lazy"
                />
                {alt && (
                  <span className="block text-center text-[12px] text-foreground/40 mt-3 italic">
                    {alt}
                  </span>
                )}
              </span>
            ),
            
            // ============ HORIZONTAL RULE ============
            hr: () => (
              <hr className={cn(
                "border-0 h-px",
                "bg-gradient-to-r from-transparent via-foreground/15 to-transparent",
                isArtifact ? "my-10" : "my-8"
              )} />
            ),
            
            // ============ TABLES ============
            table: ({ children }) => (
              <div className={cn(
                "mb-5 last:mb-0 overflow-x-auto",
                "rounded-xl border border-white/[0.08]",
                "bg-white/[0.02]"
              )}>
                <table className="w-full text-[14px]">{children}</table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className="bg-white/[0.04] border-b border-white/[0.08]">
                {children}
              </thead>
            ),
            tbody: ({ children }) => <tbody className="divide-y divide-white/[0.05]">{children}</tbody>,
            tr: ({ children }) => <tr className="hover:bg-white/[0.02] transition-colors">{children}</tr>,
            th: ({ children }) => (
              <th className={cn(
                "text-left px-4 py-3.5",
                "font-semibold text-foreground/80",
                "text-[12px] uppercase tracking-wider"
              )}>
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className="px-4 py-3 text-foreground/75">
                {children}
              </td>
            ),
            
            // ============ EMPHASIS ============
            strong: ({ children }) => (
              <strong className="font-semibold text-foreground">{children}</strong>
            ),
            em: ({ children }) => (
              <em className="italic text-foreground/80">{children}</em>
            ),
          }}
        >
          {processedContent}
        </ReactMarkdown>
      </div>
    );
  }
);
