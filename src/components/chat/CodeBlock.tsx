import { useState, useEffect, useMemo } from 'react';
import { codeToHtml } from 'shiki';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

// Language display names and accent colors for headers
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[hsl(45,80%,70%)]' },
  js: { label: 'JavaScript', color: 'text-[hsl(45,80%,70%)]' },
  typescript: { label: 'TypeScript', color: 'text-[hsl(210,70%,70%)]' },
  ts: { label: 'TypeScript', color: 'text-[hsl(210,70%,70%)]' },
  tsx: { label: 'TSX', color: 'text-[hsl(210,70%,70%)]' },
  jsx: { label: 'JSX', color: 'text-[hsl(45,80%,70%)]' },
  python: { label: 'Python', color: 'text-[hsl(210,60%,70%)]' },
  py: { label: 'Python', color: 'text-[hsl(210,60%,70%)]' },
  html: { label: 'HTML', color: 'text-[hsl(15,80%,70%)]' },
  css: { label: 'CSS', color: 'text-[hsl(210,80%,70%)]' },
  scss: { label: 'SCSS', color: 'text-[hsl(330,60%,70%)]' },
  json: { label: 'JSON', color: 'text-[hsl(40,70%,70%)]' },
  bash: { label: 'Bash', color: 'text-[hsl(120,30%,70%)]' },
  sh: { label: 'Shell', color: 'text-[hsl(120,30%,70%)]' },
  shell: { label: 'Shell', color: 'text-[hsl(120,30%,70%)]' },
  sql: { label: 'SQL', color: 'text-[hsl(200,60%,70%)]' },
  markdown: { label: 'Markdown', color: 'text-[hsl(0,0%,75%)]' },
  md: { label: 'Markdown', color: 'text-[hsl(0,0%,75%)]' },
  yaml: { label: 'YAML', color: 'text-[hsl(300,40%,70%)]' },
  yml: { label: 'YAML', color: 'text-[hsl(300,40%,70%)]' },
  rust: { label: 'Rust', color: 'text-[hsl(25,80%,70%)]' },
  go: { label: 'Go', color: 'text-[hsl(190,70%,70%)]' },
  java: { label: 'Java', color: 'text-[hsl(20,80%,70%)]' },
  c: { label: 'C', color: 'text-[hsl(210,50%,70%)]' },
  cpp: { label: 'C++', color: 'text-[hsl(210,60%,70%)]' },
  csharp: { label: 'C#', color: 'text-[hsl(270,50%,70%)]' },
  cs: { label: 'C#', color: 'text-[hsl(270,50%,70%)]' },
  php: { label: 'PHP', color: 'text-[hsl(240,50%,70%)]' },
  ruby: { label: 'Ruby', color: 'text-[hsl(0,60%,70%)]' },
  swift: { label: 'Swift', color: 'text-[hsl(20,90%,70%)]' },
  kotlin: { label: 'Kotlin', color: 'text-[hsl(270,60%,70%)]' },
  plaintext: { label: 'Text', color: 'text-muted-foreground' },
  text: { label: 'Text', color: 'text-muted-foreground' },
};

// Map common aliases to shiki-supported language names
const LANGUAGE_MAP: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  md: 'markdown',
  cs: 'csharp',
  text: 'text',
  plaintext: 'text',
};

/**
 * Code block component with full syntax highlighting via Shiki.
 * Supports 100+ languages with accurate, language-specific color schemes.
 */
export function CodeBlock({ code, language, inline }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [highlightedHtml, setHighlightedHtml] = useState<string | null>(null);
  
  const lang = language?.toLowerCase() || 'plaintext';
  const shikiLang = LANGUAGE_MAP[lang] || lang;
  const meta = LANGUAGE_META[lang] || { label: lang.toUpperCase(), color: 'text-muted-foreground' };
  
  // Memoize code to prevent unnecessary re-renders
  const codeKey = useMemo(() => `${code}-${shikiLang}`, [code, shikiLang]);
  
  useEffect(() => {
    let cancelled = false;
    
    const highlight = async () => {
      try {
        const html = await codeToHtml(code, {
          lang: shikiLang,
          theme: 'tokyo-night',
        });
        if (!cancelled) {
          setHighlightedHtml(html);
        }
      } catch (error) {
        // Fallback to plaintext if language not supported
        try {
          const html = await codeToHtml(code, {
            lang: 'plaintext',
            theme: 'tokyo-night',
          });
          if (!cancelled) {
            setHighlightedHtml(html);
          }
        } catch {
          // Final fallback - no highlighting
          if (!cancelled) {
            setHighlightedHtml(null);
          }
        }
      }
    };
    
    highlight();
    return () => { cancelled = true; };
  }, [codeKey, code, shikiLang]);
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(code);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  // Inline code - no highlighting needed
  if (inline) {
    return (
      <code className={cn(
        "px-1.5 py-0.5 rounded-md font-mono text-[13px]",
        "bg-code text-code-foreground",
        "border border-border/50"
      )}>
        {code}
      </code>
    );
  }
  
  return (
    <div className={cn(
      "group relative rounded-xl overflow-hidden",
      "bg-[hsl(0,0%,10%)] border border-border"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[hsl(0,0%,12%)] border-b border-border"
      )}>
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
          <span className={cn("text-xs font-medium tracking-wide uppercase", meta.color)}>
            {meta.label}
          </span>
        </div>
        
        {/* Copy button */}
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-md",
            "text-xs font-medium",
            "transition-all duration-200",
            copied 
              ? "bg-accent/50 text-accent-foreground" 
              : "text-muted-foreground hover:text-foreground hover:bg-accent"
          )}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      
      {/* Code content with syntax highlighting */}
      <div className="overflow-x-auto">
        {highlightedHtml ? (
          <div 
            className={cn(
              "p-4 font-mono text-sm leading-relaxed",
              "[&_pre]:!bg-transparent [&_pre]:!m-0 [&_pre]:!p-0",
              "[&_code]:!bg-transparent",
              "whitespace-pre-wrap break-words"
            )}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        ) : (
          // Fallback while loading or if highlighting fails
          <pre className={cn(
            "p-4 font-mono text-sm leading-relaxed",
            "text-[hsl(0,0%,75%)]",
            "whitespace-pre-wrap break-words"
          )}>
            <code className="block">{code}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
