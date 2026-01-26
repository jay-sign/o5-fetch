import { useState, memo } from 'react';
import { Highlight, PrismTheme } from 'prism-react-renderer';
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
  javascript: { label: 'JavaScript', color: 'text-amber-400' },
  js: { label: 'JavaScript', color: 'text-amber-400' },
  typescript: { label: 'TypeScript', color: 'text-blue-400' },
  ts: { label: 'TypeScript', color: 'text-blue-400' },
  tsx: { label: 'TSX', color: 'text-blue-400' },
  jsx: { label: 'JSX', color: 'text-amber-400' },
  python: { label: 'Python', color: 'text-sky-400' },
  py: { label: 'Python', color: 'text-sky-400' },
  html: { label: 'HTML', color: 'text-orange-400' },
  css: { label: 'CSS', color: 'text-pink-400' },
  scss: { label: 'SCSS', color: 'text-pink-400' },
  json: { label: 'JSON', color: 'text-yellow-400' },
  bash: { label: 'Bash', color: 'text-emerald-400' },
  sh: { label: 'Shell', color: 'text-emerald-400' },
  shell: { label: 'Shell', color: 'text-emerald-400' },
  sql: { label: 'SQL', color: 'text-cyan-400' },
  markdown: { label: 'Markdown', color: 'text-slate-400' },
  md: { label: 'Markdown', color: 'text-slate-400' },
  yaml: { label: 'YAML', color: 'text-purple-400' },
  yml: { label: 'YAML', color: 'text-purple-400' },
  rust: { label: 'Rust', color: 'text-orange-500' },
  go: { label: 'Go', color: 'text-cyan-400' },
  java: { label: 'Java', color: 'text-red-400' },
  c: { label: 'C', color: 'text-blue-500' },
  cpp: { label: 'C++', color: 'text-blue-500' },
  csharp: { label: 'C#', color: 'text-violet-400' },
  cs: { label: 'C#', color: 'text-violet-400' },
  php: { label: 'PHP', color: 'text-indigo-400' },
  ruby: { label: 'Ruby', color: 'text-red-500' },
  swift: { label: 'Swift', color: 'text-orange-500' },
  kotlin: { label: 'Kotlin', color: 'text-violet-500' },
  plaintext: { label: 'Text', color: 'text-muted-foreground' },
  text: { label: 'Text', color: 'text-muted-foreground' },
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

// Custom premium dark theme - inspired by One Dark Pro with enhanced contrast
const premiumTheme: PrismTheme = {
  plain: {
    color: '#abb2bf',
    backgroundColor: 'transparent',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#5c6370', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#abb2bf' },
    },
    {
      types: ['property', 'tag', 'constant', 'symbol', 'deleted'],
      style: { color: '#e06c75' },
    },
    {
      types: ['boolean', 'number'],
      style: { color: '#d19a66' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#98c379' },
    },
    {
      types: ['operator', 'entity', 'url', 'variable'],
      style: { color: '#56b6c2' },
    },
    {
      types: ['atrule', 'attr-value', 'function', 'class-name'],
      style: { color: '#61afef' },
    },
    {
      types: ['keyword'],
      style: { color: '#c678dd' },
    },
    {
      types: ['regex', 'important'],
      style: { color: '#e5c07b' },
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
      types: ['namespace'],
      style: { opacity: 0.7 },
    },
  ],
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
      "bg-[#1e1e24] border border-white/[0.06]"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[#16161a] border-b border-white/[0.06]"
      )}>
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-muted-foreground/70" />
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
            "transition-all duration-150",
            copied 
              ? "bg-emerald-500/20 text-emerald-400" 
              : "text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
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
      
      {/* Code content with synchronous syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={premiumTheme} code={code.trim()} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={cn(
                className,
                "p-4 font-mono text-[13px] leading-[1.7]",
                "!bg-transparent !m-0"
              )}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })} className="table-row">
                  <span className="table-cell pr-4 text-right select-none text-white/20 text-xs w-8">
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