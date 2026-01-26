import { useState, memo } from 'react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { cn } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

/**
 * Minimal dark theme - clean and readable
 */
const minimalTheme: PrismTheme = {
  plain: {
    color: '#e4e4e7',
    backgroundColor: 'transparent',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#6b7280', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#9ca3af' },
    },
    {
      types: ['property', 'tag', 'constant', 'symbol', 'deleted'],
      style: { color: '#93c5fd' },
    },
    {
      types: ['boolean', 'number'],
      style: { color: '#fcd34d' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#86efac' },
    },
    {
      types: ['operator', 'entity', 'url', 'variable'],
      style: { color: '#e4e4e7' },
    },
    {
      types: ['atrule', 'attr-value', 'function'],
      style: { color: '#c4b5fd' },
    },
    {
      types: ['class-name'],
      style: { color: '#67e8f9' },
    },
    {
      types: ['keyword'],
      style: { color: '#f9a8d4' },
    },
    {
      types: ['regex', 'important'],
      style: { color: '#fca5a5' },
    },
  ],
};

// Simple language labels
const getLanguageLabel = (lang: string): string => {
  const labels: Record<string, string> = {
    javascript: 'js',
    typescript: 'ts',
    python: 'py',
    markdown: 'md',
    plaintext: 'text',
  };
  return labels[lang] || lang;
};

// Map common aliases to prism-supported language names
const LANGUAGE_MAP: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  md: 'markdown',
  cs: 'csharp',
  text: 'plaintext',
  plaintext: 'plaintext',
};

/**
 * Minimal code block component with clean syntax highlighting.
 */
export const CodeBlock = memo(function CodeBlock({ code, language, inline }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  
  const lang = language?.toLowerCase() || 'plaintext';
  const prismLang = LANGUAGE_MAP[lang] || lang;
  const label = getLanguageLabel(prismLang);
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(code);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };
  
  // Inline code - simple styling
  if (inline) {
    return (
      <code className={cn(
        "px-1.5 py-0.5 rounded font-mono text-[13px]",
        "bg-foreground/[0.08] text-foreground/90"
      )}>
        {code}
      </code>
    );
  }
  
  return (
    <div className="group relative rounded-lg overflow-hidden bg-foreground/[0.04]">
      {/* Minimal header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-foreground/[0.06]">
        <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">
          {label}
        </span>
        
        {/* Copy button - visible on hover */}
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center justify-center w-7 h-7 rounded-md",
            "text-muted-foreground/50 hover:text-foreground/80",
            "hover:bg-foreground/[0.06]",
            "opacity-0 group-hover:opacity-100",
            "transition-all duration-150",
            copied && "opacity-100 text-green-400"
          )}
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      
      {/* Code content */}
      <div className="overflow-x-auto">
        <Highlight theme={minimalTheme} code={code.trim()} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={cn(
                className,
                "px-4 py-3 font-mono text-[13px] leading-relaxed",
                "!bg-transparent !m-0"
              )}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })}>
                  {line.map((token, key) => (
                    <span key={key} {...getTokenProps({ token })} />
                  ))}
                </div>
              ))}
            </pre>
          )}
        </Highlight>
      </div>
    </div>
  );
});
