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
 * GitHub Dark Theme - The clean, trusted theme used on GitHub
 * Familiar to millions of developers worldwide
 */
const githubDarkTheme: PrismTheme = {
  plain: {
    color: '#e6edf3',
    backgroundColor: '#0d1117',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#8b949e', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#e6edf3' },
    },
    {
      types: ['property', 'tag', 'constant', 'symbol', 'deleted'],
      style: { color: '#7ee787' },
    },
    {
      types: ['boolean', 'number'],
      style: { color: '#79c0ff' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#a5d6ff' },
    },
    {
      types: ['operator', 'entity', 'url', 'variable'],
      style: { color: '#79c0ff' },
    },
    {
      types: ['atrule', 'attr-value', 'function', 'class-name'],
      style: { color: '#d2a8ff' },
    },
    {
      types: ['keyword'],
      style: { color: '#ff7b72' },
    },
    {
      types: ['regex', 'important'],
      style: { color: '#a5d6ff' },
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

// Language display names and accent colors for headers (GitHub Dark palette)
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[#f0e68c]' },
  js: { label: 'JavaScript', color: 'text-[#f0e68c]' },
  typescript: { label: 'TypeScript', color: 'text-[#79c0ff]' },
  ts: { label: 'TypeScript', color: 'text-[#79c0ff]' },
  tsx: { label: 'TSX', color: 'text-[#79c0ff]' },
  jsx: { label: 'JSX', color: 'text-[#f0e68c]' },
  python: { label: 'Python', color: 'text-[#79c0ff]' },
  py: { label: 'Python', color: 'text-[#79c0ff]' },
  html: { label: 'HTML', color: 'text-[#ff7b72]' },
  css: { label: 'CSS', color: 'text-[#79c0ff]' },
  scss: { label: 'SCSS', color: 'text-[#d2a8ff]' },
  json: { label: 'JSON', color: 'text-[#7ee787]' },
  bash: { label: 'Bash', color: 'text-[#7ee787]' },
  sh: { label: 'Shell', color: 'text-[#7ee787]' },
  shell: { label: 'Shell', color: 'text-[#7ee787]' },
  sql: { label: 'SQL', color: 'text-[#79c0ff]' },
  markdown: { label: 'Markdown', color: 'text-[#e6edf3]' },
  md: { label: 'Markdown', color: 'text-[#e6edf3]' },
  yaml: { label: 'YAML', color: 'text-[#d2a8ff]' },
  yml: { label: 'YAML', color: 'text-[#d2a8ff]' },
  rust: { label: 'Rust', color: 'text-[#ffa657]' },
  go: { label: 'Go', color: 'text-[#79c0ff]' },
  java: { label: 'Java', color: 'text-[#ffa657]' },
  c: { label: 'C', color: 'text-[#79c0ff]' },
  cpp: { label: 'C++', color: 'text-[#79c0ff]' },
  csharp: { label: 'C#', color: 'text-[#d2a8ff]' },
  cs: { label: 'C#', color: 'text-[#d2a8ff]' },
  php: { label: 'PHP', color: 'text-[#d2a8ff]' },
  ruby: { label: 'Ruby', color: 'text-[#ff7b72]' },
  swift: { label: 'Swift', color: 'text-[#ffa657]' },
  kotlin: { label: 'Kotlin', color: 'text-[#d2a8ff]' },
  plaintext: { label: 'Text', color: 'text-[#8b949e]' },
  text: { label: 'Text', color: 'text-[#8b949e]' },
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
      "bg-[#0d1117] border border-[#30363d]"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[#161b22] border-b border-[#30363d]"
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
      
      {/* Code content with One Dark Pro syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={githubDarkTheme} code={code.trim()} language={prismLang}>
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
