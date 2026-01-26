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
 * VS Code Dark+ (Dark Modern) theme - the default VS Code theme
 * This is what most users recognize as "the VS Code look"
 */
const vscodeDarkPlusTheme: PrismTheme = {
  plain: {
    color: '#d4d4d4',
    backgroundColor: '#1e1e1e',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#6a9955', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#d4d4d4' },
    },
    {
      types: ['property', 'tag', 'constant', 'symbol', 'deleted'],
      style: { color: '#569cd6' },
    },
    {
      types: ['boolean'],
      style: { color: '#569cd6' },
    },
    {
      types: ['number'],
      style: { color: '#b5cea8' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#ce9178' },
    },
    {
      types: ['operator'],
      style: { color: '#d4d4d4' },
    },
    {
      types: ['entity', 'url', 'variable'],
      style: { color: '#9cdcfe' },
    },
    {
      types: ['atrule', 'attr-value'],
      style: { color: '#ce9178' },
    },
    {
      types: ['function'],
      style: { color: '#dcdcaa' },
    },
    {
      types: ['class-name'],
      style: { color: '#4ec9b0' },
    },
    {
      types: ['keyword'],
      style: { color: '#c586c0' },
    },
    {
      types: ['regex'],
      style: { color: '#d16969' },
    },
    {
      types: ['important'],
      style: { color: '#569cd6', fontWeight: 'bold' },
    },
    {
      types: ['bold'],
      style: { fontWeight: 'bold' },
    },
    {
      types: ['italic'],
      style: { fontStyle: 'italic' },
    },
    {
      types: ['namespace'],
      style: { color: '#4ec9b0' },
    },
    {
      types: ['parameter'],
      style: { color: '#9cdcfe' },
    },
  ],
};

// Language display names and accent colors for headers (VS Code style)
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[#dcdcaa]' },
  js: { label: 'JavaScript', color: 'text-[#dcdcaa]' },
  typescript: { label: 'TypeScript', color: 'text-[#569cd6]' },
  ts: { label: 'TypeScript', color: 'text-[#569cd6]' },
  tsx: { label: 'TSX', color: 'text-[#569cd6]' },
  jsx: { label: 'JSX', color: 'text-[#dcdcaa]' },
  python: { label: 'Python', color: 'text-[#4ec9b0]' },
  py: { label: 'Python', color: 'text-[#4ec9b0]' },
  html: { label: 'HTML', color: 'text-[#569cd6]' },
  css: { label: 'CSS', color: 'text-[#ce9178]' },
  scss: { label: 'SCSS', color: 'text-[#c586c0]' },
  json: { label: 'JSON', color: 'text-[#ce9178]' },
  bash: { label: 'Bash', color: 'text-[#6a9955]' },
  sh: { label: 'Shell', color: 'text-[#6a9955]' },
  shell: { label: 'Shell', color: 'text-[#6a9955]' },
  sql: { label: 'SQL', color: 'text-[#9cdcfe]' },
  markdown: { label: 'Markdown', color: 'text-[#d4d4d4]' },
  md: { label: 'Markdown', color: 'text-[#d4d4d4]' },
  yaml: { label: 'YAML', color: 'text-[#c586c0]' },
  yml: { label: 'YAML', color: 'text-[#c586c0]' },
  rust: { label: 'Rust', color: 'text-[#ce9178]' },
  go: { label: 'Go', color: 'text-[#9cdcfe]' },
  java: { label: 'Java', color: 'text-[#ce9178]' },
  c: { label: 'C', color: 'text-[#569cd6]' },
  cpp: { label: 'C++', color: 'text-[#569cd6]' },
  csharp: { label: 'C#', color: 'text-[#c586c0]' },
  cs: { label: 'C#', color: 'text-[#c586c0]' },
  php: { label: 'PHP', color: 'text-[#c586c0]' },
  ruby: { label: 'Ruby', color: 'text-[#d16969]' },
  swift: { label: 'Swift', color: 'text-[#ce9178]' },
  kotlin: { label: 'Kotlin', color: 'text-[#c586c0]' },
  plaintext: { label: 'Text', color: 'text-[#808080]' },
  text: { label: 'Text', color: 'text-[#808080]' },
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
      "bg-[#1e1e1e] border border-[#3c3c3c]"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[#252526] border-b border-[#3c3c3c]"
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
      
      {/* Code content with VS Code Dark+ syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={vscodeDarkPlusTheme} code={code.trim()} language={prismLang}>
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
