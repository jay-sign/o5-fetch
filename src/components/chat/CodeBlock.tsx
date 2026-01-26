import { useState, memo } from 'react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

/**
 * Dracula Theme - One of the most popular dark themes
 * Known for its vibrant purple/pink/cyan palette
 * https://draculatheme.com/
 */
const draculaTheme: PrismTheme = {
  plain: {
    color: '#f8f8f2',
    backgroundColor: '#282a36',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#6272a4', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#f8f8f2' },
    },
    {
      types: ['property', 'tag', 'constant', 'symbol', 'deleted'],
      style: { color: '#ff79c6' },
    },
    {
      types: ['boolean', 'number'],
      style: { color: '#bd93f9' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#f1fa8c' },
    },
    {
      types: ['operator', 'entity', 'url'],
      style: { color: '#ff79c6' },
    },
    {
      types: ['variable'],
      style: { color: '#f8f8f2' },
    },
    {
      types: ['atrule', 'attr-value', 'function', 'class-name'],
      style: { color: '#50fa7b' },
    },
    {
      types: ['keyword'],
      style: { color: '#ff79c6' },
    },
    {
      types: ['regex', 'important'],
      style: { color: '#ffb86c' },
    },
    {
      types: ['important', 'bold'],
      style: { fontWeight: 'bold' },
    },
    {
      types: ['italic'],
      style: { fontStyle: 'italic' },
    },
    {
      types: ['entity'],
      style: { cursor: 'help' },
    },
    {
      types: ['namespace'],
      style: { opacity: 0.7 },
    },
  ],
};

// Language display names and accent colors matching Dracula palette
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[#f1fa8c]' },
  js: { label: 'JavaScript', color: 'text-[#f1fa8c]' },
  typescript: { label: 'TypeScript', color: 'text-[#8be9fd]' },
  ts: { label: 'TypeScript', color: 'text-[#8be9fd]' },
  tsx: { label: 'TSX', color: 'text-[#8be9fd]' },
  jsx: { label: 'JSX', color: 'text-[#f1fa8c]' },
  python: { label: 'Python', color: 'text-[#8be9fd]' },
  py: { label: 'Python', color: 'text-[#8be9fd]' },
  html: { label: 'HTML', color: 'text-[#ff79c6]' },
  css: { label: 'CSS', color: 'text-[#bd93f9]' },
  scss: { label: 'SCSS', color: 'text-[#ff79c6]' },
  json: { label: 'JSON', color: 'text-[#f1fa8c]' },
  bash: { label: 'Bash', color: 'text-[#50fa7b]' },
  sh: { label: 'Shell', color: 'text-[#50fa7b]' },
  shell: { label: 'Shell', color: 'text-[#50fa7b]' },
  sql: { label: 'SQL', color: 'text-[#8be9fd]' },
  markdown: { label: 'Markdown', color: 'text-[#f8f8f2]' },
  md: { label: 'Markdown', color: 'text-[#f8f8f2]' },
  yaml: { label: 'YAML', color: 'text-[#ff79c6]' },
  yml: { label: 'YAML', color: 'text-[#ff79c6]' },
  rust: { label: 'Rust', color: 'text-[#ffb86c]' },
  go: { label: 'Go', color: 'text-[#8be9fd]' },
  java: { label: 'Java', color: 'text-[#ffb86c]' },
  c: { label: 'C', color: 'text-[#8be9fd]' },
  cpp: { label: 'C++', color: 'text-[#8be9fd]' },
  csharp: { label: 'C#', color: 'text-[#bd93f9]' },
  cs: { label: 'C#', color: 'text-[#bd93f9]' },
  php: { label: 'PHP', color: 'text-[#bd93f9]' },
  ruby: { label: 'Ruby', color: 'text-[#ff79c6]' },
  swift: { label: 'Swift', color: 'text-[#ffb86c]' },
  kotlin: { label: 'Kotlin', color: 'text-[#bd93f9]' },
  plaintext: { label: 'Text', color: 'text-[#6272a4]' },
  text: { label: 'Text', color: 'text-[#6272a4]' },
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
 * Code block component with synchronous syntax highlighting via Prism.
 * Fast, no flash, smooth rendering.
 */
export const CodeBlock = memo(function CodeBlock({ code, language, inline }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  
  const lang = language?.toLowerCase() || 'plaintext';
  const prismLang = LANGUAGE_MAP[lang] || lang;
  const meta = LANGUAGE_META[lang] || { label: lang.toUpperCase(), color: 'text-muted-foreground' };
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(code);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  // Inline code - simple styling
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
      "bg-[hsl(228,12%,8%)] border border-border"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[hsl(228,12%,10%)] border-b border-border"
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
            "transition-colors duration-150",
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
      
      {/* Code content with Dracula syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={draculaTheme} code={code.trim()} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={cn(
                className,
                "p-4 font-mono text-sm leading-relaxed",
                "!bg-transparent !m-0"
              )}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })} className="table-row">
                  <span className="table-cell pr-4 text-right select-none text-muted-foreground/40 text-xs w-8">
                    {i + 1}
                  </span>
                  <span className="table-cell">
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({ token })} />
                    ))}
                  </span>
                </div>
              ))}
            </pre>
          )}
        </Highlight>
      </div>
    </div>
  );
});
